import { prisma } from "@/lib/prisma";

export interface WeeklyQuizWinner {
  rank: number;
  studentName: string;
  currentClass: string;
  referenceId: string;
  points: number;
  correctCount: number;
}

/**
 * Computes the current quiz week key in IST (Asia/Kolkata), where every new week
 * starts on Sunday 00:00 IST. Returns the Sunday date as "YYYY-MM-DD".
 */
export function getCurrentIstSundayKey(now = new Date()): string {
  // Shift UTC by +5:30 to read IST calendar date cleanly without locale quirks
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const dayOfWeek = ist.getUTCDay(); // 0 = Sunday, 1 = Monday ... 6 = Saturday
  const sundayMs = istMs - dayOfWeek * 24 * 60 * 60 * 1000;
  const sun = new Date(sundayMs);
  const y = sun.getUTCFullYear();
  const m = String(sun.getUTCMonth() + 1).padStart(2, "0");
  const d = String(sun.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseWinners(raw: string | null | undefined): WeeklyQuizWinner[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Self-healing weekly reset check:
 * - On the first run, initializes `quizWeekKey` to the current Sunday key without wiping scores.
 * - Whenever a new Sunday arrives (`savedKey !== currentKey`), atomically:
 *   1. Captures Top 3 winners from `QuizScore` (`points > 0`),
 *   2. Replaces `lastWeekQuizWinners` with those Top 3 (old week is discarded — no history bloat!),
 *   3. Resets all `QuizScore` rows to 0 (deletes them for a clean new week),
 *   4. Updates `quizWeekKey` to the new Sunday key.
 */
export async function ensureCurrentQuizWeek(): Promise<{
  weekKey: string;
  lastWeekWinners: WeeklyQuizWinner[];
}> {
  const currentKey = getCurrentIstSundayKey();
  const settings = await prisma.schoolSettings
    .findUnique({
      where: { id: "main" },
      select: { quizWeekKey: true, lastWeekQuizWinners: true },
    })
    .catch(() => null);

  if (!settings) {
    return { weekKey: currentKey, lastWeekWinners: [] };
  }

  // First-time initialization: record current week without wiping active scores
  if (!settings.quizWeekKey) {
    await prisma.schoolSettings
      .update({
        where: { id: "main" },
        data: { quizWeekKey: currentKey },
      })
      .catch(() => {});
    return {
      weekKey: currentKey,
      lastWeekWinners: parseWinners(settings.lastWeekQuizWinners),
    };
  }

  // Still in the same week — fast path (zero writes!)
  if (settings.quizWeekKey === currentKey) {
    return {
      weekKey: currentKey,
      lastWeekWinners: parseWinners(settings.lastWeekQuizWinners),
    };
  }

  // New Sunday has arrived! Archive Top 3 & reset active leaderboard cleanly
  const top3 = await prisma.quizScore.findMany({
    where: { points: { gt: 0 } },
    orderBy: [{ points: "desc" }, { correctCount: "desc" }, { updatedAt: "asc" }],
    take: 3,
    select: {
      studentName: true,
      currentClass: true,
      referenceId: true,
      points: true,
      correctCount: true,
    },
  });

  const winners: WeeklyQuizWinner[] = top3.map((row, idx) => ({
    rank: idx + 1,
    studentName: row.studentName,
    currentClass: row.currentClass,
    referenceId: row.referenceId,
    points: row.points,
    correctCount: row.correctCount,
  }));

  await prisma.$transaction([
    prisma.schoolSettings.update({
      where: { id: "main" },
      data: {
        quizWeekKey: currentKey,
        lastWeekQuizWinners: JSON.stringify(winners),
      },
    }),
    prisma.quizScore.deleteMany({}),
  ]);

  return {
    weekKey: currentKey,
    lastWeekWinners: winners,
  };
}
