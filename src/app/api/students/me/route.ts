import { prisma } from "@/lib/prisma";
import {
  getStudentCredential,
  signStudentToken,
  STUDENT_COOKIE_NAME,
} from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { LOCAL_DEMO_STUDENT } from "@/lib/local-demo";

export async function GET() {
  const stuSession = await getStudentCredential();
  if (!stuSession) {
    return privateJson({ student: null, corrections: [] });
  }

  if (
    process.env.NODE_ENV !== "production" &&
    (stuSession.studentId === LOCAL_DEMO_STUDENT.id ||
      stuSession.referenceId === LOCAL_DEMO_STUDENT.referenceId)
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
      where: { id: stuSession.studentId },
    }),
    prisma.correctionRequest.findMany({
      where: { studentId: stuSession.studentId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, feeCardOpen: true, calendarParentDatesOpen: true },
    }),
  ]);

  if (!student) {
    // Check if this student's ID was deleted with a reason so we can clearly inform them on their device
    const deletedNotice = await prisma.deletedStudentNotice.findFirst({
      where: {
        studentId: stuSession.studentId,
      },
      orderBy: { deletedAt: "desc" },
    });
    return privateJson({
      student: null,
      corrections: [],
      deletedNotice: deletedNotice || null,
    });
  }

  // Permanently auto-logout graduated Class 12th students once Admin revokes their Batch IDs!
  if (student.portalAccessRevoked) {
    const response = privateJson({
      student: null,
      corrections: [],
      graduatedNotice: {
        studentName: student.studentName,
        batch: student.graduatedBatch || student.academicYear,
        stream: student.graduatedStream || "Class 12th",
        originalId: student.alumniOriginalId || student.referenceId,
      },
    });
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

  // Only Active / Passed Out students may receive official ID card photo data
  const safeStudent =
    student.status === "Pending" ? { ...student, photoData: null } : student;

  const refreshedToken = await signStudentToken({
    studentId: student.id,
    referenceId: student.referenceId,
  });

  const response = privateJson({
    student: safeStudent, settings,
    studentToken: refreshedToken,
    corrections,
  });

  // Always refresh the 365-day cookie with BOTH Max-Age and Expires so iPhone Safari & iOS PWA stay permanently signed in
  response.cookies.set(STUDENT_COOKIE_NAME, refreshedToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    expires: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
  });

  return response;
}
