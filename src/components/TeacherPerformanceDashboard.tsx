"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Bus,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  HelpCircle,
  RefreshCw,
  Search,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { formatDateDMY } from "@/lib/constants";
import type {
  PerformanceTier,
  SchoolPerformanceOverview,
  StaffPerformanceCategory,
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
  initialInspectTeacherId?: string;
}

type CategoryFilter = "all" | "teaching" | "admin" | "support" | "with_results";
type SortOption =
  | "score_desc"
  | "score_asc"
  | "punctuality_desc"
  | "exam_desc"
  | "name_asc";

const TIER_META: Array<{
  key: PerformanceTier;
  shortLabel: string;
  range: string;
  barClass: string;
  dotClass: string;
  activeBtnClass: string;
  badgeClass: string;
}> = [
  {
    key: "Excellent",
    shortLabel: "Excellent",
    range: "90%+",
    barClass: "bg-emerald-500",
    dotClass: "bg-emerald-500",
    activeBtnClass: "border-emerald-600 bg-emerald-600 text-white shadow-xs",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    key: "Strong",
    shortLabel: "Strong",
    range: "75–89%",
    barClass: "bg-[#0F2942]",
    dotClass: "bg-[#0F2942]",
    activeBtnClass: "border-[#0F2942] bg-[#0F2942] text-white shadow-xs",
    badgeClass: "bg-sky-50 text-[#0F2942] border-sky-200",
  },
  {
    key: "Satisfactory",
    shortLabel: "Satisfactory",
    range: "60–74%",
    barClass: "bg-amber-400",
    dotClass: "bg-amber-400",
    activeBtnClass: "border-amber-500 bg-amber-500 text-white shadow-xs",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    key: "Needs Attention",
    shortLabel: "Needs Attention",
    range: "<60%",
    barClass: "bg-rose-500",
    dotClass: "bg-rose-500",
    activeBtnClass: "border-rose-600 bg-rose-600 text-white shadow-xs",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
];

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
  const found = TIER_META.find((t) => t.key === tier);
  return found ? found.badgeClass : "bg-slate-50 text-slate-700 border-slate-200";
}

function getScoreColor(score: number): string {
  if (score >= 90) return "#10B981";
  if (score >= 75) return "#0F2942";
  if (score >= 60) return "#F59E0B";
  return "#E11D48";
}

function getBarColorClass(score: number): string {
  if (score >= 90) return "bg-emerald-500";
  if (score >= 75) return "bg-[#0F2942]";
  if (score >= 60) return "bg-amber-500";
  return "bg-rose-500";
}

function getCategoryPill(category: StaffPerformanceCategory): {
  label: string;
  classes: string;
} {
  if (category === "Support") {
    return {
      label: "Support Staff",
      classes: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  if (category === "Admin") {
    return {
      label: "Admin / Office",
      classes: "bg-slate-100 text-[#0F2942] border-slate-200",
    };
  }
  return {
    label: "Teaching",
    classes: "bg-[#0F2942]/8 text-[#0F2942] border-[#0F2942]/15",
  };
}

function getBasisExplanation(t: TeacherPerformanceSummary): string {
  if (t.evaluationBasis === "COMBINED" && t.academicScore !== null) {
    return `Overall ${t.overallScore}% = 60% Published Exam Results (${t.academicScore}%) + 40% Punctuality (${t.punctualityScore}%)`;
  }
  if (t.evaluationBasis === "PUNCTUALITY_AWAITING_EXAMS") {
    return `Overall ${t.overallScore}% = Monthly Punctuality Score (No published Award Roll marks yet for this session)`;
  }
  if (t.evaluationBasis === "PUNCTUALITY_ADMIN") {
    return `Overall ${t.overallScore}% = Monthly Punctuality & Attendance Basis (Administrative / Office Role)`;
  }
  return `Overall ${t.overallScore}% = Monthly Punctuality & Attendance Basis (Support Staff — Drivers & Peons)`;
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
      : getScoreColor(clamped);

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

export function TeacherPerformanceDashboard({
  mode,
  compact = false,
  teacherIdFilter,
  initialInspectTeacherId,
}: TeacherPerformanceDashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [tierFilter, setTierFilter] = useState<PerformanceTier | "all">("all");
  const [sortBy, setSortBy] = useState<SortOption>("score_desc");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showFormula, setShowFormula] = useState<boolean>(false);
  const [inspection, setInspection] = useState<{ source?: string; id: string | null }>();
  const inspectedId = inspection && inspection.source === initialInspectTeacherId
    ? inspection.id : initialInspectTeacherId;
  const inspectedTeacher = data?.teachers?.find(t => t.teacherId === inspectedId) ?? null;
  function setInspectedTeacher(teacher: TeacherPerformanceSummary | null) {
    setInspection({ source: initialInspectTeacherId, id: teacher?.teacherId ?? null });
  }

  const fetchPerformance = useCallback(async (monthParam?: string) => {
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
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchPerformance(selectedMonth || undefined), 0);
    return () => window.clearTimeout(timer);
  }, [selectedMonth, fetchPerformance]);

  const monthOptions = useMemo(() => {
    const months =
      data?.availableMonths || (selectedMonth ? [selectedMonth] : []);
    return months.map((m) => ({
      value: m,
      label: formatMonthLabel(m),
    }));
  }, [data?.availableMonths, selectedMonth]);

  // Step 1: Apply Category + Search filters (used for dynamic Standing Distribution bar counts!)
  const categoryScopedRows = useMemo(() => {
    const rows = data?.teachers || [];
    const q = searchQuery.trim().toLowerCase();

    return rows.filter((t) => {
      if (categoryFilter === "teaching" && t.staffCategory !== "Teaching") {
        return false;
      }
      if (categoryFilter === "admin" && t.staffCategory !== "Admin") {
        return false;
      }
      if (categoryFilter === "support" && t.staffCategory !== "Support") {
        return false;
      }
      if (categoryFilter === "with_results" && !t.hasExamData) {
        return false;
      }

      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.roleSummary.toLowerCase().includes(q) ||
        t.subjects.toLowerCase().includes(q) ||
        t.classesTaught.toLowerCase().includes(q) ||
        (t.formTeacherClass || "").toLowerCase().includes(q)
      );
    });
  }, [data?.teachers, categoryFilter, searchQuery]);

  // Dynamic tier distribution matching the current category + search scope
  const scopedTierCounts = useMemo(() => {
    const counts: Record<PerformanceTier, number> = {
      Excellent: 0,
      Strong: 0,
      Satisfactory: 0,
      "Needs Attention": 0,
    };
    for (const row of categoryScopedRows) {
      counts[row.tier] += 1;
    }
    return counts;
  }, [categoryScopedRows]);

  // Step 2: Apply active Tier Filter + Sort Order for the displayed staff list
  const visibleRows = useMemo(() => {
    const filtered =
      tierFilter === "all"
        ? categoryScopedRows
        : categoryScopedRows.filter((t) => t.tier === tierFilter);

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "score_asc") {
        if (a.overallScore !== b.overallScore) return a.overallScore - b.overallScore;
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === "punctuality_desc") {
        if (b.punctualityScore !== a.punctualityScore) {
          return b.punctualityScore - a.punctualityScore;
        }
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === "exam_desc") {
        const aVal = a.resultPassPct ?? -1;
        const bVal = b.resultPassPct ?? -1;
        if (bVal !== aVal) return bVal - aVal;
        return b.overallScore - a.overallScore;
      }
      if (sortBy === "name_asc") {
        return a.fullName.localeCompare(b.fullName);
      }
      // score_desc (default)
      if (Number(b.hasExamData) !== Number(a.hasExamData)) {
        return Number(b.hasExamData) - Number(a.hasExamData);
      }
      if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
      return a.fullName.localeCompare(b.fullName);
    });
    return sorted;
  }, [categoryScopedRows, tierFilter, sortBy]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/80" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200/60" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <p className="font-bold">Could not load Staff Performance</p>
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

  // =========================================================================
  // SELF MODE (Personal Teacher / Office Staff Performance Card)
  // =========================================================================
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
    const isAdminOnly = self.staffCategory === "Admin";

    return (
      <div className="space-y-4">
        {/* Clean Executive Top Summary Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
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

          {/* Transparent 1-line Calculation Basis */}
          <p className="mt-2.5 rounded-xl border border-white/10 bg-white/8 px-3 py-1.5 text-[11px] font-semibold text-amber-100">
            {getBasisExplanation(self)}
          </p>

          {/* Compact Month Picker Bar */}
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

          {/* Crisp Metrics Strip */}
          {isAdminOnly ? (
            <div className="mt-3 grid grid-cols-2 divide-x divide-white/15 rounded-2xl border border-white/12 bg-white/8 py-2.5 text-center">
              <div className="px-2">
                <p className="whitespace-nowrap text-[10px] font-bold text-slate-300 uppercase">
                  Punctuality
                </p>
                <p className="mt-0.5 text-base font-extrabold text-emerald-300 sm:text-lg">
                  {self.punctualityScore}%
                </p>
              </div>
              <div className="px-2">
                <p className="whitespace-nowrap text-[10px] font-bold text-slate-300 uppercase">
                  Evaluation Basis
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-amber-300 sm:text-sm">
                  Admin &amp; Office
                </p>
              </div>
            </div>
          ) : (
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
          )}
        </div>

        {/* Two Pillars Side-by-Side */}
        <div
          className={`grid grid-cols-1 gap-4 ${
            compact || isAdminOnly ? "" : "lg:grid-cols-2"
          }`}
        >
          {/* Punctuality Breakdown */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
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
                self.punctualityEvents.slice(0, 6).map((ev) => (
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

          {/* Academic Result Breakdown (Only for Teaching Staff) */}
          {!isAdminOnly && (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                    <Award className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-[#0F2942]">
                      Published Exam Results
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Published Award Rolls ({data.overview.currentSession})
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
                    No Published Exam Results Yet ({data.overview.currentSession})
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Only officially published Award Rolls are counted here. Draft
                    entries are excluded until published.
                  </p>
                </div>
              ) : (
                <div className="mt-3.5 space-y-3">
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
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Published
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
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // MANAGE MODE (Admin & Principal Executive View — Clean, Fast, Interactive)
  // =========================================================================
  const { overview } = data;
  const scopedTotal = Math.max(1, categoryScopedRows.length);
  const followUpCount =
    overview.tierCounts["Needs Attention"] + overview.tierCounts.Satisfactory;

  const toggleTier = (tier: PerformanceTier) => {
    setTierFilter((prev) => (prev === tier ? "all" : tier));
  };

  return (
    <div className="space-y-4">
      {/* ZONE 1: Compact Single-Row Control Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Staff Performance • {formatMonthLabel(data.billingMonth)}
            </h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
              Published Results + Punctuality
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {overview.teachingStaffCount} Teaching • {overview.adminStaffCount} Admin/Office •{" "}
            {overview.supportStaffCount} Support Staff (Drivers &amp; Peons)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40 sm:w-44">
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
            onClick={() => setShowFormula((v) => !v)}
            className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition ${
              showFormula
                ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
            }`}
            title="See exact scoring formula"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Formula</span>
          </button>
          <button
            type="button"
            onClick={() => fetchPerformance(selectedMonth || undefined)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0F2942] transition hover:bg-slate-100 disabled:opacity-50"
            title="Refresh staff performance"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Collapsible Formula Guide (Hidden by default so zero visual clutter!) */}
      {showFormula && (
        <div className="rounded-2xl border border-[#0F2942]/15 bg-[#0F2942] p-4 text-xs text-slate-100 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-heading text-xs font-extrabold tracking-wide text-amber-300 uppercase">
                How EMPHSS Staff Performance Is Calculated
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xl bg-white/8 p-2.5">
                  <p className="font-extrabold text-white">1. Punctuality Score (100%)</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Starts at 100%. 1st monthly leave = -3 pts (extra leaves -7 each). 1st late/early warning = -2 pts (repeats -4 each).
                  </p>
                </div>
                <div className="rounded-xl bg-white/8 p-2.5">
                  <p className="font-extrabold text-white">2. Published Exam Results (60%)</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Only officially <strong>Published</strong> Award Rolls count (Drafts excluded). Exam Score = 55% Pass Rate + 45% Class Average.
                  </p>
                </div>
                <div className="rounded-xl bg-white/8 p-2.5">
                  <p className="font-extrabold text-white">3. Role-Wise Final Rating</p>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Teaching with Published Rolls: 60% Exam + 40% Punctuality. Admin/Office, Support Staff &amp; Awaiting-Exam Staff: Punctuality Basis.
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowFormula(false)}
              className="rounded-lg bg-white/10 p-1 text-slate-200 hover:bg-white/20"
              aria-label="Close formula info"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ZONE 2: 4 Clean, Self-Explanatory KPI Tiles (2x2 Mobile, 4-Col Desktop) */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        {/* KPI 1: School Punctuality */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
              School Punctuality
            </span>
            <Clock className="h-4 w-4 shrink-0 text-emerald-600" />
          </div>
          <p className="mt-1 font-heading text-2xl font-black text-[#0F2942]">
            {overview.avgPunctualityScore}%
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-emerald-700">
            {overview.perfectPunctualityCount}/{overview.totalTeachers} Perfect •{" "}
            {overview.totalLeavesCount}L • {overview.totalLateEarlyCount} Late
          </p>
        </div>

        {/* KPI 2: Published Exam Pass % */}
        <div className="rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
              Published Exams
            </span>
            <GraduationCap className="h-4 w-4 shrink-0 text-amber-600" />
          </div>
          <p className="mt-1 font-heading text-2xl font-black text-[#0F2942]">
            {overview.avgResultPassPct !== null
              ? `${overview.avgResultPassPct}%`
              : "Awaiting"}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-amber-800">
            {overview.evaluatedWithResultsCount > 0
              ? `Avg ${overview.avgResultAvgPct}% • ${overview.evaluatedWithResultsCount}/${overview.teachingStaffCount} Faculty`
              : "Counts published rolls only"}
          </p>
        </div>

        {/* KPI 3: Clickable Excellent Shortcut */}
        <button
          type="button"
          onClick={() => {
            setCategoryFilter("all");
            toggleTier("Excellent");
          }}
          className={`rounded-2xl border p-3.5 text-left shadow-2xs transition ${
            tierFilter === "Excellent"
              ? "border-emerald-600 bg-emerald-600 text-white ring-2 ring-emerald-200"
              : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/40"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10.5px] font-extrabold tracking-wide uppercase ${
                tierFilter === "Excellent" ? "text-emerald-100" : "text-slate-500"
              }`}
            >
              Excellent (90%+)
            </span>
            <Award
              className={`h-4 w-4 shrink-0 ${
                tierFilter === "Excellent" ? "text-amber-300" : "text-emerald-600"
              }`}
            />
          </div>
          <p
            className={`mt-1 font-heading text-2xl font-black ${
              tierFilter === "Excellent" ? "text-white" : "text-[#0F2942]"
            }`}
          >
            {overview.tierCounts.Excellent}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              tierFilter === "Excellent" ? "text-emerald-100" : "text-slate-500"
            }`}
          >
            {tierFilter === "Excellent" ? "Filtered below (tap to reset)" : "Tap to view exact list"}
          </p>
        </button>

        {/* KPI 4: Clickable Follow-Up Shortcut */}
        <button
          type="button"
          onClick={() => {
            setCategoryFilter("all");
            if (overview.tierCounts["Needs Attention"] > 0) {
              toggleTier("Needs Attention");
            } else if (overview.tierCounts.Satisfactory > 0) {
              toggleTier("Satisfactory");
            } else {
              setSortBy("score_asc");
              setTierFilter("all");
            }
          }}
          className={`rounded-2xl border p-3.5 text-left shadow-2xs transition ${
            tierFilter === "Needs Attention" || tierFilter === "Satisfactory"
              ? "border-rose-600 bg-rose-600 text-white ring-2 ring-rose-200"
              : "border-slate-200 bg-white hover:border-rose-300 hover:bg-rose-50/40"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10.5px] font-extrabold tracking-wide uppercase ${
                tierFilter === "Needs Attention" || tierFilter === "Satisfactory"
                  ? "text-rose-100"
                  : "text-slate-500"
              }`}
            >
              Below 75% Staff
            </span>
            <AlertCircle
              className={`h-4 w-4 shrink-0 ${
                tierFilter === "Needs Attention" || tierFilter === "Satisfactory"
                  ? "text-amber-200"
                  : "text-rose-500"
              }`}
            />
          </div>
          <p
            className={`mt-1 font-heading text-2xl font-black ${
              tierFilter === "Needs Attention" || tierFilter === "Satisfactory"
                ? "text-white"
                : "text-[#0F2942]"
            }`}
          >
            {followUpCount}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              tierFilter === "Needs Attention" || tierFilter === "Satisfactory"
                ? "text-rose-100"
                : "text-slate-500"
            }`}
          >
            {overview.tierCounts["Needs Attention"]} Attention •{" "}
            {overview.tierCounts.Satisfactory} Satisfactory
          </p>
        </button>
      </div>

      {/* ZONE 3: Staff Category Tabs + Working Interactive Distribution Filter Bar */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs">
        {/* Category Switcher Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  id: "all",
                  label: `All Staff (${overview.totalTeachers})`,
                  icon: Users,
                },
                {
                  id: "teaching",
                  label: `Teaching (${overview.teachingStaffCount})`,
                  icon: GraduationCap,
                },
                {
                  id: "admin",
                  label: `Admin & Office (${overview.adminStaffCount})`,
                  icon: Briefcase,
                },
                {
                  id: "support",
                  label: `Support Staff (${overview.supportStaffCount})`,
                  icon: Bus,
                },
                {
                  id: "with_results",
                  label: `Published Results (${overview.evaluatedWithResultsCount})`,
                  icon: Award,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(tab.id);
                    setTierFilter("all");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-extrabold transition ${
                    active
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 100% Interactive Stacked Distribution Bar + Clickable Tier Filter Buttons */}
        <div className="mt-3.5 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-extrabold text-[#0F2942]">
              Filter by Standing Tier{" "}
              <span className="font-medium text-slate-400">
                (Click any tier to filter list below)
              </span>
            </span>
            {tierFilter !== "all" && (
              <button
                type="button"
                onClick={() => setTierFilter("all")}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942] hover:bg-slate-200"
              >
                <X className="h-3 w-3" /> Clear Tier Filter
              </button>
            )}
          </div>

          {/* Crisp Stacked Horizontal Bar */}
          <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            {TIER_META.map((item) => {
              const count = scopedTierCounts[item.key] || 0;
              if (count === 0) return null;
              const widthPct = (count / scopedTotal) * 100;
              const dimmed = tierFilter !== "all" && tierFilter !== item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleTier(item.key)}
                  title={`${item.key} (${item.range}): ${count} staff — click to filter`}
                  style={{ width: `${widthPct}%` }}
                  className={`h-full transition-all duration-300 ${item.barClass} ${
                    dimmed ? "opacity-25" : "opacity-100 hover:brightness-110"
                  }`}
                />
              );
            })}
          </div>

          {/* 4 Working Clickable Tier Filter Buttons */}
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TIER_META.map((item) => {
              const count = scopedTierCounts[item.key] || 0;
              const active = tierFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleTier(item.key)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-extrabold transition ${
                    active
                      ? item.activeBtnClass
                      : "border-slate-200 bg-slate-50 text-[#0F2942] hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        active ? "bg-white" : item.dotClass
                      }`}
                    />
                    <span className="truncate">{item.shortLabel}</span>
                  </span>
                  <span
                    className={`shrink-0 tabular-nums ${
                      active ? "text-white" : "text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="mt-3.5 flex flex-col gap-2 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ID, subject, driver..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-8 text-xs font-semibold text-[#0F2942] outline-none transition focus:border-[#0F2942] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <span className="text-[11px] font-bold text-slate-500">
              Showing{" "}
              <strong className="text-[#0F2942]">{visibleRows.length}</strong>{" "}
              {tierFilter !== "all" ? `${tierFilter} ` : ""}staff
            </span>
            <div className="w-44">
              <CustomSelect
                value={sortBy}
                onChange={(v) => setSortBy(v as SortOption)}
                size="sm"
                ariaLabel="Sort staff performance"
                options={[
                  { value: "score_desc", label: "Highest Score" },
                  { value: "score_asc", label: "Lowest Score First" },
                  { value: "punctuality_desc", label: "Best Punctuality" },
                  { value: "exam_desc", label: "Best Exam Pass %" },
                  { value: "name_asc", label: "Name (A → Z)" },
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ZONE 4: Clean Ranked Horizontal Comparison List (Fast Scannability on Desktop & Mobile) */}
      {visibleRows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-extrabold text-[#0F2942]">
            No staff match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing the tier filter or switching to &ldquo;All Staff&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter("all");
              setTierFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
          {/* Desktop Column Headers */}
          <div className="hidden grid-cols-12 items-center gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase lg:grid">
            <div className="col-span-4">Staff Member &amp; Role</div>
            <div className="col-span-3">Punctuality ({formatMonthLabel(data.billingMonth).split(" ")[0]})</div>
            <div className="col-span-3">Published Exam / Basis</div>
            <div className="col-span-2 text-right">Overall Rating</div>
          </div>

          <div className="divide-y divide-slate-100">
            {visibleRows.map((t, index) => {
              const catPill = getCategoryPill(t.staffCategory);
              const subLine =
                t.staffCategory === "Support"
                  ? t.roleSummary
                  : t.staffCategory === "Admin"
                    ? t.roleSummary
                    : t.formTeacherClass
                      ? `Form ${t.formTeacherClass}${t.subjects ? ` • ${t.subjects}` : ""}`
                      : `${t.roleSummary}${t.subjects ? ` • ${t.subjects}` : ""}`;

              return (
                <button
                  key={t.teacherId}
                  type="button"
                  onClick={() => setInspectedTeacher(t)}
                  className="group grid w-full grid-cols-1 gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50/90 lg:grid-cols-12 lg:items-center"
                >
                  {/* Col 1: Full Name, Code, Role & Mobile Overall Pill */}
                  <div className="flex items-start justify-between gap-2 lg:col-span-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-extrabold text-slate-400 tabular-nums">
                          #{index + 1}
                        </span>
                        <span className="rounded-md bg-[#0F2942]/8 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                          {t.teacherCode}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold ${catPill.classes}`}
                        >
                          {catPill.label}
                        </span>
                      </div>
                      <h4 className="mt-1 truncate text-sm font-extrabold text-[#0F2942] group-hover:text-amber-700">
                        {t.fullName}
                      </h4>
                      <p className="truncate text-[11px] font-medium text-slate-500">
                        {subLine}
                      </p>
                    </div>

                    {/* Mobile Compact Overall Score Pill */}
                    <div className="flex shrink-0 flex-col items-end lg:hidden">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold ${getTierBadgeClasses(
                          t.tier
                        )}`}
                      >
                        {t.overallScore}% • {t.tier}
                      </span>
                    </div>
                  </div>

                  {/* Col 2: Punctuality Horizontal Bar */}
                  <div className="lg:col-span-3">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600 lg:hidden">Punctuality</span>
                      <span className="font-extrabold text-[#0F2942] tabular-nums">
                        {t.punctualityScore}%
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-500">
                        {t.totalFullDayLeaves === 0 &&
                        t.lateCount + t.earlyCount === 0
                          ? "Zero exceptions"
                          : `${t.totalFullDayLeaves}L • ${t.lateCount + t.earlyCount} Late/Early`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getBarColorClass(
                          t.punctualityScore
                        )}`}
                        style={{
                          width: `${Math.max(4, Math.min(100, t.punctualityScore))}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Col 3: Published Exam Bar OR Clear Role Basis Pill */}
                  <div className="lg:col-span-3">
                    {t.hasExamData && t.resultPassPct !== null ? (
                      <>
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-slate-600 lg:hidden">Published Exams</span>
                          <span className="font-extrabold text-amber-800 tabular-nums">
                            {t.resultPassPct}% Pass
                          </span>
                          <span className="text-[10.5px] font-semibold text-slate-500">
                            Avg {t.resultAvgPct}% • {t.subjectResults.length} Subj
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all duration-500"
                            style={{
                              width: `${Math.max(4, Math.min(100, t.resultPassPct))}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : t.staffCategory === "Support" ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-900">
                        <Bus className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        <span>Support • Punctuality Basis</span>
                      </div>
                    ) : t.staffCategory === "Admin" ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10.5px] font-bold text-[#0F2942]">
                        <Briefcase className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span>Admin/Office • Punctuality Basis</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-2.5 py-1.5 text-[10.5px] font-semibold text-slate-500">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>Published Exam Pending</span>
                      </div>
                    )}
                  </div>

                  {/* Col 4: Desktop Overall Score + Inspect Arrow */}
                  <div className="hidden items-center justify-end gap-2.5 lg:col-span-2 lg:flex">
                    <div className="text-right">
                      <p className="font-heading text-base font-black text-[#0F2942] tabular-nums">
                        {t.overallScore}%
                      </p>
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold ${getTierBadgeClasses(
                          t.tier
                        )}`}
                      >
                        {t.tier}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ZONE 5: Clean Staff Performance Detail Modal */}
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
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      {getCategoryPill(inspectedTeacher.staffCategory).label}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate text-base font-extrabold text-white">
                    {inspectedTeacher.fullName}
                  </h3>
                  <p className="truncate text-[11px] text-slate-200">
                    {inspectedTeacher.roleSummary}
                    {inspectedTeacher.staffCategory === "Teaching" &&
                    inspectedTeacher.classesTaught
                      ? ` • ${inspectedTeacher.classesTaught}`
                      : ""}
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
              {/* Transparent Formula Banner */}
              <div className="rounded-2xl border border-[#0F2942]/15 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-[#0F2942]">
                {getBasisExplanation(inspectedTeacher)}
              </div>

              {/* Pillar 1: Punctuality */}
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#0F2942] uppercase">
                    <CalendarDays className="h-4 w-4 text-emerald-600" />
                    Punctuality Breakdown (
                    {formatMonthLabel(inspectedTeacher.billingMonth)})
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

              {/* Pillar 2: Published Academic Results (Teaching Staff ONLY) */}
              {inspectedTeacher.staffCategory === "Teaching" && (
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#0F2942] uppercase">
                      <TrendingUp className="h-4 w-4 text-amber-500" />
                      Published Academic Results (Award Rolls)
                    </h4>
                    {inspectedTeacher.resultPassPct !== null ? (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                        Pass {inspectedTeacher.resultPassPct}% • Avg{" "}
                        {inspectedTeacher.resultAvgPct}%
                      </span>
                    ) : (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">
                        Awaiting Published Rolls
                      </span>
                    )}
                  </div>

                  {!inspectedTeacher.hasExamData ? (
                    <div className="mt-2.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      No <strong>published</strong> Award Roll marks yet for{" "}
                      <strong>{inspectedTeacher.fullName}</strong>&apos;s assigned
                      classes ({inspectedTeacher.classesTaught || "N/A"}) &amp;
                      subjects ({inspectedTeacher.subjects || "N/A"}). Draft rolls
                      are excluded until officially published.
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
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Published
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
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
