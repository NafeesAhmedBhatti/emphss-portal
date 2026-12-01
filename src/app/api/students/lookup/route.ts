import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { signStudentToken, STUDENT_COOKIE_NAME } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { LOCAL_DEMO_STUDENT } from "@/lib/local-demo";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const lookupMode =
      body.lookupMode === "class_roll" ? "class_roll" : "reference_id";
    const referenceId =
      typeof body.referenceId === "string"
        ? body.referenceId.trim().toUpperCase()
        : "";
    const currentClass =
      typeof body.currentClass === "string" ? body.currentClass.trim() : "";
    const rollNumber =
      typeof body.rollNumber === "number"
        ? body.rollNumber
        : typeof body.rollNumber === "string" && body.rollNumber.trim()
        ? Number.parseInt(body.rollNumber.trim(), 10)
        : Number.NaN;

    const dateOfBirth =
      typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : "";
    const mobileNumber =
      typeof body.mobileNumber === "string"
        ? body.mobileNumber.replace(/\D/g, "")
        : "";
    const motherName =
      typeof body.motherName === "string"
        ? body.motherName.trim().toLowerCase()
        : "";

    if (!dateOfBirth || !/^\d{10}$/.test(mobileNumber) || !motherName) {
      return privateJson(
        {
          error:
            "Please enter Date of Birth, 10-digit Mobile Number, and Mother's Name.",
        },
        { status: 400 }
      );
    }

    if (lookupMode === "class_roll") {
      if (
        !currentClass ||
        Number.isNaN(rollNumber) ||
        rollNumber < 1 ||
        rollNumber > 500
      ) {
        return privateJson(
          { error: "Please select your Class and enter your valid Roll Number." },
          { status: 400 }
        );
      }
    } else if (!referenceId) {
      return privateJson(
        {
          error:
            "Please enter your Student ID (or switch to Class & Roll No. login).",
        },
        { status: 400 }
      );
    }

    const identifierKey =
      lookupMode === "class_roll"
        ? `${currentClass}#${rollNumber}`
        : referenceId;
    const rateKey = `stu-lookup:${ip}:${identifierKey}`;
    const rl = await checkRateLimit(rateKey, 6, 15 * 60_000);
    if (!rl.allowed) {
      return privateJson(
        {
          error: `Too many failed attempts. Locked for ${Math.ceil(
            rl.retryAfterSec / 60
          )} minute(s) for security.`,
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    let student = null;
    if (
      process.env.NODE_ENV !== "production" &&
      ((lookupMode === "reference_id" && referenceId === "EMPHSS-DEMO") ||
        (lookupMode === "class_roll" &&
          currentClass === "7th" &&
          rollNumber === 1 &&
          mobileNumber === "9999999999"))
    ) {
      student = LOCAL_DEMO_STUDENT as unknown as Awaited<
        ReturnType<typeof prisma.student.findUnique>
      >;
    } else if (lookupMode === "class_roll") {
      const candidates = await prisma.student.findMany({
        where: {
          currentClass,
          rollNumber,
          dateOfBirth,
          mobileNumber,
        },
      });
      student =
        candidates.find(
          (c) => c.motherName.trim().toLowerCase() === motherName
        ) ?? null;
    } else {
      const found = await prisma.student.findUnique({
        where: { referenceId },
      });
      if (
        found &&
        found.dateOfBirth === dateOfBirth &&
        found.mobileNumber === mobileNumber &&
        found.motherName.trim().toLowerCase() === motherName
      ) {
        student = found;
      }
    }

    if (!student) {
      // Check if this student's ID was deleted by Teacher or Admin and show the exact deletion reason
      const deletedMatch = await prisma.deletedStudentNotice.findFirst({
        where:
          lookupMode === "class_roll"
            ? {
                currentClass,
                rollNumber,
                dateOfBirth,
                mobileNumber,
              }
            : {
                referenceId,
                dateOfBirth,
                mobileNumber,
              },
        orderBy: { deletedAt: "desc" },
      });

      if (
        deletedMatch &&
        deletedMatch.motherName.trim().toLowerCase() === motherName
      ) {
        return privateJson(
          {
            deletedNotice: deletedMatch,
            error: `Your Student ID (${deletedMatch.referenceId}) was deleted by ${deletedMatch.deletedBy}. Reason: "${deletedMatch.reason}". Please fill the Student Form again with correct details.`,
          },
          { status: 410 }
        );
      }

      return privateJson(
        {
          error:
            lookupMode === "class_roll"
              ? "Details did not match. Please check your Class, Roll No., Date of Birth, Parent Mobile Number, and Mother's Name."
              : "Details did not match. Please check your Student ID, Date of Birth, Parent Mobile Number, and Mother's Name.",
        },
        { status: 401 }
      );
    }

    await resetRateLimit(rateKey);

    const token = await signStudentToken({
      studentId: student.id,
      referenceId: student.referenceId,
    });

    const safeStudent =
      student.status === "Pending" ? { ...student, photoData: null } : student;

    const response = privateJson({
      student: safeStudent,
      studentToken: token,
    });
    response.cookies.set(STUDENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (error) {
    console.error("Student lookup error:", error);
    return privateJson(
      { error: "Unable to load student profile right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = privateJson({ success: true });
  response.cookies.set(STUDENT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
