import Link from "next/link";
import { ArrowLeft, Award, Crown, Medal, Sparkles, Trophy } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { QuizLeaderboardStatusBanner } from "@/components/QuizLeaderboardStatusBanner";

export const dynamic = "force-dynamic";

export default async function QuizLeaderboardPage() {
  const leaders = await prisma.quizScore.findMany({
    where: { points: { gt: 0 } },
    orderBy: [
      { points: "desc" },
      { correctCount: "desc" },
      { updatedAt: "asc" },
    ],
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

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
        <Link
          href="/#daily-learning"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2942] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Daily Learning Corner
        </Link>

        {/* Symmetrical Royal Mobile-First Hero Section */}
        <div className="relative mt-3 overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-b from-[#091D31] via-[#0F2942] to-[#15385A] px-5 py-6 text-center text-white shadow-lg sm:px-8 sm:py-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-amber-400/15 blur-3xl"
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Official EMPHSS Crest Medallion Centered Cleanly */}
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white p-1.5 shadow-md ring-2 ring-amber-400 sm:h-16 sm:w-16">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Crest"
                className="h-full w-full object-contain"
              />
            </div>

            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase">
              <Crown className="h-3 w-3 text-amber-300" />
              Official School Quiz Standings
            </span>

            <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-3xl">
              EMPHSS Quiz Champions
            </h1>

            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
              Answer GK &amp; Urdu quizzes correctly to earn{" "}
              <strong className="text-amber-300">+10 points</strong> and climb
              the official school leaderboard.
            </p>

            {/* Clean Symmetric Stat Pills + Action CTA */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-slate-100">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {leaders.length} Active{" "}
                  {leaders.length === 1 ? "Champion" : "Champions"}
                </span>
              </span>
              <Link
                href="/#daily-learning"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-4 text-xs font-extrabold text-[#0F2942] shadow-sm transition-all hover:from-amber-300 hover:to-amber-200"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Play Quiz Now →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Smart Student Identity Bar (Hides "Connect My ID Card" automatically if student is already logged in!) */}
        <QuizLeaderboardStatusBanner />

        {/* Clean 1-Line-Per-Student Ranked Standings List (Scales cleanly from 1 student to 50 students!) */}
        <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
            <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
              Rank &amp; Student
            </span>
            <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
              Total Points
            </span>
          </div>

          {leaders.length === 0 ? (
            <div className="px-4 py-10 text-center sm:px-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Award className="h-6 w-6" />
              </div>
              <h2 className="font-heading mt-3 text-base font-extrabold text-[#0F2942]">
                Rank #1 Spot Is Ready to Be Claimed!
              </h2>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Answer any GK or Urdu question correctly on the homepage to
                become the first student on the board!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {leaders.map((row, idx) => {
                const rank = idx + 1;
                const isFirst = rank === 1;
                const isSecond = rank === 2;
                const isThird = rank === 3;

                return (
                  <div
                    key={row.studentId}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors sm:px-5 ${
                      isFirst
                        ? "bg-gradient-to-r from-amber-50/90 via-amber-50/30 to-white"
                        : isSecond
                        ? "bg-slate-50/60"
                        : isThird
                        ? "bg-orange-50/40"
                        : "bg-white hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {/* Rank Badge */}
                      {isFirst ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-2xs">
                          <Crown className="h-4.5 w-4.5" />
                        </span>
                      ) : isSecond ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-[#0F2942]">
                          <Medal className="h-4.5 w-4.5" />
                        </span>
                      ) : isThird ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white">
                          <Medal className="h-4.5 w-4.5" />
                        </span>
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-extrabold text-[#0F2942]">
                          #{rank}
                        </span>
                      )}

                      {/* Student Name + Class + Accuracy on 1 Clean Compact Block */}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-extrabold text-amber-700">
                            #{rank}
                          </span>
                          <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            {row.studentName}
                          </p>
                        </div>
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          Class {row.currentClass} • {row.correctCount} right{" "}
                          {row.correctCount === 1 ? "answer" : "answers"}
                        </p>
                      </div>
                    </div>

                    {/* Points Pill */}
                    <span
                      className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                        isFirst
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "bg-slate-100 text-[#0F2942]"
                      }`}
                    >
                      {row.points} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
