"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  ChevronDown,
  ChevronUp,
  Crown,
  GraduationCap,
  Loader2,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";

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
  jkboseMeritPosition: string;
  rank: number | null;
}

interface PublishedBoardBatch {
  id: string;
  session: string;
  boardClass: string;
  totalAppeared: number;
  totalPassed: number;
  passPercentage: number;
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
  const [streamFilter, setStreamFilter] = useState<string>("All");
  const [showFullList, setShowFullList] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/board-results?mode=public")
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

  const availableStreams = useMemo(() => {
    if (!activeBatch || activeBatch.boardClass === "10th") return [];
    const set = new Set<string>();
    for (const s of activeBatch.passedList) {
      if (s.stream) set.add(s.stream);
    }
    return Array.from(set);
  }, [activeBatch]);

  const filteredPassed = useMemo(() => {
    if (!activeBatch) return [];
    if (streamFilter === "All") return activeBatch.passedList;
    return activeBatch.passedList.filter((s) => s.stream === streamFilter);
  }, [activeBatch, streamFilter]);

  const filteredToppers = useMemo(() => {
    if (streamFilter === "All") return activeBatch?.toppers || [];
    // Compute top 3 within chosen stream
    const top: BoardResultStudent[] = [];
    let rank = 0;
    let lastPct: number | null = null;
    for (const stu of filteredPassed) {
      if (lastPct === null || Math.abs(stu.percentage - lastPct) > 0.001) {
        rank += 1;
        lastPct = stu.percentage;
      }
      if (rank > 3) break;
      top.push({ ...stu, rank });
    }
    return top;
  }, [activeBatch, streamFilter, filteredPassed]);

  const filteredDistinctions = useMemo(
    () => filteredPassed.filter((s) => s.division === "Distinction"),
    [filteredPassed]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-12 text-xs font-semibold text-slate-500 shadow-xs">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading JKBOSE Board Results...
      </div>
    );
  }

  if (!activeBatch) {
    return (
      <div className="rounded-3xl border border-dashed border-amber-300 bg-white p-7 text-center shadow-xs sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-300">
          <GraduationCap className="h-6 w-6" />
        </div>
        <span className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[10.5px] font-extrabold text-amber-900 uppercase">
          JKBOSE Board Examinations • 10th, 11th &amp; 12th
        </span>
        <h2 className="font-heading mt-2 text-base font-extrabold text-[#0F2942] sm:text-lg">
          Board Results Showcase — Awaiting JKBOSE Declaration
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
          As soon as JKBOSE declares Class 10th, 11th, or 12th Board Results,
          EMPHSS Bawli&rsquo;s Position Holders, Distinction Achievers &amp;
          Pass Percentage will shine here automatically!
        </p>
      </div>
    );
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
                JKBOSE Board Results • Session {session}
              </span>
              <h2 className="font-heading mt-1.5 text-lg font-extrabold text-white sm:text-2xl">
                Class {activeBatch.boardClass} Official Merit &amp; Distinctions
              </h2>
              {activeBatch.headlineNote && (
                <p className="mt-0.5 text-xs font-semibold text-amber-200">
                  {activeBatch.headlineNote}
                </p>
              )}
            </div>

            {/* Class Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {batches.map((b) => (
                <button
                  key={b.boardClass}
                  type="button"
                  onClick={() => {
                    setSelectedClass(b.boardClass);
                    setStreamFilter("All");
                    setShowFullList(false);
                  }}
                  className={`h-9 rounded-xl px-3.5 text-xs font-extrabold transition ${
                    activeBatch.boardClass === b.boardClass
                      ? "bg-amber-400 text-[#0F2942] shadow-sm"
                      : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  Class {b.boardClass}
                </button>
              ))}
            </div>
          </div>

          {/* 4-Tile VIP Result KPI Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-300/35 bg-white/10 px-3 py-2.5 text-center">
              <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                Pass Percentage
              </p>
              <p className="font-heading mt-0.5 text-xl font-black text-white">
                {activeBatch.passPercentage}%
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-300/35 bg-emerald-400/15 px-3 py-2.5 text-center">
              <p className="text-[10px] font-bold tracking-wider text-emerald-200 uppercase">
                Distinctions (75%+)
              </p>
              <p className="font-heading mt-0.5 text-xl font-black text-white">
                {activeBatch.distinctionCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-center">
              <p className="text-[10px] font-bold tracking-wider text-slate-200 uppercase">
                1st Division
              </p>
              <p className="font-heading mt-0.5 text-xl font-black text-white">
                {activeBatch.firstDivCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-center">
              <p className="text-[10px] font-bold tracking-wider text-slate-200 uppercase">
                Passed Students
              </p>
              <p className="font-heading mt-0.5 text-xl font-black text-white">
                {activeBatch.totalPassed} / {activeBatch.totalAppeared}
              </p>
            </div>
          </div>
        </div>

        {/* Stream Filter Strip (for 11th & 12th) */}
        {availableStreams.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 sm:px-6">
            <span className="text-[10.5px] font-extrabold text-slate-500 uppercase">
              Stream:
            </span>
            {["All", ...availableStreams].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStreamFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                  streamFilter === st
                    ? "bg-[#0F2942] text-amber-300"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#0F2942]/40"
                }`}
              >
                {st === "All" ? "All Streams" : st}
              </button>
            ))}
          </div>
        )}

        {/* Section 1: VIP Top 3 Position Holders */}
        <div className="space-y-5 p-4 sm:p-6">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-600" />
              <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Top 3 Position Holders — Class {activeBatch.boardClass}
                {streamFilter !== "All" ? ` (${streamFilter})` : ""}
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {filteredToppers.map((stu) => {
                const isFirst = stu.rank === 1;
                const isSecond = stu.rank === 2;
                const rankBadge = isFirst
                  ? "🥇 1st Position"
                  : isSecond
                  ? "🥈 2nd Position"
                  : "🥉 3rd Position";
                return (
                  <div
                    key={stu.id}
                    className={`relative overflow-hidden rounded-2xl border-2 p-4 text-center shadow-xs transition ${
                      isFirst
                        ? "border-amber-400 bg-gradient-to-b from-amber-50/90 via-white to-amber-50/35"
                        : isSecond
                        ? "border-[#0F2942]/30 bg-gradient-to-b from-slate-50 via-white to-sky-50/30"
                        : "border-amber-300/70 bg-gradient-to-b from-orange-50/50 via-white to-amber-50/25"
                    }`}
                  >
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
                      className={`mx-auto mt-3 h-20 w-20 overflow-hidden rounded-full border-3 shadow-sm ${
                        isFirst
                          ? "border-amber-400"
                          : isSecond
                          ? "border-[#0F2942]"
                          : "border-amber-500"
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

                    <h4 className="font-heading mt-2.5 truncate text-sm font-extrabold text-[#0F2942]">
                      {stu.studentName}
                    </h4>
                    <p className="truncate text-[11px] text-slate-500">
                      S/D of {stu.fatherName || "—"}
                    </p>
                    {stu.stream && (
                      <span className="mt-1 inline-block rounded-md bg-[#0F2942]/8 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                        {stu.stream}
                      </span>
                    )}

                    <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-3 py-2 text-white">
                      <div>
                        <p className="font-heading text-base font-black text-amber-300">
                          {stu.marksObtained} / {stu.maxMarks}
                        </p>
                        <p className="text-[10.5px] font-bold text-slate-200">
                          {stu.percentage.toFixed(2)}% • {stu.division}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Distinction Holders Honor Wall */}
          {filteredDistinctions.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-emerald-600" />
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Distinction Holders ({filteredDistinctions.length})
                  </h3>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  75% &amp; Above
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {filteredDistinctions.map((stu) => (
                  <div
                    key={stu.id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/35 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-emerald-300 bg-white">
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
                          {stu.stream ? `${stu.stream} • ` : ""}
                          {stu.marksObtained}/{stu.maxMarks}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-emerald-600 px-2 py-1 font-heading text-xs font-black text-white">
                      {stu.percentage.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Expandable Complete Passed Roll */}
          {filteredPassed.length > 3 && (
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowFullList((p) => !p)}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-[#0F2942] transition hover:bg-slate-100"
              >
                <span>
                  {showFullList
                    ? "Hide Complete Merit List"
                    : `View All ${filteredPassed.length} Passed Students`}
                </span>
                {showFullList ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showFullList && (
                <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {filteredPassed.map((stu, i) => (
                    <div
                      key={stu.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-[#0F2942]">
                          {i + 1}. {stu.studentName}
                        </p>
                        <p className="truncate text-[10.5px] text-slate-500">
                          S/D of {stu.fatherName || "—"}
                          {stu.stream ? ` • ${stu.stream}` : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-heading text-xs font-black text-[#0F2942]">
                          {stu.marksObtained}/{stu.maxMarks} ({stu.percentage.toFixed(1)}%)
                        </p>
                        <p className="text-[10px] font-bold text-emerald-700">
                          {stu.division}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
