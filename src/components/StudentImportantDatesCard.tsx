"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Compass,
  Flag,
  FlaskConical,
  GraduationCap,
  Medal,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { dateLabel } from "@/lib/academic-calendar";
import type { StudentImportantDateItem } from "@/lib/academic-calendar";

interface StudentDatesPayload {
  enabled: boolean;
  year?: number;
  sessionLabel?: string;
  studentClass?: string;
  wingLabel?: string;
  today?: string;
  items: StudentImportantDateItem[];
}

function formatRange(from: string, to: string): string {
  return from === to ? dateLabel(from) : `${dateLabel(from)} – ${dateLabel(to)}`;
}

function ItemIcon({
  category,
  title,
}: {
  category: StudentImportantDateItem["category"];
  title: string;
}) {
  if (category === "PTM") return <Users className="h-3.5 w-3.5 shrink-0" />;
  if (category === "PreBoard") return <GraduationCap className="h-3.5 w-3.5 shrink-0" />;
  if (category === "Practical") return <FlaskConical className="h-3.5 w-3.5 shrink-0" />;
  if (category === "Exam") return <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />;
  if (category === "Holiday") return <Sun className="h-3.5 w-3.5 shrink-0" />;
  if (category === "Session") return <Flag className="h-3.5 w-3.5 shrink-0" />;
  if (/sports/i.test(title)) return <Medal className="h-3.5 w-3.5 shrink-0" />;
  if (/picnic/i.test(title)) return <Compass className="h-3.5 w-3.5 shrink-0" />;
  return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
}

const BADGE_STYLES: Record<StudentImportantDateItem["category"], string> = {
  PTM: "border-violet-200 bg-violet-50 text-violet-800",
  PreBoard: "border-rose-200 bg-rose-50 text-rose-800",
  Practical: "border-orange-200 bg-orange-50 text-orange-800",
  Exam: "border-teal-200 bg-teal-50 text-teal-800",
  Event: "border-sky-200 bg-sky-50 text-sky-800",
  Holiday: "border-amber-200 bg-amber-50 text-amber-800",
  Session: "border-[#0F2942]/20 bg-[#0F2942] text-amber-300",
};

type FilterKey = "ALL" | "PTM" | "EXAMS" | "EVENTS" | "HOLIDAYS";

export function StudentImportantDatesCard({
  enabled,
  studentAuthHeaders,
}: {
  enabled: boolean;
  studentAuthHeaders: Record<string, string>;
}) {
  const [payload, setPayload] = useState<StudentDatesPayload | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("ALL");

  const authHeaderValue = studentAuthHeaders["X-Student-Token"] || "";

  useEffect(() => {
    if (!enabled) {
      setPayload(null);
      return;
    }
    let active = true;
    const headers: Record<string, string> = {};
    if (authHeaderValue) headers["X-Student-Token"] = authHeaderValue;

    fetch("/api/academic-calendar/student", {
      cache: "no-store",
      headers,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudentDatesPayload | null) => {
        if (active && data?.enabled && Array.isArray(data.items)) {
          setPayload(data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [enabled, authHeaderValue]);

  const { ptmItems, previewItems, filteredItems } = useMemo(() => {
    const all = payload?.items ?? [];
    const today = payload?.today ?? "";
    const ptms = all.filter((item) => item.category === "PTM");
    const upcoming = all.filter((item) => item.to >= today);
    const nonHolidayPool = (upcoming.length > 0 ? upcoming : all).filter(
      (item) => item.category !== "Holiday" && item.category !== "PTM"
    );
    const preview = nonHolidayPool.slice(0, 3);

    const filtered = all.filter((item) => {
      if (filter === "ALL") return true;
      if (filter === "PTM") return item.category === "PTM";
      if (filter === "EXAMS") {
        return (
          item.category === "Exam" ||
          item.category === "PreBoard" ||
          item.category === "Practical"
        );
      }
      if (filter === "EVENTS") {
        return item.category === "Event" || item.category === "Session";
      }
      return item.category === "Holiday";
    });

    return { ptmItems: ptms, previewItems: preview, filteredItems: filtered };
  }, [payload, filter]);

  if (!enabled || !payload?.enabled || payload.items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Important School Dates"
      className="no-print overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs sm:rounded-3xl"
    >
      {/* Respectful Royal Navy & Gold Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/70 bg-gradient-to-r from-[#0F2942] via-[#153758] to-[#0F2942] px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
            <CalendarDays className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="font-heading truncate text-xs font-extrabold tracking-tight text-white sm:text-sm">
              Important School Dates • Session {payload.sessionLabel}
            </h2>
            <p className="truncate text-[10.5px] font-medium text-amber-200/95">
              Respected Parents — Tailored for Class {payload.studentClass} ({payload.wingLabel})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-amber-300/40 bg-white/10 px-3 text-[11px] font-extrabold text-amber-200 transition-colors hover:bg-white/20"
        >
          <span>{expanded ? "Hide Full List" : `View All (${payload.items.length})`}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="space-y-3 p-3.5 sm:p-4">
        {/* Highlighted Class-Wing PTM Strip — Parents immediately see THEIR child's exact PTM dates */}
        {ptmItems.length > 0 && (
          <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-violet-900 uppercase">
                <Users className="h-3.5 w-3.5 text-violet-700" />
                <span>Parent–Teacher Meet (PTM) • {payload.wingLabel}</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ptmItems.map((ptm) => (
                  <span
                    key={ptm.id}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-2xs"
                  >
                    <span>{formatRange(ptm.from, ptm.to)}</span>
                  </span>
                ))}
              </div>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-violet-950/85">
              Respected Parents, kindly mark{" "}
              <strong>{ptmItems.map((p) => formatRange(p.from, p.to)).join(" & ")}</strong>{" "}
              for your ward&apos;s Parent–Teacher Meeting at EMPHSS Bawli.
            </p>
          </div>
        )}

        {/* Compact Upcoming Key Milestones Preview (when collapsed) */}
        {!expanded && previewItems.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {previewItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-2.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${BADGE_STYLES[item.category]}`}
                  >
                    <ItemIcon category={item.category} title={item.title} />
                    <span>{item.badge}</span>
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0F2942] tabular-nums">
                    {formatRange(item.from, item.to)}
                  </span>
                </div>
                <p className="text-xs font-bold leading-snug text-[#0F2942]">
                  {item.title}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Full Categorized Timeline (when expanded) */}
        {expanded && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "All Dates"],
                  ["PTM", "PTM"],
                  ["EXAMS", "Exams"],
                  ["EVENTS", "Celebrations & Events"],
                  ["HOLIDAYS", "Confirmed Holidays"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    filter === key
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1.5 bg-white px-3.5 py-2.5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${BADGE_STYLES[item.category]}`}
                      >
                        <ItemIcon category={item.category} title={item.title} />
                        <span>{item.badge}</span>
                      </span>
                      <span className="text-xs font-extrabold text-[#0F2942]">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {item.parentNote}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap text-[#0F2942] tabular-nums">
                    {formatRange(item.from, item.to)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
