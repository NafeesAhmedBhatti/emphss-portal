"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

interface StudentDisciplineData {
  hasRatings: boolean;
  pct: number;
  uniformPct: number;
  behaviorPct: number;
  disciplinePct: number;
  regularityPct: number;
  badge: { label: string; tone: "emerald" | "blue" | "amber" | "rose" };
  latestNote: string;
}

const BADGE_CLASSES: Record<string, string> = {
  emerald: "bg-emerald-100 text-emerald-800 border-emerald-200",
  blue: "bg-sky-100 text-sky-800 border-sky-200",
  amber: "bg-amber-100 text-amber-900 border-amber-200",
  rose: "bg-rose-100 text-rose-800 border-rose-200",
};

const BAR_CLASSES: Record<string, string> = {
  emerald: "from-emerald-500 to-teal-400",
  blue: "from-[#0F2942] to-sky-500",
  amber: "from-amber-500 to-amber-400",
  rose: "from-rose-500 to-red-400",
};

/**
 * Displays a student's Discipline & Conduct Progress (Uniform, Behavior, Discipline, Regularity).
 * Intentionally shows ZERO start-month metadata so students & parents focus purely on conduct growth.
 */
export function StudentDisciplineProgressCard({
  referenceId,sessionYear,
  compact = false,
}: {
  referenceId?: string;sessionYear?:string;
  compact?: boolean;
}) {
  const [summary, setSummary] = useState<StudentDisciplineData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const qs = referenceId
      ? `&referenceId=${encodeURIComponent(referenceId)}`
      : "";
    const headers: Record<string, string> = {};
    // Only send student device token when viewing student's own portal (no explicit referenceId).
    // When staff/Principal inspects a student by referenceId, rely on staff session cookie cleanly!
    if (!referenceId && typeof window !== "undefined") {
      try {
        const tok = window.localStorage.getItem("emphss_student_token");
        if (tok) headers["x-emphss-student-token"] = tok;
      } catch {
        // ignore storage errors
      }
    }
    fetch(`/api/discipline?scope=me${qs}&session=${encodeURIComponent(sessionYear||"")}`, { cache: "no-store", headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) {
          setSummary(d?.summary || null);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [referenceId,sessionYear]);

  if (!loaded) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
        <div className="mt-2.5 h-2.5 w-full animate-pulse rounded-full bg-slate-200" />
      </div>
    );
  }

  if (!summary || !summary.hasRatings) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
              Discipline &amp; Conduct Progress
            </p>
            <p className="text-[11px] text-slate-500">
              Discipline score will appear here once updated by the Form Teacher.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const pillars = [
    { label: "Uniform & Turnout", pct: summary.uniformPct },
    { label: "Behavior & Respect", pct: summary.behaviorPct },
    { label: "School Discipline", pct: summary.disciplinePct },
    { label: "Regularity & Punctuality", pct: summary.regularityPct },
  ];

  const badgeCls = BADGE_CLASSES[summary.badge.tone] || BADGE_CLASSES.amber;
  const barCls = BAR_CLASSES[summary.badge.tone] || BAR_CLASSES.blue;

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white shadow-2xs ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
          <div>
            <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
              Discipline &amp; Conduct Progress
            </h3>
            <p className="text-[10.5px] text-slate-500">
              Overall uniform, behavior, discipline &amp; regularity standing
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-heading text-base font-black text-[#0F2942]">
            {summary.pct}%
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badgeCls}`}
          >
            {summary.badge.label}
          </span>
        </div>
      </div>

      {/* Main Overall Discipline Progress Bar */}
      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          style={{ width: `${summary.pct}%` }}
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${barCls}`}
        />
      </div>

      {/* 4 Clean Pillar Bars */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {pillars.map((p) => (
          <div
            key={p.label}
            className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-600">{p.label}</span>
              <span className="font-extrabold text-[#0F2942]">{p.pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                style={{ width: `${p.pct}%` }}
                className="h-full rounded-full bg-[#0F2942] transition-all duration-500"
              />
            </div>
          </div>
        ))}
      </div>

      {summary.latestNote && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-950">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <p>
            <strong className="font-extrabold">Teacher Remark:</strong>{" "}
            {summary.latestNote}
          </p>
        </div>
      )}
    </div>
  );
}
