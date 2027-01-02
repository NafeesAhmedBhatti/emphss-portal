import { prisma } from "@/lib/prisma";
import { CLASS_ORDER, GENDER_OPTIONS, TRANSPORT_ROUTES } from "@/lib/constants";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { signStudentToken, STUDENT_COOKIE_NAME } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { validateStudentPhotoDataUrl } from "@/lib/image-validation";
import { isStrictMotherNameMatch } from "@/lib/student-auth-match";
import { storeImageInR2 } from "@/lib/r2-storage";
import { invalidateAdminOverview } from "@/lib/admin-cache";

function cleanText(val: unknown): string {
  return typeof val === "string" ? val.trim().replace(/\s+/g, " ") : "";
}

const PRIVACY_NOTICE_VERSION = "2026-11-v1";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const ip = getClientIp(request);
    const rl = await checkRateLimit(`reg:${ip}`, 4, 60_000);
    if (!rl.allowed) {
      return privateJson(
        {
          error: `Too many submissions. Please wait ${rl.retryAfterSec} seconds before trying again.`,
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
    });
    if (settings && !settings.registrationOpen) {
      return privateJson(
        {
          error:
            "Online student registration is currently closed by the school administration. Please contact the school office.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const studentName = cleanText(body.studentName).toUpperCase();
    const fatherName = cleanText(body.fatherName).toUpperCase();
    const motherName = cleanText(body.motherName).toUpperCase();
    const gender = cleanText(body.gender);
    const dateOfBirth = cleanText(body.dateOfBirth);
    const mobileNumber = cleanText(body.mobileNumber).replace(/\D/g, "");
    const currentClass = cleanText(body.currentClass);
    const rollNumber = Number.parseInt(String(body.rollNumber ?? "1"), 10);
    const address = cleanText(body.address).toUpperCase();
    const transportMode = cleanText(body.transportMode);
    const vehicleRoute = cleanText(body.vehicleRoute).toUpperCase();
    const subjects = cleanText(body.subjects);
    const isNewAdmission = body.isNewAdmission === true;
    const parentConsent = body.parentConsent === true;
    const photoData =
      typeof body.photoData === "string" ? body.photoData.trim() : "";

    if (!parentConsent) {
      return privateJson(
        {
          error:
            "Parent or guardian consent is required before submitting student details.",
        },
        { status: 400 }
      );
    }

    if (!studentName || studentName.length < 2) {
      return privateJson(
        { error: "Please enter the student's full name." },
        { status: 400 }
      );
    }
    if (!fatherName || fatherName.length < 2) {
      return privateJson(
        { error: "Please enter the father's name." },
        { status: 400 }
      );
    }
    if (!motherName || motherName.length < 2) {
      return privateJson(
        { error: "Please enter the mother's name." },
        { status: 400 }
      );
    }
    if (!GENDER_OPTIONS.includes(gender as (typeof GENDER_OPTIONS)[number])) {
      return privateJson(
        { error: "Please select a valid gender." },
        { status: 400 }
      );
    }
    if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return privateJson(
        { error: "Please enter a valid date of birth." },
        { status: 400 }
      );
    }
    if (!/^\d{10}$/.test(mobileNumber)) {
      return privateJson(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }
    if (!CLASS_ORDER.includes(currentClass as (typeof CLASS_ORDER)[number])) {
      return privateJson(
        { error: "Please select a valid class." },
        { status: 400 }
      );
    }
    if (Number.isNaN(rollNumber) || rollNumber < 1 || rollNumber > 200) {
      return privateJson(
        { error: "Please select a valid Class Roll Number (1 to 200)." },
        { status: 400 }
      );
    }
    if (!address || address.length < 2) {
      return privateJson(
        { error: "Please enter the student's village or residential address." },
        { status: 400 }
      );
    }
    if (transportMode !== "Local" && transportMode !== "School Transport") {
      return privateJson(
        { error: "Please select a mode of transport (Local or School Transport)." },
        { status: 400 }
      );
    }
    if (
      transportMode === "School Transport" &&
      !TRANSPORT_ROUTES.includes(vehicleRoute as (typeof TRANSPORT_ROUTES)[number])
    ) {
      return privateJson(
        { error: "Please select one of the 9 official school transport routes." },
        { status: 400 }
      );
    }

    const photoCheck = validateStudentPhotoDataUrl(photoData);
    if (!photoCheck.valid) {
      return privateJson(
        { error: photoCheck.error || "Please upload a valid JPG, PNG, or WebP student photo." },
        { status: 400 }
      );
    }

    // Photo goes to Cloudflare R2; DB keeps only the small reference.
    // Falls back to the data URL if R2 is unavailable, so a
    // registration is never lost because of photo storage.
    const storedPhoto = await storeImageInR2(photoData, "students");

    const academicYear = settings?.currentSession ?? "2026-27";

    const result = await prisma.$transaction(async (tx) => {
      // The roll, mobile cap and gap-filled reference must be checked together.
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('school-student-registration'))`;
      const [possibleMatches, existingRoll, sameMobileCount] = await Promise.all([
        tx.student.findMany({
          where: { dateOfBirth, mobileNumber },
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            motherName: true,
            gender: true,
            address: true,
            transportMode: true,
            vehicleRoute: true,
            subjects: true,
            currentClass: true,
            rollNumber: true,
            academicYear: true,
            photoData: true,
            status: true,
            createdAt: true,
          },
        }),
        tx.student.findFirst({
          where: {
            currentClass,
            rollNumber,
            status: { in: ["Active", "Pending"] },
          },
          select: { id: true },
        }),
        tx.student.count({
          where: { mobileNumber },
        }),
      ]);

      // 1. SECURE PRE-ADMITTED PHOTO LINK:
      // Only link onto an Office-admitted Active record (photoData = null) when
      // Date of Birth + Registered Mobile + Exact Full Student Name + Exact Father Name
      // (and Mother's Full Name if already recorded) ALL match — and NEVER overwrite
      // already-recorded identity/login credentials without Admin approval.
      const normExact = (s: string) =>
        (s || "").trim().toLowerCase().replace(/\s+/g, " ");
      const preAdmittedMatch = possibleMatches.find((s) => {
        if (s.photoData || s.status !== "Active") return false;
        if (normExact(s.studentName) !== normExact(studentName)) return false;
        if (normExact(s.fatherName) !== normExact(fatherName)) return false;
        if (
          s.motherName &&
          s.motherName.trim() &&
          s.motherName.trim().toUpperCase() !== "NOT PROVIDED" &&
          !isStrictMotherNameMatch(s.motherName, motherName)
        ) {
          return false;
        }
        return true;
      });

      if (preAdmittedMatch) {
        const hasRecordedMother =
          Boolean(preAdmittedMatch.motherName?.trim()) &&
          preAdmittedMatch.motherName.trim().toUpperCase() !== "NOT PROVIDED";

        const linked = await tx.student.update({
          where: { id: preAdmittedMatch.id },
          data: {
            motherName: hasRecordedMother
              ? preAdmittedMatch.motherName
              : motherName,
            gender: preAdmittedMatch.gender?.trim() || gender,
            address: preAdmittedMatch.address?.trim() || address,
            transportMode: preAdmittedMatch.transportMode?.trim() || transportMode,
            vehicleRoute:
              preAdmittedMatch.transportMode?.trim()
                ? preAdmittedMatch.vehicleRoute
                : transportMode === "School Transport"
                  ? vehicleRoute
                  : null,
            subjects: preAdmittedMatch.subjects?.trim() || subjects,
            photoData: storedPhoto,
            consentAcceptedAt: new Date(),
            privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
          },
        });

        const token = await signStudentToken({
          studentId: linked.id,
          referenceId: linked.referenceId,
        });

        const response = privateJson(
          {
            linkedPreAdmission: true,
            studentToken: token,
            student: {
              id: linked.id,
              referenceId: linked.referenceId,
              studentName: linked.studentName,
              fatherName: linked.fatherName,
              currentClass: linked.currentClass,
              rollNumber: linked.rollNumber,
              academicYear: linked.academicYear,
              status: linked.status,
              createdAt: linked.createdAt,
            },
          },
          { status: 201 }
        );
        response.cookies.set(STUDENT_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });
        return response;
      }

      const duplicate = possibleMatches.find(
        (s) => s.studentName.toLowerCase() === studentName.toLowerCase()
      );
      if (duplicate) {
        return privateJson(
          {
            error:
              "This student is already registered. Please use Student Login or contact the school office if any correction is needed.",
          },
          { status: 409 }
        );
      }

      if (existingRoll) {
        return privateJson(
          {
            error: `Roll No. ${rollNumber} is already registered in Class ${currentClass}. Please enter your exact Class Roll Number or contact your Class Form Teacher.`,
          },
          { status: 409 }
        );
      }

      if (sameMobileCount >= 5) {
        return privateJson(
          {
            error:
              "Maximum registration limit (5 students) reached for this mobile number. Please contact the school office.",
          },
          { status: 400 }
        );
      }

      // Allocate unique EMPHSS-001, EMPHSS-002... referenceId (automatically fills any deleted gap like EMPHSS-010 first)
      const allIds = await tx.student.findMany({
        where: { referenceId: { startsWith: "EMPHSS-" } },
        select: { referenceId: true },
      });

      const usedNumbers = new Set<number>();
      for (const row of allIds) {
        const match = row.referenceId.match(/^EMPHSS-(\d+)$/);
        if (match) {
          const num = Number.parseInt(match[1], 10);
          if (!Number.isNaN(num) && num > 0) {
            usedNumbers.add(num);
          }
        }
      }

      let nextNumber = 1;
      while (usedNumbers.has(nextNumber)) {
        nextNumber += 1;
      }

      const referenceId = `EMPHSS-${String(nextNumber).padStart(3, "0")}`;

      const created = await tx.student.create({
        data: {
          referenceId,
          studentName,
          fatherName,
          motherName,
          gender,
          dateOfBirth,
          mobileNumber,
          currentClass,
          rollNumber,
          academicYear,
          address,
          transportMode,
          vehicleRoute:
            transportMode === "School Transport" ? vehicleRoute : null,
          subjects,
          isNewAdmission,
          photoData: storedPhoto,
          status: "Pending",
          consentAcceptedAt: new Date(),
          privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        },
      });

      const token = await signStudentToken({
        studentId: created.id,
        referenceId: created.referenceId,
      });

      // Pending registrations receive receipt details only (official ID card photo is withheld until approval)
      const response = privateJson(
        {
          studentToken: token,
          student: {
            id: created.id,
            referenceId: created.referenceId,
            studentName: created.studentName,
            fatherName: created.fatherName,
            currentClass: created.currentClass,
            rollNumber: created.rollNumber,
            academicYear: created.academicYear,
            status: created.status,
            createdAt: created.createdAt,
          },
        },
        { status: 201 }
      );
      response.cookies.set(STUDENT_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
      return response;
    }, { maxWait: 10000, timeout: 15000 });
    if (result.ok) invalidateAdminOverview();
    return result;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return privateJson({ error: "Registration changed. Check the existing application before retrying." }, { status: 409 });
    }
    console.error("Student registration error:", error);
    return privateJson(
      { error: "Unable to submit registration right now. Please try again." },
      { status: 500 }
    );
  }
}
