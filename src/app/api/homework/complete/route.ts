import { prisma } from "@/lib/prisma";
import { getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const stuSession = await getStudentSession();
  if (!stuSession) {
    return privateJson(
      { error: "Please log in with your Student ID first." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const homeworkId =
      typeof body.homeworkId === "string" ? body.homeworkId.trim() : "";

    if (!homeworkId) {
      return privateJson({ error: "Homework ID is required." }, { status: 400 });
    }

    const [student, hw] = await Promise.all([
      prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          rollNumber: true,
          currentClass: true,
          status: true,
        },
      }),
      prisma.homework.findUnique({
        where: { id: homeworkId },
        select: { id: true, className: true },
      }),
    ]);

    if (!student || student.status !== "Active" || !hw) {
      return privateJson({ error: "Homework not found." }, { status: 404 });
    }

    if (hw.className !== student.currentClass) {
      return privateJson(
        { error: "This homework does not belong to your class." },
        { status: 403 }
      );
    }

    const existing = await prisma.homeworkCompletion.findUnique({
      where: {
        homeworkId_studentId: {
          homeworkId: hw.id,
          studentId: student.id,
        },
      },
    });

    if (existing) {
      await prisma.homeworkCompletion.delete({ where: { id: existing.id } });
      return privateJson({ completedByMe: false, completedAt: null });
    }

    const created = await prisma.homeworkCompletion.create({
      data: {
        homeworkId: hw.id,
        studentId: student.id,
        referenceId: student.referenceId,
        studentName: student.studentName,
        rollNumber: student.rollNumber,
      },
    });

    return privateJson({
      completedByMe: true,
      completedAt: created.completedAt.toISOString(),
    });
  } catch (err) {
    console.error("POST /api/homework/complete error:", err);
    return privateJson(
      { error: "Failed to update homework status." },
      { status: 500 }
    );
  }
}
