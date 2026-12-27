"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Home,
  Loader2,
  RefreshCw,
  Search,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDateDMY } from "@/lib/constants";

interface StrengthPayload {
  session: string;
  admissionSession: string;
  totals: {
    active: number;
    van: number;
    local: number;
    leftCount: number;
    passedOutCount: number;
    graduating12thCount?: number;
    approvedAdmissionsCount: number;
    newAdmissionsCount: number;
    reAdmissionsCount: number;
    pendingReAdmissionsCount: number;
  };
  classBreakdown: Array<{
    className: string;
    active: number;
    van: number;
    local: number;
    left: number;
  }>;
  leftStudents: Array<{
    id: string;
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    reason: string;
    deletedBy: string;
    deletedAt: string;
  }>;
}

/**
 * Clean, Focused Student Strength Register:
 * Strictly shows Active Class-Wise Strength, Van vs Local transport split, and Left/TC Exits.
 * All Admission Lists, New vs Re-Admission & Pending Old Students live cleanly in the dedicated Admissions Desk (zero duplication!).
 */
export function StudentStrengthClient({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [data, setData] = useState<StrengthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"classes" | "left">("classes");
  const [search, setSearch] = useState("");
  const [countProg, setCountProg] = useState(0);

  useEffect(() => {
    if (!data) return;
    let raf = 0;
    const startTs = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - startTs) / 850);
      setCountProg(1 - Math.pow(1 - raw, 3));
      if (raw < 1) raf = requestAnimationFrame(tick);
      else setCountProg(1);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data]);

  const loadStrength = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/strength", { cache: "no-store" });
      if (!res.ok) return;
      const d = (await res.json()) as StrengthPayload;
      setData(d);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadStrength(), 0);
    return () => window.clearTimeout(timer);
  }, [loadStrength]);

  const filteredLeft = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.leftStudents;
    return data.leftStudents.filter((s) =>
      `${s.studentName} ${s.fatherName} ${s.referenceId} ${s.currentClass} ${s.reason}`
        .toLowerCase()
        .includes(q)
    );
  }, [data, search]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-xs font-semibold text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading Student Strength Register...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs font-semibold text-slate-500">
        Unable to load student strength data right now.
      </div>
    );
  }

  const vanPct =
    data.totals.active > 0
      ? Math.round((data.totals.van / data.totals.active) * 100)
      : 0;
  const localPct =
    data.totals.active > 0
      ? Math.round((data.totals.local / data.totals.active) * 100)
      : 0;
  const leftTotal = data.totals.leftCount + data.totals.passedOutCount;

  return (
    <div className="space-y-4">
      {/* Compact, Clean Royal Navy Header Banner (Zero Cluttered Dark Tiles!) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap text-amber-300 uppercase">
              Session {data.session} • Live Strength
            </span>
            <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
              Student Strength Register
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              Live class-wise enrollment, school transport split, and Left / TC exits.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadStrength()}
              aria-label="Refresh Student Strength"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-amber-300 ${loading ? "animate-spin" : ""}`}
              />
              <span className="sm:hidden">Refresh</span>
            </button>
            {isAdmin && (
              <Link
                href="/admin/students"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs transition hover:bg-amber-300 sm:flex-initial"
              >
                <span>Manage Students</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 4 Crisp White Executive KPI Cards (Clean EMPHSS Theme, 2x2 Mobile / 4-Col Desktop!) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setTab("classes")}
          className="group rounded-2xl border border-slate-200 border-t-4 border-t-[#0F2942] bg-white p-3.5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm sm:p-4"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500">
              Active Strength
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[#0F2942]">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-[#0F2942]">
            {Math.round(data.totals.active * countProg)}
          </p>
          <p className="mt-1 text-[10.5px] font-semibold text-slate-500">
            {data.classBreakdown.length} active classes
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500">
              School Van
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Bus className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-amber-700">
            {Math.round(data.totals.van * countProg)}
          </p>
          <div className="mt-1 flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-semibold text-slate-500">
              Transport
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
              {Math.round(vanPct * countProg)}%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500">
              Local Students
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Home className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-700">
            {Math.round(data.totals.local * countProg)}
          </p>
          <div className="mt-1 flex items-center justify-between gap-1">
            <span className="text-[10.5px] font-semibold text-slate-500">
              Self / Walk
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
              {Math.round(localPct * countProg)}%
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTab("left")}
          className={`group rounded-2xl border border-t-4 border-t-slate-500 bg-white p-3.5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm sm:p-4 ${
            tab === "left"
              ? "border-[#0F2942] ring-1 ring-[#0F2942]/15"
              : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500">
              Left / TC Out
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <UserMinus className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-slate-700">
            {Math.round(leftTotal * countProg)}
          </p>
          <p className="mt-1 text-[10.5px] font-semibold text-slate-500">
            Tap to view log →
          </p>
        </button>
      </div>

      {/* Sleek White Admissions Shortcut Card (Admin Only) */}
      {isAdmin && (
        <Link
          href="/admin/admissions"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs transition hover:border-amber-300 hover:bg-amber-50/40"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <UserPlus className="h-3.5 w-3.5" />
            </span>
            <span className="font-extrabold text-[#0F2942]">
              Admissions ({data.admissionSession || data.session}):
            </span>
            <span className="font-semibold text-slate-600">
              {data.totals.approvedAdmissionsCount} Confirmed (
              {data.totals.newAdmissionsCount} New •{" "}
              {data.totals.reAdmissionsCount} Re-Admit) •{" "}
              {data.totals.pendingReAdmissionsCount} Pending Old
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-extrabold text-[#0F2942]">
            <span>Open Admissions</span>
            <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
          </span>
        </Link>
      )}

      {/* 2 Clean Focused Tabs: Class Strength & Left / TC */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setTab("classes");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold whitespace-nowrap transition ${
            tab === "classes"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Users
            className={`h-4 w-4 shrink-0 ${
              tab === "classes" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Class Strength ({data.classBreakdown.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("left");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold whitespace-nowrap transition ${
            tab === "left"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <UserMinus
            className={`h-4 w-4 shrink-0 ${
              tab === "left" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Left / TC ({data.totals.leftCount})</span>
        </button>
      </div>

      {/* TAB 1: CLASS-WISE STRENGTH */}
      {tab === "classes" && (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 text-xs sm:px-5">
            <span className="font-extrabold text-[#0F2942]">
              Class-Wise Live Strength ({data.classBreakdown.length} Classes)
            </span>
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Bus className="h-3.5 w-3.5 text-amber-600" />
                Van: {data.totals.van}
              </span>
              <span className="inline-flex items-center gap-1">
                <Home className="h-3.5 w-3.5 text-emerald-600" />
                Local: {data.totals.local}
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11.5px] sm:text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5 sm:px-4">Class</th>
                  <th className="px-2 py-2.5 text-center sm:px-4">Active</th>
                  <th className="px-2 py-2.5 text-center sm:px-4">Van</th>
                  <th className="px-2 py-2.5 text-center sm:px-4">Local</th>
                  <th className="px-2 py-2.5 text-center sm:px-4">Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.classBreakdown.map((row) => (
                  <tr key={row.className} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-extrabold text-[#0F2942] sm:px-4">
                      {row.className}
                    </td>
                    <td className="px-2 py-2.5 text-center sm:px-4">
                      <span className="rounded-lg bg-[#0F2942]/10 px-2.5 py-0.5 font-extrabold text-[#0F2942]">
                        {row.active}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-amber-800 sm:px-4">
                      {row.van}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-emerald-700 sm:px-4">
                      {row.local}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-slate-500 sm:px-4">
                      {row.left > 0 ? row.left : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LEFT / TC / REMOVED STUDENTS LOG (Recycled IDs) */}
      {tab === "left" && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Left / Removed Students Log
              </h2>
              <p className="text-[11px] text-slate-500">
                Freed <code className="font-bold text-[#0F2942]">EMPHSS-XXX</code> ID blocks are automatically reused for new enrollments.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, class..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          {filteredLeft.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
              No left or removed student records found.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredLeft.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                        {s.referenceId}
                      </span>
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                        Class {s.currentClass}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-bold text-slate-500">
                      {formatDateDMY(s.deletedAt)}
                    </span>
                  </div>
                  <p className="font-heading mt-2 text-sm font-extrabold text-[#0F2942]">
                    {s.studentName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    C/O <strong>{s.fatherName}</strong>
                  </p>
                  <p className="mt-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/80">
                    {s.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
