"use client";

import { useCallback, useEffect, useState } from "react";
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

export function AdminAttendanceCommandDesk() {
  const [tab, setTab] = useState<"overview" | "roll-call" | "holidays">(
    "overview"
  );
  const [date, setDate] = useState<string>(getTodayIstLocal);
  const [monthKey, setMonthKey] = useState<string>(() =>
    getTodayIstLocal().slice(0, 7)
  );
  const [targetClass, setTargetClass] = useState<string>("");

  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [holidayDate, setHolidayDate] = useState<string>(getTodayIstLocal);
  const [holidayTitle, setHolidayTitle] = useState<string>("");
  const [savingHoliday, setSavingHoliday] = useState<boolean>(false);
  const [holidayMsg, setHolidayMsg] = useState<string>("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        scope: "overview",
        date,
        month: monthKey,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as OverviewResponse;
      setData(json);
      setTargetClass((prev) => prev || json.classStatuses?.[0]?.className || "LKG");
    } finally {
      setLoading(false);
    }
  }, [date, monthKey]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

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
        setHolidayMsg(`Holiday "${json.holiday.title}" saved for ${formatDateDMY(holidayDate)}.`);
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

  return (
    <div className="space-y-4">
      {/* Top Sub-Navigation & Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { id: "overview", label: "Live School Overview", icon: CalendarCheck2 },
              { id: "roll-call", label: "Mark / Register", icon: ClipboardCheck },
              {
                id: "holidays",
                label: `Holidays (${data?.holidays.length ?? 0})`,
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
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "overview" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <span className="text-[11px] font-extrabold text-[#0F2942]">
                {formatDateDMY(date)}
              </span>
              <input
                type="date"
                value={date}
                max={data?.todayIst || getTodayIstLocal()}
                onChange={(e) => {
                  if (e.target.value) {
                    setDate(e.target.value);
                    setMonthKey(e.target.value.slice(0, 7));
                  }
                }}
                aria-label="Overview Date"
                className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-[#0F2942]"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: LIVE SCHOOL OVERVIEW */}
      {tab === "overview" && (
        loading && !data ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Live Student Attendance...
          </div>
        ) : data ? (
          <div className="space-y-4">
            {/* Holiday / Sunday Banner */}
            {data.holidayForDate && (
              <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-bold text-sky-900">
                <CalendarOff className="h-4 w-4 shrink-0 text-sky-700" />
                <span>
                  {formatDateDMY(data.date)} is marked as a School Holiday:{" "}
                  <strong>{data.holidayForDate.title}</strong>
                </span>
              </div>
            )}
            {data.isSunday && !data.holidayForDate && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
                <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {formatDateDMY(data.date)} is a <strong>Sunday (Weekly Off)</strong>.
                </span>
              </div>
            )}

            {/* 4 Crisp KPI Cards */}
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
              <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                    Present Today
                  </span>
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-1 font-heading text-2xl font-black text-[#0F2942]">
                  {data.summary.presentToday}
                  {data.summary.todayPresentPct !== null && (
                    <span className="ml-1.5 text-sm font-extrabold text-emerald-600">
                      ({data.summary.todayPresentPct}%)
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
                  Out of {data.summary.totalActiveStudents} active students
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                    Classes Marked
                  </span>
                  <ClipboardCheck className="h-4 w-4 text-[#0F2942]" />
                </div>
                <p className="mt-1 font-heading text-2xl font-black text-[#0F2942]">
                  {data.summary.markedClassesCount} / {data.summary.totalClassesCount}
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold text-amber-700">
                  {data.summary.pendingClassesCount === 0
                    ? "All classes submitted!"
                    : `${data.summary.pendingClassesCount} classes pending`}
                </p>
              </div>

              <div className="rounded-2xl border border-rose-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                    Absent / Leave
                  </span>
                  <UserX className="h-4 w-4 text-rose-600" />
                </div>
                <p className="mt-1 font-heading text-2xl font-black text-rose-700">
                  {data.summary.absentToday}
                  <span className="ml-1.5 text-sm font-bold text-amber-700">
                    • {data.summary.leaveToday}L
                  </span>
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
                  On {formatDateDMY(data.date)}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                    Attendance Alerts
                  </span>
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-1 font-heading text-2xl font-black text-[#0F2942]">
                  {data.chronicAlerts.length}
                </p>
                <p className="mt-0.5 text-[10.5px] font-semibold text-rose-700">
                  3+ days absent or &lt;75% ({data.monthLabel.split(" ")[0]})
                </p>
              </div>
            </div>

            {/* Class-Wise Live Submission Tracker */}
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Class-Wise Attendance Status ({formatDateDMY(data.date)})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tap any class to mark, update, or print its monthly attendance register.
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.classStatuses.map((c) => (
                  <button
                    key={c.className}
                    type="button"
                    onClick={() => {
                      setTargetClass(c.className);
                      setTab("roll-call");
                    }}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3 text-left transition hover:shadow-xs ${
                      c.marked
                        ? "border-emerald-200 bg-emerald-50/40 hover:border-emerald-300"
                        : "border-amber-200/80 bg-amber-50/40 hover:border-amber-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-extrabold text-[#0F2942]">
                          Class {c.className}
                        </p>
                        <span className="text-[10px] font-bold text-slate-400">
                          ({c.totalStudents})
                        </span>
                      </div>
                      {c.marked ? (
                        <p className="mt-0.5 truncate text-[10.5px] font-semibold text-emerald-800">
                          {c.presentCount}P • {c.absentCount}A • {c.leaveCount}L{" "}
                          {c.markedByName ? `(${c.markedByName.split(" ")[0]})` : ""}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[10.5px] font-bold text-amber-800">
                          Pending — Tap to Mark →
                        </p>
                      )}
                    </div>
                    {c.marked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Chronic Absentee & Low Attendance (<75%) Alerts */}
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Follow-Up Alerts — 3+ Days Absent or &lt;75% ({data.monthLabel})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Students flagged automatically so Principal or Form Teachers can contact parents.
                  </p>
                </div>
                <div className="w-40">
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

              {data.chronicAlerts.length === 0 ? (
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  Zero chronic absentee alerts for {data.monthLabel}!
                </div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                  {data.chronicAlerts.map((a) => (
                    <div
                      key={a.studentId}
                      className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#0F2942]/8 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                            {a.className} • #{a.rollNumber}
                          </span>
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            {a.studentName}
                          </p>
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                            {a.reason}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          S/o {a.fatherName} • {a.present}/{a.workingDays} days ({a.pct}%)
                        </p>
                      </div>
                      {a.mobileNumber && (
                        <a
                          href={`tel:${a.mobileNumber}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100"
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-600" />
                          {a.mobileNumber}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null
      )}

      {/* TAB 2: MARK / EDIT ANY CLASS ROLL CALL & REGISTER */}
      {tab === "roll-call" && (
        <ClassAttendanceDesk
          initialClassName={targetClass || data?.classStatuses?.[0]?.className || "LKG"}
          initialDate={date}
          isAdminOrPrincipal
          onSaved={() => void loadOverview()}
        />
      )}

      {/* TAB 3: SCHOOL HOLIDAY MANAGER */}
      {tab === "holidays" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddHoliday}
            className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
          >
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Mark Official School Holiday
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Sundays are marked automatically. Add Eid, Winter Break, Rainy Days, or gazetted holidays so attendance % is never penalized.
            </p>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="date"
                required
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
              <input
                type="text"
                required
                value={holidayTitle}
                onChange={(e) => setHolidayTitle(e.target.value)}
                placeholder="Holiday title (e.g. Eid-ul-Fitr, Rainy Day)"
                className="h-10 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
              <button
                type="submit"
                disabled={savingHoliday}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50"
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
