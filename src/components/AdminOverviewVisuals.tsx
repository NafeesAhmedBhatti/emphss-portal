"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/IntentLink";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bus,
  Eye,
  Home,
  PieChart,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

type WingKey = "primary" | "pre" | "higher" | "all";

function useInViewOnce(threshold = 0.18) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const t = window.setTimeout(() => setInView(true), 120);
      return () => window.clearTimeout(t);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, inView };
}

function useCountUp(target: number, active: boolean, durationMs = 850): number {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return;
    const end = Math.round(Number(target) || 0);
    if (end === 0) {
      setDisplay(0);
      return;
    }
    let raf = 0;
    const startTs = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(end * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(end);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, durationMs]);

  return display;
}

export function AdminOverviewKpiGrid({
  totalStudents,
  activeClassesCount,
  localCount,
  localSharePct,
  transportCount,
  activeRoutesCount,
  transportSharePct,
  teachersCount,
  totalRatings,
  averageRating,
}: {
  totalStudents: number;
  activeClassesCount: number;
  localCount: number;
  localSharePct: number;
  transportCount: number;
  activeRoutesCount: number;
  transportSharePct: number;
  teachersCount: number;
  totalRatings: number;
  averageRating: number;
}) {
  const { ref, inView } = useInViewOnce(0.1);
  const animTotal = useCountUp(totalStudents, inView, 900);
  const animLocal = useCountUp(localCount, inView, 900);
  const animTransport = useCountUp(transportCount, inView, 900);
  const animTeachers = useCountUp(teachersCount, inView, 750);

  return (
    <div ref={ref} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Link
        href="/admin/students"
        className="group rounded-2xl border border-slate-200 border-t-4 border-t-[#0F2942] bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F2942]/40 hover:shadow-md sm:p-5"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
            Active Students
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942] transition-colors group-hover:bg-[#0F2942] group-hover:text-amber-300">
            <Users className="h-4 w-4" />
          </span>
        </div>
        <p className="font-heading mt-2 text-2xl font-extrabold tabular-nums text-[#0F2942] sm:text-3xl">
          {animTotal}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-medium text-slate-500">
            Nursery to 12th
          </span>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
            {activeClassesCount} classes
          </span>
        </div>
      </Link>

      <Link
        href="/admin/students?transport=Local"
        className="group rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md sm:p-5"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
            Local Students
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
            <Home className="h-4 w-4" />
          </span>
        </div>
        <p className="font-heading mt-2 text-2xl font-extrabold tabular-nums text-emerald-700 sm:text-3xl">
          {animLocal}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-medium text-slate-500">
            Self / Walking
          </span>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
            {localSharePct}%
          </span>
        </div>
      </Link>

      <Link
        href="/admin/students?transport=School%20Transport"
        className="group rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md sm:p-5"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
            School Transport
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
            <Bus className="h-4 w-4" />
          </span>
        </div>
        <p className="font-heading mt-2 text-2xl font-extrabold tabular-nums text-amber-700 sm:text-3xl">
          {animTransport}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-medium text-slate-500">
            {activeRoutesCount} routes
          </span>
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
            {transportSharePct}%
          </span>
        </div>
      </Link>

      <Link
        href="/admin/teachers"
        className="group rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 bg-white p-3.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md sm:p-5"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
            Active Faculty
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition-colors group-hover:bg-[#0F2942] group-hover:text-amber-300">
            <UserCheck className="h-4 w-4" />
          </span>
        </div>
        <p className="font-heading mt-2 text-2xl font-extrabold tabular-nums text-[#0F2942] sm:text-3xl">
          {animTeachers}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-medium text-slate-500">
            Staff &amp; Faculty
          </span>
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
            {totalRatings > 0 ? `${averageRating.toFixed(1)}★` : "Active"}
          </span>
        </div>
      </Link>
    </div>
  );
}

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

/**
 * Compact axis labels so 11th/12th streams (e.g. "11th (Medical + Non-Medical Combined)")
 * NEVER stretch a column wider than other classes. Full names appear in the inspector header.
 */
function shortClassLabel(cls: string): string {
  const c = String(cls || "").trim();
  if (c === "Nursery") return "Nur";
  if (c === "LKG" || c === "UKG") return c;
  return c
    .replace(/^Class\s+/i, "")
    .replace(/\s*\(Section\s+([A-Z])\)/i, "-$1")
    .replace(/\s*\(Medical\s*\+\s*Non-Medical\s*Combined\)/i, " M+N")
    .replace(/\s*\(Non-Medical\)/i, " NM")
    .replace(/\s*\(Medical\)/i, " Med")
    .replace(/\s*\(Arts\)/i, " Art")
    .replace(/\s*\(Commerce\)/i, " Com")
    .replace(/^11th\b/, "11")
    .replace(/^12th\b/, "12");
}

function fullClassLabel(cls: string): string {
  if (cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")) return cls;
  return cls.startsWith("Class") ? cls : `Class ${cls}`;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

const ROUTE_COLORS = [
  "#0F2942",
  "#F59E0B",
  "#10B981",
  "#0284C7",
  "#D97706",
  "#0D9488",
  "#E11D48",
  "#334155",
  "#0369A1",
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
  const { ref: sectionRef, inView } = useInViewOnce(0.15);
  const [wing, setWing] = useState<WingKey>("all");
  const [chartType, setChartType] = useState<"columns" | "curve">("columns");
  const [selectedCls, setSelectedCls] = useState<string | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [chartRevealed, setChartRevealed] = useState(false);

  // Trigger rise/draw animation whenever the chart enters view, wing changes, or user switches Columns <-> Curve
  useEffect(() => {
    if (!inView) return;
    setChartRevealed(false);
    const id = requestAnimationFrame(() => {
      const id2 = requestAnimationFrame(() => setChartRevealed(true));
      return () => cancelAnimationFrame(id2);
    });
    return () => cancelAnimationFrame(id);
  }, [inView, wing, chartType]);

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
  const yMaxNice = Math.max(5, Math.ceil(maxClassCount / 5) * 5);

  // Dynamic full-width Curve SVG geometry so curve ALWAYS fills 100% of the card cleanly and labels align pixel-for-pixel!
  const curveGeom = useMemo(() => {
    const n = filteredClasses.length;
    const padLeft = 36;
    const padRight = 22;
    const padTop = 26;
    const padBottom = 34;
    const colSpacing = n <= 6 ? 88 : n <= 12 ? 56 : 44;
    const vbW = Math.max(540, padLeft + padRight + Math.max(1, n - 1) * colSpacing + 28);
    const vbH = 216;
    const usableW = vbW - padLeft - padRight;
    const usableH = vbH - padTop - padBottom;
    const baseY = vbH - padBottom;

    if (n === 0) {
      return {
        vbW,
        vbH,
        baseY,
        padLeft,
        padRight,
        gridLines: [] as Array<{ y: number; value: number }>,
        pts: [] as Array<{ x: number; y: number; cls: string; short: string; count: number }>,
        line: "",
        area: "",
        pathLengthApprox: 1000,
      };
    }

    const pts = filteredClasses.map((item, idx) => {
      const x =
        n === 1
          ? padLeft + usableW / 2
          : padLeft + 14 + (idx / (n - 1)) * (usableW - 28);
      const y = padTop + usableH - (item.count / yMaxNice) * usableH;
      return {
        x,
        y,
        cls: item.cls,
        short: shortClassLabel(item.cls),
        count: item.count,
      };
    });

    const line = buildSmoothPath(pts);
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`;

    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y) * 1.2;
    }

    const gridLines = [
      { value: yMaxNice, y: padTop },
      { value: Math.round(yMaxNice / 2), y: padTop + usableH / 2 },
      { value: 0, y: baseY },
    ];

    return {
      vbW,
      vbH,
      baseY,
      padLeft,
      padRight,
      gridLines,
      pts,
      line,
      area,
      pathLengthApprox: Math.max(400, Math.ceil(len)),
    };
  }, [filteredClasses, yMaxNice]);

  // Transport Donut Data
  const sortedRoutes = useMemo(
    () =>
      [...routeSummary]
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count),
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

  const ringRadius = 45;
  const ringCirc = 2 * Math.PI * ringRadius;
  const activeRoutePct =
    activeRouteObj && transportCount > 0
      ? Math.round((activeRouteObj.count / transportCount) * 100)
      : 0;
  const animatedRoutePct = useCountUp(activeRoutePct, inView, 850);

  const computedWheel = useMemo(() => {
    if (sortedRoutes.length === 0 || transportCount <= 0) return [];
    const totalRouteStudents =
      sortedRoutes.reduce((acc, r) => acc + r.count, 0) || transportCount;
    const gap = sortedRoutes.length > 1 ? 2.2 : 0;
    let offsetAcc = 0;
    return sortedRoutes.map((r, idx) => {
      const frac = r.count / totalRouteStudents;
      const rawLen = frac * ringCirc;
      const len = Math.max(2.5, rawLen - gap);
      const offset = -offsetAcc * ringCirc;
      offsetAcc += frac;
      return {
        ...r,
        color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
        len,
        offset,
        pct: Math.round((r.count / transportCount) * 100),
      };
    });
  }, [sortedRoutes, transportCount, ringCirc]);

  return (
    <div ref={sectionRef} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* LEFT (7/12): Interactive Enrollment Chart (Animated Vertical Columns / Full-Width Smooth Area Curve) */}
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
                  Tap any wing or class bar/point to inspect &amp; open directory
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

          {/* Animated Inspection Banner for Selected Class (Shows Full Stream Name!) */}
          {activeClassItem && (
            <div
              key={`${wing}-${activeClassItem.cls}`}
              className="animate-emphss-pop mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#0F2942] px-2 py-0.5 text-[11px] font-extrabold text-amber-300">
                  {fullClassLabel(activeClassItem.cls)}
                </span>
                <span className="font-extrabold text-[#0F2942]">
                  {activeClassItem.count} Students
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  (
                  {totalStudents > 0
                    ? Math.round((activeClassItem.count / totalStudents) * 100)
                    : 0}
                  % of school)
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
              className="relative flex h-48 items-end gap-1 border-b border-slate-200 px-1 pt-4 pb-2"
              style={{
                minWidth:
                  filteredClasses.length > 9
                    ? `${filteredClasses.length * 44}px`
                    : "100%",
              }}
            >
              {/* Subtle Horizontal Reference Gridlines */}
              <div className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-slate-200/75" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/75" />
              <div className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed border-slate-200/75" />

              {filteredClasses.map((item, idx) => {
                const pct =
                  item.count > 0
                    ? Math.max(10, Math.round((item.count / maxClassCount) * 100))
                    : 4;
                const isSel = activeClassItem?.cls === item.cls;
                const delayMs = Math.min(idx * 24, 360);
                return (
                  <button
                    key={item.cls}
                    type="button"
                    title={`${fullClassLabel(item.cls)}: ${item.count} students`}
                    onClick={() => setSelectedCls(item.cls)}
                    className={`group relative z-10 flex h-full min-w-[40px] flex-1 basis-0 flex-col items-center justify-end gap-1 rounded-xl px-0.5 py-1 transition-colors ${
                      isSel
                        ? "bg-amber-50/90 ring-1 ring-amber-300"
                        : "hover:bg-slate-50/90"
                    }`}
                  >
                    <span
                      className={`text-[10px] font-extrabold tabular-nums transition-opacity duration-500 ${
                        chartRevealed ? "opacity-100" : "opacity-0"
                      } ${isSel ? "text-amber-700" : "text-slate-500"}`}
                      style={{ transitionDelay: `${delayMs + 120}ms` }}
                    >
                      {item.count}
                    </span>
                    <div className="flex w-full flex-1 items-end justify-center">
                      <div
                        style={{
                          height: chartRevealed ? `${pct}%` : "0%",
                          transitionProperty: "height, background-color",
                          transitionDuration: "720ms",
                          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                          transitionDelay: `${delayMs}ms`,
                        }}
                        className={`w-4 sm:w-5 rounded-t-lg ${
                          isSel
                            ? "bg-gradient-to-t from-amber-500 to-amber-400 shadow-xs"
                            : "bg-gradient-to-t from-[#0F2942] to-[#1D4E7A] group-hover:from-amber-500 group-hover:to-amber-400"
                        }`}
                      />
                    </div>
                    <span
                      className={`w-full truncate text-center text-[9.5px] font-extrabold ${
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
            <div
              className="rounded-2xl border border-slate-100 bg-slate-50/40 p-2"
              style={{
                minWidth:
                  filteredClasses.length > 9
                    ? `${Math.max(540, filteredClasses.length * 46 + 44)}px`
                    : "100%",
              }}
            >
              <svg
                viewBox={`0 0 ${curveGeom.vbW} ${curveGeom.vbH}`}
                className="block h-52 w-full"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="overviewEnrollGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F2942" stopOpacity="0.26" />
                    <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#0F2942" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines & Y-Axis Scale Numbers */}
                {curveGeom.gridLines.map((gl) => (
                  <g key={gl.value}>
                    <line
                      x1={curveGeom.padLeft}
                      x2={curveGeom.vbW - curveGeom.padRight}
                      y1={gl.y}
                      y2={gl.y}
                      stroke={gl.value === 0 ? "#CBD5E1" : "#E2E8F0"}
                      strokeDasharray={gl.value === 0 ? undefined : "4 4"}
                      strokeWidth={gl.value === 0 ? "1.2" : "1"}
                    />
                    <text
                      x={curveGeom.padLeft - 8}
                      y={gl.y + 3.5}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {gl.value}
                    </text>
                  </g>
                ))}

                {/* Smooth Animated Gradient Area Under Curve */}
                {curveGeom.area && (
                  <path
                    d={curveGeom.area}
                    fill="url(#overviewEnrollGrad)"
                    style={{
                      opacity: chartRevealed ? 1 : 0,
                      transition: "opacity 800ms ease-out 200ms",
                    }}
                  />
                )}

                {/* Live Left-to-Right Drawing Curve Stroke */}
                {curveGeom.line && (
                  <path
                    d={curveGeom.line}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={curveGeom.pathLengthApprox}
                    strokeDashoffset={chartRevealed ? 0 : curveGeom.pathLengthApprox}
                    style={{
                      transition:
                        "stroke-dashoffset 1050ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  />
                )}

                {/* Vertical Guide Line for Active Selected Class */}
                {curveGeom.pts
                  .filter((pt) => activeClassItem?.cls === pt.cls)
                  .map((pt) => (
                    <line
                      key={`guide-${pt.cls}`}
                      x1={pt.x}
                      x2={pt.x}
                      y1={pt.y}
                      y2={curveGeom.baseY}
                      stroke="#F59E0B"
                      strokeDasharray="3 3"
                      strokeWidth="1.5"
                    />
                  ))}

                {/* Interactive Points, Value Labels & Pixel-Aligned X-Axis Labels */}
                {curveGeom.pts.map((pt, idx) => {
                  const isSel = activeClassItem?.cls === pt.cls;
                  const delayMs = Math.min(idx * 30, 420);
                  return (
                    <g
                      key={pt.cls}
                      onClick={() => setSelectedCls(pt.cls)}
                      className="cursor-pointer"
                    >
                      <title>{`${fullClassLabel(pt.cls)}: ${pt.count} students`}</title>
                      {/* Invisible wide hit target for easy touch on mobile */}
                      <rect
                        x={pt.x - 18}
                        y={8}
                        width={36}
                        height={curveGeom.vbH - 12}
                        fill="transparent"
                      />

                      {/* Student Count Above Point */}
                      {isSel ? (
                        <g>
                          <rect
                            x={pt.x - 15}
                            y={Math.max(2, pt.y - 24)}
                            width={30}
                            height={16}
                            rx={6}
                            fill="#0F2942"
                          />
                          <text
                            x={pt.x}
                            y={Math.max(13, pt.y - 13)}
                            textAnchor="middle"
                            fill="#FCD34D"
                            fontSize="10"
                            fontWeight="800"
                          >
                            {pt.count}
                          </text>
                        </g>
                      ) : (
                        <text
                          x={pt.x}
                          y={Math.max(12, pt.y - 9)}
                          textAnchor="middle"
                          fill="#475569"
                          fontSize="9.5"
                          fontWeight="700"
                          style={{
                            opacity: chartRevealed ? 1 : 0,
                            transition: `opacity 450ms ease ${delayMs + 240}ms`,
                          }}
                        >
                          {pt.count}
                        </text>
                      )}

                      {/* Data Dot */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 6 : 4}
                        fill={isSel ? "#F59E0B" : "#0F2942"}
                        stroke="#FFFFFF"
                        strokeWidth="2.2"
                        style={{
                          opacity: chartRevealed ? 1 : 0,
                          transition: `opacity 350ms ease ${delayMs + 120}ms`,
                        }}
                      />

                      {/* Pixel-Aligned X-Axis Short Class Label */}
                      {isSel && (
                        <rect
                          x={pt.x - 20}
                          y={curveGeom.baseY + 6}
                          width={40}
                          height={18}
                          rx={6}
                          fill="#0F2942"
                        />
                      )}
                      <text
                        x={pt.x}
                        y={curveGeom.baseY + 18}
                        textAnchor="middle"
                        fill={isSel ? "#FCD34D" : "#64748B"}
                        fontSize="9.5"
                        fontWeight="800"
                      >
                        {pt.short}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT (5/12): Interactive Animated School Transport Donut & Inspector */}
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
          <PieChart className="h-4 w-4 shrink-0 text-amber-600" />
        </div>

        {/* Animated Multi-Slice Donut Ring (Sweeps Smoothly on Scroll Into View!) */}
        <div className="my-3 flex flex-col items-center justify-center">
          <div className="relative flex h-40 w-40 items-center justify-center">
            <svg className="h-40 w-40 -rotate-90 overflow-visible" viewBox="0 0 116 116">
              <circle
                cx="58"
                cy="58"
                r={ringRadius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="10"
              />
              {computedWheel
                .filter((seg) => seg.route !== activeRouteObj?.route)
                .map((seg) => (
                  <circle
                    key={seg.route}
                    cx="58"
                    cy="58"
                    r={ringRadius}
                    fill="none"
                    stroke={seg.color}
                    strokeOpacity="0.48"
                    strokeWidth="11"
                    strokeLinecap="butt"
                    strokeDasharray={`${inView ? seg.len : 0} ${ringCirc}`}
                    strokeDashoffset={seg.offset}
                    onClick={() => setSelectedRoute(seg.route)}
                    className="cursor-pointer hover:opacity-90"
                    style={{
                      transition:
                        "stroke-dasharray 1.05s cubic-bezier(0.22, 1, 0.36, 1), stroke-width 250ms ease",
                    }}
                  >
                    <title>{`${seg.route}: ${seg.count} students (${seg.pct}%)`}</title>
                  </circle>
                ))}
              {computedWheel
                .filter((seg) => seg.route === activeRouteObj?.route)
                .map((seg) => (
                  <circle
                    key={`active-${seg.route}`}
                    cx="58"
                    cy="58"
                    r={ringRadius}
                    fill="none"
                    stroke={seg.color}
                    strokeOpacity="1"
                    strokeWidth="16"
                    strokeLinecap="butt"
                    strokeDasharray={`${inView ? seg.len : 0} ${ringCirc}`}
                    strokeDashoffset={seg.offset}
                    onClick={() => setSelectedRoute(seg.route)}
                    className="cursor-pointer"
                    style={{
                      transition:
                        "stroke-dasharray 1.05s cubic-bezier(0.22, 1, 0.36, 1), stroke-width 250ms ease",
                      filter: "drop-shadow(0 2px 4px rgba(15,41,66,0.22))",
                    }}
                  >
                    <title>{`${seg.route}: ${seg.count} students (${seg.pct}%)`}</title>
                  </circle>
                ))}
            </svg>
            <div
              key={activeRouteObj?.route || "none"}
              className="animate-emphss-pop pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center"
            >
              <span className="font-heading text-2xl font-black tabular-nums text-[#0F2942]">
                {animatedRoutePct}%
              </span>
              <span className="max-w-[82px] truncate text-[9.5px] font-extrabold text-slate-500 uppercase">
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

        {/* Compact Route Selector Chips */}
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
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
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

export interface BudgetMonthPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface BudgetOverviewData {
  activeSession: string;
  currentMonthLabel: string;
  todayIncome: number;
  todayExpense: number;
  monthIncome: number;
  monthExpense: number;
  sessionIncome: number;
  sessionExpense: number;
  cashIncome: number;
  onlineIncome: number;
  monthlyTrend: BudgetMonthPoint[];
  topExpenseCategories: Array<{ category: string; amount: number }>;
}

function fmtInr(n: number): string {
  const abs = Math.abs(Math.round(n));
  return `${n < 0 ? "-" : ""}₹${abs.toLocaleString("en-IN")}`;
}

export function AdminBudgetOverviewCard({
  budget,
}: {
  budget: BudgetOverviewData;
}) {
  const { ref, inView } = useInViewOnce(0.15);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    budget.monthlyTrend[budget.monthlyTrend.length - 1]?.monthKey || ""
  );

  const selectedMonth =
    budget.monthlyTrend.find((m) => m.monthKey === selectedMonthKey) ||
    budget.monthlyTrend[budget.monthlyTrend.length - 1] ||
    null;

  const monthNet = budget.monthIncome - budget.monthExpense;
  const sessionNet = budget.sessionIncome - budget.sessionExpense;
  const totalVol = budget.monthIncome + budget.monthExpense;
  const incomeSharePct =
    totalVol > 0 ? Math.round((budget.monthIncome / totalVol) * 100) : 0;
  const expenseSharePct = totalVol > 0 ? 100 - incomeSharePct : 0;

  const animMonthIncome = useCountUp(budget.monthIncome, inView, 850);
  const animMonthExpense = useCountUp(budget.monthExpense, inView, 850);
  const animMonthNet = useCountUp(Math.abs(monthNet), inView, 850);
  const animSessionNet = useCountUp(Math.abs(sessionNet), inView, 850);

  const maxBarAmount = Math.max(
    1,
    ...budget.monthlyTrend.map((m) => Math.max(m.income, m.expense))
  );
  const maxCategoryAmount = Math.max(
    1,
    ...budget.topExpenseCategories.map((c) => c.amount)
  );

  return (
    <div
      ref={ref}
      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:rounded-3xl sm:p-5"
    >
      {/* Clean Mobile-First Header Row */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 sm:flex">
            <Wallet className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                Budget &amp; Finance Snapshot
              </h2>
              <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 sm:inline-flex">
                <Eye className="h-3 w-3 text-[#0F2942]" />
                Read-Only
              </span>
            </div>
            <p className="truncate text-[10.5px] text-slate-500 sm:text-[11px]">
              {budget.currentMonthLabel} cashflow &amp; 6-month bar comparison
            </p>
          </div>
        </div>

        <Link
          href="/admin/finance?hub=budget"
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap text-amber-300 shadow-2xs transition hover:bg-[#173D61] sm:px-3.5 sm:py-2 sm:text-xs"
        >
          <span className="sm:hidden">Manage</span>
          <span className="hidden sm:inline">Manage Budget</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Top 4 Executive Summary Tiles (Live Count-Up!) */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-extrabold tracking-wide text-emerald-800 uppercase">
              Month Income
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="font-heading mt-1 text-lg font-black tabular-nums text-emerald-900 sm:text-xl">
            {fmtInr(animMonthIncome)}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-emerald-700">
            Today: {fmtInr(budget.todayIncome)}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-extrabold tracking-wide text-rose-800 uppercase">
              Month Expense
            </span>
            <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <p className="font-heading mt-1 text-lg font-black tabular-nums text-rose-900 sm:text-xl">
            {fmtInr(animMonthExpense)}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-rose-700">
            Today: {fmtInr(budget.todayExpense)}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3 ${
            monthNet >= 0
              ? "border-slate-200 bg-slate-50/80"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-extrabold tracking-wide text-slate-600 uppercase">
              Month Net Balance
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                monthNet >= 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {monthNet >= 0 ? "Surplus" : "Deficit"}
            </span>
          </div>
          <p
            className={`font-heading mt-1 text-lg font-black tabular-nums sm:text-xl ${
              monthNet >= 0 ? "text-[#0F2942]" : "text-rose-700"
            }`}
          >
            {fmtInr(monthNet < 0 ? -animMonthNet : animMonthNet)}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
            {totalVol > 0
              ? `${incomeSharePct}% In • ${expenseSharePct}% Out`
              : "No entries this month yet"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#0F2942]/15 bg-[#0F2942]/[0.04] p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-extrabold tracking-wide text-[#0F2942] uppercase">
              Session {budget.activeSession}
            </span>
            <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <p
            className={`font-heading mt-1 text-lg font-black tabular-nums sm:text-xl ${
              sessionNet >= 0 ? "text-[#0F2942]" : "text-rose-700"
            }`}
          >
            {fmtInr(sessionNet < 0 ? -animSessionNet : animSessionNet)}
          </p>
          <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-600">
            In {fmtInr(budget.sessionIncome)} • Out {fmtInr(budget.sessionExpense)}
          </p>
        </div>
      </div>

      {/* Bottom 2-Column Data Visualization: Animated 6-Month Bar Chart + Breakdown */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT (7/12): Interactive 6-Month Income vs Expense Grouped Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#0F2942]">
                6-Month Income vs Expense Trend
              </p>
              <p className="text-[10.5px] text-slate-500">
                Tap any month to view exact income, expense &amp; net balance
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Income
              </span>
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Expense
              </span>
            </div>
          </div>

          {selectedMonth && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px]">
              <span className="font-extrabold text-[#0F2942]">
                {selectedMonth.label}
              </span>
              <div className="flex flex-wrap items-center gap-3 font-bold">
                <span className="text-emerald-700">
                  In: {fmtInr(selectedMonth.income)}
                </span>
                <span className="text-rose-700">
                  Out: {fmtInr(selectedMonth.expense)}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-extrabold ${
                    selectedMonth.net >= 0
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  Net: {fmtInr(selectedMonth.net)}
                </span>
              </div>
            </div>
          )}

          {/* Animated Grouped Vertical Bar Chart */}
          <div className="relative mt-3 grid h-40 grid-cols-6 items-end gap-1.5 border-b border-slate-200 pt-3 pb-1.5 sm:gap-2.5">
            <div className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-slate-200/80" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/80" />
            <div className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed border-slate-200/80" />
            {budget.monthlyTrend.map((m, idx) => {
              const incH =
                m.income > 0
                  ? Math.max(12, Math.round((m.income / maxBarAmount) * 100))
                  : 4;
              const expH =
                m.expense > 0
                  ? Math.max(12, Math.round((m.expense / maxBarAmount) * 100))
                  : 4;
              const isSel = selectedMonth?.monthKey === m.monthKey;
              const delayMs = idx * 65;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => setSelectedMonthKey(m.monthKey)}
                  className={`relative z-10 flex h-full flex-col items-center justify-end gap-1 rounded-xl px-1 py-1 transition-all ${
                    isSel
                      ? "bg-amber-50/90 ring-1 ring-amber-300"
                      : "hover:bg-white/80"
                  }`}
                >
                  <div className="flex w-full flex-1 items-end justify-center gap-1">
                    <div
                      style={{
                        height: inView ? `${incH}%` : "0%",
                        transition: `height 750ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
                      }}
                      className={`w-3 sm:w-4 rounded-t-md ${
                        m.income > 0
                          ? "bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-2xs"
                          : "bg-slate-200"
                      }`}
                    />
                    <div
                      style={{
                        height: inView ? `${expH}%` : "0%",
                        transition: `height 750ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs + 50}ms`,
                      }}
                      className={`w-3 sm:w-4 rounded-t-md ${
                        m.expense > 0
                          ? "bg-gradient-to-t from-rose-600 to-rose-400 shadow-2xs"
                          : "bg-slate-200"
                      }`}
                    />
                  </div>
                  <span
                    className={`truncate text-[10px] font-extrabold ${
                      isSel ? "text-[#0F2942]" : "text-slate-500"
                    }`}
                  >
                    {m.label.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT (5/12): Ratio Meter, Cash/UPI Split & Top Expense Categories */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-extrabold text-[#0F2942]">
              <span>Monthly Cashflow Split</span>
              <span className="text-slate-500">
                {totalVol > 0 ? `${incomeSharePct}% In / ${expenseSharePct}% Out` : "₹0 Activity"}
              </span>
            </div>
            <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              {totalVol > 0 && (
                <>
                  <div
                    style={{
                      width: inView ? `${incomeSharePct}%` : "0%",
                      transition: "width 850ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                    className="h-full bg-emerald-500"
                  />
                  <div
                    style={{
                      width: inView ? `${expenseSharePct}%` : "0%",
                      transition: "width 850ms cubic-bezier(0.22, 1, 0.36, 1) 120ms",
                    }}
                    className="h-full bg-rose-500"
                  />
                </>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
                <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                  Cash Received
                </p>
                <p className="font-extrabold text-[#0F2942]">
                  {fmtInr(budget.cashIncome)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
                <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                  UPI / Bank
                </p>
                <p className="font-extrabold text-[#0F2942]">
                  {fmtInr(budget.onlineIncome)}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200/80 pt-2.5">
            <p className="text-[11px] font-extrabold text-[#0F2942]">
              Top Spending Heads ({budget.currentMonthLabel})
            </p>
            {budget.topExpenseCategories.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-[11px] font-medium text-slate-500">
                No expenses logged for {budget.currentMonthLabel} yet.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {budget.topExpenseCategories.slice(0, 4).map((cat, idx) => {
                  const pct = Math.max(
                    10,
                    Math.round((cat.amount / maxCategoryAmount) * 100)
                  );
                  return (
                    <div
                      key={cat.category}
                      className="space-y-1 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-bold text-[#0F2942]">
                          {cat.category}
                        </span>
                        <span className="shrink-0 font-extrabold text-rose-700">
                          {fmtInr(cat.amount)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-lg bg-slate-100">
                        <div
                          style={{
                            width: inView ? `${pct}%` : "0%",
                            transition: `width 800ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 70}ms`,
                          }}
                          className="h-full rounded-lg bg-gradient-to-r from-rose-600 to-amber-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
