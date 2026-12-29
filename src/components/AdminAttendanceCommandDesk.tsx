"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { ClassAttendanceDesk } from "@/components/ClassAttendanceDesk";
import { CustomSelect } from "@/components/CustomSelect";
import { EmphssDatePicker } from "@/components/EmphssDatePicker";
import { formatDateDMY } from "@/lib/constants";

interface ClassStatusItem {
  className: string;
  totalStudents: number;
  marked: boolean;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
  markedByName: string | null;
  updatedAt: string | null;
}

interface ChronicAlertItem {
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  mobileNumber: string;
  className: string;
  rollNumber: number;
  present: number;
  absent: number;
  workingDays: number;
  pct: number;
  consecutiveAbsent: number;
  reason: string;
}

interface HolidayItem {
  id: string;
  date: string;
  monthKey: string;
  title: string;
  createdBy: string;
}

interface OverviewResponse {
  session: string;
  todayIst: string;
  date: string;
  monthKey: string;
  monthLabel: string;
  isSunday: boolean;
  holidayForDate: { id: string; date: string; title: string } | null;
  availableMonths: Array<{ ym: string; label: string }>;
  summary: {
    totalActiveStudents: number;
    totalClassesCount: number;
    markedClassesCount: number;
    pendingClassesCount: number;
    presentToday: number;
    absentToday: number;
    leaveToday: number;
    todayPresentPct: number | null;
  };
  classStatuses: ClassStatusItem[];
  chronicAlerts: ChronicAlertItem[];
  holidays: HolidayItem[];
}

function getTodayIstLocal(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type WingKey = "all" | "junior" | "middle" | "senior";
type StatusFilter = "all" | "pending" | "marked";

function getClassWing(className: string): Exclude<WingKey, "all"> {
  const c = className.toLowerCase();
  if (
    c.startsWith("nursery") ||
    c.startsWith("lkg") ||
    c.startsWith("ukg") ||
    c.startsWith("1st") ||
    c.startsWith("2nd") ||
    c.startsWith("3rd")
  ) {
    return "junior";
  }
  if (c.startsWith("11th") || c.startsWith("12th")) {
    return "senior";
  }
  return "middle";
}

export function AdminAttendanceCommandDesk() {
  const [tab, setTab] = useState<"overview" | "roll-call" | "holidays">(
    "overview"
  );
  const [date, setDate] = useState<string>(getTodayIstLocal);
  const [monthKey, setMonthKey] = useState<string>(() =>
    getTodayIstLocal().slice(0, 7)
  );
  const [targetClass, setTargetClass] = useState<string>("");
  const [wingFilter, setWingFilter] = useState<WingKey>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [alertTab, setAlertTab] = useState<"all" | "shortage" | "streak">("all");

  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [holidayDate, setHolidayDate] = useState<string>(getTodayIstLocal);
  const [holidayTitle, setHolidayTitle] = useState<string>("");
  const [savingHoliday, setSavingHoliday] = useState<boolean>(false);
  const [holidayMsg, setHolidayMsg] = useState<string>("");

  const loadOverview = useCallback(async (signal?: AbortSignal) => {
    try {
      const qs = new URLSearchParams({
        scope: "overview",
        date,
        month: monthKey,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        cache: "no-store", signal,
      });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as OverviewResponse;
      if (signal?.aborted) return;
      setData(json);
      setTargetClass(
        (prev) => prev || json.classStatuses?.[0]?.className || "LKG"
      );
    } catch {
      if (!signal?.aborted) setData(null);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [date, monthKey]);

  useEffect(() => {
    const controller = new AbortController();
    // Skip the first request if the view is immediately replaced or unmounted.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadOverview(controller.signal);
    });
    return () => controller.abort();
  }, [loadOverview]);

  // Smart 60s live auto-refresh while viewing today's attendance overview (paused in background tabs)
  useEffect(() => {
    if (tab !== "overview") return;
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadOverview();
      }
    }, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void loadOverview();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tab, loadOverview]);

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    if (!holidayDate || holidayTitle.trim().length < 2) return;
    setSavingHoliday(true);
    setHolidayMsg("");
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_holiday",
          date: holidayDate,
          title: holidayTitle.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setHolidayTitle("");
        setHolidayMsg(
          `Holiday "${json.holiday.title}" saved for ${formatDateDMY(holidayDate)}.`
        );
        await loadOverview();
      } else {
        setHolidayMsg(json.error || "Unable to save holiday.");
      }
    } finally {
      setSavingHoliday(false);
    }
  }

  async function handleRemoveHoliday(id: string) {
    await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_holiday", id }),
    });
    await loadOverview();
  }

  const wingCounts = useMemo(() => {
    const classes = data?.classStatuses || [];
    const counts = {
      junior: { total: 0, marked: 0 },
      middle: { total: 0, marked: 0 },
      senior: { total: 0, marked: 0 },
    };
    for (const c of classes) {
      const w = getClassWing(c.className);
      counts[w].total += 1;
      if (c.marked) counts[w].marked += 1;
    }
    return counts;
  }, [data?.classStatuses]);

  const filteredClasses = useMemo(() => {
    const classes = data?.classStatuses || [];
    return classes.filter((c) => {
      if (wingFilter !== "all" && getClassWing(c.className) !== wingFilter) {
        return false;
      }
      if (statusFilter === "pending" && c.marked) return false;
      if (statusFilter === "marked" && !c.marked) return false;
      return true;
    });
  }, [data?.classStatuses, wingFilter, statusFilter]);

  const filteredAlerts = useMemo(() => {
    const alerts = data?.chronicAlerts || [];
    if (alertTab === "streak") return alerts.filter((a) => a.consecutiveAbsent >= 3);
    if (alertTab === "shortage") return alerts.filter((a) => a.pct < 75);
    return alerts;
  }, [data?.chronicAlerts, alertTab]);

  return (
    <div className="space-y-3.5">
      {/* Clean Single-Row Mobile-First Control Bar (3 Equal Segments + EMPHSS Date Picker) */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:flex sm:items-center sm:justify-between sm:space-y-0">
        {/* Clean 3-Segment Pill Switcher — Never wraps awkwardly on 390px mobile! */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:inline-flex">
          {(
            [
              { id: "overview", label: "Overview", icon: CalendarCheck2 },
              { id: "roll-call", label: "Roll Call", icon: ClipboardCheck },
              {
                id: "holidays",
                label: `Holidays${data?.holidays.length ? ` (${data.holidays.length})` : ""}`,
                icon: CalendarOff,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-extrabold whitespace-nowrap transition sm:px-3.5 ${
                  active
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* EMPHSS Theme Date Picker + Refresh */}
        {tab === "overview" && (
          <div className="flex items-center gap-2">
            <div className="flex-1 sm:flex-none">
              <EmphssDatePicker
                value={date}
                onChange={(next) => {
                  if (next === date && monthKey === next.slice(0, 7)) return;
                  setLoading(true);
                  setDate(next);
                  setMonthKey(next.slice(0, 7));
                }}
                maxDate={data?.todayIst || getTodayIstLocal()}
                variant="light"
                ariaLabel="Select Attendance Overview Date"
              />
            </div>
            <button
              type="button"
              onClick={() => { setLoading(true); void loadOverview(); }}
              disabled={loading}
              title="Refresh live attendance"
              aria-label="Refresh live attendance"
              className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#0F2942] transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: LIVE SCHOOL OVERVIEW */}
      {tab === "overview" &&
        (loading && data?.date !== date ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Live Student Attendance...
          </div>
        ) : data ? (
          <div className="space-y-3.5">
            {/* Holiday / Sunday Banner */}
            {data.holidayForDate && (
              <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-bold text-sky-900">
                <CalendarOff className="h-4 w-4 shrink-0 text-sky-700" />
                <span>
                  {formatDateDMY(data.date)} — School Holiday:{" "}
                  <strong>{data.holidayForDate.title}</strong>
                </span>
              </div>
            )}
            {data.isSunday && !data.holidayForDate && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
                <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {formatDateDMY(data.date)} is a{" "}
                  <strong>Sunday (Weekly Off)</strong>.
                </span>
              </div>
            )}

            {/* 4 Compact Crisp KPI Tiles (2x2 Mobile, 4-Col Desktop) */}
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                    {data.date === data.todayIst ? "Present Today" : `Present · ${formatDateDMY(data.date)}`}
                  </span>
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                </div>
                <p className="mt-1 font-heading text-xl font-black text-[#0F2942] sm:text-2xl">
                  {data.summary.presentToday}
                  {data.summary.todayPresentPct !== null && (
                    <span className="ml-1 text-xs font-extrabold text-emerald-600 sm:text-sm">
                      ({data.summary.todayPresentPct}%)
                    </span>
                  )}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-500">
                  {data.summary.totalActiveStudents} active students
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                    Classes Marked
                  </span>
                  <ClipboardCheck className="h-4 w-4 shrink-0 text-[#0F2942]" />
                </div>
                <p className="mt-1 font-heading text-xl font-black text-[#0F2942] sm:text-2xl">
                  {data.summary.markedClassesCount}
                  <span className="text-sm font-bold text-slate-400">
                    /{data.summary.totalClassesCount}
                  </span>
                </p>
                <p className="mt-0.5 truncate text-[10.5px] font-semibold text-amber-700">
                  {data.summary.pendingClassesCount === 0
                    ? "All classes done!"
                    : `${data.summary.pendingClassesCount} pending`}
                </p>
              </div>

              <div className="rounded-2xl border border-rose-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                    Absent Today
                  </span>
                  <UserX className="h-4 w-4 shrink-0 text-rose-600" />
                </div>
                <p className="mt-1 font-heading text-xl font-black text-rose-700 sm:text-2xl">
                  {data.summary.absentToday}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-500">
                  {formatDateDMY(data.date)}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">
                    Shortage Alerts
                  </span>
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                </div>
                <p className="mt-1 font-heading text-xl font-black text-[#0F2942] sm:text-2xl">
                  {data.chronicAlerts.length}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] font-semibold text-rose-700">
                  &lt;75% or 3d absent
                </p>
              </div>
            </div>

            {/* Compact Wing-Filtered Class-Wise Grid (2-Col Mobile, 4-Col Desktop — ZERO Giant List!) */}
            <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Class Status • {formatDateDMY(data.date)}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tap any class chip to mark attendance or print its register.
                  </p>
                </div>

                {/* Marked / Pending Compact Filter */}
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10.5px] font-extrabold sm:inline-flex">
                  {(
                    [
                      { id: "all", label: `All (${data.summary.totalClassesCount})` },
                      {
                        id: "pending",
                        label: `Pending (${data.summary.pendingClassesCount})`,
                      },
                      {
                        id: "marked",
                        label: `Marked (${data.summary.markedClassesCount})`,
                      },
                    ] as const
                  ).map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setStatusFilter(sf.id)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        statusFilter === sf.id
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-600 hover:text-[#0F2942]"
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean Wing Tabs (Junior / Middle / Senior) */}
              <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-slate-100 pt-2.5 text-[10.5px] font-extrabold">
                {(
                  [
                    {
                      id: "all" as const,
                      label: "All",
                      sub: `${data.summary.markedClassesCount}/${data.summary.totalClassesCount}`,
                    },
                    {
                      id: "junior" as const,
                      label: "N–3rd",
                      sub: `${wingCounts.junior.marked}/${wingCounts.junior.total}`,
                    },
                    {
                      id: "middle" as const,
                      label: "4th–10th",
                      sub: `${wingCounts.middle.marked}/${wingCounts.middle.total}`,
                    },
                    {
                      id: "senior" as const,
                      label: "11th–12th",
                      sub: `${wingCounts.senior.marked}/${wingCounts.senior.total}`,
                    },
                  ]
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWingFilter(w.id)}
                    className={`rounded-xl border px-2 py-1.5 text-center transition ${
                      wingFilter === w.id
                        ? "border-[#0F2942] bg-[#0F2942] text-white"
                        : "border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                    }`}
                  >
                    <span className="block truncate">{w.label}</span>
                    <span
                      className={`block text-[9.5px] font-bold ${
                        wingFilter === w.id ? "text-amber-300" : "text-slate-400"
                      }`}
                    >
                      {w.sub}
                    </span>
                  </button>
                ))}
              </div>

              {/* Ultra-Compact 2-Column Mobile / 4-Column Desktop Class Tiles */}
              {filteredClasses.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500">
                  No classes match this filter.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {filteredClasses.map((c) => (
                    <button
                      key={c.className}
                      type="button"
                      onClick={() => {
                        setTargetClass(c.className);
                        setTab("roll-call");
                      }}
                      className={`group flex flex-col justify-between rounded-2xl border p-2.5 text-left transition hover:shadow-xs ${
                        c.marked
                          ? "border-emerald-200 bg-emerald-50/45 hover:border-emerald-400"
                          : "border-slate-200 bg-slate-50/60 hover:border-amber-400 hover:bg-amber-50/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-extrabold text-[#0F2942]">
                          {c.className}
                        </span>
                        {c.marked ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                        {c.marked ? (
                          <span className="truncate font-extrabold text-emerald-800">
                            {c.presentCount}P · {c.absentCount}A
                          </span>
                        ) : (
                          <span className="font-bold text-amber-700">
                            Pending
                          </span>
                        )}
                        <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-extrabold text-slate-500 shadow-2xs">
                          {c.totalStudents}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clean Shortage (<75%) & 3+ Day Absentee Alerts Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                      Shortage &amp; Absentee Alerts
                    </h3>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                      {data.chronicAlerts.length} Flagged
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Automatic Shortage (&lt;75%) &amp; 3+ consecutive days absent ({data.monthLabel}).
                  </p>
                </div>

                <div className="w-full sm:w-44">
                  <CustomSelect
                    value={monthKey}
                    onChange={setMonthKey}
                    size="sm"
                    ariaLabel="Select alert month"
                    options={data.availableMonths.map((m) => ({
                      value: m.ym,
                      label: m.label,
                    }))}
                  />
                </div>
              </div>

              {data.chronicAlerts.length > 0 && (
                <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10.5px] font-extrabold sm:inline-flex">
                  {(
                    [
                      { id: "all", label: `All (${data.chronicAlerts.length})` },
                      {
                        id: "shortage",
                        label: `Shortage <75% (${data.chronicAlerts.filter((a) => a.pct < 75).length})`,
                      },
                      {
                        id: "streak",
                        label: `3+ Days (${data.chronicAlerts.filter((a) => a.consecutiveAbsent >= 3).length})`,
                      },
                    ] as const
                  ).map((at) => (
                    <button
                      key={at.id}
                      type="button"
                      onClick={() => setAlertTab(at.id)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        alertTab === at.id
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-600 hover:text-[#0F2942]"
                      }`}
                    >
                      {at.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredAlerts.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Zero Shortage (&lt;75%) or 3+ day absentee alerts for{" "}
                    {data.monthLabel}.
                  </span>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {filteredAlerts.map((a) => (
                    <div
                      key={a.studentId}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#0F2942]/8 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                            {a.className} • #{a.rollNumber}
                          </span>
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            {a.studentName}
                          </p>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                          {a.pct < 75 && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 font-extrabold text-rose-800">
                              Shortage {a.pct}% ({a.present}/{a.workingDays}d)
                            </span>
                          )}
                          {a.consecutiveAbsent >= 3 && (
                            <span className="rounded-full bg-rose-600 px-2 py-0.5 font-extrabold text-white">
                              {a.consecutiveAbsent}d Continuous Absent
                            </span>
                          )}
                        </div>
                      </div>
                      {a.mobileNumber && (
                        <a
                          href={`tel:${a.mobileNumber}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 sm:w-auto sm:gap-1.5 sm:px-3"
                          title={`Call Parent: ${a.mobileNumber}`}
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden text-[11px] font-extrabold sm:inline">
                            {a.mobileNumber}
                          </span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <p role="alert" className="rounded-xl border bg-white p-4 text-sm">
            Could not load attendance. Use Refresh to try again.
          </p>
        ))}

      {/* TAB 2: MARK / EDIT ANY CLASS ROLL CALL & REGISTER */}
      {tab === "roll-call" && (
        <ClassAttendanceDesk
          initialClassName={
            targetClass || data?.classStatuses?.[0]?.className || "LKG"
          }
          initialDate={date}
          isAdminOrPrincipal
          onSaved={() => void loadOverview()}
        />
      )}

      {/* TAB 3: SCHOOL HOLIDAY MANAGER (Uses Custom EMPHSS Date Picker!) */}
      {tab === "holidays" && (
        <div className="space-y-3.5">
          <form
            onSubmit={handleAddHoliday}
            className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
          >
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Mark Official School Holiday
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Sundays are automatic. Add Eid, Winter Break, Rainy Days, or gazetted holidays so attendance % is never penalized.
            </p>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <EmphssDatePicker
                value={holidayDate}
                onChange={setHolidayDate}
                variant="light"
                showArrows={false}
                ariaLabel="Select Holiday Date"
              />
              <input
                type="text"
                required
                value={holidayTitle}
                onChange={(e) => setHolidayTitle(e.target.value)}
                placeholder="Holiday title (e.g. Eid-ul-Fitr, Rainy Day)"
                className="h-9.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
              />
              <button
                type="submit"
                disabled={savingHoliday}
                className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50"
              >
                {savingHoliday ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Holiday
              </button>
            </div>
            {holidayMsg && (
              <p className="mt-2.5 text-xs font-bold text-emerald-700">
                {holidayMsg}
              </p>
            )}
          </form>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Recorded Holidays (Session {data?.session || "2026-27"})
            </h3>
            {!data || data.holidays.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No custom holidays added yet (all Sundays are already automatic).
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {data.holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        {h.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateDMY(h.date)} • Added by {h.createdBy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveHoliday(h.id)}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100"
                      aria-label={`Remove ${h.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
