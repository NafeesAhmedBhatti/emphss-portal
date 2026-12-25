"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Home,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDateDMY } from "@/lib/constants";
import { CustomSelect, type CustomSelectOption } from "@/components/CustomSelect";

interface StrengthPayload {
  session: string;
  admissionSession: string;
  availableSessions: string[];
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
    eligibleOldStudentsCount: number;
    reAdmissionPct: number;
    pendingAdmissionsCount: number;
  };
  classBreakdown: Array<{
    className: string;
    isGraduatingClass: boolean;
    active: number;
    van: number;
    local: number;
    left: number;
    newAdmissions: number;
    reAdmitted: number;
    pendingReAdmission: number;
  }>;
  pendingOldStudents: Array<{
    id: string;
    referenceId: string;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    currentClass: string;
    mobileNumber: string;
    transportMode: string;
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
    admissionType: "NEW" | "READMISSION" | "ENQUIRY";
    status: string;
    receiptNo?: string;
    paidAmount?: number;
    admissionTotal?: number;
    createdAt: string;
  }>;
}

function fmtInr(n?: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

export function StudentStrengthClient({
  isAdmin = false,
}: {
  isAdmin?: boolean;
}) {
  const [data, setData] = useState<StrengthPayload | null>(null);
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"classes" | "admissions" | "pending" | "left">(
    "classes"
  );
  const [admFilter, setAdmFilter] = useState<
    "ALL" | "NEW" | "READMISSION" | "ENQUIRY"
  >("ALL");
  const [pendingClassFilter, setPendingClassFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const loadStrength = useCallback(async (sessionParam: string) => {
    setLoading(true);
    try {
      const qs = sessionParam
        ? `?session=${encodeURIComponent(sessionParam)}`
        : "";
      const res = await fetch(`/api/strength${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const d = (await res.json()) as StrengthPayload;
      setData(d);
      if (!sessionParam && d.admissionSession) {
        setSelectedSession(d.admissionSession);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStrength(selectedSession);
  }, [loadStrength, selectedSession]);

  const sessionOptions: CustomSelectOption[] = useMemo(() => {
    const list = data?.availableSessions || [];
    return list.map((s) => ({ value: s, label: `Session ${s}` }));
  }, [data?.availableSessions]);

  const pendingClassOptions: CustomSelectOption[] = useMemo(() => {
    if (!data) return [{ value: "ALL", label: "All Classes" }];
    const counts = new Map<string, number>();
    for (const s of data.pendingOldStudents) {
      counts.set(s.currentClass, (counts.get(s.currentClass) || 0) + 1);
    }
    const opts: CustomSelectOption[] = [
      {
        value: "ALL",
        label: "All Classes",
        badge: String(data.pendingOldStudents.length),
      },
    ];
    for (const row of data.classBreakdown) {
      const c = counts.get(row.className) || 0;
      if (c > 0) {
        opts.push({
          value: row.className,
          label: `Class ${row.className}`,
          badge: String(c),
        });
      }
    }
    return opts;
  }, [data]);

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
    return data.recentAdmissions.filter((a) => {
      if (admFilter !== "ALL" && a.admissionType !== admFilter) return false;
      if (!q) return true;
      return `${a.studentName} ${a.fatherName} ${a.enquiryNo} ${a.applyingClass} ${a.receiptNo || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, search, admFilter]);

  const filteredPendingOld = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.pendingOldStudents.filter((s) => {
      if (
        pendingClassFilter !== "ALL" &&
        s.currentClass !== pendingClassFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${s.studentName} ${s.fatherName} ${s.referenceId} ${s.currentClass} ${s.mobileNumber}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, search, pendingClassFilter]);

  const enquiryCount = useMemo(
    () =>
      data
        ? data.recentAdmissions.filter((a) => a.admissionType === "ENQUIRY")
            .length
        : 0,
    [data]
  );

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

  const admSess = data.admissionSession || data.session;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Executive Royal Navy & Gold Hero with Live Admission Progress */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap text-amber-300 uppercase">
              Live Strength &amp; Admissions • {admSess}
            </span>
            <h1 className="font-heading mt-1.5 text-lg font-black tracking-tight text-white sm:text-2xl">
              Student Strength Register
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              Class strength, New Admissions, Re-Admissions &amp; Pending old students in one clean view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sessionOptions.length > 0 && (
              <div className="w-36 sm:w-40">
                <CustomSelect
                  size="sm"
                  align="right"
                  ariaLabel="Select Admission Session"
                  value={selectedSession || admSess}
                  onChange={(val) => {
                    setSelectedSession(val);
                    setPendingClassFilter("ALL");
                  }}
                  options={sessionOptions}
                />
              </div>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadStrength(selectedSession || admSess)}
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
                <span>Students</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* 4-Column Executive KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/12 bg-white/8 px-3 py-2.5 text-center">
            <p className="text-[9.5px] font-bold tracking-wider text-slate-300 uppercase">
              Active Strength
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-white">
              {data.totals.active}
            </p>
            <p className="text-[10px] font-semibold text-sky-200">
              {data.totals.van} Van • {data.totals.local} Local
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setTab("admissions");
              setAdmFilter("ALL");
            }}
            className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2.5 text-center transition hover:bg-emerald-500/25"
          >
            <p className="text-[9.5px] font-bold tracking-wider text-emerald-200 uppercase">
              Admissions ({admSess})
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-emerald-300">
              {data.totals.approvedAdmissionsCount}
            </p>
            <p className="text-[10px] font-bold text-emerald-100">
              {data.totals.newAdmissionsCount} New • {data.totals.reAdmissionsCount} Re-Admit
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("pending");
              setPendingClassFilter("ALL");
            }}
            className="rounded-2xl border border-amber-400/35 bg-amber-400/15 px-3 py-2.5 text-center transition hover:bg-amber-400/25"
          >
            <p className="text-[9.5px] font-bold tracking-wider text-amber-200 uppercase">
              Pending Old
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-amber-300">
              {data.totals.pendingReAdmissionsCount}
            </p>
            <p className="text-[10px] font-semibold text-amber-100">
              {(data.totals.graduating12thCount ?? 0) > 0
                ? `Excl. ${data.totals.graduating12thCount} in 12th`
                : "Nursery–11th Left"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab("left")}
            className="rounded-2xl border border-white/12 bg-white/8 px-3 py-2.5 text-center transition hover:bg-white/15"
          >
            <p className="text-[9.5px] font-bold tracking-wider text-slate-300 uppercase">
              Left / Out
            </p>
            <p className="font-heading mt-0.5 text-xl font-black text-white">
              {data.totals.leftCount + data.totals.passedOutCount}
            </p>
            <p className="text-[10px] font-semibold text-slate-300">
              {data.totals.leftCount} TC • {data.totals.passedOutCount} Pass-Out
            </p>
          </button>
        </div>

        {/* Sleek Re-Admission Progress Bar (Nursery–11th Continuing Roster) */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-extrabold text-amber-200">
              Re-Admission Progress ({admSess})
            </span>
            <span className="font-extrabold text-white">
              {data.totals.reAdmissionsCount} / {data.totals.eligibleOldStudentsCount} Done ({data.totals.reAdmissionPct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, data.totals.reAdmissionPct))}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4 Clean Balanced Tabs (Zero Wrapping on Mobile!) */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setTab("classes");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:px-3 sm:text-xs ${
            tab === "classes"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Users
            className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
              tab === "classes" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Classes</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("admissions");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:px-3 sm:text-xs ${
            tab === "admissions"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <UserPlus
            className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
              tab === "admissions" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>
            Admit ({data.totals.approvedAdmissionsCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("pending");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:px-3 sm:text-xs ${
            tab === "pending"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Clock
            className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
              tab === "pending" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>
            Pending ({data.totals.pendingReAdmissionsCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("left");
            setSearch("");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:px-3 sm:text-xs ${
            tab === "left"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <UserMinus
            className={`hidden h-3.5 w-3.5 shrink-0 sm:block ${
              tab === "left" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Left ({data.totals.leftCount})</span>
        </button>
      </div>

      {/* TAB 1: CLASS-WISE STRENGTH + ADMISSION STATUS */}
      {tab === "classes" && (
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 text-xs sm:px-5">
            <span className="font-extrabold text-[#0F2942]">
              Class-Wise Strength &amp; Admissions ({admSess})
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
                  <th className="px-1.5 py-2.5 text-center sm:px-3">Active</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-3">Re-Admit</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-3">Pending</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-3">New</th>
                  <th className="hidden px-3 py-2.5 text-center sm:table-cell">
                    Van / Local
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.classBreakdown.map((row) => (
                  <tr key={row.className} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-extrabold text-[#0F2942] sm:px-4">
                      {row.className}
                    </td>
                    <td className="px-1.5 py-2.5 text-center sm:px-3">
                      <span className="rounded-lg bg-[#0F2942]/10 px-2 py-0.5 font-extrabold text-[#0F2942]">
                        {row.active}
                      </span>
                    </td>
                    <td className="px-1.5 py-2.5 text-center sm:px-3">
                      {row.isGraduatingClass ? (
                        <span className="text-[10.5px] font-semibold text-slate-400">
                          Pass-Out
                        </span>
                      ) : row.reAdmitted > 0 ? (
                        <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-extrabold text-emerald-700">
                          {row.reAdmitted}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-400">0</span>
                      )}
                    </td>
                    <td className="px-1.5 py-2.5 text-center sm:px-3">
                      {row.isGraduatingClass ? (
                        <span className="text-slate-300">—</span>
                      ) : row.pendingReAdmission > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingClassFilter(row.className);
                            setTab("pending");
                          }}
                          title={`View ${row.pendingReAdmission} pending students in ${row.className}`}
                          className="rounded-lg bg-amber-100 px-2 py-0.5 font-extrabold text-amber-900 transition hover:bg-amber-200"
                        >
                          {row.pendingReAdmission}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />0
                        </span>
                      )}
                    </td>
                    <td className="px-1.5 py-2.5 text-center sm:px-3">
                      {row.newAdmissions > 0 ? (
                        <span className="rounded-lg bg-sky-100 px-2 py-0.5 font-extrabold text-sky-900">
                          +{row.newAdmissions}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="hidden px-3 py-2.5 text-center text-[11px] font-bold text-slate-600 sm:table-cell">
                      <span className="text-amber-700">{row.van}</span> /{" "}
                      <span className="text-emerald-700">{row.local}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-medium text-slate-500">
            Tip: Tap any yellow <strong>Pending</strong> number to view the exact students who haven&apos;t re-admitted yet.
          </div>
        </div>
      )}

      {/* TAB 2: CONFIRMED ADMISSIONS (NEW vs RE-ADMISSION) & ENQUIRIES */}
      {tab === "admissions" && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Admissions Register — Session {admSess}
              </h2>
              <p className="text-[11px] text-slate-500">
                {data.totals.newAdmissionsCount} New Admissions • {data.totals.reAdmissionsCount} Re-Admissions • {enquiryCount} Online Enquiries
              </p>
            </div>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, receipt..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          {/* Crisp Type Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              {
                key: "ALL" as const,
                label: `All (${data.recentAdmissions.length})`,
              },
              {
                key: "NEW" as const,
                label: `New Admissions (${data.totals.newAdmissionsCount})`,
              },
              {
                key: "READMISSION" as const,
                label: `Re-Admissions (${data.totals.reAdmissionsCount})`,
              },
              {
                key: "ENQUIRY" as const,
                label: `Online Enquiries (${enquiryCount})`,
              },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setAdmFilter(pill.key)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold whitespace-nowrap transition ${
                  admFilter === pill.key
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {filteredAdmissions.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
              No matching admission records for Session {admSess}.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredAdmissions.map((a) => {
                const isNew = a.admissionType === "NEW";
                const isReAdm = a.admissionType === "READMISSION";
                return (
                  <div
                    key={a.id}
                    className={`rounded-2xl border p-3.5 text-xs ${
                      isNew
                        ? "border-emerald-200/90 bg-emerald-50/35"
                        : isReAdm
                          ? "border-amber-200/90 bg-amber-50/35"
                          : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            isNew
                              ? "bg-emerald-600 text-white"
                              : isReAdm
                                ? "bg-[#0F2942] text-amber-300"
                                : "bg-sky-100 text-sky-900"
                          }`}
                        >
                          {isNew
                            ? "New Admission"
                            : isReAdm
                              ? "Re-Admission"
                              : "Online Enquiry"}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942] ring-1 ring-slate-200">
                          {a.enquiryNo}
                        </span>
                      </div>
                      <span className="text-[10.5px] font-bold text-slate-500">
                        {formatDateDMY(a.createdAt)}
                      </span>
                    </div>

                    <p className="font-heading mt-2 text-sm font-extrabold text-[#0F2942]">
                      {a.studentName}{" "}
                      <span className="text-xs font-bold text-slate-500">
                        (Class {a.applyingClass})
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      C/O <strong>{a.fatherName}</strong>
                      {a.receiptNo ? ` • Receipt: ${a.receiptNo}` : ""}
                    </p>
                    {typeof a.paidAmount === "number" && a.paidAmount > 0 && (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-100/80 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-900">
                        <UserCheck className="h-3 w-3" />
                        Admission Paid: {fmtInr(a.paidAmount)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PENDING RE-ADMISSIONS (OLD STUDENTS NOT YET RE-ADMITTED) */}
      {tab === "pending" && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Pending Old Students ({filteredPendingOld.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Existing students (Nursery–11th) who have not yet completed Re-Admission for Session {admSess}.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="w-full sm:w-44">
                <CustomSelect
                  size="sm"
                  align="right"
                  ariaLabel="Filter pending students by class"
                  value={pendingClassFilter}
                  onChange={setPendingClassFilter}
                  options={pendingClassOptions}
                />
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ID, phone..."
                  className="h-9.5 w-full rounded-xl border border-slate-300 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>
            </div>
          </div>

          {filteredPendingOld.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 py-10 text-center text-xs font-bold text-emerald-800">
              All existing students in this selection have completed Re-Admission!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredPendingOld.slice(0, 120).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                        Class {s.currentClass}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {s.referenceId} • Roll #{s.rollNumber}
                      </span>
                    </div>
                    <p className="font-heading mt-1 truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      {s.studentName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      C/O <strong>{s.fatherName}</strong>
                    </p>
                  </div>
                  {s.mobileNumber && (
                    <a
                      href={`tel:${s.mobileNumber}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-extrabold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <Phone className="h-3 w-3" />
                      <span>Call</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
          {filteredPendingOld.length > 120 && (
            <p className="text-center text-[11px] font-semibold text-slate-500">
              Showing first 120 students — select a specific Class above to view everyone in that class.
            </p>
          )}
        </div>
      )}

      {/* TAB 4: LEFT / TC / REMOVED STUDENTS LOG (Recycled IDs) */}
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
