import Link from "next/link";
import { ArrowLeft, Award, CreditCard, Crown, Medal, Sparkles, Trophy } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export default async function QuizLeaderboardPage() {
  const leaders = await prisma.quizScore.findMany({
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

  const topThree = leaders.slice(0, 3);
  const rest = leaders.slice(3);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Link
          href="/#daily-learning"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2942] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Daily Learning Corner
        </Link>

        {/* Royal Championship Hero Card */}
        <div className="mt-3 overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#0F2942] via-[#15385A] to-[#0B2034] p-5 text-white shadow-lg sm:p-7">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5 sm:items-center">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-[#0F2942] shadow-md sm:h-14 sm:w-14">
                <Trophy className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-amber-300 uppercase">
                  <Crown className="h-3 w-3" />
                  Official School Quiz Standings
                </span>
                <h1 className="font-heading mt-1 text-xl font-extrabold sm:text-2xl">
                  EMPHSS Quiz Champions Board
                </h1>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                  Earn <strong className="text-amber-300">+10 points</strong> for every right GK or Urdu quiz answer. Only verified EMPHSS students appear here!
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:shrink-0">
              <Link
                href="/#daily-learning"
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#0F2942] shadow-sm transition-colors hover:bg-amber-300 sm:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                Play Daily Quiz Now
              </Link>
            </div>
          </div>
        </div>

        {/* Top 3 Champions Podium */}
        {topThree.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {topThree.map((row, idx) => (
              <div
                key={row.studentId}
                className={`relative overflow-hidden rounded-3xl border p-5 text-center shadow-xs ${
                  idx === 0
                    ? "border-amber-300 bg-gradient-to-b from-amber-50 via-white to-white ring-2 ring-amber-200"
                    : idx === 1
                      ? "border-slate-300 bg-gradient-to-b from-slate-50 to-white"
                      : "border-orange-200 bg-gradient-to-b from-orange-50/70 to-white"
                }`}
              >
                <div
                  className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-extrabold shadow-xs ${
                    idx === 0
                      ? "bg-amber-400 text-[#0F2942]"
                      : idx === 1
                        ? "bg-slate-300 text-[#0F2942]"
                        : "bg-amber-700 text-white"
                  }`}
                >
                  {idx === 0 ? <Crown className="h-6 w-6" /> : <Medal className="h-6 w-6" />}
                </div>
                <p
                  className={`mt-2.5 text-[11px] font-extrabold tracking-wider uppercase ${
                    idx === 0 ? "text-amber-700" : "text-slate-500"
                  }`}
                >
                  {idx === 0 ? "Rank #1 • School Champion" : `Rank #${idx + 1}`}
                </p>
                <h2 className="font-heading mt-1 truncate text-base font-extrabold text-[#0F2942] sm:text-lg">
                  {row.studentName}
                </h2>
                <p className="text-xs font-semibold text-slate-500">
                  Class {row.currentClass}
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-1.5 text-xs font-extrabold text-amber-300 shadow-2xs">
                  <span>{row.points} pts</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-white">{row.correctCount} right</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Remaining Ranked Students or Exciting Empty State */}
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          {leaders.length === 0 ? (
            <div className="py-8 text-center sm:py-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Award className="h-8 w-8" />
              </div>
              <h2 className="font-heading mt-3 text-base font-extrabold text-[#0F2942] sm:text-lg">
                The #1 Champion Spot Is Wide Open!
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                1. Open <strong>My ID Card</strong> once on your phone so the portal recognizes you.<br />
                2. Play the <strong>GK &amp; Urdu Quiz</strong> on the homepage (+10 pts per right answer)!
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <Link
                  href="/student"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 text-xs font-extrabold text-white shadow-xs hover:bg-[#163B5E]"
                >
                  <CreditCard className="h-4 w-4 text-amber-400" />
                  Step 1: Open My ID Card
                </Link>
                <Link
                  href="/#daily-learning"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-5 text-xs font-extrabold text-[#0F2942] hover:bg-amber-100"
                >
                  <Trophy className="h-4 w-4 text-amber-600" />
                  Step 2: Play Quiz Now
                </Link>
              </div>
            </div>
          ) : rest.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 py-2 text-center sm:flex-row sm:text-left">
              <p className="text-xs font-semibold text-slate-600">
                Want to see your name on the EMPHSS Champions Board? Open your ID Card once and play today&apos;s quiz!
              </p>
              <Link
                href="/student"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
              >
                <CreditCard className="h-3.5 w-3.5 text-amber-600" />
                Connect My ID Card
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rest.map((row, idx) => (
                <div
                  key={row.studentId}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-extrabold text-[#0F2942]">
                      #{idx + 4}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#0F2942]">
                        {row.studentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Class {row.currentClass} • {row.correctCount} right answers
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300">
                    {row.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
