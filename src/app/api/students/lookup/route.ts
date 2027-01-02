import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { signStudentToken, STUDENT_COOKIE_NAME } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { LOCAL_DEMO_STUDENT } from "@/lib/local-demo";
import { CLASS_ORDER, parseClassSelection } from "@/lib/constants";
import {
  isStrictMotherNameMatch,
  normalizeDob,
} from "@/lib/student-auth-match";

function normalizeReferenceId(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";
  if (cleaned === "EMPHSS-DEMO") return cleaned;
  const digitsMatch = cleaned.match(/^(?:EMPHSS[-_]?)?(\d+)$/);
  if (digitsMatch) {
    const numStr = digitsMatch[1].replace(/^0+/, "") || "0";
    const padded = numStr.length < 3 ? numStr.padStart(3, "0") : numStr;
    return `EMPHSS-${padded}`;
  }
  return cleaned;
}

function getCandidateClasses(selectedClass: string): string[] {
  const trimmed = selectedClass.trim();
  if (!trimmed) return [];
  const { baseClass } = parseClassSelection(trimmed);
  const siblings = CLASS_ORDER.filter(
    (cls) => parseClassSelection(cls).baseClass === baseClass
  );
  return Array.from(new Set([trimmed, ...siblings]));
}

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
        ? normalizeReferenceId(body.referenceId)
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
      typeof body.dateOfBirth === "string" ? normalizeDob(body.dateOfBirth) : "";
    const motherName =
      typeof body.motherName === "string" ? body.motherName.trim() : "";

    if (!dateOfBirth || !motherName) {
      return privateJson(
        {
          error:
            "Please enter Date of Birth and Mother's Name.",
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

    const { baseClass } = parseClassSelection(currentClass);
    const identifierKey =
      lookupMode === "class_roll"
        ? `${baseClass || currentClass}#${rollNumber}`
        : referenceId;
    const ipCap = await checkRateLimit(`stu-lookup-ip:${ip}`, 35, 15 * 60_000);
    if (!ipCap.allowed) {
      return privateJson(
        {
          error: `Too many lookup attempts from this network. Please wait ${Math.ceil(
            ipCap.retryAfterSec / 60
          )} minute(s).`,
        },
        { status: 429, headers: { "Retry-After": String(ipCap.retryAfterSec) } }
      );
    }
    const rateKey = `stu-lookup:${ip}:${identifierKey}`;
    const rl = await checkRateLimit(rateKey, 10, 15 * 60_000);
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
          rollNumber === 1))
    ) {
      student = LOCAL_DEMO_STUDENT as unknown as Awaited<
        ReturnType<typeof prisma.student.findUnique>
      >;
    } else if (lookupMode === "class_roll") {
      const candidateClasses = getCandidateClasses(currentClass);
      const classPool = await prisma.student.findMany({
        where: {
          currentClass: { in: candidateClasses },
          rollNumber,
        },
      });

      // Sort so exact selected section/stream comes before sibling section/stream
      const orderedPool = [...classPool].sort((a, b) => {
        const aExact = a.currentClass === currentClass ? 0 : 1;
        const bExact = b.currentClass === currentClass ? 0 : 1;
        return aExact - bExact;
      });

      // Strict verification: exact Roll No + exact DOB + exact Mother's Full Name
      student =
        orderedPool.find(
          (c) =>
            c.rollNumber === rollNumber &&
            normalizeDob(c.dateOfBirth) === dateOfBirth &&
            isStrictMotherNameMatch(c.motherName, motherName)
        ) ?? null;
    } else {
      const found = await prisma.student.findUnique({
        where: { referenceId },
      });
      if (
        found &&
        normalizeDob(found.dateOfBirth) === dateOfBirth &&
        isStrictMotherNameMatch(found.motherName, motherName)
      ) {
        student = found;
      }
    }

    if (!student) {
      // Check if this student's ID was deleted by Teacher or Admin and show the exact deletion reason
      const candidateClasses =
        lookupMode === "class_roll" ? getCandidateClasses(currentClass) : [];
      const deletedCandidates = await prisma.deletedStudentNotice.findMany({
        where:
          lookupMode === "class_roll"
            ? {
                currentClass: { in: candidateClasses },
                rollNumber,
              }
            : {
                referenceId,
              },
        orderBy: { deletedAt: "desc" },
        take: 10,
      });

      const deletedMatch = deletedCandidates.find(
        (d) =>
          normalizeDob(d.dateOfBirth) === dateOfBirth &&
          isStrictMotherNameMatch(d.motherName, motherName)
      );

      if (deletedMatch) {
        return privateJson(
          {
            deletedNotice: deletedMatch,
            error: `Your Student ID (${deletedMatch.referenceId}) was deleted by ${deletedMatch.deletedBy}. Reason: "${deletedMatch.reason}". Please fill the Student Form again with correct details.`,
          },
          { status: 410 }
        );
      }

      // Generic security-safe error (never leaks which individual secret field matched)
      return privateJson(
        {
          error:
            lookupMode === "class_roll"
              ? "Details did not match our school record. Please enter your exact Class, Roll No., Date of Birth, and Mother's Full Name as registered."
              : "Details did not match our school record. Please enter your exact Student ID, Date of Birth, and Mother's Full Name as registered.",
        },
        { status: 401 }
      );
    }

    // Block re-login if Admin has permanently revoked & archived this graduated 12th Batch ID
    if (student.portalAccessRevoked) {
      return privateJson(
        {
          graduatedNotice: {
            studentName: student.studentName,
            batch: student.graduatedBatch || student.academicYear,
            stream: student.graduatedStream || "Class 12th",
            originalId: student.alumniOriginalId || student.referenceId,
          },
          error: `Congratulations, ${student.studentName}! Your EMPHSS Batch ${student.graduatedBatch || student.academicYear} Class 12th Student ID has been archived after graduation. Please contact the School Record Office for TC, Character Certificate, or official records.`,
        },
        { status: 403 }
      );
    }

    await resetRateLimit(rateKey);
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" }, select: { currentSession: true, feeCardOpen: true }
    });

    const token = await signStudentToken({
      studentId: student.id,
      referenceId: student.referenceId,
    });

    const safeStudent =
      student.status === "Pending" ? { ...student, photoData: null } : student;

    const response = privateJson({
      student: safeStudent, settings,
      studentToken: token,
    });
    const cookieExpires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365);
    response.cookies.set(STUDENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      expires: cookieExpires,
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
    expires: new Date(0),
  });
  return response;
}
