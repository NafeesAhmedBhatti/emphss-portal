"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateDMY } from "@/lib/constants";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTHS = [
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
] as const;

function parseIso(iso: string): { y: number; m: number; d: number } {
  const match = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return {
      y: Number.parseInt(match[1], 10),
      m: Number.parseInt(match[2], 10) - 1,
      d: Number.parseInt(match[3], 10),
    };
  }
  const now = new Date();
  return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function getTodayIso(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

/**
 * Official EMPHSS Royal Navy & Gold Date Picker — replaces raw native browser `<input type="date">`.
 * Displays crisp `DD-MM-YYYY` and opens a portal-positioned Royal Calendar popover.
 */
export function RoyalDatePicker({
  value,
  onChange,
  ariaLabel = "Select Date",
  placeholder = "Select Date",
  min,
  max,
  clearable = false,
  size = "md",
  align = "left",
  disabled = false,
  className = "",
}: {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  clearable?: boolean;
  size?: "sm" | "md";
  align?: "left" | "right";
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseIso(value), [value]);
  const [viewYear, setViewYear] = useState(parsed.y);
  const [viewMonth, setViewMonth] = useState(parsed.m);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setViewYear(parsed.y);
      setViewMonth(parsed.m);
    }
  }, [open, parsed.y, parsed.m]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setPos(null);
      return;
    }
    function updatePos() {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popW = Math.min(292, vw - 24);
      const popH = 330;
      const spaceBelow = vh - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < popH && spaceAbove > spaceBelow;

      let left: number | undefined;
      let right: number | undefined;
      if (align === "right") {
        right = Math.max(12, Math.min(vw - rect.right, vw - popW - 12));
      } else {
        left = Math.max(12, Math.min(rect.left, vw - popW - 12));
      }

      setPos({
        ...(openUp ? { bottom: vh - rect.top + 6 } : { top: rect.bottom + 6 }),
        ...(left !== undefined ? { left } : {}),
        ...(right !== undefined ? { right } : {}),
      });
    }
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, align]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{
      iso: string;
      day: number;
      inMonth: boolean;
    }> = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const m = viewMonth === 0 ? 11 : viewMonth - 1;
      const y = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ iso: toIso(y, m, d), day: d, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIso(viewYear, viewMonth, d), day: d, inMonth: true });
    }
    while (cells.length < 42) {
      const d = cells.length - (firstWeekday + daysInMonth) + 1;
      const m = viewMonth === 11 ? 0 : viewMonth + 1;
      const y = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ iso: toIso(y, m, d), day: d, inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = getTodayIso();

  function shiftMonth(delta: number) {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setViewMonth(nextM);
    setViewYear(nextY);
  }

  return (
    <div ref={triggerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-left transition-all outline-none ${
          size === "sm" ? "h-10 px-3 text-xs" : "h-11 px-3.5 text-sm"
        } ${
          open
            ? "border-[#0F2942] shadow-sm ring-2 ring-[#0F2942]/15"
            : "border-slate-300 shadow-2xs hover:border-[#0F2942]/50"
        } ${disabled ? "cursor-not-allowed bg-slate-50 opacity-60" : "cursor-pointer"}`}
      >
        <span className={value ? "font-bold text-[#0F2942]" : "font-medium text-slate-400"}>
          {value ? formatDateDMY(value) : placeholder}
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${
            open
              ? "bg-[#0F2942] text-amber-300"
              : "bg-slate-100 text-[#0F2942]"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
        </span>
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: "fixed",
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              right: pos.right,
              width: "min(292px, calc(100vw - 24px))",
              zIndex: 9999,
            }}
            className="overflow-hidden rounded-2xl border-2 border-[#0F2942]/15 bg-white shadow-[0_18px_42px_-12px_rgba(15,41,66,0.34)] ring-1 ring-amber-400/30"
          >
            {/* Royal Navy & Gold Month Header */}
            <div className="flex items-center justify-between bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-3 py-2.5 text-white">
              <button
                type="button"
                aria-label="Previous Month"
                onClick={() => shiftMonth(-1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-amber-300 transition hover:bg-white/20"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-heading text-xs font-extrabold tracking-wide text-white">
                {MONTHS[viewMonth]}{" "}
                <span className="text-amber-300">{viewYear}</span>
              </span>
              <button
                type="button"
                aria-label="Next Month"
                onClick={() => shiftMonth(1)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-amber-300 transition hover:bg-white/20"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Header & Day Grid */}
            <div className="p-2.5">
              <div className="mb-1 grid grid-cols-7 text-center">
                {WEEKDAYS.map((wd) => (
                  <span
                    key={wd}
                    className="py-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase"
                  >
                    {wd}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {calendarCells.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  const outOfRange =
                    Boolean(min && cell.iso < min) ||
                    Boolean(max && cell.iso > max);
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={outOfRange}
                      onClick={() => {
                        if (outOfRange) return;
                        onChange(cell.iso);
                        setOpen(false);
                      }}
                      className={`flex h-8 w-full items-center justify-center rounded-lg text-xs font-bold transition ${
                        outOfRange
                          ? "cursor-not-allowed text-slate-200"
                          : isSelected
                            ? "bg-[#0F2942] font-extrabold text-amber-300 shadow-xs ring-2 ring-amber-400/50"
                            : isToday
                              ? "border border-amber-400 bg-amber-50 font-extrabold text-[#0F2942] hover:bg-amber-100"
                              : cell.inMonth
                                ? "text-[#0F2942] hover:bg-slate-100"
                                : "text-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              {/* Clean Footer Bar */}
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(
                      (min && todayIso < min) || (max && todayIso > max)
                    )}
                    onClick={() => {
                      onChange(todayIso);
                      setOpen(false);
                    }}
                    className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:opacity-40"
                  >
                    Today
                  </button>
                  {clearable && value && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange("");
                        setOpen(false);
                      }}
                      className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
