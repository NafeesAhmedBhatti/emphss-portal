"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, ChevronRight, Users } from "lucide-react";

type WingKey = "all" | "pre" | "primary" | "higher";

function getWingForClass(cls: string): Exclude<WingKey, "all"> {
  if (cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")) {
    return "pre";
  }
  if (
    ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].some((p) =>
      cls.startsWith(p)
    )
  ) {
    return "primary";
  }
  return "higher";
}

export function AdminClassStrengthVisual({
  classCounts,
  totalStudents,
}: {
  classCounts: Array<{ cls: string; count: number }>;
  totalStudents: number;
}) {
  const [wing, setWing] = useState<WingKey>("all");

  const stats = useMemo(() => {
    const pre = classCounts
      .filter((c) => getWingForClass(c.cls) === "pre")
      .reduce((acc, c) => acc + c.count, 0);
    const primary = classCounts
      .filter((c) => getWingForClass(c.cls) === "primary")
      .reduce((acc, c) => acc + c.count, 0);
    const higher = classCounts
      .filter((c) => getWingForClass(c.cls) === "higher")
      .reduce((acc, c) => acc + c.count, 0);
    const safeTotal = Math.max(1, totalStudents);
    return {
      pre,
      primary,
      higher,
      prePct: Math.round((pre / safeTotal) * 100),
      primaryPct: Math.round((primary / safeTotal) * 100),
      higherPct: Math.max(
        0,
        100 - Math.round((pre / safeTotal) * 100) - Math.round((primary / safeTotal) * 100)
      ),
    };
  }, [classCounts, totalStudents]);

  const filtered = useMemo(() => {
    if (wing === "all") return classCounts;
    return classCounts.filter((c) => getWingForClass(c.cls) === wing);
  }, [classCounts, wing]);

  const maxCount = Math.max(1, ...filtered.map((c) => c.count));

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
              Class-Wise Enrollment Analytics
            </h2>
            <p className="text-xs text-slate-500">
              Interactive wing breakdown — tap any wing or class bar to open its directory.
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300 shadow-2xs">
          Total Enrolled: {totalStudents}
        </span>
      </div>

      {/* Interactive Segmented Wing Bar */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <button
            type="button"
            onClick={() => setWing(wing === "pre" ? "all" : "pre")}
            title={`Pre-Primary: ${stats.pre}`}
            style={{ width: `${stats.prePct}%` }}
            className="h-full bg-amber-500 transition-all hover:brightness-110"
          />
          <button
            type="button"
            onClick={() => setWing(wing === "primary" ? "all" : "primary")}
            title={`Primary & Middle: ${stats.primary}`}
            style={{ width: `${stats.primaryPct}%` }}
            className="h-full bg-[#0F2942] transition-all hover:brightness-125"
          />
          <button
            type="button"
            onClick={() => setWing(wing === "higher" ? "all" : "higher")}
            title={`Higher Secondary: ${stats.higher}`}
            style={{ width: `${stats.higherPct}%` }}
            className="h-full bg-emerald-600 transition-all hover:brightness-110"
          />
        </div>

        {/* Interactive Wing Filter Pills */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              key: "all" as const,
              label: "All Wings",
              sub: `${classCounts.length} Classes`,
              count: totalStudents,
              dot: "bg-slate-500",
            },
            {
              key: "pre" as const,
              label: "Pre-Primary",
              sub: `Nursery – UKG (${stats.prePct}%)`,
              count: stats.pre,
              dot: "bg-amber-500",
            },
            {
              key: "primary" as const,
              label: "Primary & Middle",
              sub: `1st – 8th (${stats.primaryPct}%)`,
              count: stats.primary,
              dot: "bg-[#0F2942]",
            },
            {
              key: "higher" as const,
              label: "Higher Secondary",
              sub: `9th – 12th (${stats.higherPct}%)`,
              count: stats.higher,
              dot: "bg-emerald-600",
            },
          ].map((w) => {
            const active = wing === w.key;
            return (
              <button
                key={w.key}
                type="button"
                onClick={() => setWing(w.key)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                  active
                    ? "border-[#0F2942] bg-[#0F2942] text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-[#0F2942]/40"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${active ? "bg-amber-400" : w.dot}`} />
                    <span className="truncate text-[11px] font-extrabold">{w.label}</span>
                  </div>
                  <p className={`truncate text-[10px] ${active ? "text-slate-300" : "text-slate-500"}`}>
                    {w.sub}
                  </p>
                </div>
                <span className={`font-heading shrink-0 text-sm font-extrabold ${active ? "text-amber-300" : "text-[#0F2942]"}`}>
                  {w.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Proportional Class Bars */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const label =
            item.cls === "Nursery" ||
            item.cls === "LKG" ||
            item.cls.startsWith("UKG")
              ? item.cls
              : `Class ${item.cls}`;
          const barPct = item.count > 0 ? Math.max(8, Math.round((item.count / maxCount) * 100)) : 0;
          const wingType = getWingForClass(item.cls);
          const barColor =
            wingType === "pre"
              ? "from-amber-400 to-amber-500"
              : wingType === "higher"
                ? "from-emerald-500 to-emerald-600"
                : "from-[#0F2942] to-[#1D4E7A]";

          return (
            <Link
              key={item.cls}
              href={`/admin/students?class=${encodeURIComponent(item.cls)}`}
              className="group rounded-2xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 transition-all hover:border-[#0F2942]/50 hover:bg-white hover:shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-extrabold text-[#0F2942] group-hover:text-amber-700">
                  {label}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#0F2942]">
                    <Users className="h-3 w-3 text-slate-400" />
                    {item.count}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                </div>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all`}
                  style={{ width: `${barPct}%` }}
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
