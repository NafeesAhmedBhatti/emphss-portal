"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Crown,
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
import { CustomSelect, type CustomSelectOption } from "@/components/CustomSelect";

function formatPublicHallClass(rawClass: string): string {
  return String(rawClass || "")
    .replace(
      /\s*\((?:Section\s*[A-Z0-9]+|Medical|Non-Medical|Arts|Combined|Commerce)[^)]*\)/gi,
      ""
    )
    .replace(/\s*[-–]\s*Sec(?:tion)?\s*[A-Z0-9]+$/i, "")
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
  const [selectedClassName, setSelectedClassName] = useState<string>("");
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
        const groups: ClassToppersGroup[] = Array.isArray(data.classGroups)
          ? data.classGroups
          : [];
        setClassGroups(groups);
        if (groups.length > 0) {
          setSelectedClassName((prev) =>
            prev && groups.some((g) => g.className === prev)
              ? prev
              : groups[0].className
          );
        }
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

  const classOptions: CustomSelectOption[] = useMemo(
    () =>
      classGroups.map((g) => {
        const clean = formatPublicHallClass(g.className);
        return {
          value: g.className,
          label: /^(Nursery|LKG|UKG)$/i.test(clean) ? clean : `Class ${clean}`,
          badge: `Top ${g.toppers.length}`,
        };
      }),
    [classGroups]
  );

  const sessionOptions: CustomSelectOption[] = useMemo(
    () =>
      availableSessions.map((s) => ({
        value: s,
        label: `Session ${s}`,
      })),
    [availableSessions]
  );

  const activeClassGroup = useMemo(
    () =>
      classGroups.find((g) => g.className === selectedClassName) ||
      classGroups[0] ||
      null,
    [classGroups, selectedClassName]
  );

  const hasAnnualToppers = annualPublished && overallToppers.length > 0;
  const hasAnyCelebration =
    Boolean(hasBoardResults) || hasAnnualToppers || hasCrownedSoty;
  const nothingPublishedYet =
    !loading &&
    hasBoardResults === false &&
    !hasAnnualToppers &&
    !hasCrownedSoty;

  // Automatically shower flower petals & gold confetti once when published results or crowned winners load!
  useEffect(() => {
    if (hasAnyCelebration && !hasAutoCelebratedRef.current) {
      hasAutoCelebratedRef.current = true;
      setCelebrationKey((k) => k + 1);
    }
  }, [hasAnyCelebration]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Celebratory Flower Petals & Gold Confetti Burst (pointer-events-none, auto-cleans up) */}
      <HallOfFameCelebration triggerKey={celebrationKey} />

      {/* Sleek Compact Royal Hero Header (Single-Row Crest + Title + Celebrate Action on Mobile!) */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/75 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white shadow-md sm:px-6 sm:py-5">
        <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-amber-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full drop-shadow-md sm:h-14 sm:w-14">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex max-w-full items-center gap-1 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                <Trophy className="h-3 w-3 shrink-0 text-amber-400" />
                <span className="truncate">
                  <span className="hidden sm:inline">EMPHSS Bawli • </span>
                  Session {session}
                </span>
              </p>
              <h1 className="font-heading truncate text-lg leading-tight font-black tracking-tight text-white sm:text-2xl">
                Hall of Fame
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {hasAnyCelebration && (
              <button
                type="button"
                onClick={() => setCelebrationKey((k) => k + 1)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-3 text-[11px] font-black text-[#0F2942] shadow-sm transition hover:brightness-105 active:scale-95 sm:h-9 sm:px-3.5 sm:text-xs"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Celebrate</span>
              </button>
            )}
          </div>
        </div>

        {availableSessions.length > 1 && (
          <div className="relative z-10 mt-3 max-w-[200px]">
            <CustomSelect
              value={selectedSession || session}
              onChange={(val) => {
                setSelectedSession(val);
                setSelectedClassName("");
              }}
              options={sessionOptions}
              size="sm"
              ariaLabel="Select Hall of Fame Session"
            />
          </div>
        )}
      </div>

      {/* 1. VIP Student of the Year (Gleaming Royal Ivory & Gold Showcase — Distinct From Navy Cards!) */}
      <HallOfFameVotingArena onHasCrownedChange={setHasCrownedSoty} />

      {/* 2. Unified JKBOSE Board Results Card (10th, 11th & 12th — ONLY published classes appear!) */}
      <BoardResultsShowcase onHasDataChange={setHasBoardResults} />

      {/* 3. Annual School Toppers & Class Toppers Dropdown (Nursery–Class 9th, Admin Publish-Gated) */}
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
            Session {session}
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
          {/* SECTION 3A: SCHOOL TOPPERS (Airy White + Gold-Accented Header — Breaks Visual Monotony!) */}
          <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 bg-gradient-to-r from-[#FFFDF7] via-white to-[#FFF8E7] px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-[#0F2942] shadow-xs">
                  <Crown className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading truncate text-base font-black text-[#0F2942] sm:text-lg">
                    School Toppers
                  </h2>
                  <p className="truncate text-[11px] font-semibold text-slate-500">
                    Annual Result • Session {session}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                Top 3
              </span>
            </div>

            <div className="grid gap-3.5 p-4 sm:gap-4 sm:p-5 md:grid-cols-3">
              {overallToppers.map((stu) => {
                const st = getSchoolTopperStyle(stu.rank);
                const cleanCls = formatPublicHallClass(stu.currentClass);
                return (
                  <div
                    key={`${stu.studentId}-overall`}
                    className="relative overflow-hidden rounded-2xl p-[2px] shadow-sm transition-transform duration-300 hover:-translate-y-0.5"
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
                          {/^(Nursery|LKG|UKG)$/i.test(cleanCls)
                            ? cleanCls
                            : `Class ${cleanCls}`}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div
                          className={`h-14 w-13 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${st.photoBorder}`}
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
                          <h3 className="font-heading truncate text-sm font-black text-[#0F2942] sm:text-base">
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
          </section>

          {/* SECTION 3B: CLASS TOPPERS — ONE Compact Card with School-Styled CustomSelect Dropdown! */}
          {activeClassGroup && (
            <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/75 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 shadow-xs">
                    <Medal className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading truncate text-base font-black text-[#0F2942] sm:text-lg">
                      Class Toppers
                    </h2>
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      Select a class to view Top 3
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-52">
                  <CustomSelect
                    value={activeClassGroup.className}
                    onChange={setSelectedClassName}
                    options={classOptions}
                    size="sm"
                    align="right"
                    ariaLabel="Select Class for Toppers"
                    placeholder="Select Class"
                  />
                </div>
              </div>

              {activeClassGroup.toppers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No qualified students recorded for this class yet.
                </div>
              ) : (
                <div className="grid gap-3.5 p-4 sm:gap-4 sm:p-5 md:grid-cols-3">
                  {activeClassGroup.toppers.map((stu) => {
                    const cs = getClassTopperStyle(stu.rank);
                    return (
                      <div
                        key={`${activeClassGroup.className}-${stu.studentId}`}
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

                        <div className="mt-3 flex items-center gap-3">
                          <div
                            className={`h-14 w-13 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${cs.photoBorder}`}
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
                            <h3 className="font-heading truncate text-sm font-black text-[#0F2942] sm:text-base">
                              {stu.studentName}
                            </h3>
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
            </section>
          )}
        </>
      ) : null}

      {/* 4. Public Result Wishes & Feedback Wall (Shown whenever results or winners are live) */}
      {hasAnyCelebration && (
        <HallOfFameWishesWall
          session={session}
          onCelebrate={() => setCelebrationKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
