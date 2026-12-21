"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { formatDateDMY } from "@/lib/constants";
import type {
  PerformanceTier,
  SchoolPerformanceOverview,
  TeacherPerformanceSummary,
} from "@/lib/teacher-performance";

interface ApiResponse {
  scope: "school" | "self";
  billingMonth: string;
  availableMonths: string[];
  overview: SchoolPerformanceOverview;
  teachers: TeacherPerformanceSummary[];
  error?: string;
}

interface TeacherPerformanceDashboardProps {
  mode: "manage" | "self";
  compact?: boolean;
  teacherIdFilter?: string;
}

type StaffFilter = "all" | "teaching" | "with_results" | "attention";

function formatMonthLabel(ym: string): string {
  const m = (ym || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function getTierBadgeClasses(tier: PerformanceTier): string {
  switch (tier) {
    case "Excellent":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Strong":
      return "bg-sky-50 text-[#0F2942] border-sky-200";
    case "Satisfactory":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-rose-50 text-rose-700 border-rose-200";
  }
}

function getScoreStrokeColor(score: number): string {
  if (score >= 90) return "#10B981";
  if (score >= 75) return "#0F2942";
  if (score >= 60) return "#F59E0B";
  return "#E11D48";
}

function ScoreDonut({
  score,
  size = 52,
  strokeWidth = 5,
  darkBg = false,
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  darkBg?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const stroke =
    darkBg && clamped >= 75 && clamped < 90
      ? "#FBBF24"
      : getScoreStrokeColor(clamped);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={darkBg ? "rgba(255,255,255,0.16)" : "#E2E8F0"}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span
        className={`absolute text-[11px] font-extrabold tabular-nums ${
          darkBg ? "text-white" : "text-[#0F2942]"
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function TeacherPerformanceDashboard({
  mode,
  compact = false,
  teacherIdFilter,
}: TeacherPerformanceDashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filter, setFilter] = useState<StaffFilter>("all");
  const [chartMode, setChartMode] = useState<"trend" | "bars">("trend");
  const [focusedTeacherId, setFocusedTeacherId] = useState<string | null>(null);
  const [donutTier, setDonutTier] = useState<PerformanceTier>("Excellent");
  const [inspectedTeacher, setInspectedTeacher] =
    useState<TeacherPerformanceSummary | null>(null);

  const fetchPerformance = useCallback(
    async (monthParam?: string) => {
      setLoading(true);
      setError("");
      try {
        const qs = monthParam ? `?month=${encodeURIComponent(monthParam)}` : "";
        const res = await fetch(`/api/teacher-performance${qs}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as ApiResponse;
        if (!res.ok) {
          throw new Error(json.error || "Unable to load teacher performance.");
        }
        setData(json);
        if (!monthParam && json.billingMonth) {
          setSelectedMonth(json.billingMonth);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load performance."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchPerformance(selectedMonth || undefined);
  }, [selectedMonth, fetchPerformance]);

  const monthOptions = useMemo(() => {
    const months = data?.availableMonths || (selectedMonth ? [selectedMonth] : []);
    return months.map((m) => ({
      value: m,
      label: formatMonthLabel(m),
    }));
  }, [data?.availableMonths, selectedMonth]);

  const filteredTeachers = useMemo(() => {
    const rows = data?.teachers || [];
    const q = searchQuery.trim().toLowerCase();

    return rows.filter((t) => {
      if (filter === "teaching" && !t.isAcademicStaff) return false;
      if (filter === "with_results" && !t.hasExamData) return false;
      if (
        filter === "attention" &&
        t.tier !== "Needs Attention"
      ) {
        return false;
      }

      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.subjects.toLowerCase().includes(q) ||
        t.classesTaught.toLowerCase().includes(q) ||
        (t.formTeacherClass || "").toLowerCase().includes(q)
      );
    });
  }, [data?.teachers, filter, searchQuery]);

  // Top chart slice: evaluated teaching staff first, then punctual staff (max 10 for crisp SVG curve & bars)
  const chartTeachers = useMemo(() => {
    const base = filteredTeachers.length > 0 ? filteredTeachers : data?.teachers || [];
    const academic = base.filter((t) => t.hasExamData || t.isAcademicStaff);
    return (academic.length > 0 ? academic : base).slice(0, 10);
  }, [filteredTeachers, data?.teachers]);

  const activeChartTeacher = useMemo(() => {
    if (chartTeachers.length === 0) return null;
    if (focusedTeacherId) {
      const found = chartTeachers.find((t) => t.teacherId === focusedTeacherId);
      if (found) return found;
    }
    return chartTeachers[0];
  }, [chartTeachers, focusedTeacherId]);

  const chartGeom = useMemo(() => {
    const w = 360;
    const h = 118;
    const padX = 20;
    const padTop = 12;
    const padBot = 12;
    const usableW = w - padX * 2;
    const usableH = h - padTop - padBot;
    const n = chartTeachers.length;

    if (n === 0) {
      return {
        puncPts: [] as Array<{ x: number; y: number; teacher: TeacherPerformanceSummary }>,
        examPts: [] as Array<{ x: number; y: number; teacher: TeacherPerformanceSummary }>,
        puncLine: "",
        puncArea: "",
        examLine: "",
        w,
        h,
      };
    }

    const puncPts = chartTeachers.map((teacher, idx) => {
      const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * usableW;
      const y = padTop + usableH - (teacher.punctualityScore / 100) * usableH;
      return { x, y, teacher };
    });

    const examPts = chartTeachers.map((teacher, idx) => {
      const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * usableW;
      const scoreVal = teacher.resultPassPct !== null ? teacher.resultPassPct : 0;
      const y = padTop + usableH - (scoreVal / 100) * usableH;
      return { x, y, teacher };
    });

    const puncLine = buildSmoothPath(puncPts);
    const examLine = buildSmoothPath(examPts);
    const baseY = h - padBot;
    const puncArea =
      puncPts.length > 0
        ? `${puncLine} L ${puncPts[puncPts.length - 1].x} ${baseY} L ${puncPts[0].x} ${baseY} Z`
        : "";

    return { puncPts, examPts, puncLine, puncArea, examLine, w, h };
  }, [chartTeachers]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-3xl bg-slate-200/80" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200/60" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <p className="font-bold">Could not load Teacher Performance</p>
        <p className="mt-1 text-xs">{error}</p>
        <button
          type="button"
          onClick={() => fetchPerformance(selectedMonth || undefined)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-bold text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  // SELF MODE (Personal Teacher Portal Card)
  if (mode === "self") {
    const self =
      (teacherIdFilter
        ? data.teachers.find((t) => t.teacherId === teacherIdFilter)
        : undefined) ?? data.teachers[0];
    if (!self) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
          Your personal performance metrics will appear here once active.
        </div>
      );
    }

    const totalAppeared = self.subjectResults.reduce((s, r) => s + r.appeared, 0);
    const totalPassed = self.subjectResults.reduce((s, r) => s + r.passed, 0);
    const totalDistinctions = self.subjectResults.reduce(
      (s, r) => s + r.distinctions,
      0
    );

    return (
      <div className="space-y-4">
        {/* Compact Executive Top Summary Card (Fits cleanly on 390px mobile & 1280px desktop) */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
          {/* Row 1: Identity + Tier Badge + Overall Ring */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-heading truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                {self.fullName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-300">
                  Session {data.overview.currentSession}
                </span>
                <span className="text-slate-500">•</span>
                <span className="inline-flex items-center rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 ring-1 ring-amber-300/30">
                  {self.tier}
                </span>
              </div>
            </div>
            <ScoreDonut score={self.overallScore} size={54} strokeWidth={5} darkBg />
          </div>

          {/* Row 2: Compact Month Picker Bar */}
          <div className="mt-3 flex items-center justify-between gap-2.5">
            <span className="text-[11px] font-bold tracking-wide text-slate-300 uppercase">
              Month
            </span>
            <div className="w-44 sm:w-48">
              <CustomSelect
                value={selectedMonth || data.billingMonth}
                onChange={setSelectedMonth}
                options={monthOptions}
                size="sm"
                ariaLabel="Select performance month"
              />
            </div>
          </div>

          {/* Row 3: Crisp 3-Column Divider Strip (Zero text clipping or line wrapping!) */}
          <div className="mt-3 grid grid-cols-3 divide-x divide-white/15 rounded-2xl border border-white/12 bg-white/8 py-2.5 text-center">
            <div className="px-1.5">
              <p className="whitespace-nowrap text-[10px] font-bold text-slate-300 uppercase">
                Punctuality
              </p>
              <p className="mt-0.5 text-base font-extrabold text-emerald-300 sm:text-lg">
                {self.punctualityScore}%
              </p>
            </div>
            <div className="px-1.5">
              <p className="whitespace-nowrap text-[10px] font-bold text-slate-300 uppercase">
                Exam Pass
              </p>
              <p className="mt-0.5 text-base font-extrabold text-amber-300 sm:text-lg">
                {self.resultPassPct !== null ? `${self.resultPassPct}%` : "Pending"}
              </p>
            </div>
            <div className="px-1.5">
              <p className="whitespace-nowrap text-[10px] font-bold text-slate-300 uppercase">
                Avg Marks
              </p>
              <p className="mt-0.5 text-base font-extrabold text-sky-300 sm:text-lg">
                {self.resultAvgPct !== null ? `${self.resultAvgPct}%` : "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Two Pillars Side-by-Side */}
        <div
          className={`grid grid-cols-1 gap-4 ${
            compact ? "" : "lg:grid-cols-2"
          }`}
        >
          {/* Punctuality Breakdown */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-[#0F2942]">
                    Punctuality &amp; Leaves
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {formatMonthLabel(data.billingMonth)}
                  </p>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-xl bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                {self.punctualityScore}%
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 px-2 py-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Leaves
                </p>
                <p className="mt-0.5 text-base font-extrabold text-[#0F2942]">
                  {self.totalFullDayLeaves}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Late / Early
                </p>
                <p className="mt-0.5 text-base font-extrabold text-amber-700">
                  {self.lateCount + self.earlyCount}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Missed Mins
                </p>
                <p className="mt-0.5 text-base font-extrabold text-slate-700">
                  {self.missedMinutes}m
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {self.punctualityEvents.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  100% Punctual — zero leaves or late entries this month!
                </div>
              ) : (
                self.punctualityEvents.slice(0, 5).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F2942]">{ev.label}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {ev.detail}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10.5px] font-bold text-slate-600 shadow-2xs">
                      {formatDateDMY(ev.date)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Academic Result Breakdown */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Award className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-[#0F2942]">
                    Exam Results
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Award Rolls ({data.overview.currentSession})
                  </p>
                </div>
              </div>
              {self.resultPassPct !== null ? (
                <span className="shrink-0 whitespace-nowrap rounded-xl bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                  {self.resultPassPct}% Pass
                </span>
              ) : (
                <span className="shrink-0 whitespace-nowrap rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                  Pending
                </span>
              )}
            </div>

            {!self.hasExamData ? (
              <div className="mt-3.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                <BookOpen className="mx-auto h-5 w-5 text-slate-400" />
                <p className="mt-1.5 text-xs font-bold text-slate-700">
                  No Exam Results Yet ({data.overview.currentSession})
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Class &amp; subject pass rates and averages will appear here
                  automatically once Award Roll marks are entered.
                </p>
              </div>
            ) : (
              <div className="mt-3.5 space-y-3">
                {/* At-a-Glance Exam Totals */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 px-2 py-2">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Appeared
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-[#0F2942]">
                      {totalAppeared}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 px-2 py-2">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase">
                      Passed
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-emerald-800">
                      {totalPassed}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 px-2 py-2">
                    <p className="text-[10px] font-bold text-amber-800 uppercase">
                      75%+ Dist.
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-amber-900">
                      {totalDistinctions}
                    </p>
                  </div>
                </div>

                {/* Per-Class & Subject Result Cards */}
                <div className="space-y-2">
                  {self.subjectResults.map((sr) => (
                    <div
                      key={`${sr.rollId}-${sr.subject}`}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            Class {sr.className} • {sr.subject}
                          </p>
                          <p className="mt-0.5 text-[10.5px] font-medium text-slate-500">
                            {sr.examName} Exam • {sr.passed}/{sr.appeared} Passed
                            {sr.distinctions > 0
                              ? ` • ${sr.distinctions} Dist.`
                              : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            sr.isPublished
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {sr.isPublished ? "Published" : "Draft"}
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-600">
                            <span>Pass Rate</span>
                            <span className="text-emerald-700">{sr.passPct}%</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                              style={{ width: `${Math.min(100, sr.passPct)}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-600">
                            <span>Class Avg</span>
                            <span className="text-[#0F2942]">{sr.avgPct}%</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-700"
                              style={{ width: `${Math.min(100, sr.avgPct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MANAGE MODE (Admin & Principal Monitoring View)
  const { overview } = data;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Control Strip & Month Selector */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942]/8 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wider text-[#0F2942] uppercase">
              <BarChart3 className="h-3 w-3 text-amber-500" /> Performance Analytics
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
              Exam Results + Punctuality Only
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Tap any chart bar or faculty card to inspect leaves, late arrivals, and
            subject-wise Award Roll results.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-44 sm:w-48">
            <CustomSelect
              value={selectedMonth || data.billingMonth}
              onChange={setSelectedMonth}
              options={monthOptions}
              size="sm"
              ariaLabel="Select billing month"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchPerformance(selectedMonth || undefined)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0F2942] transition hover:bg-slate-100 disabled:opacity-50"
            title="Refresh performance analytics"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Top 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/50 p-4 shadow-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              School Punctuality
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2942]">
              {overview.avgPunctualityScore}%
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
              {overview.perfectPunctualityCount} / {overview.totalTeachers} 100% Punctual
            </p>
          </div>
          <ScoreDonut score={overview.avgPunctualityScore} size={54} strokeWidth={5} />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/50 p-4 shadow-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Exam Result Pass %
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F2942]">
              {overview.avgResultPassPct !== null
                ? `${overview.avgResultPassPct}%`
                : "Awaiting"}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-amber-800">
              {overview.evaluatedWithResultsCount > 0
                ? `Avg Marks ${overview.avgResultAvgPct}% • ${overview.evaluatedWithResultsCount} Faculty`
                : "Awaiting Award Roll Marks"}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-700">
            <GraduationCap className="h-6 w-6" />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#0F2942]/15 bg-gradient-to-br from-[#0F2942] to-[#163B5E] p-4 text-white shadow-xs">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              Performance Index
            </p>
            <p className="mt-1 text-2xl font-extrabold text-white">
              {overview.avgOverallScore}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-200">
              {overview.tierCounts.Excellent} Excellent • {overview.tierCounts.Strong} Strong
            </p>
          </div>
          <ScoreDonut score={overview.avgOverallScore} size={54} strokeWidth={5} darkBg />
        </div>
      </div>

      {/* Executive 12-Column Chart: Smooth Curved Trend / Bars + Interactive Standing Donut */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Left 8 cols: Smooth Trend Curve + Bars Toggle */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                  Faculty Trend (Punctuality vs Exam Results)
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Tap any point or bar to preview metrics &amp; open breakdown
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10.5px] font-extrabold">
              <button
                type="button"
                onClick={() => setChartMode("trend")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  chartMode === "trend"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Trend
              </button>
              <button
                type="button"
                onClick={() => setChartMode("bars")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  chartMode === "bars"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Bars
              </button>
            </div>
          </div>

          {/* Active Teacher Quick Readout Bar */}
          {activeChartTeacher && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
              <div className="min-w-0">
                <span className="font-extrabold text-[#0F2942]">
                  {activeChartTeacher.fullName}
                </span>
                <span className="ml-1.5 text-[10px] font-bold text-slate-400">
                  ({activeChartTeacher.teacherCode})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-bold">
                <span className="text-[#0F2942]">
                  Punctuality: {activeChartTeacher.punctualityScore}%
                </span>
                <span className="text-amber-700">
                  Exam:{" "}
                  {activeChartTeacher.resultPassPct !== null
                    ? `${activeChartTeacher.resultPassPct}% Pass (Avg ${activeChartTeacher.resultAvgPct}%)`
                    : "Awaiting"}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedTeacher(activeChartTeacher)}
                  className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10px] font-extrabold text-amber-300 transition hover:bg-[#163B5E]"
                >
                  Inspect →
                </button>
              </div>
            </div>
          )}

          {chartTeachers.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No staff match the current filter.
            </p>
          ) : chartMode === "trend" ? (
            <div className="mt-3">
              <div className="flex items-center justify-end gap-3 text-[10.5px] font-bold pb-1">
                <span className="inline-flex items-center gap-1.5 text-[#0F2942]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0F2942]" />
                  Punctuality %
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                  Exam Pass %
                </span>
              </div>

              <svg
                viewBox={`0 0 ${chartGeom.w} ${chartGeom.h}`}
                className="h-40 w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="emphssPerfNavyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F2942" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0F2942" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {[18, 46, 74, 102].map((y) => (
                  <line
                    key={y}
                    x1="14"
                    x2={chartGeom.w - 14}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                ))}

                {chartGeom.puncArea && (
                  <path d={chartGeom.puncArea} fill="url(#emphssPerfNavyGrad)" />
                )}
                {chartGeom.examLine && (
                  <path
                    d={chartGeom.examLine}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )}
                {chartGeom.puncLine && (
                  <path
                    d={chartGeom.puncLine}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                  />
                )}

                {chartGeom.examPts.map((pt) => {
                  const isSel =
                    activeChartTeacher?.teacherId === pt.teacher.teacherId;
                  return (
                    <circle
                      key={`ex-${pt.teacher.teacherId}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={isSel ? 5 : 3.2}
                      fill="#F59E0B"
                      stroke="#FFFFFF"
                      strokeWidth="1.75"
                      onClick={() => setFocusedTeacherId(pt.teacher.teacherId)}
                      onDoubleClick={() => setInspectedTeacher(pt.teacher)}
                      className="cursor-pointer transition-all"
                    />
                  );
                })}

                {chartGeom.puncPts.map((pt) => {
                  const isSel =
                    activeChartTeacher?.teacherId === pt.teacher.teacherId;
                  return (
                    <circle
                      key={`pn-${pt.teacher.teacherId}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={isSel ? 5.5 : 3.5}
                      fill={isSel ? "#10B981" : "#0F2942"}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      onClick={() => setFocusedTeacherId(pt.teacher.teacherId)}
                      onDoubleClick={() => setInspectedTeacher(pt.teacher)}
                      className="cursor-pointer transition-all"
                    />
                  );
                })}
              </svg>

              <div className="mt-1.5 grid grid-cols-5 gap-1 sm:grid-cols-10">
                {chartTeachers.map((t) => {
                  const isSel = activeChartTeacher?.teacherId === t.teacherId;
                  return (
                    <button
                      key={t.teacherId}
                      type="button"
                      onClick={() => setFocusedTeacherId(t.teacherId)}
                      className={`truncate rounded-lg px-1 py-1 text-[10px] font-extrabold transition ${
                        isSel
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-500 hover:bg-slate-100 hover:text-[#0F2942]"
                      }`}
                    >
                      {t.fullName.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto pb-1">
              <div className="flex min-w-[520px] items-end gap-2.5 border-b border-slate-200 px-2 pt-3 pb-1">
                {chartTeachers.map((t) => {
                  const firstName = t.fullName.split(" ")[0];
                  const passHeight = t.resultPassPct !== null ? t.resultPassPct : 0;
                  const isSel = activeChartTeacher?.teacherId === t.teacherId;

                  return (
                    <button
                      key={t.teacherId}
                      type="button"
                      onClick={() => {
                        setFocusedTeacherId(t.teacherId);
                        setInspectedTeacher(t);
                      }}
                      className={`group flex flex-1 flex-col items-center gap-1 rounded-xl px-1 pt-2 pb-1 text-center transition ${
                        isSel ? "bg-slate-100/90" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex h-32 items-end gap-1">
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 text-[9.5px] font-bold text-[#0F2942]">
                            {t.punctualityScore}
                          </span>
                          <div
                            className="w-3.5 rounded-t-md bg-[#0F2942] transition-all duration-700 group-hover:bg-[#163B5E]"
                            style={{
                              height: `${Math.max(8, (t.punctualityScore / 100) * 100)}px`,
                            }}
                          />
                        </div>
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 text-[9.5px] font-bold text-amber-700">
                            {t.resultPassPct !== null ? Math.round(t.resultPassPct) : "—"}
                          </span>
                          <div
                            className={`w-3.5 rounded-t-md transition-all duration-700 ${
                              t.resultPassPct !== null
                                ? "bg-amber-400 group-hover:bg-amber-500"
                                : "border border-dashed border-slate-300 bg-slate-100"
                            }`}
                            style={{
                              height:
                                t.resultPassPct !== null
                                  ? `${Math.max(8, (passHeight / 100) * 100)}px`
                                  : "16px",
                            }}
                          />
                        </div>
                      </div>
                      <p className="w-full truncate pt-1 text-[10px] font-bold text-[#0F2942]">
                        {firstName}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 cols: Interactive Standing Donut Breakdown */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 lg:col-span-4">
          <div>
            <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
              Standing Distribution
            </h3>
            <p className="text-[10.5px] text-slate-500">
              Tap a performance tier to inspect faculty share
            </p>
          </div>

          {(() => {
            const total = Math.max(1, overview.totalTeachers);
            const count = overview.tierCounts[donutTier] || 0;
            const sharePct = Math.round((count / total) * 100);
            const r = 42;
            const circ = 2 * Math.PI * r;
            const offset = circ - (sharePct / 100) * circ;
            const strokeMap: Record<PerformanceTier, string> = {
              Excellent: "#10B981",
              Strong: "#0F2942",
              Satisfactory: "#F59E0B",
              "Needs Attention": "#E11D48",
            };

            return (
              <>
                <div className="my-4 flex flex-col items-center justify-center">
                  <div className="relative inline-flex items-center justify-center">
                    <svg width="112" height="112" className="-rotate-90">
                      <circle
                        cx="56"
                        cy="56"
                        r={r}
                        fill="none"
                        stroke="#E2E8F0"
                        strokeWidth="10"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={r}
                        fill="none"
                        stroke={strokeMap[donutTier]}
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={offset}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <p className="font-heading text-lg font-black text-[#0F2942]">
                        {sharePct}%
                      </p>
                      <p className="text-[9.5px] font-bold text-slate-500">
                        {count} Staff
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {(
                    [
                      { key: "Excellent", range: "90%+", dot: "bg-emerald-500" },
                      { key: "Strong", range: "75–89%", dot: "bg-[#0F2942]" },
                      { key: "Satisfactory", range: "60–74%", dot: "bg-amber-400" },
                      { key: "Needs Attention", range: "Below 60%", dot: "bg-rose-500" },
                    ] as Array<{ key: PerformanceTier; range: string; dot: string }>
                  ).map((item) => {
                    const active = donutTier === item.key;
                    const itemCount = overview.tierCounts[item.key] || 0;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setDonutTier(item.key)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-bold transition ${
                          active
                            ? "border-[#0F2942] bg-[#0F2942] text-white shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dot}`} />
                          <span>{item.key}</span>
                          <span className={`text-[9.5px] font-semibold ${active ? "text-slate-300" : "text-slate-400"}`}>
                            ({item.range})
                          </span>
                        </span>
                        <span className={active ? "text-amber-300" : "text-slate-600"}>
                          {itemCount} Staff
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All Staff (${data.teachers.length})` },
              {
                id: "teaching",
                label: `Teaching (${data.teachers.filter((t) => t.isAcademicStaff).length})`,
              },
              {
                id: "with_results",
                label: `With Results (${overview.evaluatedWithResultsCount})`,
              },
              {
                id: "attention",
                label: `Needs Attention (${overview.tierCounts["Needs Attention"]})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? "bg-[#0F2942] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, subject, class..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-8 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
          />
        </div>
      </div>

      {/* Faculty Performance Cards Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {filteredTeachers.map((t) => (
          <button
            key={t.teacherId}
            type="button"
            onClick={() => setInspectedTeacher(t)}
            className="group flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs transition hover:border-[#0F2942]/30 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-[#0F2942]/8 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                    {t.teacherCode}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getTierBadgeClasses(
                      t.tier
                    )}`}
                  >
                    {t.tier}
                  </span>
                </div>
                <h4 className="mt-1.5 truncate text-sm font-extrabold text-[#0F2942] group-hover:text-amber-700">
                  {t.fullName}
                </h4>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {t.formTeacherClass
                    ? `Form ${t.formTeacherClass} • ${t.subjects}`
                    : `${t.roleSummary}${t.subjects ? ` • ${t.subjects}` : ""}`}
                </p>
              </div>

              <ScoreDonut score={t.overallScore} size={50} strokeWidth={4.5} />
            </div>

            {/* Clean 2-Pillar Metrics Bar */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
              <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
                <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800 uppercase">
                  <span>Punctuality</span>
                  <span>{t.punctualityScore}%</span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-600">
                  {t.totalFullDayLeaves}L • {t.lateCount + t.earlyCount} Late/Early
                </p>
              </div>

              <div
                className={`rounded-xl px-3 py-2 ${
                  t.hasExamData ? "bg-amber-50/80" : "bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 uppercase">
                  <span>Exam Results</span>
                  <span className={t.hasExamData ? "text-amber-800" : "text-slate-400"}>
                    {t.resultPassPct !== null ? `${t.resultPassPct}%` : "Awaiting"}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-600">
                  {t.hasExamData
                    ? `Avg ${t.resultAvgPct}% • ${t.subjectResults.length} Subj`
                    : t.isAcademicStaff
                    ? "No marks recorded"
                    : "Admin / Non-Teaching"}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-[#0F2942]/80">
              <span className="truncate text-slate-400">
                {t.classesTaught || t.roleSummary}
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[#0F2942] group-hover:translate-x-0.5 transition">
                Inspect <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Animated Teacher Detail Modal */}
      {inspectedTeacher && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2942]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setInspectedTeacher(null)}
        >
          <div
            className="animate-emphss-pop relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-r from-[#0F2942] to-[#163B5E] px-5 py-4 text-white">
              <div className="flex min-w-0 items-center gap-3">
                <ScoreDonut
                  score={inspectedTeacher.overallScore}
                  size={52}
                  strokeWidth={5}
                  darkBg
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                      {inspectedTeacher.teacherCode}
                    </span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                      {inspectedTeacher.tier}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-base font-extrabold text-white">
                    {inspectedTeacher.fullName}
                  </h3>
                  <p className="truncate text-[11px] text-slate-200">
                    {inspectedTeacher.roleSummary} •{" "}
                    {inspectedTeacher.classesTaught || "N/A"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedTeacher(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Close detail modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              {/* Modal Pillar 1: Punctuality */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#0F2942] uppercase">
                    <CalendarDays className="h-4 w-4 text-emerald-600" />
                    Punctuality Breakdown ({formatMonthLabel(inspectedTeacher.billingMonth)})
                  </h4>
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                    {inspectedTeacher.punctualityScore}%
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Approved Leaves
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-[#0F2942]">
                      {inspectedTeacher.approvedLeaveDays}d
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Manual Absences
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-[#0F2942]">
                      {inspectedTeacher.extraFullDays}d
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Late / Early
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-amber-700">
                      {inspectedTeacher.lateCount}L / {inspectedTeacher.earlyCount}E
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Missed Time
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-slate-700">
                      {inspectedTeacher.missedMinutes} mins
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1.5">
                  {inspectedTeacher.punctualityEvents.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800">
                      <UserCheck className="h-4 w-4 text-emerald-600" />
                      Zero leaves, late arrivals, or early departures in{" "}
                      {formatMonthLabel(inspectedTeacher.billingMonth)}.
                    </div>
                  ) : (
                    inspectedTeacher.punctualityEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#0F2942]">
                            {ev.label}:{" "}
                          </span>
                          <span className="text-slate-600">{ev.detail}</span>
                        </div>
                        <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600">
                          {formatDateDMY(ev.date)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Modal Pillar 2: Award Roll Results */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#0F2942] uppercase">
                    <TrendingUp className="h-4 w-4 text-amber-500" />
                    Academic Results (Award Rolls)
                  </h4>
                  {inspectedTeacher.resultPassPct !== null ? (
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                      Pass {inspectedTeacher.resultPassPct}% • Avg{" "}
                      {inspectedTeacher.resultAvgPct}%
                    </span>
                  ) : (
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">
                      Awaiting Exam Data
                    </span>
                  )}
                </div>

                {!inspectedTeacher.hasExamData ? (
                  <div className="mt-2.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                    No Award Roll exam marks have been entered yet for{" "}
                    <strong>{inspectedTeacher.fullName}</strong>&apos;s assigned
                    classes ({inspectedTeacher.classesTaught || "N/A"}) &amp;
                    subjects ({inspectedTeacher.subjects || "N/A"}).
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    {inspectedTeacher.subjectResults.map((sr) => (
                      <div
                        key={`${sr.rollId}-${sr.subject}`}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-extrabold text-[#0F2942]">
                              {sr.className} — {sr.subject}{" "}
                              <span className="font-semibold text-slate-500">
                                ({sr.examName})
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-600">
                              Appeared: <strong>{sr.appeared}</strong> • Passed:{" "}
                              <strong>{sr.passed}</strong> • Distinctions (75%+):{" "}
                              <strong>{sr.distinctions}</strong>
                              {sr.absentCount > 0
                                ? ` • Absent: ${sr.absentCount}`
                                : ""}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              sr.isPublished
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {sr.isPublished ? "Published" : "Draft"}
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-3">
                          <div>
                            <div className="flex justify-between text-[10.5px] font-bold text-slate-600">
                              <span>Pass Rate</span>
                              <span className="text-emerald-700">{sr.passPct}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${Math.min(100, sr.passPct)}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10.5px] font-bold text-slate-600">
                              <span>Average Score</span>
                              <span className="text-amber-700">{sr.avgPct}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-amber-500"
                                style={{ width: `${Math.min(100, sr.avgPct)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
