"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  ChevronDown,
  ChevronUp,
  Crown,
  Loader2,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";

import {
  formatBoardPercentage,
  rankBoardPassedStudents,
} from "@/lib/jkbose-grading";

interface BoardResultStudent {
  id: string;
  studentId: string | null;
  referenceId: string;
  studentName: string;
  fatherName: string;
  stream: string;
  photoData: string | null;
  jkboseRollNo: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  resultStatus: string;
  division: string;
  grade?: string;
  jkboseMeritPosition: string;
  rank: number | null;
  meritRank?: number;
}

interface PublishedBoardBatch {
  id: string;
  session: string;
  boardClass: string;
  totalAppeared: number;
  totalPassed: number;
  passPercentage: number;
  positionCount?: number;
  distinctionCount: number;
  firstDivCount: number;
  secondDivCount: number;
  headlineNote: string;
  toppers: BoardResultStudent[];
  distinctions: BoardResultStudent[];
  passedList: BoardResultStudent[];
}

export function BoardResultsShowcase({
  initialClass,
  onHasDataChange,
}: {
  initialClass?: string;
  onHasDataChange?: (hasPublished: boolean) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState("2026-27");
  const [batches, setBatches] = useState<PublishedBoardBatch[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>(
    initialClass === "10th" || initialClass === "11th" || initialClass === "12th"
      ? initialClass
      : "12th"
  );
  const [showFullList, setShowFullList] = useState(false);

  useEffect(() => {
    let active = true;
    const qs =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const isDemo = qs?.get("demo") === "1";
    const demoClasses = qs?.get("classes") || "";
    const url = isDemo
      ? `/api/board-results?mode=public&demo=1${demoClasses ? `&classes=${encodeURIComponent(demoClasses)}` : ""}`
      : "/api/board-results?mode=public";
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list: PublishedBoardBatch[] = Array.isArray(data.batches)
          ? data.batches
          : [];
        setSession(data.session || "2026-27");
        setBatches(list);
        onHasDataChange?.(list.length > 0);
        if (
          list.length > 0 &&
          !list.some((b) => b.boardClass === selectedClass)
        ) {
          setSelectedClass(list[0].boardClass);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onHasDataChange, selectedClass]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.boardClass === selectedClass) || batches[0] || null,
    [batches, selectedClass]
  );

  const rankedFiltered = useMemo(() => {
    if (!activeBatch) return [];
    return rankBoardPassedStudents(activeBatch.passedList);
  }, [activeBatch]);

  const filteredToppers = useMemo(
    () => rankedFiltered.filter((s) => s.rank !== null),
    [rankedFiltered]
  );

  // Remaining students after Top 3 (zero duplication with Top 3 Podium!)
  const remainingStudents = useMemo(
    () => rankedFiltered.filter((s) => s.rank === null),
    [rankedFiltered]
  );

  const visibleRemaining = showFullList
    ? remainingStudents
    : remainingStudents.slice(0, 12);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-12 text-xs font-semibold text-slate-500 shadow-xs">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading JKBOSE Board Results...
      </div>
    );
  }

  if (!activeBatch) {
    return null;
  }

  return (
    <section className="space-y-4">
      {/* Executive VIP Header & Class/Stream Filters */}
      <div className="overflow-hidden rounded-3xl border-2 border-amber-400/90 bg-white shadow-md">
        <div className="bg-gradient-to-r from-[#061525] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6 sm:py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                <Crown className="h-3 w-3" />
                JKBOSE Board • Session {session}
              </span>
              <h2 className="font-heading mt-1.5 text-lg leading-tight font-extrabold whitespace-nowrap text-white sm:text-2xl">
                Class {activeBatch.boardClass} Results
              </h2>
              {activeBatch.headlineNote && (
                <p className="mt-0.5 text-xs font-semibold text-amber-200">
                  {activeBatch.headlineNote}
                </p>
              )}
            </div>

            {/* Published-Only Class Pills: Hidden when only 1 class is published; balanced equal-width row on Mobile when 2 or 3 classes are published! */}
            {batches.length > 1 && (
              <div
                className={`grid w-full gap-1.5 sm:flex sm:w-auto sm:items-center ${
                  batches.length === 2 ? "grid-cols-2" : "grid-cols-3"
                }`}
              >
                {batches.map((b) => (
                  <button
                    key={b.boardClass}
                    type="button"
                    onClick={() => {
                      setSelectedClass(b.boardClass);
                      setShowFullList(false);
                    }}
                    className={`h-9 rounded-xl px-2.5 text-xs font-extrabold whitespace-nowrap transition sm:px-3.5 ${
                      activeBatch.boardClass === b.boardClass
                        ? "bg-amber-400 text-[#0F2942] shadow-sm"
                        : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    Class {b.boardClass}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4-Tile VIP Result KPI Strip */}
          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-300/35 bg-white/10 px-3 py-2 text-center">
              <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                Pass %
              </p>
              <p className="font-heading mt-0.5 text-lg font-black text-white sm:text-xl">
                {activeBatch.passPercentage}%
              </p>
            </div>
            <div className="rounded-2xl border border-amber-400/55 bg-amber-400/20 px-3 py-2 text-center">
              <p className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                Positions
              </p>
              <p className="font-heading mt-0.5 text-lg font-black text-white sm:text-xl">
                {activeBatch.positionCount ??
                  activeBatch.passedList.filter((s) => s.percentage >= 90).length}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-300/35 bg-emerald-400/15 px-3 py-2 text-center">
              <p className="text-[10px] font-bold tracking-wider text-emerald-200 uppercase">
                Distinctions
              </p>
              <p className="font-heading mt-0.5 text-lg font-black text-white sm:text-xl">
                {activeBatch.distinctionCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-center">
              <p className="text-[10px] font-bold tracking-wider text-slate-200 uppercase">
                Passed
              </p>
              <p className="font-heading mt-0.5 text-lg font-black text-white sm:text-xl">
                {activeBatch.totalPassed} / {activeBatch.totalAppeared}
              </p>
            </div>
          </div>
        </div>

        {/* Section 1: VIP Elevated Top 3 Position Holders Podium */}
        <div className="space-y-5 p-4 sm:p-6">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Trophy className="h-4 w-4 shrink-0 text-amber-600" />
                <h3 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Top 3 — Class {activeBatch.boardClass}
                </h3>
              </div>
              <span className="hidden shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 sm:inline-block">
                Highest Marks
              </span>
            </div>

            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
              {filteredToppers.map((stu) => {
                const isFirst = stu.rank === 1;
                const isSecond = stu.rank === 2;
                const rankBadge = isFirst
                  ? "🥇 1st Position"
                  : isSecond
                  ? "🥈 2nd Position"
                  : "🥉 3rd Position";
                // Desktop classic podium order: 2nd (left), elevated 1st Champion (center), 3rd (right); Mobile stays natural 1st -> 2nd -> 3rd
                const podiumOrderClass =
                  filteredToppers.length === 3
                    ? isFirst
                      ? "sm:order-2 sm:-translate-y-1.5"
                      : isSecond
                      ? "sm:order-1"
                      : "sm:order-3"
                    : "";
                return (
                  <div
                    key={stu.id}
                    className={`relative overflow-hidden rounded-2xl border-2 text-center transition ${podiumOrderClass} ${
                      isFirst
                        ? "border-amber-400 bg-gradient-to-b from-amber-50 via-white to-amber-50/50 p-5 shadow-md ring-2 ring-amber-300/40"
                        : isSecond
                        ? "border-[#0F2942]/35 bg-gradient-to-b from-slate-50 via-white to-sky-50/35 p-4 shadow-xs"
                        : "border-amber-300/80 bg-gradient-to-b from-orange-50/55 via-white to-amber-50/30 p-4 shadow-xs"
                    }`}
                  >
                    {isFirst && (
                      <div className="mb-1.5 flex justify-center">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[9.5px] font-extrabold tracking-wider text-amber-300 uppercase">
                          <Crown className="h-3 w-3 text-amber-400" />
                          Class {activeBatch.boardClass} Topper
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                          isFirst
                            ? "bg-amber-400 text-[#0F2942]"
                            : isSecond
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-amber-100 text-amber-950"
                        }`}
                      >
                        {rankBadge}
                      </span>
                      {stu.jkboseMeritPosition && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          <Sparkles className="h-2.5 w-2.5" />
                          {stu.jkboseMeritPosition}
                        </span>
                      )}
                    </div>

                    {/* Framed R2 Portrait */}
                    <div
                      className={`mx-auto mt-3 overflow-hidden rounded-full border-3 shadow-sm ${
                        isFirst
                          ? "h-24 w-24 border-amber-400 ring-4 ring-amber-200/70"
                          : isSecond
                          ? "h-20 w-20 border-[#0F2942]"
                          : "h-20 w-20 border-amber-500"
                      }`}
                    >
                      {stu.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={stu.photoData}
                          alt={stu.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                          <User className="h-8 w-8" />
                        </div>
                      )}
                    </div>

                    <h4
                      className={`font-heading mt-2.5 truncate font-extrabold text-[#0F2942] ${
                        isFirst ? "text-base" : "text-sm"
                      }`}
                    >
                      {stu.studentName}
                    </h4>
                    <p className="truncate text-[11px] text-slate-500">
                      C/O {stu.fatherName || "—"}
                    </p>

                    <div className="mt-3 rounded-xl bg-[#0F2942] px-3 py-2 text-white">
                      <p className="font-heading text-base font-black text-amber-300">
                        {stu.marksObtained} / {stu.maxMarks}
                      </p>
                      <p className="text-[10.5px] font-bold text-slate-200">
                        {formatBoardPercentage(stu.percentage)} • {stu.division}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Remaining Passed Students Merit Roll (Rank #4 onwards — Directly Visible Below Top 3!) */}
          {remainingStudents.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Award className="h-4 w-4 shrink-0 text-emerald-600" />
                  <h3 className="font-heading truncate text-sm font-extrabold text-[#0F2942]">
                    Merit List ({remainingStudents.length})
                  </h3>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                  Class {activeBatch.boardClass}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleRemaining.map((stu) => {
                  const isPos = stu.division === "Position" || stu.percentage >= 90;
                  const isDist = !isPos && stu.division === "Distinction";
                  const isFirstDiv = stu.division === "1st Division";
                  return (
                    <div
                      key={stu.id}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 ${
                        isPos
                          ? "border-amber-300 bg-amber-50/45"
                          : isDist
                          ? "border-emerald-200/90 bg-emerald-50/35"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F2942]/8 font-heading text-[11px] font-black text-[#0F2942]">
                          #{stu.meritRank}
                        </span>
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white">
                          {stu.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={stu.photoData}
                              alt={stu.studentName}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <User className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            {stu.studentName}
                          </p>
                          <p className="truncate text-[10.5px] text-slate-500">
                            {stu.fatherName ? `C/O ${stu.fatherName}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-heading text-xs font-black text-[#0F2942]">
                          {stu.marksObtained}/{stu.maxMarks}{" "}
                          <span className="text-[10.5px] font-bold text-slate-500">
                            ({formatBoardPercentage(stu.percentage)})
                          </span>
                        </p>
                        <span
                          className={`mt-0.5 inline-block rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                            isPos
                              ? "bg-amber-400 text-[#0F2942]"
                              : isDist
                              ? "bg-emerald-600 text-white"
                              : isFirstDiv
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {stu.division}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {remainingStudents.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowFullList((p) => !p)}
                  className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-[#0F2942] transition hover:bg-slate-100"
                >
                  <span>
                    {showFullList
                      ? "Show Top 12 Remaining"
                      : `View All ${remainingStudents.length} Remaining Students`}
                  </span>
                  {showFullList ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
