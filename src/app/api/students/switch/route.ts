import { prisma } from "@/lib/prisma";
import {
  signStudentToken,
  STUDENT_COOKIE_NAME,
  verifyStudentToken,
} from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { LOCAL_DEMO_STUDENT } from "@/lib/local-demo";

/**
 * POST /api/students/switch
 * Instant 1-tap sibling switcher for parents with multiple children on one phone.
 * Security: ONLY accepts a valid server-signed HS256 student JWT previously issued
 * after full DOB + Mother's Full Name verification on this device, verifies the
 * studentId + referenceId pair still exists and has not been revoked/deleted,
 * and updates the HttpOnly session cookie so every server & client API switches
 * cleanly to the selected sibling.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const rawToken =
      typeof body?.studentToken === "string" ? body.studentToken.trim() : "";

    if (!rawToken || rawToken.length > 4096) {
      return privateJson(
        {
          error: "Saved student login is missing. Please sign in again.",
          expired: true,
        },
        { status: 401 }
      );
    }

    const verified = await verifyStudentToken(rawToken);
    if (!verified) {
      return privateJson(
        {
          error:
            "This saved student session has expired. Please verify once again.",
          expired: true,
        },
        { status: 401 }
      );
    }

    if (
      process.env.NODE_ENV !== "production" &&
      (verified.studentId === LOCAL_DEMO_STUDENT.id ||
        verified.referenceId === LOCAL_DEMO_STUDENT.referenceId)
    ) {
      const refreshedToken = await signStudentToken({
        studentId: LOCAL_DEMO_STUDENT.id,
        referenceId: LOCAL_DEMO_STUDENT.referenceId,
      });
      const response = privateJson({
        student: LOCAL_DEMO_STUDENT,
        studentToken: refreshedToken,
        corrections: [],
      });
      response.cookies.set(STUDENT_COOKIE_NAME, refreshedToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        expires: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
      });
      return response;
    }

    const [student, corrections, settings] = await Promise.all([
      prisma.student.findUnique({
        where: { id: verified.studentId },
      }),
      prisma.correctionRequest.findMany({
        where: { studentId: verified.studentId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: {
          currentSession: true,
          feeCardOpen: true,
          calendarParentDatesOpen: true,
        },
      }),
    ]);

    // Never allow a recycled reference ID to open another student's profile
    if (!student || student.referenceId !== verified.referenceId) {
      const deletedNotice = await prisma.deletedStudentNotice.findFirst({
        where: { studentId: verified.studentId },
        orderBy: { deletedAt: "desc" },
      });
      return privateJson(
        {
          error: deletedNotice
            ? `Student ID (${deletedNotice.referenceId}) was removed by ${deletedNotice.deletedBy}.`
            : "This student record is no longer active.",
          deletedNotice: deletedNotice || null,
          expired: true,
        },
        { status: 410 }
      );
    }

    if (student.portalAccessRevoked) {
      const response = privateJson(
        {
          error: `${student.studentName}'s Class 12th Student ID has been archived after graduation.`,
          graduatedNotice: {
            studentName: student.studentName,
            batch: student.graduatedBatch || student.academicYear,
            stream: student.graduatedStream || "Class 12th",
            originalId: student.alumniOriginalId || student.referenceId,
          },
          expired: true,
        },
        { status: 403 }
      );
      return response;
    }

    const safeStudent =
      student.status === "Pending" ? { ...student, photoData: null } : student;

    const refreshedToken = await signStudentToken({
      studentId: student.id,
      referenceId: student.referenceId,
    });

    const response = privateJson({
      student: safeStudent,
      settings,
      studentToken: refreshedToken,
      corrections,
    });

    const cookieExpires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365);
    response.cookies.set(STUDENT_COOKIE_NAME, refreshedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      expires: cookieExpires,
    });

    return response;
  } catch (err) {
    console.error("POST /api/students/switch error:", err);
    return privateJson(
      { error: "Unable to switch student ID right now. Please try again." },
      { status: 500 }
    );
  }
}
