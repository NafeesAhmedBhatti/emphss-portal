"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function getTodayIstIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatPrettyDate(iso: string, todayIso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const label = `${m[3]} ${MONTHS_SHORT[Number(m[2]) - 1]} ${m[1]}`;
  if (iso === todayIso) return `Today • ${m[3]} ${MONTHS_SHORT[Number(m[2]) - 1]}`;
  if (iso === shiftIsoDate(todayIso, -1))
    return `Yesterday • ${m[3]} ${MONTHS_SHORT[Number(m[2]) - 1]}`;
  return label;
}

export function EmphssDatePicker({
  value,
  onChange,
  maxDate,
  variant = "light",
  showArrows = true,
  ariaLabel = "Select date",
}: {
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  maxDate?: string;
  variant?: "light" | "dark";
  showArrows?: boolean;
  ariaLabel?: string;
}) {
  const todayIso = useMemo(() => getTodayIstIso(), []);
  const effectiveMax = maxDate || "";
  const safeVal = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(safeVal.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(safeVal.slice(5, 7)) - 1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [previousDate, setPreviousDate] = useState(safeVal);
  if (previousDate !== safeVal) {
    setPreviousDate(safeVal);
    setViewYear(Number(safeVal.slice(0, 4)));
    setViewMonth(Number(safeVal.slice(5, 7)) - 1);
  }

  useEffect(() => {
    if (!open) return;
    function onClickOut(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOut);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOut);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const prevDay = shiftIsoDate(safeVal, -1);
  const nextDay = shiftIsoDate(safeVal, 1);
  const canGoNext = !effectiveMax || nextDay <= effectiveMax;

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isDark = variant === "dark";

  return (
    <div ref={containerRef} className="relative inline-flex w-full sm:w-auto">
      <div
        className={`flex h-9.5 w-full items-center justify-between gap-1 rounded-xl border px-1.5 shadow-2xs sm:w-auto ${
          isDark
            ? "border-white/18 bg-white/10 text-white"
            : "border-slate-200 bg-slate-50 text-[#0F2942]"
        }`}
      >
        {showArrows && (
          <button
            type="button"
            onClick={() => onChange(prevDay)}
            aria-label="Previous day"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
              isDark
                ? "text-slate-200 hover:bg-white/15 hover:text-white"
                : "text-slate-500 hover:bg-white hover:text-[#0F2942]"
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          aria-label={ariaLabel}
          onClick={() => setOpen((v) => !v)}
          className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-extrabold whitespace-nowrap transition ${
            isDark ? "hover:bg-white/10" : "hover:bg-white"
          }`}
        >
          <CalendarDays
            className={`h-3.5 w-3.5 shrink-0 ${
              isDark ? "text-amber-300" : "text-amber-600"
            }`}
          />
          <span className="truncate">{formatPrettyDate(safeVal, todayIso)}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {showArrows && (
          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => canGoNext && onChange(nextDay)}
            aria-label="Next day"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition disabled:opacity-30 ${
              isDark
                ? "text-slate-200 hover:bg-white/15 hover:text-white"
                : "text-slate-500 hover:bg-white hover:text-[#0F2942]"
            }`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Calendar Header */}
          <div className="flex items-center justify-between bg-[#0F2942] px-3 py-2.5 text-white">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => y - 1);
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-heading text-xs font-extrabold tracking-wide text-amber-300">
              {MONTHS_LONG[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => y + 1);
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold text-slate-400">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }
                const disabled = Boolean(effectiveMax && cell.iso > effectiveMax);
                const selected = cell.iso === safeVal;
                const isToday = cell.iso === todayIso;
                const isSun = idx % 7 === 0;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(cell.iso!);
                      setOpen(false);
                    }}
                    className={`flex h-8 w-full items-center justify-center rounded-lg text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-25 ${
                      selected
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : isToday
                          ? "border border-amber-400 bg-amber-50 text-[#0F2942]"
                          : isSun
                            ? "text-rose-500 hover:bg-rose-50"
                            : "text-[#0F2942] hover:bg-slate-100"
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-800 hover:bg-amber-100"
              >
                Jump to Today
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
