"use client";

import { useEffect, useRef, useState } from "react";
import {
  Crown,
  GraduationCap,
  Loader2,
  Medal,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import type {
  ClassToppersGroup,
  TopperEntry,
} from "@/app/api/hall-of-fame/route";
import { getCurrentAcademicSession } from "@/lib/constants";
import { formatBoardPercentage } from "@/lib/jkbose-grading";
import { HallOfFameVotingArena } from "@/components/HallOfFameVotingArena";
import { BoardResultsShowcase } from "@/components/BoardResultsShowcase";
import { HallOfFameCelebration } from "@/components/HallOfFameCelebration";
import { HallOfFameWishesWall } from "@/components/HallOfFameWishesWall";

function formatPublicHallClass(rawClass: string): string {
  return String(rawClass || "")
    .replace(/\s*\((?:Medical|Non-Medical|Arts|Combined|Commerce)[^)]*\)/gi, "")
    .trim();
}

function getSchoolTopperStyle(rank: 1 | 2 | 3) {
  if (rank === 1) {
    return {
      badge: "🥇 1st Position",
      conicAura:
        "bg-[conic-gradient(from_0deg,#f59e0b_0deg,#fde047_90deg,#fbbf24_180deg,#d97706_270deg,#f59e0b_360deg)]",
      cardBg: "bg-gradient-to-br from-amber-50/90 via-white to-amber-50/50",
      pill: "bg-gradient-to-r from-amber-400 to-amber-500 text-[#0F2942]",
      photoBorder: "border-amber-400",
    };
  }
  if (rank === 2) {
    return {
      badge: "🥈 2nd Position",
      conicAura:
        "bg-[conic-gradient(from_90deg,#0F2942_0deg,#38bdf8_120deg,#94a3b8_240deg,#0F2942_360deg)]",
      cardBg: "bg-gradient-to-br from-slate-50/95 via-white to-sky-50/40",
      pill: "bg-[#0F2942] text-amber-300",
      photoBorder: "border-[#0F2942]",
    };
  }
  return {
    badge: "🥉 3rd Position",
    conicAura:
      "bg-[conic-gradient(from_180deg,#d97706_0deg,#fb923c_120deg,#fbbf24_240deg,#d97706_360deg)]",
    cardBg: "bg-gradient-to-br from-orange-50/60 via-white to-amber-50/35",
    pill: "bg-amber-100 text-amber-950 border border-amber-300",
    photoBorder: "border-amber-500",
  };
}

function getClassTopperStyle(rank: 1 | 2 | 3) {
  if (rank === 1) {
    return {
      badge: "🥇 1st Position",
      cardBorder:
        "border-amber-300 bg-gradient-to-br from-amber-50/75 via-white to-amber-50/35",
      topStrip: "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500",
      pill: "bg-gradient-to-r from-amber-400 to-amber-500 text-[#0F2942]",
      photoBorder: "border-amber-400",
    };
  }
  if (rank === 2) {
    return {
      badge: "🥈 2nd Position",
      cardBorder:
        "border-slate-300 bg-gradient-to-br from-slate-50/90 via-white to-sky-50/35",
      topStrip: "bg-gradient-to-r from-[#0F2942] via-slate-500 to-[#163B5E]",
      pill: "bg-[#0F2942] text-amber-300",
      photoBorder: "border-[#0F2942]",
    };
  }
  return {
    badge: "🥉 3rd Position",
    cardBorder:
      "border-amber-200/90 bg-gradient-to-br from-orange-50/50 via-white to-amber-50/30",
    topStrip: "bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500",
    pill: "bg-amber-100 text-amber-950 border border-amber-300",
    photoBorder: "border-amber-500",
  };
}

export function HallOfFameClient() {
  const [session, setSession] = useState(() => getCurrentAcademicSession());
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [annualPublished, setAnnualPublished] = useState(false);
  const [hasBoardResults, setHasBoardResults] = useState<boolean | null>(null);
  const [hasCrownedSoty, setHasCrownedSoty] = useState(false);
  const [overallToppers, setOverallToppers] = useState<TopperEntry[]>([]);
  const [classGroups, setClassGroups] = useState<ClassToppersGroup[]>([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("All");
  const [celebrationKey, setCelebrationKey] = useState(0);
  const hasAutoCelebratedRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function loadHallOfFame() {
      setLoading(true);
      try {
        const isDemo =
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("demo") === "1";
        const qs = new URLSearchParams();
        if (selectedSession) qs.set("session", selectedSession);
        if (isDemo) qs.set("demo", "1");
        const queryStr = qs.toString() ? `?${qs.toString()}` : "";
        const res = await fetch(`/api/hall-of-fame${queryStr}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        const resolvedSess = data.session || getCurrentAcademicSession();
        setSession(resolvedSess);
        if (
          Array.isArray(data.availableSessions) &&
          data.availableSessions.length > 0
        ) {
          setAvailableSessions(data.availableSessions);
        } else {
          setAvailableSessions([resolvedSess]);
        }
        setAnnualPublished(Boolean(data.isPublished));
        setOverallToppers(
          Array.isArray(data.overallSchoolToppers)
            ? data.overallSchoolToppers
            : []
        );
        setClassGroups(
          Array.isArray(data.classGroups) ? data.classGroups : []
        );
      } catch {
        // ignore network errors
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHallOfFame();
    return () => {
      active = false;
    };
  }, [selectedSession]);

  const visibleClassGroups =
    selectedClassFilter === "All"
      ? classGroups
      : classGroups.filter((g) => g.className === selectedClassFilter);

  const hasAnnualToppers = annualPublished && overallToppers.length > 0;
  const hasAnyCelebration =
    Boolean(hasBoardResults) || hasAnnualToppers || hasCrownedSoty;
  const nothingPublishedYet =
    !loading && hasBoardResults === false && !hasAnnualToppers && !hasCrownedSoty;

  // Automatically shower flower petals & gold confetti once when published results or crowned winners load!
  useEffect(() => {
    if (hasAnyCelebration && !hasAutoCelebratedRef.current) {
      hasAutoCelebratedRef.current = true;
      setCelebrationKey((k) => k + 1);
    }
  }, [hasAnyCelebration]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      {/* Celebratory Flower Petals & Gold Confetti Burst (pointer-events-none, auto-cleans up) */}
      <HallOfFameCelebration triggerKey={celebrationKey} />

      {/* Clean Royal Hall of Fame Header (Zero U3/T2 or Marks Card clutter!) */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-400/85 bg-gradient-to-br from-[#061525] via-[#0F2942] to-[#173E63] p-4 text-white shadow-lg sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full drop-shadow-md sm:h-15 sm:w-15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                <Trophy className="h-3 w-3 shrink-0 text-amber-400" />
                <span>EMPHSS Bawli • Hall of Fame</span>
              </div>
              <h1 className="font-heading mt-1 text-lg leading-tight font-extrabold tracking-tight text-white sm:text-2xl lg:text-3xl">
                School Toppers &amp; Achievers
              </h1>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-200 sm:text-xs">
                Session {session} • Academic Excellence
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasAnyCelebration && (
              <button
                type="button"
                onClick={() => setCelebrationKey((k) => k + 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/50 bg-amber-400/20 px-3 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400 hover:text-[#0F2942]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Celebrate</span>
              </button>
            )}

            {availableSessions.length > 1 && (
              <select
                aria-label="Select Hall of Fame Session"
                value={selectedSession || session}
                onChange={(e) => {
                  setSelectedSession(e.target.value);
                  setSelectedClassFilter("All");
                }}
                className="h-9 rounded-xl border border-amber-300/50 bg-[#0B2034] px-3 text-xs font-extrabold text-amber-200 outline-none focus:border-amber-300"
              >
                {availableSessions.map((s) => (
                  <option key={s} value={s} className="bg-[#0F2942] text-white">
                    Session {s}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Student of the Year Live Voting Arena / Crowned Winners (shown only when active/published) */}
      <HallOfFameVotingArena onHasCrownedChange={setHasCrownedSoty} />

      {/* VIP JKBOSE Board Results Showcase (10th, 11th & 12th — ONLY published classes appear!) */}
      <BoardResultsShowcase onHasDataChange={setHasBoardResults} />

      {/* Annual Combined Overall Toppers (Nursery–Class 9th) — Shown ONLY when Admin clicks Publish! */}
      {loading && hasBoardResults === null ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-12 text-xs font-semibold text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading Hall of Fame...
        </div>
      ) : nothingPublishedYet ? (
        <div className="rounded-3xl border border-dashed border-amber-300 bg-white p-7 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-300">
            <Trophy className="h-6 w-6" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[10.5px] font-extrabold text-amber-900 uppercase">
            Session {session} • Official Merit Board
          </span>
          <h2 className="font-heading mt-2 text-base font-extrabold text-[#0F2942] sm:text-xl">
            Annual &amp; Board Toppers Will Shine Here Soon
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
            Once JKBOSE Board Results (10th, 11th &amp; 12th) or the Annual Final
            School Result is published by EMPHSS Administration, our Top Position
            Holders and Distinction Achievers will appear here automatically.
          </p>
        </div>
      ) : hasAnnualToppers ? (
        <>
          {/* SECTION 1: WHOLE SCHOOL ANNUAL TOP 3 CHAMPIONS (Nursery–9th Combined Overall Result) */}
          <section className="space-y-3">
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-[#0F2942] shadow-2xs">
                    <Crown className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading truncate text-sm font-extrabold text-white sm:text-base">
                      Whole School Top 3
                    </h2>
                    <p className="truncate text-[10.5px] text-amber-200">
                      Annual Merit • Session {session} ({classGroups.length}{" "}
                      Classes)
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                  Top 3
                </span>
              </div>

              <div className="grid gap-3 p-3.5 sm:gap-4 sm:p-4 md:grid-cols-3">
                {overallToppers.map((stu) => {
                  const st = getSchoolTopperStyle(stu.rank);
                  return (
                    <div
                      key={`${stu.studentId}-overall`}
                      className="relative overflow-hidden rounded-2xl p-[2px] shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                    >
                      <div
                        aria-hidden="true"
                        className={`emphss-ring-spin-slow pointer-events-none absolute -inset-[130%] ${st.conicAura} opacity-95`}
                      />

                      <div
                        className={`relative overflow-hidden rounded-[14px] ${st.cardBg} p-3.5`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${st.pill}`}
                          >
                            {st.badge}
                          </span>
                          <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                            Class {formatPublicHallClass(stu.currentClass)}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center gap-3">
                          <div
                            className={`h-13 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${st.photoBorder}`}
                          >
                            {stu.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                loading="lazy"
                                decoding="async"
                                fetchPriority="low"
                                src={stu.photoData}
                                alt={stu.studentName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <User className="h-5 w-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                              {stu.studentName}
                            </h3>
                            <p className="truncate text-[11px] font-medium text-slate-600">
                              C/O <strong>{stu.fatherName}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-slate-200/80 pt-2.5 text-center">
                          <div className="rounded-xl border border-slate-200/80 bg-white px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-slate-400 uppercase">
                              Marks
                            </p>
                            <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                              {stu.totalObtained}/{stu.totalMax}
                            </p>
                          </div>
                          <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-amber-800 uppercase">
                              Percent
                            </p>
                            <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                              {formatBoardPercentage(stu.percentage)}
                            </p>
                          </div>
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-emerald-800 uppercase">
                              Standing
                            </p>
                            <p className="font-heading truncate text-xs font-extrabold text-emerald-800">
                              {stu.division}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 2: CLASS-WISE TOP 3 (Nursery–Class 9th) */}
          <section className="space-y-3.5 pt-1">
            <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:p-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold tracking-wider text-amber-700 uppercase">
                  <GraduationCap className="h-3.5 w-3.5 text-amber-600" />
                  Class-By-Class Annual Merit
                </span>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-xl">
                  Class-Wise Top 3
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedClassFilter("All")}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                    selectedClassFilter === "All"
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  All ({classGroups.length})
                </button>
                {classGroups.map((g) => (
                  <button
                    key={g.className}
                    type="button"
                    onClick={() => setSelectedClassFilter(g.className)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                      selectedClassFilter === g.className
                        ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                        : "border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                    }`}
                  >
                    {g.className}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {visibleClassGroups.map((group) => (
                <div
                  key={group.className}
                  className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-[#0F2942] shadow-2xs">
                        <Medal className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading truncate text-sm font-extrabold text-white sm:text-base">
                          Class {formatPublicHallClass(group.className)} — Top 3
                        </h3>
                        <p className="truncate text-[10.5px] text-amber-200">
                          Annual Result • Max Marks: {group.totalMax}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                      Top {group.toppers.length}
                    </span>
                  </div>

                  {group.toppers.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500">
                      No qualified students recorded for Class {group.className} yet.
                    </div>
                  ) : (
                    <div className="grid gap-3 p-3.5 sm:gap-4 sm:p-4 md:grid-cols-3">
                      {group.toppers.map((stu) => {
                        const cs = getClassTopperStyle(stu.rank);
                        return (
                          <div
                            key={`${group.className}-${stu.studentId}`}
                            className={`relative overflow-hidden rounded-2xl border p-3.5 shadow-xs transition-colors ${cs.cardBorder}`}
                          >
                            <div
                              className={`absolute top-0 right-0 left-0 h-1 ${cs.topStrip}`}
                            />

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${cs.pill}`}
                              >
                                {cs.badge}
                              </span>
                              <span className="rounded-md bg-[#0F2942]/8 px-2 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                                {stu.division}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-3">
                              <div
                                className={`h-13 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${cs.photoBorder}`}
                              >
                                {stu.photoData ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    loading="lazy"
                                    decoding="async"
                                    fetchPriority="low"
                                    src={stu.photoData}
                                    alt={stu.studentName}
                                    className="h-full w-full object-cover object-top"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                                    <User className="h-5 w-5" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                                  {stu.studentName}
                                </h4>
                                <p className="truncate text-[11px] font-medium text-slate-600">
                                  C/O <strong>{stu.fatherName}</strong>
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-slate-200/80 pt-2.5 text-center">
                              <div className="rounded-xl border border-slate-200/80 bg-white px-2 py-1 shadow-2xs">
                                <p className="text-[8.5px] font-extrabold text-slate-400 uppercase">
                                  Marks
                                </p>
                                <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                                  {stu.totalObtained}/{stu.totalMax}
                                </p>
                              </div>
                              <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-2 py-1 shadow-2xs">
                                <p className="text-[8.5px] font-extrabold text-amber-800 uppercase">
                                  Percent
                                </p>
                                <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                                  {formatBoardPercentage(stu.percentage)}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {/* Public Result Wishes & Community Feedback Wall (shown whenever results or winners are live) */}
      {hasAnyCelebration && (
        <HallOfFameWishesWall
          session={session}
          onCelebrate={() => setCelebrationKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
