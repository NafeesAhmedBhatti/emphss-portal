import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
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
    const password = typeof body.password === "string" ? body.password.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const mobileNumber =
      typeof body.mobileNumber === "string"
        ? body.mobileNumber.replace(/\D/g, "")
        : "";

    if (!password) {
      return privateJson(
        { error: "Please enter your PIN or password." },
        { status: 400 }
      );
    }

    const ipKey = `login-ip:${ip}`;
    const modeKey = `login:${ip}:${mode}:${mobileNumber || email || "default"}`;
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
      // Unified Teacher Login: 10-digit Mobile Number + Personal Teacher PIN
      if (mobileNumber) {
        if (!/^\d{10}$/.test(mobileNumber)) {
          return privateJson(
            { error: "Please enter a valid 10-digit mobile number." },
            { status: 400 }
          );
        }
        if (password.length < 4 || password.length > 32) {
          return privateJson(
            { error: "Personal Teacher PIN must be 4 to 32 characters." },
            { status: 400 }
          );
        }

        const existingTeacher = await prisma.teacher.findFirst({
          where: { mobileNumber },
          select: {
            id: true,
            teacherCode: true,
            pinHash: true,
            pinVersion: true,
            isActive: true,
          },
        });

        if (existingTeacher) {
          if (!existingTeacher.isActive) {
            return privateJson(
              {
                error:
                  "Your teacher profile is currently inactive. Please contact the School Admin.",
              },
              { status: 403 }
            );
          }

          let finalPinVersion = existingTeacher.pinVersion;
          if (existingTeacher.pinHash) {
            const validPin = await bcrypt.compare(
              password,
              existingTeacher.pinHash
            );
            if (!validPin) {
              return privateJson(
                {
                  error:
                    "Incorrect Personal Teacher PIN for this mobile number. Please try again or ask the School Admin to change your PIN.",
                },
                { status: 401 }
              );
            }
          } else {
            // Profile existed without PIN (or PIN was cleared by Admin): save new PIN atomically
            const newHash = await bcrypt.hash(password, 10);
            await prisma.teacher.updateMany({
              where: { id: existingTeacher.id, pinHash: null },
              data: { pinHash: newHash, pinVersion: { increment: 1 } },
            });
            finalPinVersion = existingTeacher.pinVersion + 1;
          }

          await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

          const token = await signSessionToken({
            role: "teacher",
            v: settings.sessionVersion,
            teacherId: existingTeacher.id,
            tv: finalPinVersion,
          });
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

          return response;
        }

        // New teacher mobile number: hash their chosen PIN into session so it saves when they complete their Teacher Form
        await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);
        const pendingPinHash = await bcrypt.hash(password, 10);
        const token = await signSessionToken({
          role: "teacher",
          v: settings.sessionVersion,
          pendingMobile: mobileNumber,
          pendingPinHash,
        });
        const response = privateJson({
          success: true,
          role: "teacher",
          isNewTeacher: true,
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

      // Legacy fallback when no mobileNumber is provided (shared passcode check)
      const valid = await bcrypt.compare(password, settings.teacherAccessHash);
      if (!valid) {
        return privateJson(
          { error: "Invalid Teacher credentials." },
          { status: 401 }
        );
      }

      await Promise.all([resetRateLimit(ipKey), resetRateLimit(modeKey)]);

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
