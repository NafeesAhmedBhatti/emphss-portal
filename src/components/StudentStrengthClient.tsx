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
    void loadStrength();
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

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Executive Royal Navy & Gold Hero — Pure School Strength */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap text-amber-300 uppercase">
              Session {data.session} • Live Strength
            </span>
            <h1 className="font-heading mt-1.5 text-lg font-black tracking-tight text-white sm:text-2xl">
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
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-amber-300 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            {isAdmin && (
              <Link
                href="/admin/students"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs hover:bg-amber-300"
              >
                <span>Manage Students</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* 4 Pure Strength KPI Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/12 bg-white/8 px-3 py-2.5 text-center">
            <p className="text-[9.5px] font-bold tracking-wider text-slate-300 uppercase">
              Active Strength
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-white">
              {data.totals.active}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-400/25 bg-sky-500/12 px-3 py-2.5 text-center">
            <p className="text-[9.5px] font-bold tracking-wider text-sky-200 uppercase">
              School Van
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-sky-300">
              {data.totals.van}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/12 px-3 py-2.5 text-center">
            <p className="text-[9.5px] font-bold tracking-wider text-emerald-200 uppercase">
              Local Students
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-emerald-300">
              {data.totals.local}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTab("left")}
            className="rounded-2xl border border-amber-400/25 bg-amber-400/12 px-3 py-2.5 text-center transition hover:bg-amber-400/20"
          >
            <p className="text-[9.5px] font-bold tracking-wider text-amber-200 uppercase">
              Left / Out
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-amber-300">
              {data.totals.leftCount + data.totals.passedOutCount}
            </p>
          </button>
        </div>

        {/* Sleek 1-Line Shortcut to Dedicated Admissions Page (Zero Duplicate Tables!) */}
        {isAdmin && (
          <Link
            href="/admin/admissions"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/12 bg-black/20 px-3.5 py-2.5 text-[11px] transition hover:bg-black/30"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5 text-amber-300" />
              <span className="font-extrabold text-amber-200">
                Admissions ({data.admissionSession || data.session}):
              </span>
              <span className="font-bold text-white">
                {data.totals.approvedAdmissionsCount} Confirmed (
                {data.totals.newAdmissionsCount} New •{" "}
                {data.totals.reAdmissionsCount} Re-Admit) •{" "}
                {data.totals.pendingReAdmissionsCount} Pending Old
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-extrabold text-amber-300">
              <span>Open Admissions</span>
              <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        )}
      </div>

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
