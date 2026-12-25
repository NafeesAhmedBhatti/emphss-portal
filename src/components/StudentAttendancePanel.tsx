"use client";

import { useEffect, useState } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { formatDateDMY } from "@/lib/constants";

interface DayCell {
  date: string;
  dayNum: number;
  status: "P" | "A" | "L" | "H" | "SUN" | "UNMARKED";
  remark: string;
  holidayTitle: string | null;
  isSunday: boolean;
  isFuture: boolean;
  isToday: boolean;
}

interface AttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  workingDays: number;
  pct: number | null;
  roundedPct: number | null;
  autoRegularity: number | null;
  consecutiveAbsent: number;
}

interface AttendanceApiData {
  attendanceOpen: boolean;
  session: string;
  availableSessions?:string[];
  monthKey: string;
  monthLabel: string;
  availableMonths: Array<{ ym: string; label: string }>;
  days: DayCell[];
  monthSummary: AttendanceSummary;
  sessionSummary: AttendanceSummary;
  holidays: Array<{ date: string; title: string }>;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function StudentAttendancePanel({
  referenceId,
}: {
  referenceId?: string;
}) {
  const [year,setYear]=useState("");
  const [monthKey, setMonthKey] = useState<string>("");
  const [data, setData] = useState<AttendanceApiData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<DayCell | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ scope: "me" });
        if(year) params.set("session",year);
        if (monthKey) params.set("month", monthKey);
        if (referenceId) params.set("referenceId", referenceId);
        const res = await fetch(`/api/attendance?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as AttendanceApiData;
        if (!cancelled) {
          setData(json);
          if (!monthKey && json.monthKey) setMonthKey(json.monthKey);
          setSelectedDay(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [monthKey, referenceId,year]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading Attendance Calendar...
      </div>
    );
  }

  if (!data || !data.attendanceOpen) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center">
        <CalendarDays className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-2 text-sm font-extrabold text-[#0F2942]">
          Attendance View Temporarily Closed
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Student attendance records will appear here once opened by the school office.
        </p>
      </div>
    );
  }

  const firstDayOfWeek =
    data.days.length > 0
      ? new Date(`${data.days[0].date}T00:00:00Z`).getUTCDay()
      : 0;
  const leadingBlanks = Array.from({ length: firstDayOfWeek });

  return (
    <div className="space-y-4">
      {/* Royal Navy Attendance Summary Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              <CalendarCheck2 className="h-3 w-3" /> Official Attendance • Session{" "}
              {data.session}
            </span>
            <h2 className="font-heading mt-1 text-lg font-extrabold text-white">
              {data.monthLabel}
            </h2>
          </div>

          <div className="w-full sm:w-48">
            {(data.availableSessions?.length??0)>1 && <CustomSelect size="sm" ariaLabel="Attendance session" value={data.session}
              options={data.availableSessions!.map(value=>({value,label:"Session "+value}))} onChange={value=>{setYear(value);setMonthKey("")}}/>}
            <CustomSelect
              value={monthKey || data.monthKey}
              onChange={setMonthKey}
              size="sm"
              ariaLabel="Select Attendance Month"
              options={data.availableMonths.map((m) => ({
                value: m.ym,
                label: m.label,
              }))}
            />
          </div>
        </div>

        {/* Monthly vs Overall Session Metrics */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
            <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              This Month
            </p>
            <p className="mt-1 font-heading text-xl font-black text-emerald-300">
              {data.monthSummary.pct !== null ? `${data.monthSummary.pct}%` : "—"}
            </p>
            <p className="mt-0.5 text-[10.5px] text-slate-300">
              {data.monthSummary.present} / {data.monthSummary.workingDays} days
            </p>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
            <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Full Session
            </p>
            <p className="mt-1 font-heading text-xl font-black text-amber-300">
              {data.sessionSummary.pct !== null
                ? `${data.sessionSummary.pct}%`
                : "—"}
            </p>
            <p className="mt-0.5 text-[10.5px] text-slate-300">
              {data.sessionSummary.present} / {data.sessionSummary.workingDays} days
            </p>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
            <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Absent (Month)
            </p>
            <p className="mt-1 font-heading text-xl font-black text-rose-300">
              {data.monthSummary.absent}
            </p>
            <p className="mt-0.5 text-[10.5px] text-slate-300">
              Session total: {data.sessionSummary.absent}
            </p>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/8 p-3">
            <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Leave (Month)
            </p>
            <p className="mt-1 font-heading text-xl font-black text-sky-300">
              {data.monthSummary.leave}
            </p>
            <p className="mt-0.5 text-[10.5px] text-slate-300">
              Session total: {data.sessionSummary.leave}
            </p>
          </div>
        </div>
      </div>

      {/* Color Calendar Card */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
            Monthly Calendar ({data.monthLabel})
          </h3>
          <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Leave
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Sun / Holiday
            </span>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {leadingBlanks.map((_, i) => (
            <div key={`blank-${i}`} className="h-12 sm:h-14" />
          ))}

          {data.days.map((d) => {
            let boxStyle =
              "border-slate-100 bg-slate-50/70 text-slate-400";
            let badgeText = "";

            if (d.status === "P") {
              boxStyle =
                "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100";
              badgeText = "P";
            } else if (d.status === "A") {
              boxStyle =
                "border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100";
              badgeText = "A";
            } else if (d.status === "L") {
              boxStyle =
                "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100";
              badgeText = "L";
            } else if (d.status === "H") {
              boxStyle =
                "border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100";
              badgeText = "Hol";
            } else if (d.status === "SUN") {
              boxStyle = "border-slate-100 bg-slate-100/80 text-slate-400";
              badgeText = "Sun";
            }

            const isSel = selectedDay?.date === d.date;

            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`flex h-12 flex-col items-center justify-center rounded-xl border text-center transition sm:h-14 ${boxStyle} ${
                  d.isToday ? "ring-2 ring-[#0F2942]" : ""
                } ${isSel ? "scale-[1.03] shadow-sm ring-2 ring-amber-400" : ""}`}
              >
                <span className="text-xs font-extrabold tabular-nums">
                  {d.dayNum}
                </span>
                {badgeText && (
                  <span className="mt-0.5 text-[9.5px] font-black uppercase">
                    {badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Day Detail Bar */}
        {selectedDay && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#0F2942]">
              {selectedDay.status === "P" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : selectedDay.status === "A" ? (
                <XCircle className="h-4 w-4 text-rose-600" />
              ) : (
                <Clock className="h-4 w-4 text-amber-600" />
              )}
              <span>{formatDateDMY(selectedDay.date)}</span>
              <span className="text-slate-400">•</span>
              <span>
                {selectedDay.status === "P"
                  ? "Present"
                  : selectedDay.status === "A"
                    ? "Absent"
                    : selectedDay.status === "L"
                      ? "Leave"
                      : selectedDay.status === "H"
                        ? `Holiday: ${selectedDay.holidayTitle}`
                        : selectedDay.status === "SUN"
                          ? "Sunday (Weekly Off)"
                          : "Not Marked"}
              </span>
            </div>
            {selectedDay.remark && (
              <span className="text-[11px] font-semibold text-slate-600">
                Note: {selectedDay.remark}
              </span>
            )}
          </div>
        )}

        {/* Holidays in this Month */}
        {data.holidays.length > 0 && (
          <div className="mt-3 rounded-2xl border border-sky-200/70 bg-sky-50/50 p-3">
            <p className="text-[10.5px] font-extrabold tracking-wider text-sky-900 uppercase">
              School Holidays ({data.monthLabel})
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {data.holidays.map((h) => (
                <span
                  key={h.date}
                  className="rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942]"
                >
                  {formatDateDMY(h.date)} — {h.title}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
