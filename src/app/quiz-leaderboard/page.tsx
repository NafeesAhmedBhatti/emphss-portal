import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo";
import { ArrowLeft, Award, Crown, Medal, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ensureCurrentQuizWeek } from "@/lib/quiz-weekly";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = createPageMetadata({
  path: "/quiz-leaderboard",
  title: "Weekly Quiz Leaderboard",
  description:
    "EMPHSS Bawli weekly student quiz standings and champions.",
  noindex: true,
});

export default async function QuizLeaderboardPage() {
  const { lastWeekWinners } = await ensureCurrentQuizWeek();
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
          href="/student?tab=quiz"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2942] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Student Corner — Daily Quiz
        </Link>

        {/* Simple, Clean Quiz Leaderboard Header */}
        <div className="mt-3 flex flex-col items-center rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#091D31] via-[#0F2942] to-[#15385A] px-5 py-5 text-center text-white shadow-md sm:px-8 sm:py-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white p-1.5 shadow-sm ring-2 ring-amber-400 sm:h-14 sm:w-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-v3.png?v=5"
              alt="EMPHSS Bawli Crest"
              className="h-full w-full object-contain"
            />
          </div>

          <h1 className="font-heading mt-2.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            EMPHSS Quiz Leaderboard
          </h1>
          <p className="mt-1 text-[11px] font-semibold text-amber-200/90">
            Weekly Competition • Resets Fresh Every Sunday
          </p>

          <Link
            href="/student?tab=quiz"
            className="mt-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-4 text-xs font-extrabold text-[#0F2942] shadow-sm transition-all hover:from-amber-300 hover:to-amber-200"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Play Quiz →</span>
          </Link>
        </div>

        {/* Last Week's Champions Card (Replaced Automatically Every Sunday) */}
        {lastWeekWinners.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-3xl border border-amber-300/80 bg-gradient-to-br from-amber-50/90 via-white to-white shadow-xs">
            <div className="flex items-center justify-between border-b border-amber-200/70 bg-amber-100/70 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F2942]">
                <Crown className="h-4 w-4 text-amber-600" />
                <span>Last Week&apos;s Quiz Champions</span>
              </div>
              <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                Top {lastWeekWinners.length}
              </span>
            </div>
            <ul className="divide-y divide-amber-100">
              {lastWeekWinners.map((w) => (
                <li
                  key={`${w.rank}-${w.referenceId}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        w.rank === 1
                          ? "bg-amber-400 text-[#0F2942]"
                          : w.rank === 2
                          ? "bg-slate-200 text-slate-800"
                          : "bg-orange-200 text-orange-950"
                      }`}
                    >
                      #{w.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {w.studentName}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Class {w.currentClass}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#0F2942] px-2.5 py-1 text-xs font-extrabold text-amber-300">
                    {w.points} pts
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Clean 1-Line-Per-Student Ranked Standings List */}
        <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
            <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
              This Week&apos;s Standings
            </span>
            <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
              Points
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
                const displayName = (row.studentName || "Student").trim();

                return (
                  <div
                    key={row.studentId}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors sm:px-5 sm:py-3.5 ${
                      isFirst
                        ? "bg-gradient-to-r from-amber-50/90 via-amber-50/30 to-white"
                        : isSecond
                        ? "bg-slate-50/60"
                        : isThird
                        ? "bg-orange-50/40"
                        : "bg-white hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                      {/* Rank Badge */}
                      {isFirst ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-2xs sm:h-9 sm:w-9">
                          <Crown className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                        </span>
                      ) : isSecond ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-[#0F2942] sm:h-9 sm:w-9">
                          <Medal className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                        </span>
                      ) : isThird ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white sm:h-9 sm:w-9">
                          <Medal className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-extrabold text-[#0F2942] sm:h-9 sm:w-9">
                          #{rank}
                        </span>
                      )}

                      {/* Main Name on Top Line + Class on Clean Second Line (Never Squished!) */}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold leading-tight text-[#0F2942] sm:text-sm">
                          <span className="mr-1.5 text-amber-700">#{rank}</span>
                          {displayName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">
                          Class {row.currentClass}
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
