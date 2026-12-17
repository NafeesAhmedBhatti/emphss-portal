"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  PieChart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";

interface VisualEntry {
  id: string;
  entryType: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  paymentMode: string;
  billingMonth: string;
  studentClass: string | null;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function shortMonthLabel(ym: string): string {
  const parts = ym.split("-");
  if (parts.length !== 2) return ym;
  const idx = Number.parseInt(parts[1], 10) - 1;
  return SHORT_MONTHS[idx] || ym;
}

function fmtINR(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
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

export function SchoolFinanceVisuals({
  entries,
  todayLabel,
  todayIncome,
  todayExpense,
  todayNet,
  totalIncome,
  totalExpense,
  netProfit,
  offlineIncome,
  onlineIncome,
  previousBalanceTotal,
  activeFilter,
  onSelectLedgerFilter,
}: {
  entries: VisualEntry[];
  todayLabel: string;
  todayIncome: number;
  todayExpense: number;
  todayNet: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  offlineIncome: number;
  onlineIncome: number;
  previousBalanceTotal: number;
  activeFilter: "ALL" | "INCOME" | "EXPENSE" | "PREVIOUS";
  onSelectLedgerFilter: (f: "ALL" | "INCOME" | "EXPENSE" | "PREVIOUS") => void;
}) {
  const [chartType, setChartType] = useState<"trend" | "bars">("trend");
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [donutFocus, setDonutFocus] = useState<
    "income" | "expense" | "cash" | "online" | "arrears"
  >("income");
  const [barTab, setBarTab] = useState<"classes" | "expenses">("classes");

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    for (const e of entries) {
      const m = (e.billingMonth || "").trim();
      if (!m) continue;
      const cur = map.get(m) || { month: m, income: 0, expense: 0 };
      if (e.entryType === "INCOME") cur.income += e.amount;
      else cur.expense += e.amount;
      map.set(m, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [entries]);

  const activeBar = useMemo(() => {
    if (monthlySeries.length === 0) return null;
    if (selectedMonth) {
      const found = monthlySeries.find((m) => m.month === selectedMonth);
      if (found) return found;
    }
    return monthlySeries[monthlySeries.length - 1];
  }, [monthlySeries, selectedMonth]);

  const maxFlow = useMemo(() => {
    let m = 1000;
    for (const row of monthlySeries) {
      if (row.income > m) m = row.income;
      if (row.expense > m) m = row.expense;
    }
    return m;
  }, [monthlySeries]);

  const chartGeom = useMemo(() => {
    const w = 300;
    const h = 104;
    const padX = 18;
    const padTop = 10;
    const padBot = 10;
    const usableW = w - padX * 2;
    const usableH = h - padTop - padBot;
    const n = monthlySeries.length;
    if (n === 0) {
      return {
        incPts: [] as Array<{ x: number; y: number; month: string }>,
        expPts: [] as Array<{ x: number; y: number; month: string }>,
        incLine: "",
        incArea: "",
        expLine: "",
        h,
      };
    }
    const incPts = monthlySeries.map((row, idx) => {
      const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * usableW;
      const y = padTop + usableH - (row.income / maxFlow) * usableH;
      return { x, y, month: row.month };
    });
    const expPts = monthlySeries.map((row, idx) => {
      const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * usableW;
      const y = padTop + usableH - (row.expense / maxFlow) * usableH;
      return { x, y, month: row.month };
    });
    const incLine = buildSmoothPath(incPts);
    const expLine = buildSmoothPath(expPts);
    const baseY = h - padBot;
    const incArea =
      incPts.length > 0
        ? `${incLine} L ${incPts[incPts.length - 1].x} ${baseY} L ${incPts[0].x} ${baseY} Z`
        : "";
    return { incPts, expPts, incLine, incArea, expLine, h };
  }, [monthlySeries, maxFlow]);

  const classBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let totalClassIncome = 0;
    for (const e of entries) {
      if (e.entryType !== "INCOME") continue;
      const cls = (e.studentClass || "").trim();
      if (!cls) continue;
      map.set(cls, (map.get(cls) ?? 0) + e.amount);
      totalClassIncome += e.amount;
    }
    const list = Array.from(map.entries()).map(([cls, amount]) => ({
      cls,
      amount,
    }));
    list.sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a.cls as (typeof CLASS_ORDER)[number]);
      const ib = CLASS_ORDER.indexOf(b.cls as (typeof CLASS_ORDER)[number]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.amount - a.amount;
    });
    const maxAmt = list.reduce((m, r) => Math.max(m, r.amount), 1);
    return list.slice(0, 8).map((r) => ({
      ...r,
      barPct: Math.max(8, Math.round((r.amount / maxAmt) * 100)),
      sharePct:
        totalClassIncome > 0 ? Math.round((r.amount / totalClassIncome) * 100) : 0,
    }));
  }, [entries]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let totalExp = 0;
    for (const e of entries) {
      if (e.entryType !== "EXPENSE") continue;
      const cat = e.category || "Other Expense";
      map.set(cat, (map.get(cat) ?? 0) + e.amount);
      totalExp += e.amount;
    }
    const list = Array.from(map.entries())
      .map(([cat, amount]) => ({ cat, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
    const maxAmt = list.reduce((m, r) => Math.max(m, r.amount), 1);
    return list.map((r) => ({
      ...r,
      barPct: Math.max(8, Math.round((r.amount / maxAmt) * 100)),
      sharePct: totalExp > 0 ? Math.round((r.amount / totalExp) * 100) : 0,
    }));
  }, [entries]);

  const totalVolume = totalIncome + totalExpense;
  const incomeSharePct =
    totalVolume > 0 ? Math.round((totalIncome / totalVolume) * 100) : 0;
  const expenseSharePct = totalVolume > 0 ? 100 - incomeSharePct : 0;
  const cashPct =
    totalIncome > 0 ? Math.round((offlineIncome / totalIncome) * 100) : 0;
  const onlinePct = totalIncome > 0 ? 100 - cashPct : 0;
  const arrearsPct =
    totalIncome > 0 ? Math.min(100, Math.round((previousBalanceTotal / totalIncome) * 100)) : 0;
  const netMarginPct =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  const donutMeta = useMemo(() => {
    if (donutFocus === "expense") {
      return {
        pct: expenseSharePct,
        label: "Expenses",
        amount: totalExpense,
        color: "#F59E0B",
      };
    }
    if (donutFocus === "cash") {
      return {
        pct: cashPct,
        label: "Cash Fees",
        amount: offlineIncome,
        color: "#0F2942",
      };
    }
    if (donutFocus === "online") {
      return {
        pct: onlinePct,
        label: "Online/UPI",
        amount: onlineIncome,
        color: "#10B981",
      };
    }
    if (donutFocus === "arrears") {
      return {
        pct: arrearsPct,
        label: "Prev. Arrears",
        amount: previousBalanceTotal,
        color: "#7C3AED",
      };
    }
    return {
      pct: incomeSharePct,
      label: "Fee Income",
      amount: totalIncome,
      color: "#0F2942",
    };
  }, [
    donutFocus,
    expenseSharePct,
    cashPct,
    onlinePct,
    arrearsPct,
    incomeSharePct,
    totalExpense,
    offlineIncome,
    onlineIncome,
    previousBalanceTotal,
    totalIncome,
  ]);

  const ringRadius = 40;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (donutMeta.pct / 100) * ringCirc;

  return (
    <div className="space-y-3.5">
      {/* 1. Compact Today's Live Pulse Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#0F2942] uppercase">
            <Calendar className="h-3.5 w-3.5 text-amber-600" />
            Today ({todayLabel})
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
            Live Sync
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-emerald-50/80 px-2.5 py-2 text-center">
            <p className="text-[9.5px] font-bold text-emerald-700 uppercase">Today Fees</p>
            <p className="font-heading text-sm font-black text-emerald-800 sm:text-base">
              {fmtINR(todayIncome)}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/80 px-2.5 py-2 text-center">
            <p className="text-[9.5px] font-bold text-rose-700 uppercase">Today Exp</p>
            <p className="font-heading text-sm font-black text-rose-800 sm:text-base">
              {fmtINR(todayExpense)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-100 px-2.5 py-2 text-center">
            <p className="text-[9.5px] font-bold text-slate-600 uppercase">Today Net</p>
            <p
              className={`font-heading text-sm font-black sm:text-base ${
                todayNet >= 0 ? "text-[#0F2942]" : "text-rose-700"
              }`}
            >
              {fmtINR(todayNet)}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Unified 4 Interactive KPI Cards (Click to Filter Ledger Below) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onSelectLedgerFilter("INCOME")}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 ${
            activeFilter === "INCOME"
              ? "border-emerald-500 ring-2 ring-emerald-200"
              : "border-slate-200 hover:border-emerald-400"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-bold text-slate-500 uppercase">
              Total Fees In
            </span>
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <p className="font-heading mt-1 text-lg font-black text-emerald-700 sm:text-xl">
            {fmtINR(totalIncome)}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500 truncate">
            Cash {cashPct}% • Online {onlinePct}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectLedgerFilter("EXPENSE")}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 ${
            activeFilter === "EXPENSE"
              ? "border-rose-500 ring-2 ring-rose-200"
              : "border-slate-200 hover:border-rose-400"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-bold text-slate-500 uppercase">
              Total Expenses
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <p className="font-heading mt-1 text-lg font-black text-rose-700 sm:text-xl">
            {fmtINR(totalExpense)}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500 truncate">
            Salaries, Fuel &amp; Bills
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectLedgerFilter("ALL")}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 ${
            activeFilter === "ALL"
              ? "border-[#0F2942] ring-2 ring-slate-200"
              : "border-slate-200 hover:border-[#0F2942]/40"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-bold text-slate-500 uppercase">
              Net Surplus
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                netProfit >= 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {netProfit >= 0 ? (
                <TrendingUp className="h-2.5 w-2.5" />
              ) : (
                <TrendingDown className="h-2.5 w-2.5" />
              )}
              {netMarginPct}%
            </span>
          </div>
          <p
            className={`font-heading mt-1 text-lg font-black sm:text-xl ${
              netProfit >= 0 ? "text-[#0F2942]" : "text-rose-700"
            }`}
          >
            {fmtINR(netProfit)}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500 truncate">
            Tap to view full ledger
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectLedgerFilter("PREVIOUS")}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 ${
            activeFilter === "PREVIOUS"
              ? "border-violet-500 ring-2 ring-violet-200"
              : "border-slate-200 hover:border-violet-400"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-bold text-violet-800 uppercase">
              Prev. Arrears
            </span>
            <span className="rounded-full bg-violet-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-violet-800">
              Past
            </span>
          </div>
          <p className="font-heading mt-1 text-lg font-black text-violet-900 sm:text-xl">
            {fmtINR(previousBalanceTotal)}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500 truncate">
            Old balance recovered
          </p>
        </button>
      </div>

      {/* 3. Smooth Curved Cashflow Trend + Interactive Donut Ring */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                <BarChart3 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                  Monthly Cashflow (Fees vs Expenses)
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Tap any month point to inspect exact totals
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10.5px] font-extrabold">
              <button
                type="button"
                onClick={() => setChartType("trend")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  chartType === "trend"
                    ? "bg-[#0F2942] text-amber-300"
                    : "text-slate-600"
                }`}
              >
                Trend
              </button>
              <button
                type="button"
                onClick={() => setChartType("bars")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  chartType === "bars"
                    ? "bg-[#0F2942] text-amber-300"
                    : "text-slate-600"
                }`}
              >
                Bars
              </button>
            </div>
          </div>

          {activeBar && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
              <span className="font-extrabold text-[#0F2942]">
                {shortMonthLabel(activeBar.month)} {activeBar.month.slice(0, 4)}:
              </span>
              <div className="flex flex-wrap items-center gap-2.5 font-bold">
                <span className="text-[#0F2942]">In: {fmtINR(activeBar.income)}</span>
                <span className="text-amber-700">Out: {fmtINR(activeBar.expense)}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 ${
                    activeBar.income - activeBar.expense >= 0
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  Net: {activeBar.income - activeBar.expense >= 0 ? "+" : ""}
                  {fmtINR(activeBar.income - activeBar.expense)}
                </span>
              </div>
            </div>
          )}

          {monthlySeries.length === 0 ? (
            <div className="my-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
              No monthly fee or expense entries recorded yet. As soon as fees, salaries, or expenses are saved, the trend curve appears here automatically.
            </div>
          ) : chartType === "trend" ? (
            <div className="mt-3">
              <svg
                viewBox={`0 0 300 ${chartGeom.h}`}
                className="h-36 w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="emphssIncGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F2942" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#0F2942" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {[28, 60, 92].map((y) => (
                  <line
                    key={y}
                    x1="12"
                    x2="288"
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                ))}
                {chartGeom.incArea && (
                  <path d={chartGeom.incArea} fill="url(#emphssIncGrad)" />
                )}
                {chartGeom.expLine && (
                  <path
                    d={chartGeom.expLine}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )}
                {chartGeom.incLine && (
                  <path
                    d={chartGeom.incLine}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}
                {chartGeom.incPts.map((pt) => {
                  const isSel = activeBar?.month === pt.month;
                  return (
                    <g
                      key={pt.month}
                      onClick={() => setSelectedMonth(pt.month)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5.5 : 3.5}
                        fill={isSel ? "#F59E0B" : "#0F2942"}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 grid grid-cols-6 gap-1 text-center">
                {monthlySeries.map((m) => {
                  const isSel = activeBar?.month === m.month;
                  return (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => setSelectedMonth(m.month)}
                      className={`rounded-lg py-1 text-[10px] font-extrabold transition ${
                        isSel
                          ? "bg-[#0F2942] text-amber-300"
                          : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {shortMonthLabel(m.month)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-6 items-end gap-1.5 sm:gap-3 h-36 border-b border-slate-200 pb-1.5">
              {monthlySeries.map((m) => {
                const incH = Math.max(4, Math.round((m.income / maxFlow) * 100));
                const expH = Math.max(4, Math.round((m.expense / maxFlow) * 100));
                const isSel = activeBar?.month === m.month;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => setSelectedMonth(m.month)}
                    className={`flex h-full flex-col items-center justify-end gap-1 rounded-xl p-1 transition ${
                      isSel ? "bg-amber-50 ring-1 ring-amber-300" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex w-full flex-1 items-end justify-center gap-1">
                      <div
                        style={{ height: `${incH}%` }}
                        className="w-2.5 sm:w-4 rounded-t-sm bg-[#0F2942]"
                      />
                      <div
                        style={{ height: `${expH}%` }}
                        className="w-2.5 sm:w-4 rounded-t-sm bg-amber-400"
                      />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold ${
                        isSel ? "text-[#0F2942]" : "text-slate-500"
                      }`}
                    >
                      {shortMonthLabel(m.month)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Segmented Donut Ring */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
              Interactive Breakdown
            </h3>
            <PieChart className="h-4 w-4 text-amber-600" />
          </div>

          <div className="my-3 flex items-center justify-center">
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="9"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={donutMeta.color}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute text-center">
                <p className="font-heading text-xl font-black text-[#0F2942]">
                  {donutMeta.pct}%
                </p>
                <p className="text-[9px] font-bold text-slate-500 uppercase">
                  {donutMeta.label}
                </p>
              </div>
            </div>
          </div>

          <p className="mb-2 text-center text-xs font-extrabold text-[#0F2942]">
            {fmtINR(donutMeta.amount)}
          </p>

          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-extrabold">
            {[
              { id: "income" as const, lbl: "Fees In" },
              { id: "expense" as const, lbl: "Expenses" },
              { id: "cash" as const, lbl: `Cash (${cashPct}%)` },
              { id: "online" as const, lbl: `Online (${onlinePct}%)` },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDonutFocus(opt.id)}
                className={`rounded-xl border px-2 py-1.5 transition ${
                  donutFocus === opt.id
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {opt.lbl}
              </button>
            ))}
          </div>
          {previousBalanceTotal > 0 && (
            <button
              type="button"
              onClick={() => setDonutFocus("arrears")}
              className={`mt-1.5 w-full rounded-xl border px-2 py-1.5 text-[10px] font-extrabold transition ${
                donutFocus === "arrears"
                  ? "border-violet-600 bg-violet-600 text-white"
                  : "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100"
              }`}
            >
              Prev. Arrears ({fmtINR(previousBalanceTotal)})
            </button>
          )}
        </div>
      </div>

      {/* 4. Class-Wise Fees & Top Expense Categories */}
      <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
            {barTab === "classes"
              ? "Class-Wise Fee Collection"
              : "Top Expense Categories"}
          </h3>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-extrabold">
            <button
              type="button"
              onClick={() => setBarTab("classes")}
              className={`rounded-lg px-2.5 py-1 transition ${
                barTab === "classes"
                  ? "bg-[#0F2942] text-amber-300"
                  : "text-slate-600"
              }`}
            >
              Classes
            </button>
            <button
              type="button"
              onClick={() => setBarTab("expenses")}
              className={`rounded-lg px-2.5 py-1 transition ${
                barTab === "expenses"
                  ? "bg-[#0F2942] text-amber-300"
                  : "text-slate-600"
              }`}
            >
              Expenses
            </button>
          </div>
        </div>

        {barTab === "classes" ? (
          classBreakdown.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              No class-wise fee income recorded in this filter yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {classBreakdown.map((c) => (
                <div key={c.cls} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-[#0F2942]">
                      Class {c.cls}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {fmtINR(c.amount)}{" "}
                      <span className="text-slate-400">({c.sharePct}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${c.barPct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#0F2942] to-amber-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : expenseBreakdown.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">
            No expenses recorded in this filter yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {expenseBreakdown.map((x) => (
              <div key={x.cat} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-[#0F2942] truncate">
                    {x.cat}
                  </span>
                  <span className="font-bold text-rose-700 shrink-0">
                    {fmtINR(x.amount)}{" "}
                    <span className="text-slate-400">({x.sharePct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${x.barPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-400"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
