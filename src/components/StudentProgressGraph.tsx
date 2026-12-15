"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Loader2,
  Minus,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";

export interface ProgressSubjectItem {
  subject: string;
  rawMark: string;
  numericMark: number | null;
  maxMarks: number;
  passed: boolean | null;
  grade: string;
}

export interface ProgressExamItem {
  examName: string;
  examFullLabel: string;
  session: string;
  isPublished: boolean;
  maxMarksPerSubject: number;
  passMarksPerSubject: number;
  subjects: ProgressSubjectItem[];
  enteredCount: number;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  resultStatus: "PASSED" | "NEEDS IMPROVEMENT" | "IN PROGRESS";
}

interface StudentProgressGraphProps {
  /** If provided, component fetches /api/students/results?referenceId=... automatically. If omitted (student self-view), fetches /api/students/results */
  referenceId?: string;
  studentName?: string;
  studentClass?: string;
  rollNumber?: number;
  /** Optional preloaded exams to skip fetching */
  initialExams?: ProgressExamItem[];
  compact?: boolean;
}

const ALL_EXAM_SLOTS = ["U1", "U2", "T1", "U3", "T2"] as const;

function getBarColor(pct: number): {
  bar: string;
  badge: string;
  text: string;
  label: string;
} {
  if (pct >= 80) {
    return {
      bar: "from-emerald-500 to-teal-500",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      text: "text-emerald-700",
      label: "Excellent",
    };
  }
  if (pct >= 60) {
    return {
      bar: "from-blue-500 to-indigo-500",
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      text: "text-blue-700",
      label: "Good",
    };
  }
  if (pct >= 40) {
    return {
      bar: "from-amber-400 to-orange-500",
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      text: "text-amber-700",
      label: "Average",
    };
  }
  return {
    bar: "from-rose-500 to-red-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-700",
    label: "Needs Focus",
  };
}

function getGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 33) return "D";
  return "E";
}

export default function StudentProgressGraph({
  referenceId,
  studentName,
  studentClass,
  rollNumber,
  initialExams,
  compact = false,
}: StudentProgressGraphProps) {
  const [exams, setExams] = useState<ProgressExamItem[]>(initialExams ?? []);
  const [loading, setLoading] = useState(!initialExams);
  const [error, setError] = useState("");
  const [selectedExam, setSelectedExam] = useState<string>("ALL");
  const [meta, setMeta] = useState<{
    name?: string;
    cls?: string;
    roll?: number;
    session?: string;
  }>({
    name: studentName,
    cls: studentClass,
    roll: rollNumber,
  });

  useEffect(() => {
    if (initialExams) {
      setExams(initialExams);
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const url = referenceId
          ? `/api/students/results?referenceId=${encodeURIComponent(referenceId)}`
          : "/api/students/results";
        const res = await fetch(url, { cache: "no-store" });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Unable to load progress data.");
          setExams([]);
        } else {
          setExams(Array.isArray(data.exams) ? data.exams : []);
          if (data.student) {
            setMeta({
              name: data.student.studentName || studentName,
              cls: data.student.currentClass || studentClass,
              roll: data.student.rollNumber ?? rollNumber,
              session: data.session,
            });
          }
        }
      } catch {
        if (!cancelled) setError("Network error while loading progress.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [referenceId, initialExams, studentName, studentClass, rollNumber]);

  // Exams that actually have at least 1 mark entered
  const scoredExams = useMemo(
    () => exams.filter((e) => e.enteredCount > 0 && e.totalMax > 0),
    [exams]
  );

  // Overall average across all scored exams
  const overallStats = useMemo(() => {
    if (scoredExams.length === 0) {
      return { avgPct: 0, totalObt: 0, totalMax: 0, delta: null as number | null };
    }
    const totalObt = scoredExams.reduce((acc, e) => acc + e.totalObtained, 0);
    const totalMax = scoredExams.reduce((acc, e) => acc + e.totalMax, 0);
    const avgPct = totalMax > 0 ? Math.round((totalObt / totalMax) * 1000) / 10 : 0;

    let delta: number | null = null;
    if (scoredExams.length >= 2) {
      const first = scoredExams[0].percentage;
      const last = scoredExams[scoredExams.length - 1].percentage;
      delta = Math.round((last - first) * 10) / 10;
    }
    return { avgPct, totalObt, totalMax, delta };
  }, [scoredExams]);

  // Subject-wise bars for either "ALL" (average across all exams) or a specific exam
  const subjectBars = useMemo(() => {
    if (scoredExams.length === 0) return [];

    if (selectedExam !== "ALL") {
      const target = scoredExams.find((e) => e.examName === selectedExam);
      if (!target) return [];
      return target.subjects
        .filter((s) => s.numericMark !== null && s.maxMarks > 0)
        .map((s) => {
          const pct = Math.round(((s.numericMark ?? 0) / s.maxMarks) * 1000) / 10;
          return {
            subject: s.subject,
            obtained: s.numericMark ?? 0,
            max: s.maxMarks,
            pct,
            grade: s.grade || getGrade(pct),
          };
        });
    }

    // Aggregate across all scored exams
    const map = new Map<string, { obtained: number; max: number }>();
    for (const exam of scoredExams) {
      for (const s of exam.subjects) {
        if (s.numericMark === null || s.maxMarks <= 0) continue;
        const prev = map.get(s.subject) ?? { obtained: 0, max: 0 };
        prev.obtained += s.numericMark;
        prev.max += s.maxMarks;
        map.set(s.subject, prev);
      }
    }

    return Array.from(map.entries()).map(([subject, vals]) => {
      const pct = vals.max > 0 ? Math.round((vals.obtained / vals.max) * 1000) / 10 : 0;
      return {
        subject,
        obtained: vals.obtained,
        max: vals.max,
        pct,
        grade: getGrade(pct),
      };
    });
  }, [scoredExams, selectedExam]);

  const topSubject = useMemo(() => {
    if (subjectBars.length < 2) return null;
    return subjectBars.reduce((best, cur) => (cur.pct > best.pct ? cur : best));
  }, [subjectBars]);

  const weakestSubject = useMemo(() => {
    if (subjectBars.length < 2) return null;
    const min = subjectBars.reduce((low, cur) => (cur.pct < low.pct ? cur : low));
    return min.pct < 60 ? min : null;
  }, [subjectBars]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0f2544]" />
        <p className="mt-2 text-xs font-medium text-slate-500">
          Loading U1 → T2 Academic Progress...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-center text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  const overallColor = getBarColor(overallStats.avgPct);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0f2544] via-[#15345e] to-[#0f2544] px-4 py-4 sm:px-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-300">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold leading-tight">
                Academic Progress Graph (U1 → T2)
              </h3>
              <p className="text-[11px] sm:text-xs text-blue-100/80">
                {meta.name ? `${meta.name}` : "Student Performance"}
                {meta.cls ? ` • Class ${meta.cls}` : ""}
                {meta.roll ? ` • Roll #${meta.roll}` : ""}
                {meta.session ? ` • ${meta.session}` : ""}
              </p>
            </div>
          </div>

          {scoredExams.length > 0 && overallStats.delta !== null && (
            <div
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                overallStats.delta > 0
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                  : overallStats.delta < 0
                    ? "bg-rose-500/20 text-rose-200 border-rose-400/30"
                    : "bg-white/10 text-blue-100 border-white/20"
              }`}
            >
              {overallStats.delta > 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : overallStats.delta < 0 ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <Minus className="h-3.5 w-3.5" />
              )}
              {overallStats.delta > 0
                ? `+${overallStats.delta}% Improving`
                : overallStats.delta < 0
                  ? `${overallStats.delta}% Dip`
                  : "Steady"}
            </div>
          )}
        </div>
      </div>

      {scoredExams.length === 0 ? (
        <div className="p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-800">
            No Exam Marks Recorded Yet
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            As soon as U1, U2, T1, U3, or T2 exam marks are published, the overall progress bar and subject-wise bar graph will appear here automatically.
          </p>
        </div>
      ) : (
        <div className={`space-y-5 ${compact ? "p-4" : "p-4 sm:p-6"}`}>
          {/* 1. Overall Student Progress Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Overall Academic Progress
                </p>
                <p className="text-xs text-slate-500">
                  {scoredExams.length} of 5 Exams Completed • {overallStats.totalObt}/{overallStats.totalMax} Marks
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${overallColor.badge}`}
                >
                  Grade {getGrade(overallStats.avgPct)}
                </span>
                <span className="text-xl sm:text-2xl font-black text-[#0f2544]">
                  {overallStats.avgPct}%
                </span>
              </div>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200/90">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${overallColor.bar} transition-all duration-700`}
                style={{ width: `${Math.min(100, Math.max(4, overallStats.avgPct))}%` }}
              />
            </div>

            {/* U1 -> U2 -> T1 -> U3 -> T2 Exam Bar Graph */}
            <div className="mt-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                Exam-by-Exam Journey (U1 → T2)
              </p>
              <div className="grid grid-cols-5 gap-2 sm:gap-3 items-end h-36 pt-4 px-1">
                {ALL_EXAM_SLOTS.map((slot) => {
                  const found = scoredExams.find((e) => e.examName === slot);
                  const pct = found ? found.percentage : 0;
                  const c = getBarColor(pct);
                  const isSelected = selectedExam === slot;

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!found}
                      onClick={() =>
                        setSelectedExam((prev) => (prev === slot ? "ALL" : slot))
                      }
                      className={`group flex flex-col items-center justify-end h-full focus:outline-none ${
                        found ? "cursor-pointer" : "cursor-default opacity-50"
                      }`}
                    >
                      <span
                        className={`mb-1 text-[11px] sm:text-xs font-extrabold ${
                          found ? c.text : "text-slate-400"
                        }`}
                      >
                        {found ? `${pct}%` : "—"}
                      </span>
                      <div className="relative flex w-full max-w-[44px] flex-1 items-end rounded-xl bg-slate-200/70 p-0.5 overflow-hidden">
                        <div
                          className={`w-full rounded-lg bg-gradient-to-t ${
                            found ? c.bar : "from-slate-300 to-slate-300"
                          } transition-all duration-700 ${
                            isSelected ? "ring-2 ring-[#0f2544] ring-offset-1" : ""
                          }`}
                          style={{
                            height: found ? `${Math.max(10, Math.min(100, pct))}%` : "6%",
                          }}
                        />
                      </div>
                      <span
                        className={`mt-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                          isSelected
                            ? "bg-[#0f2544] text-white"
                            : "text-slate-700 group-hover:text-[#0f2544]"
                        }`}
                      >
                        {slot}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Subject-Wise Performance Bar Graph */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-sm font-bold text-[#0f2544]">
                  Subject-Wise Performance
                </h4>
                <p className="text-[11px] text-slate-500">
                  {selectedExam === "ALL"
                    ? "Combined average across all completed exams"
                    : `Showing marks for ${selectedExam} exam`}
                </p>
              </div>

              {/* Exam Filter Pills (Overall + U1, U2, T1, U3, T2) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedExam("ALL")}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    selectedExam === "ALL"
                      ? "bg-[#0f2544] text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Overall (All)
                </button>
                {ALL_EXAM_SLOTS.map((slot) => {
                  const hasMarks = scoredExams.some((e) => e.examName === slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!hasMarks}
                      onClick={() => setSelectedExam(slot)}
                      title={
                        hasMarks
                          ? `View ${slot} subject performance`
                          : `${slot} marks not published yet`
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        selectedExam === slot
                          ? "bg-[#0f2544] text-white shadow-sm"
                          : hasMarks
                            ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            : "bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Horizontal Subject Bars (Super clean on Mobile) */}
            <div className="space-y-3">
              {subjectBars.map((item) => {
                const c = getBarColor(item.pct);
                const isTop = topSubject && topSubject.subject === item.subject;
                const isWeak = weakestSubject && weakestSubject.subject === item.subject;

                return (
                  <div
                    key={item.subject}
                    className="rounded-2xl border border-slate-100 bg-slate-50/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                          {item.subject}
                        </span>
                        {isTop && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 shrink-0">
                            <Sparkles className="h-2.5 w-2.5" />
                            Top
                          </span>
                        )}
                        {isWeak && (
                          <span className="inline-flex items-center rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 shrink-0">
                            Focus
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-slate-500">
                          {item.obtained}/{item.max}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[11px] font-extrabold ${c.badge}`}
                        >
                          {item.pct}%
                        </span>
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${c.bar} transition-all duration-700`}
                        style={{ width: `${Math.min(100, Math.max(3, item.pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Summary Footer */}
            {(topSubject || weakestSubject) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs">
                {topSubject && (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <Award className="h-3.5 w-3.5" />
                    Strongest: <strong>{topSubject.subject}</strong> ({topSubject.pct}%)
                  </span>
                )}
                {topSubject && weakestSubject && (
                  <span className="text-slate-300">•</span>
                )}
                {weakestSubject && (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                    Needs Practice: <strong>{weakestSubject.subject}</strong> ({weakestSubject.pct}%)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function StudentProgressModal({
  student,
  onClose,
}: {
  student: {
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber?: number;
  };
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close progress graph"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition"
        >
          <X className="h-4 w-4" />
        </button>
        <StudentProgressGraph
          referenceId={student.referenceId}
          studentName={student.studentName}
          studentClass={student.currentClass}
          rollNumber={student.rollNumber}
        />
      </div>
    </div>
  );
}
