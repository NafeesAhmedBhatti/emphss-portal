import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const [stuSession, topPlayers] = await Promise.all([
    getStudentSession(),
    prisma.quizScore.findMany({
      where: { points: { gt: 0 } },
      orderBy: [{ points: "desc" }, { correctCount: "desc" }, { updatedAt: "asc" }],
      take: 15,
      select: {
        studentId: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
        correctCount: true,
        attemptedCount: true,
        points: true,
      },
    }),
  ]);

  let myScore = null;
  let studentProfile: {
    studentName: string;
    currentClass: string;
    referenceId: string;
  } | null = null;

  if (stuSession?.studentId) {
    const [scoreRow, stuRow] = await Promise.all([
      prisma.quizScore.findUnique({
        where: { studentId: stuSession.studentId },
        select: {
          studentId: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
          correctCount: true,
          attemptedCount: true,
          points: true,
        },
      }),
      prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: {
          studentName: true,
          currentClass: true,
          referenceId: true,
        },
      }),
    ]);
    myScore = scoreRow;
    studentProfile = stuRow;
  }

  return NextResponse.json({
    leaderboard: topPlayers,
    myScore,
    studentProfile,
    isLoggedInStudent: Boolean(studentProfile),
  });
}

export async function POST(request: Request) {
  const stuSession = await getStudentSession();
  if (!stuSession?.studentId) {
    return NextResponse.json({ saved: false, reason: "guest" });
  }

  const body = await request.json().catch(() => ({}));
  const isCorrect = Boolean(body.isCorrect);

  const student = await prisma.student.findUnique({
    where: { id: stuSession.studentId },
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      currentClass: true,
    },
  });

  if (!student) {
    return NextResponse.json({ saved: false, reason: "not_found" });
  }

  const pointsDelta = isCorrect ? 10 : 0;

  const updated = await prisma.quizScore.upsert({
    where: { studentId: student.id },
    create: {
      studentId: student.id,
      referenceId: student.referenceId,
      studentName: student.studentName,
      currentClass: student.currentClass,
      correctCount: isCorrect ? 1 : 0,
      attemptedCount: 1,
      points: pointsDelta,
    },
    update: {
      studentName: student.studentName,
      currentClass: student.currentClass,
      correctCount: { increment: isCorrect ? 1 : 0 },
      attemptedCount: { increment: 1 },
      points: { increment: pointsDelta },
    },
    select: {
      studentId: true,
      referenceId: true,
      studentName: true,
      currentClass: true,
      correctCount: true,
      attemptedCount: true,
      points: true,
    },
  });

  return NextResponse.json({ saved: true, myScore: updated });
}
