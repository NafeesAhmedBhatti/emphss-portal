"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Home,
  Loader2,
  Search,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDateDMY } from "@/lib/constants";

interface StrengthPayload {
  session: string;
  totals: {
    active: number;
    van: number;
    local: number;
    leftCount: number;
    passedOutCount: number;
    approvedAdmissionsCount: number;
    pendingAdmissionsCount: number;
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
  recentAdmissions: Array<{
    id: string;
    enquiryNo: string;
    sessionYear: string;
    studentName: string;
    fatherName: string;
    applyingClass: string;
    mobileNumber: string;
    transportNeeded: boolean;
    status: string;
    createdAt: string;
  }>;
}

export function StudentStrengthClient({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [data, setData] = useState<StrengthPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"classes" | "left" | "admissions">("classes");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/strength", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

  const filteredAdmissions = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.recentAdmissions;
    return data.recentAdmissions.filter((a) =>
      `${a.studentName} ${a.fatherName} ${a.enquiryNo} ${a.applyingClass}`
        .toLowerCase()
        .includes(q)
    );
  }, [data, search]);

  if (loading) {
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
    <div className="space-y-5">
      {/* Royal Navy & Gold Hero with Unified 4-Column Divider Strip */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
              Session {data.session} • Live Strength
            </span>
            <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Student Strength Register
            </h1>
            <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
              Track active class-wise strength, new admissions, left/TC exits, and recycled Student ID slots in one shared view.
            </p>
          </div>
          {isAdmin && (
            <Link
              href="/admin/students"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs hover:bg-amber-300"
            >
              <span>Manage Students</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="mt-4 grid grid-cols-4 divide-x divide-white/15 rounded-2xl border border-white/12 bg-white/8 py-2.5 text-center">
          <div className="px-1">
            <p className="whitespace-nowrap text-[9.5px] font-bold text-slate-300 uppercase">
              Active
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-white sm:text-lg">
              {data.totals.active}
            </p>
          </div>
          <div className="px-1">
            <p className="whitespace-nowrap text-[9.5px] font-bold text-emerald-300 uppercase">
              Admitted
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-emerald-300 sm:text-lg">
              +{data.totals.approvedAdmissionsCount}
            </p>
          </div>
          <div className="px-1">
            <p className="whitespace-nowrap text-[9.5px] font-bold text-amber-300 uppercase">
              Left / Out
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-amber-300 sm:text-lg">
              {data.totals.leftCount + data.totals.passedOutCount}
            </p>
          </div>
          <div className="px-1">
            <p className="whitespace-nowrap text-[9.5px] font-bold text-sky-300 uppercase">
              On Van
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-sky-300 sm:text-lg">
              {data.totals.van}
            </p>
          </div>
        </div>
      </div>

      {/* 3-Tab Switcher (Clean Full Labels on Desktop, Crisp Short Labels on Mobile — Zero Ellipses) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setTab("classes");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-[11.5px] font-extrabold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
            tab === "classes"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Users
            className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
              tab === "classes" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="sm:hidden">Classes</span>
          <span className="hidden sm:inline">Class Strength</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("left");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-[11.5px] font-extrabold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
            tab === "left"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <UserMinus
            className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
              tab === "left" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="sm:hidden">Left ({data.totals.leftCount})</span>
          <span className="hidden sm:inline">Left / TC ({data.totals.leftCount})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("admissions");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-[11.5px] font-extrabold whitespace-nowrap transition sm:gap-1.5 sm:px-3 sm:text-xs ${
            tab === "admissions"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <UserPlus
            className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
              tab === "admissions" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="sm:hidden">New ({data.recentAdmissions.length})</span>
          <span className="hidden sm:inline">
            Admissions ({data.recentAdmissions.length})
          </span>
        </button>
      </div>

      {/* TAB 1: CLASS-WISE STRENGTH */}
      {tab === "classes" && (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 text-xs">
            <span className="font-extrabold text-[#0F2942]">
              Class-Wise Live Strength ({data.classBreakdown.length} Classes)
            </span>
            <div className="flex items-center gap-3 font-bold text-slate-600">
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
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase sm:text-[10.5px]">
                <tr>
                  <th className="px-2.5 py-2.5 sm:px-4 sm:py-3">Class</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-4 sm:py-3">Active</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-4 sm:py-3">Van</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-4 sm:py-3">Local</th>
                  <th className="px-2 py-2.5 text-center sm:px-4 sm:py-3">Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.classBreakdown.map((row) => (
                  <tr key={row.className} className="hover:bg-slate-50/70">
                    <td className="px-2.5 py-2.5 font-extrabold text-[#0F2942] sm:px-4 sm:py-3">
                      {row.className}
                    </td>
                    <td className="px-1.5 py-2.5 text-center sm:px-4 sm:py-3">
                      <span className="rounded-lg bg-[#0F2942]/10 px-2 py-0.5 font-extrabold text-[#0F2942] sm:px-2.5">
                        {row.active}
                      </span>
                    </td>
                    <td className="px-1.5 py-2.5 text-center font-bold text-amber-800 sm:px-4 sm:py-3">
                      {row.van}
                    </td>
                    <td className="px-1.5 py-2.5 text-center font-bold text-emerald-700 sm:px-4 sm:py-3">
                      {row.local}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-slate-500 sm:px-4 sm:py-3">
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
                Freed <code className="font-bold text-[#0F2942]">EMPHSS-XXX</code> ID blocks are automatically reused for new student enrollments.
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
                      <span className="font-extrabold text-[#0F2942]">
                        {s.studentName}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-500">
                      {formatDateDMY(s.deletedAt.slice(0, 10))}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Class {s.currentClass}
                    {s.fatherName ? ` • S/D of ${s.fatherName}` : ""}
                  </p>
                  <p className="mt-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-700 ring-1 ring-slate-200/70">
                    <strong>Reason:</strong> {s.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RECENT ADMISSIONS FEED (Synced for Admin, Principal, Khalid Sir & Aaqib Sir) */}
      {tab === "admissions" && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                New Admission Enquiries &amp; Enrollments
              </h2>
              <p className="text-[11px] text-slate-500">
                Shared live view across Principal, Record Office &amp; Accounts Desk.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search enquiry, student, class..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          {filteredAdmissions.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
              No admission enquiries recorded yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredAdmissions.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                        {a.enquiryNo}
                      </span>
                      <span className="font-extrabold text-[#0F2942]">
                        {a.studentName}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        a.status === "Approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : a.status === "Rejected"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {a.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    Applying: <strong>Class {a.applyingClass}</strong> • S/D of{" "}
                    {a.fatherName} • {a.transportNeeded ? "Van Needed" : "Local"}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                    Session {a.sessionYear} • {formatDateDMY(a.createdAt.slice(0, 10))}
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
