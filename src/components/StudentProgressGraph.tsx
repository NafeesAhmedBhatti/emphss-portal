"use client";

import {CustomSelect} from "@/components/CustomSelect";
import {savedStudentToken} from "@/lib/student-device";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  Loader2,
  Minus,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { StudentDisciplineProgressCard } from "@/components/StudentDisciplineProgressCard";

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
  studentView?: boolean;
  referenceId?: string;
  studentName?: string;
  studentClass?: string;
  rollNumber?: number;
  initialExams?: ProgressExamItem[];
  compact?: boolean;
}

import {
  formatCleanMark,
  getExamOptionsForSession,
  isCceSession,
  roundGrandTotal,
} from "@/lib/constants";

function getBarColor(pct: number): {
  bar: string;
  stroke: string;
  badge: string;
  text: string;
} {
  if (pct >= 80) {
    return {
      bar: "from-emerald-500 to-teal-400",
      stroke: "#10b981",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      text: "text-emerald-700",
    };
  }
  if (pct >= 60) {
    return {
      bar: "from-blue-600 to-indigo-400",
      stroke: "#3b82f6",
      badge: "bg-blue-50 text-blue-700 border-blue-200",
      text: "text-blue-700",
    };
  }
  if (pct >= 40) {
    return {
      bar: "from-amber-500 to-orange-400",
      stroke: "#f59e0b",
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      text: "text-amber-700",
    };
  }
  return {
    bar: "from-rose-500 to-red-400",
    stroke: "#f43f5e",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-700",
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

function shortSubjectLabel(name: string): string {
  const clean = name.trim();
  const map: Record<string, string> = {
    english: "Eng",
    mathematics: "Math",
    math: "Math",
    maths: "Math",
    science: "Sci",
    "general science": "Sci",
    "social science": "S.St",
    "social studies": "S.St",
    "s.st": "S.St",
    sst: "S.St",
    urdu: "Urdu",
    hindi: "Hin",
    arabic: "Arab",
    kashmiri: "Kash",
    computer: "Comp",
    "computer science": "CS",
    physics: "Phy",
    chemistry: "Chem",
    biology: "Bio",
    history: "Hist",
    geography: "Geo",
    economics: "Eco",
    "political science": "Pol",
    islamiat: "Isl",
    ev: "EVS",
    evs: "EVS",
  };
  const key = clean.toLowerCase();
  if (map[key]) return map[key];
  return clean.length <= 5 ? clean : clean.slice(0, 4) + ".";
}

export default function StudentProgressGraph({
  studentView = false,
  referenceId,
  studentName,
  studentClass,
  rollNumber,
  initialExams,
}: StudentProgressGraphProps) {
  const [loadedExams, setExams] = useState<ProgressExamItem[]>(initialExams ?? []);
  const exams=initialExams??loadedExams;
  const [loading, setLoading] = useState(!initialExams);
  const [error, setError] = useState("");
  const [selectedExam, setSelectedExam] = useState<string>("ALL");
  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const [year,setYear]=useState("");
  const [years,setYears]=useState<string[]>([]);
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
    if (initialExams) return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (studentView) params.set("scope", "student");
        if (referenceId) params.set("referenceId", referenceId);
        if (year) params.set("session", year);
        const token=savedStudentToken();
        const res = await fetch("/api/students/results?" + params, {
          headers:token?{"x-emphss-student-token":token}:undefined,
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Unable to load progress data.");
          setExams([]);
        } else {
          setYears(data.availableSessions||[]);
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
        if (!cancelled) setError("Could not load academic progress. Please try again.");
      } finally {
        window.clearTimeout(timeoutId);
        if (!cancelled) setLoading(false);
      }
    }

    const init=window.setTimeout(()=>void load(),0);
    return () => {
      window.clearTimeout(init);
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [referenceId, initialExams, studentName, studentClass, rollNumber,year,studentView]);

  const scoredExams = useMemo(
    () => exams.filter((e) => e.enteredCount > 0 && e.totalMax > 0),
    [exams]
  );

  const overallStats = useMemo(() => {
    if (scoredExams.length === 0) {
      return { avgPct: 0, totalObt: 0, totalMax: 0, delta: null as number | null };
    }
    const targetExams =
      selectedExam === "ALL"
        ? scoredExams
        : scoredExams.filter((e) => e.examName === selectedExam);

    const rawTotalObt =
      Math.round(targetExams.reduce((acc, e) => acc + e.totalObtained, 0) * 100) /
      100;
    const totalMax = targetExams.reduce((acc, e) => acc + e.totalMax, 0);
    const totalObt =
      selectedExam === "ALL" && isCceSession(meta.session)
        ? roundGrandTotal(rawTotalObt)
        : rawTotalObt;
    const avgPct = totalMax > 0 ? Math.round((totalObt / totalMax) * 1000) / 10 : 0;

    let delta: number | null = null;
    if (scoredExams.length >= 2) {
      delta =
        Math.round(
          (scoredExams[scoredExams.length - 1].percentage - scoredExams[0].percentage) * 10
        ) / 10;
    }
    return { avgPct, totalObt, totalMax, delta };
  }, [scoredExams, selectedExam]);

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
            short: shortSubjectLabel(s.subject),
            obtained: s.numericMark ?? 0,
            max: s.maxMarks,
            pct,
            grade: s.grade || getGrade(pct),
          };
        });
    }

    const map = new Map<string, { obtained: number; max: number }>();
    for (const exam of scoredExams) {
      for (const s of exam.subjects) {
        if (s.numericMark === null || s.maxMarks <= 0) continue;
        const prev = map.get(s.subject) ?? { obtained: 0, max: 0 };
        prev.obtained = Math.round((prev.obtained + s.numericMark) * 100) / 100;
        prev.max += s.maxMarks;
        map.set(s.subject, prev);
      }
    }

    return Array.from(map.entries()).map(([subject, vals]) => {
      const pct = vals.max > 0 ? Math.round((vals.obtained / vals.max) * 1000) / 10 : 0;
      return {
        subject,
        short: shortSubjectLabel(subject),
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

  const focusedItem = useMemo(
    () => subjectBars.find((s) => s.subject === activeSubject) ?? null,
    [subjectBars, activeSubject]
  );

  if (loading && !initialExams) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0f2544]" />
        <p className="mt-2 text-xs font-medium text-slate-500">
          Loading Academic Progress...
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
  const ringRadius = 30;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (Math.min(100, Math.max(0, overallStats.avgPct)) / 100) * ringCirc;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {years.length>1 && <div className="ml-auto max-w-56 p-2"><CustomSelect ariaLabel="Progress session" size="sm" value={meta.session||""}
        options={years.map(value=>({value,label:"Session "+value}))} onChange={s=>{setYear(s);setSelectedExam("ALL");setActiveSubject(null)}}/></div>}
      {/* Compact Navy Header */}
      <div className="bg-gradient-to-r from-[#0f2544] via-[#15345e] to-[#0f2544] px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-300">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold leading-tight truncate">
                Academic Progress {meta.session}
              </h3>
              <p className="text-[10.5px] text-blue-100/80 truncate">
                {meta.name || "Student"}
                {meta.cls ? ` • ${meta.cls}` : ""}
                {meta.roll ? ` • #${meta.roll}` : ""}
              </p>
            </div>
          </div>

          {scoredExams.length > 0 && overallStats.delta !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border shrink-0 ${
                overallStats.delta > 0
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/30"
                  : overallStats.delta < 0
                    ? "bg-rose-500/20 text-rose-200 border-rose-400/30"
                    : "bg-white/10 text-blue-100 border-white/20"
              }`}
            >
              {overallStats.delta > 0 ? (
                <TrendingUp className="h-3 w-3" />
              ) : overallStats.delta < 0 ? (
                <TrendingDown className="h-3 w-3" />
              ) : (
                <Minus className="h-3 w-3" />
              )}
              {overallStats.delta > 0 ? `+${overallStats.delta}%` : `${overallStats.delta}%`}
            </span>
          )}
        </div>
      </div>

      {scoredExams.length === 0 ? (
        <div className="p-6 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-2 text-xs font-bold text-slate-700">
            No Exam Marks Published Yet
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {isCceSession(meta.session)
              ? "F1–F6 & SA progress bars will appear here automatically as each assessment is published."
              : "Exam progress bars will appear here automatically once marks are published."}
          </p>
        </div>
      ) : (
        <div className="p-3.5 sm:p-4 space-y-3">
          {/* Top Compact Row: Circular Donut Score + Exam Selector Pills */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
            {/* SVG Circular Progress Ring */}
            <div className="relative h-[72px] w-[72px] shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="6.5"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke={overallColor.stroke}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-black text-[#0f2544] leading-none">
                  {overallStats.avgPct}%
                </span>
                <span className={`mt-0.5 text-[9.5px] font-extrabold ${overallColor.text}`}>
                  {getGrade(overallStats.avgPct)}
                </span>
              </div>
            </div>

            {/* Right: Marks + Exam Switcher (All + U1..T2) */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-700">
                  {selectedExam === "ALL" ? "Overall Average" : `${selectedExam} Exam`}
                </p>
                <span className="text-[11px] font-bold text-slate-500">
                  {formatCleanMark(overallStats.totalObt)}/{overallStats.totalMax}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExam("ALL");
                    setActiveSubject(null);
                  }}
                  className={`rounded-lg px-2 py-1 text-[10.5px] font-bold transition ${
                    selectedExam === "ALL"
                      ? "bg-[#0f2544] text-white shadow-xs"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  All
                </button>
                {getExamOptionsForSession(meta.session||"2027-28",meta.cls||studentClass).map((slot) => {
                  const found = scoredExams.find((e) => e.examName === slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!found}
                      onClick={() => {
                        setSelectedExam(slot);
                        setActiveSubject(null);
                      }}
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-bold transition ${
                        selectedExam === slot
                          ? "bg-[#0f2544] text-white shadow-xs"
                          : found
                            ? "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                            : "bg-slate-100/70 text-slate-300 cursor-not-allowed"
                      }`}
                    >
                      {slot}
                      {found && (
                        <span className="ml-0.5 text-[9px] opacity-75">
                          ·{Math.round(found.percentage)}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Side-by-Side Vertical Subject Column Bar Chart (Zero Tall Scrolling!) */}
          <div className="rounded-2xl border border-slate-100 bg-white px-2.5 pt-2.5 pb-2">
            <div className="flex items-center justify-between gap-2 px-1 mb-2">
              <span className="text-[11px] font-bold text-slate-600">
                Subject-Wise Bars (Tap any bar)
              </span>
              {focusedItem ? (
                <span className="text-[11px] font-extrabold text-[#0f2544]">
                  {focusedItem.subject}: {focusedItem.obtained}/{focusedItem.max} ({focusedItem.pct}%)
                </span>
              ) : topSubject ? (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700">
                  <Award className="h-3 w-3" />
                  Top: {topSubject.short} ({topSubject.pct}%)
                </span>
              ) : null}
            </div>

            <div className="overflow-x-auto pb-1">
              <div
                className="grid items-end gap-1.5 sm:gap-2.5 h-36 pt-3 px-1"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, subjectBars.length)}, minmax(38px, 1fr))`,
                }}
              >
                {subjectBars.map((item) => {
                  const c = getBarColor(item.pct);
                  const isFocused = activeSubject === item.subject;
                  return (
                    <button
                      key={item.subject}
                      type="button"
                      onClick={() =>
                        setActiveSubject((prev) =>
                          prev === item.subject ? null : item.subject
                        )
                      }
                      title={`${item.subject}: ${item.obtained}/${item.max} (${item.pct}%)`}
                      className="group flex flex-col items-center justify-end h-full focus:outline-none"
                    >
                      <span className={`mb-1 text-[10px] font-extrabold ${c.text}`}>
                        {Math.round(item.pct)}%
                      </span>
                      <div className="relative flex w-full max-w-[30px] flex-1 items-end rounded-t-lg rounded-b-md bg-slate-100 p-0.5 overflow-hidden">
                        <div
                          className={`w-full rounded-t-md rounded-b-sm bg-gradient-to-t ${c.bar} transition-all duration-500 ${
                            isFocused ? "ring-2 ring-[#0f2544] ring-offset-1" : ""
                          }`}
                          style={{
                            height: `${Math.max(10, Math.min(100, item.pct))}%`,
                          }}
                        />
                      </div>
                      <span
                        className={`mt-1.5 text-[10px] font-bold truncate max-w-full ${
                          isFocused ? "text-[#0f2544]" : "text-slate-600"
                        }`}
                      >
                        {item.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {weakestSubject && (
              <div className="mt-1.5 border-t border-slate-100 pt-1.5 px-1 text-[10.5px] font-semibold text-rose-600">
                Needs Focus: <strong>{weakestSubject.subject}</strong> ({weakestSubject.obtained}/{weakestSubject.max} • {weakestSubject.pct}%)
              </div>
            )}
          </div>
        </div>
      )}

      {/* Discipline & Conduct Progress Card (Monthly Form Teacher Ratings — Zero Start-Month Leaks!) */}
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <StudentDisciplineProgressCard sessionYear={meta.session} referenceId={referenceId} />
      </div>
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
        className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close progress graph"
          className="absolute right-3 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition"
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
