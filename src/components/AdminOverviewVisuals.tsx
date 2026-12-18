"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bus,
  PieChart,
  TrendingUp,
} from "lucide-react";

type WingKey = "primary" | "pre" | "higher" | "all";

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

function shortClassLabel(cls: string): string {
  if (cls === "Nursery") return "Nur";
  if (cls === "LKG" || cls === "UKG") return cls;
  return cls
    .replace("Class ", "")
    .replace(" (Section A)", "-A")
    .replace(" (Section B)", "-B")
    .replace(" (Arts)", " Arts")
    .replace(" (Medical)", " Med");
}

function fullClassLabel(cls: string): string {
  if (cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")) return cls;
  return cls.startsWith("Class") ? cls : `Class ${cls}`;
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

const ROUTE_COLORS = [
  "#0F2942",
  "#F59E0B",
  "#10B981",
  "#0284C7",
  "#7C3AED",
  "#E11D48",
  "#EA580C",
  "#0D9488",
  "#4F46E5",
];

export function AdminOverviewAnalytics({
  classCounts,
  totalStudents,
  transportCount,
  routeSummary,
}: {
  classCounts: Array<{ cls: string; count: number }>;
  totalStudents: number;
  transportCount: number;
  routeSummary: Array<{ route: string; count: number }>;
}) {
  const [wing, setWing] = useState<WingKey>("all");
  const [chartType, setChartType] = useState<"columns" | "curve">("columns");
  const [selectedCls, setSelectedCls] = useState<string | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);

  const wingTotals = useMemo(() => {
    const pre = classCounts
      .filter((c) => getWingForClass(c.cls) === "pre")
      .reduce((acc, c) => acc + c.count, 0);
    const primary = classCounts
      .filter((c) => getWingForClass(c.cls) === "primary")
      .reduce((acc, c) => acc + c.count, 0);
    const higher = classCounts
      .filter((c) => getWingForClass(c.cls) === "higher")
      .reduce((acc, c) => acc + c.count, 0);
    return { pre, primary, higher };
  }, [classCounts]);

  const filteredClasses = useMemo(() => {
    if (wing === "all") return classCounts;
    return classCounts.filter((c) => getWingForClass(c.cls) === wing);
  }, [classCounts, wing]);

  const activeClassItem = useMemo(() => {
    if (filteredClasses.length === 0) return null;
    if (selectedCls) {
      const found = filteredClasses.find((c) => c.cls === selectedCls);
      if (found) return found;
    }
    return filteredClasses.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      filteredClasses[0]
    );
  }, [filteredClasses, selectedCls]);

  const maxClassCount = Math.max(1, ...filteredClasses.map((c) => c.count));

  const curveGeom = useMemo(() => {
    const w = 360;
    const h = 132;
    const padX = 16;
    const padTop = 18;
    const padBot = 14;
    const usableW = w - padX * 2;
    const usableH = h - padTop - padBot;
    const n = filteredClasses.length;
    if (n === 0) {
      return { pts: [] as Array<{ x: number; y: number; cls: string; count: number }>, line: "", area: "", h };
    }
    const pts = filteredClasses.map((item, idx) => {
      const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * usableW;
      const y = padTop + usableH - (item.count / maxClassCount) * usableH;
      return { x, y, cls: item.cls, count: item.count };
    });
    const line = buildSmoothPath(pts);
    const baseY = h - padBot;
    const area =
      pts.length > 0
        ? `${line} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`
        : "";
    return { pts, line, area, h };
  }, [filteredClasses, maxClassCount]);

  // Transport Donut Data
  const sortedRoutes = useMemo(
    () => [...routeSummary].filter((r) => r.count > 0).sort((a, b) => b.count - a.count),
    [routeSummary]
  );

  const activeRouteObj = useMemo(() => {
    if (sortedRoutes.length === 0) return null;
    if (selectedRoute) {
      const found = sortedRoutes.find((r) => r.route === selectedRoute);
      if (found) return found;
    }
    return sortedRoutes[0];
  }, [sortedRoutes, selectedRoute]);

  // Donut Ring segments (keep clean 4-slice visual: Top 3 + Other, or highlight active route!)
  const ringRadius = 46;
  const ringCirc = 2 * Math.PI * ringRadius;
  const activeRouteIdx = activeRouteObj
    ? sortedRoutes.findIndex((r) => r.route === activeRouteObj.route)
    : 0;
  const activeRoutePct =
    activeRouteObj && transportCount > 0
      ? Math.round((activeRouteObj.count / transportCount) * 100)
      : 0;
  const activeRouteColor =
    ROUTE_COLORS[Math.max(0, activeRouteIdx) % ROUTE_COLORS.length];
  const activeRingOffset = ringCirc - (activeRoutePct / 100) * ringCirc;

  // Segmented outer preview slices (Top 3 + Rest) for subtle background wheel
  const top3 = sortedRoutes.slice(0, 3);
  const otherCount = sortedRoutes.slice(3).reduce((acc, r) => acc + r.count, 0);
  const wheelSlices =
    otherCount > 0
      ? [
          ...top3.map((r) => ({ ...r, isOther: false })),
          { route: `Other (${sortedRoutes.length - 3})`, count: otherCount, isOther: true },
        ]
      : top3.map((r) => ({ ...r, isOther: false }));

  let wheelOffsetAcc = 0;
  const computedWheel = wheelSlices.map((s, idx) => {
    const frac = transportCount > 0 ? s.count / transportCount : 0;
    const len = frac * ringCirc;
    const offset = -wheelOffsetAcc * ringCirc;
    wheelOffsetAcc += frac;
    return {
      ...s,
      color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
      len,
      offset,
      pct: Math.round(frac * 100),
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* LEFT (7/12): Interactive Enrollment Chart (Vertical Columns / Smooth Area Curve) */}
      <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
        <div>
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                {chartType === "curve" ? (
                  <TrendingUp className="h-4.5 w-4.5" />
                ) : (
                  <BarChart3 className="h-4.5 w-4.5" />
                )}
              </span>
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Class Enrollment Analytics
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tap any wing or chart point to inspect &amp; open class
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setChartType("columns")}
                className={`rounded-lg px-2.5 py-1 transition-all ${
                  chartType === "columns"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Columns
              </button>
              <button
                type="button"
                onClick={() => setChartType("curve")}
                className={`rounded-lg px-2.5 py-1 transition-all ${
                  chartType === "curve"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Curve
              </button>
            </div>
          </div>

          {/* Wing Filter Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[
              { key: "all" as const, label: `All (${totalStudents})` },
              { key: "pre" as const, label: `Pre-Primary (${wingTotals.pre})` },
              { key: "primary" as const, label: `1st–8th (${wingTotals.primary})` },
              { key: "higher" as const, label: `9th–12th (${wingTotals.higher})` },
            ].map((w) => (
              <button
                key={w.key}
                type="button"
                onClick={() => {
                  setWing(w.key);
                  setSelectedCls(null);
                }}
                className={`rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition-all active:scale-95 ${
                  wing === w.key
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          {/* Animated Inspection Banner for Selected Class */}
          {activeClassItem && (
            <div
              key={`${wing}-${activeClassItem.cls}`}
              className="animate-emphss-pop mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#0F2942] px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                  {fullClassLabel(activeClassItem.cls)}
                </span>
                <span className="font-extrabold text-[#0F2942]">
                  {activeClassItem.count} Students
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  ({totalStudents > 0 ? Math.round((activeClassItem.count / totalStudents) * 100) : 0}% of school)
                </span>
              </div>
              <Link
                href={`/admin/students?class=${encodeURIComponent(activeClassItem.cls)}`}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1 text-[11px] font-extrabold text-white transition-all hover:bg-[#173D61]"
              >
                <span>Open Directory</span>
                <ArrowRight className="h-3 w-3 text-amber-300" />
              </Link>
            </div>
          )}
        </div>

        {/* Chart Canvas */}
        {chartType === "columns" ? (
          <div className="mt-4 overflow-x-auto pb-1">
            <div
              className="flex h-44 items-end gap-1.5 border-b border-slate-200 pb-2 px-1"
              style={{ minWidth: filteredClasses.length > 10 ? `${filteredClasses.length * 36}px` : "100%" }}
            >
              {filteredClasses.map((item) => {
                const pct =
                  item.count > 0 ? Math.max(10, Math.round((item.count / maxClassCount) * 100)) : 4;
                const isSel = activeClassItem?.cls === item.cls;
                return (
                  <button
                    key={item.cls}
                    type="button"
                    onClick={() => setSelectedCls(item.cls)}
                    className={`group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-xl px-0.5 py-1 transition-all ${
                      isSel ? "bg-amber-50/90 ring-1 ring-amber-300" : "hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`text-[10px] font-extrabold transition-colors ${
                        isSel ? "text-amber-700" : "text-slate-500"
                      }`}
                    >
                      {item.count}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-3.5 sm:w-5 rounded-t-lg transition-all duration-500 ${
                          isSel
                            ? "bg-gradient-to-t from-amber-500 to-amber-400 shadow-xs"
                            : "bg-gradient-to-t from-[#0F2942] to-[#1D4E7A] group-hover:from-amber-500 group-hover:to-amber-400"
                        }`}
                      />
                    </div>
                    <span
                      className={`max-w-full truncate text-[9.5px] font-extrabold ${
                        isSel ? "text-[#0F2942]" : "text-slate-500"
                      }`}
                    >
                      {shortClassLabel(item.cls)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto pb-1">
            <div style={{ minWidth: filteredClasses.length > 10 ? `${filteredClasses.length * 36}px` : "100%" }}>
              <svg
                viewBox={`0 0 360 ${curveGeom.h}`}
                className="h-40 w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="overviewEnrollGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F2942" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#0F2942" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {[30, 68, 106].map((y) => (
                  <line
                    key={y}
                    x1="10"
                    x2="350"
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                ))}
                {curveGeom.area && (
                  <path d={curveGeom.area} fill="url(#overviewEnrollGrad)" />
                )}
                {curveGeom.line && (
                  <path
                    d={curveGeom.line}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                )}
                {curveGeom.pts.map((pt) => {
                  const isSel = activeClassItem?.cls === pt.cls;
                  return (
                    <g
                      key={pt.cls}
                      onClick={() => setSelectedCls(pt.cls)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 6 : 3.5}
                        fill={isSel ? "#F59E0B" : "#0F2942"}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        className="transition-all duration-300"
                      />
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 flex items-center justify-between gap-0.5 text-center">
                {filteredClasses.map((item) => {
                  const isSel = activeClassItem?.cls === item.cls;
                  return (
                    <button
                      key={item.cls}
                      type="button"
                      onClick={() => setSelectedCls(item.cls)}
                      className={`flex-1 truncate rounded-md py-1 text-[9.5px] font-extrabold transition ${
                        isSel
                          ? "bg-[#0F2942] text-amber-300"
                          : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {shortClassLabel(item.cls)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT (5/12): Interactive School Transport Donut & Inspector */}
      <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
              <Bus className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Transport Analytics
              </h2>
              <p className="text-[11px] text-slate-500">
                {transportCount} van students • {sortedRoutes.length} routes
              </p>
            </div>
          </div>
          <PieChart className="h-4 w-4 text-amber-600 shrink-0" />
        </div>

        {/* Animated Donut Ring */}
        <div className="my-3 flex flex-col items-center justify-center">
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 116 116">
              {/* Subtle Multi-Slice Track */}
              {computedWheel.map((seg) => (
                <circle
                  key={seg.route}
                  cx="58"
                  cy="58"
                  r={ringRadius}
                  fill="none"
                  stroke={seg.color}
                  strokeOpacity="0.18"
                  strokeWidth="12"
                  strokeDasharray={`${seg.len} ${ringCirc}`}
                  strokeDashoffset={seg.offset}
                  onClick={() => {
                    if (!seg.isOther) setSelectedRoute(seg.route);
                  }}
                  className={!seg.isOther ? "cursor-pointer" : ""}
                />
              ))}
              {/* Active Animated Progress Arc */}
              <circle
                cx="58"
                cy="58"
                r={ringRadius}
                fill="none"
                stroke={activeRouteColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={activeRingOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div
              key={activeRouteObj?.route || "none"}
              className="animate-emphss-pop pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center"
            >
              <span className="font-heading text-2xl font-black text-[#0F2942]">
                {activeRoutePct}%
              </span>
              <span className="max-w-[78px] truncate text-[10px] font-extrabold text-slate-500 uppercase">
                {activeRouteObj?.route || "Transport"}
              </span>
            </div>
          </div>

          {activeRouteObj && (
            <div
              key={`pill-${activeRouteObj.route}`}
              className="animate-emphss-pop mt-1 flex flex-wrap items-center justify-center gap-2"
            >
              <span className="text-xs font-extrabold text-[#0F2942]">
                {activeRouteObj.route}: {activeRouteObj.count} Students
              </span>
              <Link
                href={`/admin/students?transport=${encodeURIComponent(
                  "School Transport"
                )}&route=${encodeURIComponent(activeRouteObj.route)}`}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 transition hover:bg-[#173D61]"
              >
                <span>View Students</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Compact Route Selector Chips (No Giant Wall of Cards!) */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {sortedRoutes.map((r, idx) => {
            const isSel = activeRouteObj?.route === r.route;
            const dotColor = ROUTE_COLORS[idx % ROUTE_COLORS.length];
            return (
              <button
                key={r.route}
                type="button"
                onClick={() => setSelectedRoute(r.route)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10.5px] font-extrabold transition-all active:scale-95 ${
                  isSel
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white hover:border-slate-300"
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: isSel ? "#FCD34D" : dotColor }}
                />
                <span>{r.route}</span>
                <span className={isSel ? "text-white/90" : "text-slate-400"}>
                  ({r.count})
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
