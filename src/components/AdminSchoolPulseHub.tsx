"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BellRing,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";

export interface PulsePendingStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  mobileNumber: string;
  createdAtIso: string;
}

export interface PulsePendingLeave {
  id: string;
  teacherName: string;
  teacherCode: string;
  teacherRole: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string;
}

export interface PulseTodayStaffIssue {
  id: string;
  teacherName: string;
  kind: "APPROVED_LEAVE" | "FULL_DAY" | "LATE_ENTRY" | "HALF_DAY";
  detail: string;
}

export interface PulseAwardRollItem {
  className: string;
  examName: string;
  isPublished: boolean;
}

function fmtINR(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
}

function formatTime12hShort(hhmm: string): string {
  const m = (hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm;
  const h24 = Number(m[1]);
  const min = m[2];
  const suf = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${suf}`;
}

type DrawerFocus =
  | null
  | "students"
  | "leaves"
  | "other_pending"
  | "staff_today"
  | "exams";

export function AdminSchoolPulseHub({
  todayLabel,
  currentMonthLabel,
  teachersCount,
  initialPendingStudents,
  initialPendingLeaves,
  pendingCorrectionsCount,
  pendingAdmissionsCount,
  pendingCertificatesCount,
  todayStaffIssues,
  todayIncome,
  todayExpense,
  monthIncome,
  monthExpense,
  awardRolls,
  totalClassCount,
}: {
  todayLabel: string;
  currentMonthLabel: string;
  teachersCount: number;
  initialPendingStudents: PulsePendingStudent[];
  initialPendingLeaves: PulsePendingLeave[];
  pendingCorrectionsCount: number;
  pendingAdmissionsCount: number;
  pendingCertificatesCount: number;
  todayStaffIssues: PulseTodayStaffIssue[];
  todayIncome: number;
  todayExpense: number;
  monthIncome: number;
  monthExpense: number;
  awardRolls: PulseAwardRollItem[];
  totalClassCount: number;
}) {
  const router = useRouter();
  const [pendingStudents, setPendingStudents] = useState(initialPendingStudents);
  const [pendingLeaves, setPendingLeaves] = useState(initialPendingLeaves);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<DrawerFocus>(() => {
    if (initialPendingStudents.length > 0) return "students";
    if (initialPendingLeaves.length > 0) return "leaves";
    return null;
  });

  const totalPendingCount =
    pendingStudents.length +
    pendingLeaves.length +
    pendingCorrectionsCount +
    pendingAdmissionsCount +
    pendingCertificatesCount;

  const leaveAbsentToday = todayStaffIssues.filter(
    (s) => s.kind === "APPROVED_LEAVE" || s.kind === "FULL_DAY"
  );
  const punctualityToday = todayStaffIssues.filter(
    (s) => s.kind === "LATE_ENTRY" || s.kind === "HALF_DAY"
  );
  const uniqueAbsentNames = new Set(leaveAbsentToday.map((s) => s.teacherName));
  const presentStaffCount = Math.max(0, teachersCount - uniqueAbsentNames.size);
  const attendancePct =
    teachersCount > 0 ? Math.round((presentStaffCount / teachersCount) * 100) : 100;

  // Exam readiness (published vs draft for active exam, prioritizing U3/T2)
  const publishedClassesSet = new Set(
    awardRolls.filter((r) => r.isPublished).map((r) => r.className)
  );
  const draftClassesSet = new Set(
    awardRolls.filter((r) => !r.isPublished).map((r) => r.className)
  );
  const publishedCount = publishedClassesSet.size;
  const examPct =
    totalClassCount > 0 ? Math.round((publishedCount / totalClassCount) * 100) : 0;

  // Finance bar ratios
  const monthVol = Math.max(1, monthIncome + monthExpense);
  const monthInPct = Math.round((monthIncome / monthVol) * 100);
  const monthOutPct = 100 - monthInPct;

  // Ring geometry
  const r = 34;
  const circ = 2 * Math.PI * r;
  const attOffset = circ - (attendancePct / 100) * circ;
  const examOffset = circ - (examPct / 100) * circ;

  async function handleApproveStudent(stu: PulsePendingStudent) {
    setBusyId(`stu-${stu.id}`);
    setFeedback(null);
    // Instant optimistic removal
    setPendingStudents((prev) => prev.filter((x) => x.id !== stu.id));
    try {
      const res = await fetch(`/api/admin/students/${stu.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (res.ok) {
        setFeedback(`Approved ${stu.studentName} (${stu.referenceId}) — ID Card activated!`);
        router.refresh();
      } else {
        setPendingStudents((prev) => [stu, ...prev]);
        setFeedback("Unable to approve student right now.");
      }
    } catch {
      setPendingStudents((prev) => [stu, ...prev]);
      setFeedback("Network error while approving student.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeaveDecision(
    lv: PulsePendingLeave,
    status: "Approved" | "Rejected"
  ) {
    setBusyId(`lv-${lv.id}`);
    setFeedback(null);
    setPendingLeaves((prev) => prev.filter((x) => x.id !== lv.id));
    try {
      const res = await fetch(`/api/teacher-leaves/${lv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setFeedback(`${lv.teacherName}'s leave ${status.toLowerCase()}.`);
        router.refresh();
      } else {
        setPendingLeaves((prev) => [lv, ...prev]);
        setFeedback("Unable to update leave status.");
      }
    } catch {
      setPendingLeaves((prev) => [lv, ...prev]);
      setFeedback("Network error while updating leave.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      {/* 3-Card Live School Pulse Grid */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* CARD 1: Live Approvals & Requests Queue */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  totalPendingCount > 0
                    ? "bg-amber-500 text-[#0F2942]"
                    : "bg-emerald-600 text-white"
                }`}
              >
                <BellRing className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Live Approvals Pulse
                </h2>
                <p className="text-[11px] text-slate-500">
                  {totalPendingCount > 0
                    ? `${totalPendingCount} action item(s) waiting — tap to resolve here`
                    : "All registrations, leaves & requests clear ✓"}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                totalPendingCount > 0
                  ? "bg-rose-100 text-rose-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {totalPendingCount > 0 ? `${totalPendingCount} Live` : "0 Pending"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "students" ? null : "students")
              }
              className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-all active:scale-95 ${
                activeDrawer === "students"
                  ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                  : pendingStudents.length > 0
                    ? "border-amber-300 bg-amber-50/80 text-[#0F2942] hover:bg-amber-100/70"
                    : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <span className="truncate">Student IDs</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                  activeDrawer === "students"
                    ? "bg-amber-400 text-[#0F2942]"
                    : pendingStudents.length > 0
                      ? "bg-amber-500 text-white"
                      : "bg-slate-200 text-slate-600"
                }`}
              >
                {pendingStudents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "leaves" ? null : "leaves")
              }
              className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-all active:scale-95 ${
                activeDrawer === "leaves"
                  ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                  : pendingLeaves.length > 0
                    ? "border-purple-300 bg-purple-50/80 text-purple-950 hover:bg-purple-100/70"
                    : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <span className="truncate">Staff Leaves</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                  activeDrawer === "leaves"
                    ? "bg-amber-400 text-[#0F2942]"
                    : pendingLeaves.length > 0
                      ? "bg-purple-600 text-white"
                      : "bg-slate-200 text-slate-600"
                }`}
              >
                {pendingLeaves.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer(
                  activeDrawer === "other_pending" ? null : "other_pending"
                )
              }
              className={`col-span-2 flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition-all active:scale-95 ${
                activeDrawer === "other_pending"
                  ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="truncate">
                Corrections ({pendingCorrectionsCount}) • Admissions ({pendingAdmissionsCount}) • Certs ({pendingCertificatesCount})
              </span>
              <span className="shrink-0 font-extrabold">
                {activeDrawer === "other_pending" ? "Hide ▲" : "View ▼"}
              </span>
            </button>
          </div>
        </div>

        {/* CARD 2: Today's Staff & Attendance Pulse (Animated SVG Gauge) */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Staff Today ({todayLabel})
              </h2>
              <p className="text-[11px] text-slate-500">
                Who is present, on leave, or late/early today
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "staff_today" ? null : "staff_today")
              }
              className={`rounded-xl border px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                activeDrawer === "staff_today"
                  ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                  : "border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
              }`}
            >
              {activeDrawer === "staff_today" ? "Hide ▲" : "Inspect ▼"}
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-3.5">
            {/* Animated Ring */}
            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "staff_today" ? null : "staff_today")
              }
              className="relative flex h-20 w-20 shrink-0 items-center justify-center"
            >
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
                <circle
                  cx="42"
                  cy="42"
                  r={r}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="8"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={r}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={attOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-heading block text-sm font-black text-[#0F2942]">
                  {attendancePct}%
                </span>
                <span className="block text-[8.5px] font-bold text-slate-500 uppercase">
                  Present
                </span>
              </div>
            </button>

            <div className="min-w-0 flex-1 space-y-1.5 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "staff_today" ? null : "staff_today")
                }
                className="flex w-full items-center justify-between rounded-lg bg-emerald-50/80 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <span>Present Staff</span>
                <span className="font-black">
                  {presentStaffCount} / {teachersCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "staff_today" ? null : "staff_today")
                }
                className="flex w-full items-center justify-between rounded-lg bg-rose-50/80 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
              >
                <span>On Leave / Absent</span>
                <span className="font-black">{uniqueAbsentNames.size}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "staff_today" ? null : "staff_today")
                }
                className="flex w-full items-center justify-between rounded-lg bg-amber-50/80 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
              >
                <span>Late / Early Today</span>
                <span className="font-black">{punctualityToday.length}</span>
              </button>
            </div>
          </div>
        </div>

        {/* CARD 3: Live Finance & Award Roll Readiness Pulse */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Finance &amp; Exams ({currentMonthLabel})
              </h2>
              <p className="text-[11px] text-slate-500">
                Today cashflow + Award Roll publish progress
              </p>
            </div>
            <Link
              href="/admin/finance"
              className="rounded-xl bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#173D61]"
            >
              Ledger →
            </Link>
          </div>

          {/* Finance Ratio Bar */}
          <div className="mt-2.5 space-y-2">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="text-emerald-700">
                  Today In: {fmtINR(todayIncome)}
                </span>
                <span className="text-rose-700">
                  Out: {fmtINR(todayExpense)}
                </span>
              </div>
              <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${monthInPct}%` }}
                  className="h-full bg-emerald-600 transition-all duration-500"
                />
                <div
                  style={{ width: `${monthOutPct}%` }}
                  className="h-full bg-amber-500 transition-all duration-500"
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>Month Fees: {fmtINR(monthIncome)}</span>
                <span>Month Exp: {fmtINR(monthExpense)}</span>
              </div>
            </div>

            {/* Exam Award Roll Readiness */}
            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "exams" ? null : "exams")
              }
              className="flex w-full items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-left transition hover:border-[#0F2942]/40 hover:bg-white"
            >
              <div className="flex items-center gap-2 min-w-0">
                <svg className="h-8 w-8 shrink-0 -rotate-90" viewBox="0 0 84 84">
                  <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="10"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r={r}
                    fill="none"
                    stroke="#0F2942"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={examOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-extrabold text-[#0F2942]">
                    Exam Award Rolls: {publishedCount}/{totalClassCount} Published
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {draftClassesSet.size} class drafts in progress • Tap to view
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-extrabold text-amber-700">
                {examPct}%
              </span>
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="animate-emphss-pop flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Animated Expandable Action & Inspection Drawer (Opens when clicking any Pulse section!) */}
      {activeDrawer && (
        <div
          key={activeDrawer}
          className="animate-emphss-pop rounded-3xl border border-[#0F2942]/20 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F2942] text-amber-300">
                {activeDrawer === "students" ? (
                  <Users className="h-4 w-4" />
                ) : activeDrawer === "leaves" ? (
                  <CalendarCheck2 className="h-4 w-4" />
                ) : activeDrawer === "staff_today" ? (
                  <UserCheck className="h-4 w-4" />
                ) : activeDrawer === "exams" ? (
                  <Award className="h-4 w-4" />
                ) : (
                  <FileCheck2 className="h-4 w-4" />
                )}
              </span>
              <h3 className="font-heading text-xs sm:text-sm font-extrabold text-[#0F2942]">
                {activeDrawer === "students"
                  ? `Pending Student ID Approvals (${pendingStudents.length})`
                  : activeDrawer === "leaves"
                    ? `Pending Teacher Leave Requests (${pendingLeaves.length})`
                    : activeDrawer === "staff_today"
                      ? `Today's Staff Attendance & Punctuality (${todayLabel})`
                      : activeDrawer === "exams"
                        ? "Class Award Roll Status (Published vs Draft)"
                        : "Other Pending Requests Across School"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer(null)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
            >
              Close ✕
            </button>
          </div>

          {activeDrawer === "students" && (
            pendingStudents.length === 0 ? (
              <div className="flex items-center justify-between rounded-2xl bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-800">
                <span>All student registrations are verified &amp; approved!</span>
                <Link href="/admin/students" className="underline">
                  Open Directory →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {pendingStudents.map((stu) => (
                  <div
                    key={stu.id}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/40 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        {stu.studentName}
                      </p>
                      <p className="truncate text-[11px] text-slate-600">
                        Class {stu.currentClass} • S/o {stu.fatherName}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500">
                        ID: {stu.referenceId} • {stu.mobileNumber}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === `stu-${stu.id}`}
                        onClick={() => handleApproveStudent(stu)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {busyId === `stu-${stu.id}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Approve
                      </button>
                      <Link
                        href="/admin/students?status=Pending"
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50"
                      >
                        Inspect
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {activeDrawer === "leaves" && (
            pendingLeaves.length === 0 ? (
              <div className="flex items-center justify-between rounded-2xl bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-800">
                <span>No pending teacher leave requests right now.</span>
                <Link href="/admin/leaves" className="underline">
                  View Leave History →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {pendingLeaves.map((lv) => (
                  <div
                    key={lv.id}
                    className="rounded-2xl border border-purple-200 bg-purple-50/30 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#0F2942]">
                          {lv.teacherName}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-600">
                          {lv.leaveType} • {lv.totalDays}d ({lv.fromDate}
                          {lv.toDate !== lv.fromDate ? ` → ${lv.toDate}` : ""})
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                        Pending
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[11px] text-slate-600">
                      {lv.reason}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === `lv-${lv.id}`}
                        onClick={() => handleLeaveDecision(lv, "Approved")}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `lv-${lv.id}`}
                        onClick={() => handleLeaveDecision(lv, "Rejected")}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {activeDrawer === "staff_today" && (
            <div className="space-y-2.5">
              {todayStaffIssues.length === 0 ? (
                <div className="flex items-center justify-between rounded-2xl bg-emerald-50/70 px-4 py-3 text-xs font-bold text-emerald-800">
                  <span>100% Punctuality! No staff leaves, late arrivals, or early departures recorded for {todayLabel}.</span>
                  <Link href="/admin/salary?salTab=halfday" className="underline shrink-0">
                    Open Attendance →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {todayStaffIssues.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-[#0F2942]">
                          {item.teacherName}
                        </p>
                        <p className="truncate text-[11px] text-slate-600">
                          {item.kind === "LATE_ENTRY" || item.kind === "HALF_DAY"
                            ? `${item.kind === "LATE_ENTRY" ? "Late Arrival" : "Early Leave"} • ${formatTime12hShort(item.detail)}`
                            : item.detail}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          item.kind === "APPROVED_LEAVE" || item.kind === "FULL_DAY"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.kind === "APPROVED_LEAVE"
                          ? "Leave"
                          : item.kind === "FULL_DAY"
                            ? "Absent"
                            : item.kind === "LATE_ENTRY"
                              ? "Late"
                              : "Early"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-end">
                <Link
                  href="/admin/salary?salTab=halfday"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300"
                >
                  <span>Mark Late / Leave or Open Payroll</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {activeDrawer === "other_pending" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Link
                href="/admin/settings"
                className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/40 p-3 text-xs font-bold text-[#0F2942] hover:bg-rose-50"
              >
                <div>
                  <p className="font-extrabold">ID / Subject Corrections</p>
                  <p className="text-[11px] text-slate-500">Review student requests</p>
                </div>
                <span className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-black text-white">
                  {pendingCorrectionsCount}
                </span>
              </Link>
              <Link
                href="/admin/admissions"
                className="flex items-center justify-between rounded-2xl border border-cyan-200 bg-cyan-50/40 p-3 text-xs font-bold text-[#0F2942] hover:bg-cyan-50"
              >
                <div>
                  <p className="font-extrabold">New Admissions</p>
                  <p className="text-[11px] text-slate-500">Enquiries waiting review</p>
                </div>
                <span className="rounded-lg bg-cyan-600 px-2.5 py-1 text-xs font-black text-white">
                  {pendingAdmissionsCount}
                </span>
              </Link>
              <Link
                href="/record-office"
                className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/40 p-3 text-xs font-bold text-[#0F2942] hover:bg-amber-50"
              >
                <div>
                  <p className="font-extrabold">Certificate Requests</p>
                  <p className="text-[11px] text-slate-500">Bonafide / TC / Character</p>
                </div>
                <span className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-black text-[#0F2942]">
                  {pendingCertificatesCount}
                </span>
              </Link>
            </div>
          )}

          {activeDrawer === "exams" && (
            <div className="space-y-2.5">
              {awardRolls.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No Award Rolls saved yet for the current session.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {awardRolls.map((ar, idx) => (
                    <Link
                      key={`${ar.className}-${ar.examName}-${idx}`}
                      href="/admin/award-rolls"
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold transition ${
                        ar.isPublished
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          : "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <span>Class {ar.className}</span>
                      <span className="opacity-70">({ar.examName})</span>
                      <span>{ar.isPublished ? "✓ Published" : "• Draft"}</span>
                    </Link>
                  ))}
                </div>
              )}
              <div className="flex justify-end">
                <Link
                  href="/admin/award-rolls"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Open Award Rolls Manager</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
