import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  signTeacherDeviceToken,
  TEACHER_DEVICE_COOKIE_NAME,
  verifyTeacherInviteToken,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const mode = body.mode === "admin" ? "admin" : "teacher";
    const step = typeof body.step === "string" ? body.step : "";
    const password =
      typeof body.password === "string" ? body.password.trim() : "";
    const newPin = typeof body.newPin === "string" ? body.newPin.trim() : "";
    const confirmPin =
      typeof body.confirmPin === "string" ? body.confirmPin.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const teacherId =
      typeof body.teacherId === "string" ? body.teacherId.trim() : "";
    const identifier =
      typeof body.identifier === "string" ? body.identifier.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    const ipKey = `login-ip:${ip}`;
    const modeKey = `login:${ip}:${mode}:${teacherId || identifier || email || "default"}`;
    const [ipRl, modeRl] = await Promise.all([
      checkRateLimit(ipKey, 10, 15 * 60_000),
      checkRateLimit(modeKey, 6, 15 * 60_000),
    ]);

    if (!ipRl.allowed || !modeRl.allowed) {
      const retryAfterSec = Math.max(ipRl.retryAfterSec, modeRl.retryAfterSec);
      return privateJson(
        {
          error: `Too many login attempts. Please wait ${Math.ceil(
            retryAfterSec / 60
          )} minute(s) before trying again.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSec) },
        }
      );
    }

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
    });

    if (!settings) {
      return privateJson(
        { error: "School settings are not initialized." },
        { status: 500 }
      );
    }

    if (mode === "teacher") {
      // CASE A: Returning Teacher (After Sign Out) -> Ask ONLY for Personal Teacher PIN
      if (step === "pin_login") {
        const effectivePin = pin || password;
        if (effectivePin.length < 4 || effectivePin.length > 32) {
          return privateJson(
            { error: "Please enter your Personal Teacher PIN (4–32 characters)." },
            { status: 400 }
          );
        }

        let existingTeacher = null;
        if (teacherId) {
          existingTeacher = await prisma.teacher.findUnique({
            where: { id: teacherId },
            select: {
              id: true,
              teacherCode: true,
              fullName: true,
              pinHash: true,
              pinVersion: true,
              isActive: true,
            },
          });
        } else if (identifier) {
          const rawDigits = identifier.replace(/\D/g, "");
          const cleanMobile =
            rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
          const cleanCode = identifier.trim().toUpperCase();
          const numOnlyMatch = cleanCode.match(/^(?:EMPHSS-?T|T)?0*(\d{1,2})$/);
          const paddedCode = numOnlyMatch
            ? `EMPHSS-T${String(Number(numOnlyMatch[1])).padStart(2, "0")}`
            : cleanCode;
          const cleanName = identifier.trim().replace(/\s+/g, " ");

          const orConditions: Record<string, unknown>[] = [];
          if (cleanMobile.length === 10) {
            orConditions.push({ mobileNumber: cleanMobile });
          }
          if (paddedCode.startsWith("EMPHSS-T")) {
            orConditions.push({ teacherCode: paddedCode });
          } else {
            orConditions.push({
              teacherCode: { equals: cleanCode, mode: "insensitive" },
            });
          }
          if (cleanName.length >= 3 && !/^\d+$/.test(cleanName)) {
            orConditions.push({
              fullName: { equals: cleanName, mode: "insensitive" },
            });
            orConditions.push({
              fullName: { contains: cleanName, mode: "insensitive" },
            });
          }

          existingTeacher = await prisma.teacher.findFirst({
            where: {
              isActive: true,
              OR: orConditions,
            },
            select: {
              id: true,
              teacherCode: true,
              fullName: true,
              pinHash: true,
              pinVersion: true,
              isActive: true,
            },
          });
        }

        // Fallback: If no teacher matched by identifier (or user only typed PIN), check if this PIN uniquely belongs to one active teacher
        if (!existingTeacher) {
          const allActiveTeachers = await prisma.teacher.findMany({
            where: { isActive: true, pinHash: { not: null } },
            select: {
              id: true,
              teacherCode: true,
              fullName: true,
              pinHash: true,
              pinVersion: true,
              isActive: true,
            },
          });
          const pinMatches = [];
          for (const t of allActiveTeachers) {
            if (t.pinHash && (await bcrypt.compare(effectivePin, t.pinHash))) {
              pinMatches.push(t);
            }
          }
          if (pinMatches.length === 1) {
            existingTeacher = pinMatches[0];
          }
        }

        if (!existingTeacher || !existingTeacher.pinHash) {
          return privateJson(
            {
              error:
                "No registered Teacher Profile found. If this is your first time visiting the portal, please use the First-Time Teacher Access Password.",
            },
            { status: 404 }
          );
        }

        if (!existingTeacher.isActive) {
          return privateJson(
            {
              error:
                "Your teacher profile is currently inactive. Please contact the School Admin.",
            },
            { status: 403 }
          );
        }

        const validPin = await bcrypt.compare(
          effectivePin,
          existingTeacher.pinHash
        );
        if (!validPin) {
          return privateJson(
            {
              error:
                "Incorrect Personal Teacher PIN. Please try again or contact the School Admin to reset your PIN.",
            },
            { status: 401 }
          );
        }

        await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

        const [token, deviceToken] = await Promise.all([
          signSessionToken({
            role: "teacher",
            v: settings.sessionVersion,
            teacherId: existingTeacher.id,
            tv: existingTeacher.pinVersion,
          }),
          signTeacherDeviceToken(existingTeacher.id),
        ]);

        const response = privateJson({
          success: true,
          role: "teacher",
          teacherId: existingTeacher.id,
          redirectTo: "/teacher/dashboard",
        });

        response.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
        response.cookies.set(TEACHER_DEVICE_COOKIE_NAME, deviceToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });

        return response;
      }

      // CASE A2: Admin Personal Invite Link -> Set Personal PIN directly (works even when public signup is CLOSED!)
      if (step === "invite_setup_pin") {
        const inviteToken =
          typeof body.inviteToken === "string" ? body.inviteToken.trim() : "";
        const verifiedInvite = inviteToken
          ? await verifyTeacherInviteToken(inviteToken)
          : null;
        if (!verifiedInvite || verifiedInvite.sv !== settings.sessionVersion) {
          return privateJson(
            {
              error:
                "This Personal Teacher Invite Link has expired or been revoked. Please ask the School Admin for a new link.",
            },
            { status: 403 }
          );
        }
        if (newPin.length < 4 || newPin.length > 32) {
          return privateJson(
            {
              error:
                "Please create a Personal Teacher PIN between 4 and 32 characters.",
            },
            { status: 400 }
          );
        }
        if (newPin !== confirmPin) {
          return privateJson(
            {
              error:
                "Set PIN and Confirm PIN do not match. Please enter the exact same PIN in both boxes.",
            },
            { status: 400 }
          );
        }

        await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

        const pendingPinHash = await bcrypt.hash(newPin, 10);
        const token = await signSessionToken({
          role: "teacher",
          v: settings.sessionVersion,
          pendingPinHash,
          viaInvite: true,
        });

        const response = privateJson({
          success: true,
          role: "teacher",
          redirectTo: "/teacher/dashboard",
        });

        response.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return response;
      }

      // CASE B: First-Ever Time Teacher Step 1 -> Verify Main School Teacher Access Password
      if (settings.teacherRegistrationOpen === false) {
        return privateJson(
          {
            error:
              "New Teacher Profile Registration is currently closed by the School Admin. Existing teachers can sign in directly using their Mobile Number / Teacher ID and Personal PIN.",
          },
          { status: 403 }
        );
      }

      if (!password) {
        return privateJson(
          { error: "Please enter the School Teacher Access Password." },
          { status: 400 }
        );
      }

      const normalizedPassVariant = password.replace(
        /^staff@emphss/i,
        "Staff@EMPHSS"
      );
      let validSchoolPass = await bcrypt.compare(
        password,
        settings.teacherAccessHash
      );
      if (!validSchoolPass && normalizedPassVariant !== password) {
        validSchoolPass = await bcrypt.compare(
          normalizedPassVariant,
          settings.teacherAccessHash
        );
      }
      // Smart Auto-Recovery: If a registered teacher accidentally entered their Personal PIN in the First-Time Password box, check if we can recognize their device cookie
      if (!validSchoolPass && password.length >= 4) {
        return privateJson(
          {
            error:
              "If you have already created your Teacher ID, please tap 'Sign in with Mobile Number & Personal PIN' below and enter your 10-digit Mobile Number + Personal PIN.",
          },
          { status: 401 }
        );
      }

      await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

      if (step === "verify_password") {
        return privateJson({
          success: true,
          step: "set_pin",
        });
      }

      // CASE C: First-Ever Time Teacher Step 2 -> Set Personal PIN + Confirm Personal PIN
      if (step === "setup_pin") {
        if (newPin.length < 4 || newPin.length > 32) {
          return privateJson(
            {
              error:
                "Please create a Personal Teacher PIN between 4 and 32 characters.",
            },
            { status: 400 }
          );
        }
        if (newPin !== confirmPin) {
          return privateJson(
            {
              error:
                "Set PIN and Confirm PIN do not match. Please enter the exact same PIN in both boxes.",
            },
            { status: 400 }
          );
        }

        const pendingPinHash = await bcrypt.hash(newPin, 10);
        const token = await signSessionToken({
          role: "teacher",
          v: settings.sessionVersion,
          pendingPinHash,
        });

        const response = privateJson({
          success: true,
          role: "teacher",
          redirectTo: "/teacher/dashboard",
        });

        response.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return response;
      }

      // Legacy fallback (unbound session if neither step is specified)
      const token = await signSessionToken({
        role: "teacher",
        v: settings.sessionVersion,
      });
      const response = privateJson({
        success: true,
        role: "teacher",
        redirectTo: "/teacher/dashboard",
      });
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return response;
    }

    // Admin login
    if (!email || email !== settings.adminEmail.toLowerCase()) {
      return privateJson(
        { error: "Invalid admin email or password." },
        { status: 401 }
      );
    }

    const validAdmin = await bcrypt.compare(
      password,
      settings.adminPasswordHash
    );
    if (!validAdmin) {
      return privateJson(
        { error: "Invalid admin email or password." },
        { status: 401 }
      );
    }

    await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

    const token = await signSessionToken({
      role: "admin",
      email: settings.adminEmail,
      v: settings.sessionVersion,
    });

    const response = privateJson({
      success: true,
      role: "admin",
      redirectTo: "/admin",
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return privateJson(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
