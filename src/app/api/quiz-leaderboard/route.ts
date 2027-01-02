import { revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensureCurrentQuizWeek } from "@/lib/quiz-weekly";

export const dynamic = "force-dynamic";

const getCachedLeaderboardPublic = unstable_cache(
  async () => {
    const weekly = await ensureCurrentQuizWeek();
    const topPlayers = await prisma.quizScore.findMany({
      where: { points: { gt: 0 } },
      orderBy: [{ points: "desc" }, { correctCount: "desc" }, { updatedAt: "asc" }],
      take: 50,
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
    return { weekly, topPlayers };
  },
  ["quiz-leaderboard-public-v1"],
  { revalidate: 30, tags: ["quiz-leaderboard"] },
);

export async function GET() {
  const [{ weekly, topPlayers }, stuSession] = await Promise.all([
    getCachedLeaderboardPublic(),
    getStudentSession(),
  ]);

  let myScore = null;
  let myRank: number | null = null;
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
    if (scoreRow && scoreRow.points > 0) {
      const idxInTop = topPlayers.findIndex((p) => p.studentId === scoreRow.studentId);
      if (idxInTop >= 0) {
        myRank = idxInTop + 1;
      } else {
        const higherCount = await prisma.quizScore.count({
          where: { points: { gt: scoreRow.points } },
        });
        myRank = higherCount + 1;
      }
    }
  }

  return privateJson({
    leaderboard: topPlayers,
    lastWeekWinners: weekly.lastWeekWinners,
    weekKey: weekly.weekKey,
    myScore,
    myRank,
    studentProfile,
    isLoggedInStudent: Boolean(studentProfile),
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  await ensureCurrentQuizWeek();
  const stuSession = await getStudentSession();
  if (!stuSession?.studentId) {
    return privateJson({ saved: false, reason: "guest" });
  }

  const quizRl = await checkRateLimit(
    `quiz-score:${stuSession.studentId}`,
    25,
    60 * 60_000
  );
  if (!quizRl.allowed) {
    return privateJson(
      { saved: false, reason: "rate_limited", error: "Hourly quiz score limit reached. Keep practicing!" },
      { status: 429 }
    );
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
    return privateJson({ saved: false, reason: "not_found" });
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

  revalidateTag("quiz-leaderboard", { expire: 0 });
  return privateJson({ saved: true, myScore: updated });
}
