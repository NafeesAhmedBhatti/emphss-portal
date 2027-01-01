"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "@/components/IntentLink";
import { useRouter } from "next/navigation";
import { formatDateDMY } from "@/lib/constants";
import {
  ArrowRight,
  Award,
  BellRing,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Truck,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";

export interface PulsePendingStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  mobileNumber: string;
  currentClass: string;
  academicYear: string;
  address: string;
  transportMode: string;
  vehicleRoute: string | null;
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

export interface PulseTodayStudentAttendance {
  presentToday: number;
  absentToday: number;
  leaveToday: number;
  markedClasses: number;
  totalClasses: number;
  absentStudents: Array<{
    studentId: string;
    studentName: string;
    className: string;
    rollNumber: number;
    remark: string;
  }>;
}

export interface PulseAwardRollItem {
  className: string;
  examName: string;
  isPublished: boolean;
  marksCount?: number;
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

type ModalFocus =
  | null
  | "students"
  | "leaves"
  | "other_pending"
  | "staff_today"
  | "students_absent_today"
  | "exams";

function PendingStudentCard({
  stu,
  busy,
  onApprove,
}: {
  stu: PulsePendingStudent;
  busy: boolean;
  onApprove: () => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/students/${stu.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.photoData) setPhoto(d.photoData);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stu.id]);

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 sm:p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt={stu.studentName}
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-6 w-6 text-slate-300" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
              Class {stu.currentClass}
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
              {stu.referenceId}
            </span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
              Pending Approval
            </span>
          </div>
          <h4 className="mt-1 text-sm font-extrabold text-[#0F2942]">
            {stu.studentName}
          </h4>
          <p className="text-[11px] font-semibold text-slate-600">
            S/o / D/o Mr. {stu.fatherName} &amp; Mrs. {stu.motherName}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-200/80 bg-white p-2.5 text-[11px] text-slate-700 sm:grid-cols-2">
        <p className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>DOB: <strong>{formatDateDMY(stu.dateOfBirth)}</strong> ({stu.gender})</span>
        </p>
        <p className="flex items-center gap-1.5">
          <Phone className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>Mobile: <strong>{stu.mobileNumber}</strong></span>
        </p>
        <p className="flex items-center gap-1.5 sm:col-span-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate">Address: <strong>{stu.address}</strong></span>
        </p>
        <p className="flex items-center gap-1.5 sm:col-span-2">
          <Truck className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            Transport: <strong>{stu.transportMode}</strong>
            {stu.transportMode === "School Transport" && stu.vehicleRoute
              ? ` (${stu.vehicleRoute})`
              : ""}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onApprove}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          <span>Approve ID Card</span>
        </button>
        <Link
          href="/admin/students?status=Pending"
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-50"
        >
          <span>Edit / Full View</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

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
  todayStudentAttendance,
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
  todayStudentAttendance?: PulseTodayStudentAttendance;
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
  const [activeModal, setActiveModal] = useState<ModalFocus>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const lastRefreshRef = useRef<number>(0);

  // Always stay synced with fresh server props on every auto-refresh / router.refresh()
  useEffect(() => {
    setPendingStudents(initialPendingStudents);
  }, [initialPendingStudents]);

  useEffect(() => {
    setPendingLeaves(initialPendingLeaves);
  }, [initialPendingLeaves]);

  const formatIstTime = useCallback(() => {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }).format(new Date());
  }, []);

  const triggerLiveRefresh = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastRefreshRef.current < 3000) return;
      lastRefreshRef.current = now;
      startRefresh(() => {
        router.refresh();
      });
      setLastSyncedAt(formatIstTime());
    },
    [formatIstTime, router]
  );

  // Stamp initial sync time on mount + silent 15s auto-refresh while tab is visible + instant focus sync
  useEffect(() => {
    lastRefreshRef.current = Date.now();
    queueMicrotask(() => {
      setLastSyncedAt(formatIstTime());
    });

    const poll = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !activeModal &&
        !busyId
      ) {
        triggerLiveRefresh(false);
      }
    }, 15_000);

    const onReturn = () => {
      if (
        document.visibilityState === "visible" &&
        !activeModal &&
        !busyId
      ) {
        triggerLiveRefresh(false);
      }
    };

    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [activeModal, busyId, formatIstTime, triggerLiveRefresh]);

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

  // Exam readiness (published vs active drafts)
  const publishedClassesSet = new Set(
    awardRolls.filter((r) => r.isPublished).map((r) => r.className)
  );
  const draftRolls = awardRolls.filter((r) => !r.isPublished);
  const publishedCount = publishedClassesSet.size;
  const examPct =
    totalClassCount > 0 ? Math.round((publishedCount / totalClassCount) * 100) : 0;

  // Finance bar ratios (avoid false 100% expense bar when both income & expense are ₹0)
  const monthVol = monthIncome + monthExpense;
  const monthInPct = monthVol > 0 ? Math.round((monthIncome / monthVol) * 100) : 0;
  const monthOutPct = monthVol > 0 ? 100 - monthInPct : 0;
  const monthNet = monthIncome - monthExpense;

  const r = 34;
  const circ = 2 * Math.PI * r;
  const attOffset = circ - (attendancePct / 100) * circ;
  const examOffset = circ - (examPct / 100) * circ;

  async function handleApproveStudent(stu: PulsePendingStudent) {
    setBusyId(`stu-${stu.id}`);
    setFeedback(null);
    setPendingStudents((prev) => prev.filter((x) => x.id !== stu.id));
    try {
      const res = await fetch(`/api/admin/students/${stu.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (res.ok) {
        setFeedback(`Approved ${stu.studentName} (${stu.referenceId}) — ID Card activated!`);
        if (pendingStudents.length <= 1) {
          setActiveModal(null);
        }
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
        if (pendingLeaves.length <= 1) {
          setActiveModal(null);
        }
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
      {/* Live Auto-Sync Status Bar (Zero Stale Cache • Auto-Refreshes every 15s) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 shadow-2xs">
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="text-[#0F2942] font-extrabold">Live Data</span>
          <span className="text-slate-400">•</span>
          <span>Auto-refreshes every 15s</span>
          {lastSyncedAt && (
            <span className="hidden text-slate-400 sm:inline">
              • Synced {lastSyncedAt}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => triggerLiveRefresh(true)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] transition hover:bg-slate-100 active:scale-95 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3 w-3 text-[#0F2942] ${isRefreshing ? "animate-spin" : ""}`}
          />
          <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
        </button>
      </div>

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
                    ? `${totalPendingCount} waiting — tap below to open & approve`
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
              onClick={() => setActiveModal("students")}
              className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-all active:scale-95 ${
                pendingStudents.length > 0
                  ? "border-amber-300 bg-amber-50/80 text-[#0F2942] hover:bg-amber-100"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="truncate">Student IDs</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                  pendingStudents.length > 0
                    ? "bg-amber-500 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {pendingStudents.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("leaves")}
              className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition-all active:scale-95 ${
                pendingLeaves.length > 0
                  ? "border-purple-300 bg-purple-50/80 text-purple-950 hover:bg-purple-100"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="truncate">Staff Leaves</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                  pendingLeaves.length > 0
                    ? "bg-purple-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {pendingLeaves.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal("other_pending")}
              className="col-span-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-bold text-slate-700 transition-all hover:bg-slate-100 active:scale-95"
            >
              <span className="truncate">
                Fixes ({pendingCorrectionsCount}) • Admit ({pendingAdmissionsCount}) • Certs ({pendingCertificatesCount})
              </span>
              <span className="shrink-0 whitespace-nowrap font-extrabold text-[#0F2942]">Open →</span>
            </button>
          </div>
        </div>

        {/* CARD 2: Today's Staff & Attendance Pulse */}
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
              onClick={() => setActiveModal("staff_today")}
              className="shrink-0 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942] transition hover:bg-slate-100"
            >
              Inspect →
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setActiveModal("staff_today")}
              className="relative flex h-20 w-20 shrink-0 items-center justify-center cursor-pointer"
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
                onClick={() => setActiveModal("staff_today")}
                className="flex w-full items-center justify-between rounded-lg bg-emerald-50/80 px-2.5 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <span>Present Staff</span>
                <span className="font-black">
                  {presentStaffCount} / {teachersCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal("staff_today")}
                className="flex w-full items-center justify-between rounded-lg bg-rose-50/80 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
              >
                <span>On Leave / Absent</span>
                <span className="font-black">{uniqueAbsentNames.size}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal("staff_today")}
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
              className="shrink-0 whitespace-nowrap rounded-xl bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#173D61]"
            >
              Ledger →
            </Link>
          </div>

          <div className="mt-2.5 space-y-2">
            <Link
              href="/admin/finance"
              className="block rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 transition hover:border-[#0F2942]/40 hover:bg-white"
            >
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="text-emerald-700">
                  Today In: {fmtINR(todayIncome)}
                </span>
                <span className="text-rose-700">
                  Out: {fmtINR(todayExpense)}
                </span>
              </div>
              <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                {monthVol > 0 && (
                  <>
                    <div
                      style={{ width: `${monthInPct}%` }}
                      className="h-full bg-emerald-600 transition-all duration-500"
                    />
                    <div
                      style={{ width: `${monthOutPct}%` }}
                      className="h-full bg-rose-500 transition-all duration-500"
                    />
                  </>
                )}
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-bold text-slate-600">
                <span>In: {fmtINR(monthIncome)}</span>
                <span>Out: {fmtINR(monthExpense)}</span>
                <span className={monthNet >= 0 ? "text-emerald-700" : "text-rose-700"}>
                  Net: {monthNet < 0 ? "-" : ""}{fmtINR(Math.abs(monthNet))}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setActiveModal("exams")}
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
                    {draftRolls.length} class marks draft • Tap to inspect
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

      {/* Live Today's Student Attendance Overview Strip */}
      {todayStudentAttendance && (
        <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:px-4 sm:py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                <CalendarCheck2 className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Student Attendance Today ({todayLabel})
                </h2>
                <p className="text-[11px] text-slate-500">
                  {todayStudentAttendance.markedClasses} of{" "}
                  {todayStudentAttendance.totalClasses} classes marked today
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              <span className="flex items-center justify-between gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-800">
                <span>Present</span>
                <span>{todayStudentAttendance.presentToday}</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveModal("students_absent_today")}
                className="flex items-center justify-between gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-extrabold text-rose-700 transition hover:bg-rose-100"
              >
                <span>Absent</span>
                <span>{todayStudentAttendance.absentToday} ▾</span>
              </button>
              <Link
                href="/admin/attendance"
                className="flex items-center justify-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-extrabold text-amber-300 transition hover:bg-[#163B5E]"
              >
                <span>Full Desk</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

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

      {/* Animated Center / Bottom-Sheet Modal Overlay — Always opens right in view! */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-2 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            key={activeModal}
            onClick={(e) => e.stopPropagation()}
            className="animate-emphss-pop flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 bg-[#0F2942] px-4 py-3.5 text-white sm:px-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
                  {activeModal === "students" ? (
                    <Users className="h-4.5 w-4.5" />
                  ) : activeModal === "leaves" ? (
                    <CalendarCheck2 className="h-4.5 w-4.5" />
                  ) : activeModal === "staff_today" ? (
                    <UserCheck className="h-4.5 w-4.5" />
                  ) : activeModal === "exams" ? (
                    <Award className="h-4.5 w-4.5" />
                  ) : (
                    <FileCheck2 className="h-4.5 w-4.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="font-heading truncate text-sm font-extrabold sm:text-base">
                    {activeModal === "students"
                      ? `Pending Student ID Approvals (${pendingStudents.length})`
                      : activeModal === "leaves"
                        ? `Pending Teacher Leave Requests (${pendingLeaves.length})`
                        : activeModal === "staff_today"
                          ? `Staff Today (${todayLabel})`
                          : activeModal === "exams"
                            ? "Exam Award Roll Progress"
                            : "School Requests & Queues"}
                  </h3>
                  <p className="truncate text-[10.5px] text-slate-300">
                    {activeModal === "students"
                      ? "Review full student ID details and approve in 1 click"
                      : activeModal === "leaves"
                        ? "Approve or reject leave requests directly"
                        : activeModal === "staff_today"
                          ? "Live leaves, late arrivals & early departures for today"
                          : activeModal === "exams"
                            ? "Published vs draft exam results with entered marks"
                            : "Tap any queue below to open its full management page"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {activeModal === "students" && (
                pendingStudents.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    <p className="text-sm font-extrabold text-emerald-900">
                      All Student Registrations Approved!
                    </p>
                    <Link
                      href="/admin/students"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300"
                    >
                      Open Students Directory →
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {pendingStudents.map((stu) => (
                        <PendingStudentCard
                          key={stu.id}
                          stu={stu}
                          busy={busyId === `stu-${stu.id}`}
                          onApprove={() => handleApproveStudent(stu)}
                        />
                      ))}
                    </div>
                    <div className="pt-1 text-center">
                      <Link
                        href="/admin/students?status=Pending"
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F2942] hover:underline"
                      >
                        <span>Open Full Pending Students Page</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </>
                )
              )}

              {activeModal === "leaves" && (
                pendingLeaves.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                    <p className="text-sm font-extrabold text-emerald-900">
                      No Pending Leave Requests!
                    </p>
                    <Link
                      href="/admin/leaves"
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300"
                    >
                      View All Leave History →
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingLeaves.map((lv) => (
                      <div
                        key={lv.id}
                        className="rounded-2xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-[#0F2942]">
                              {lv.teacherName}
                            </p>
                            <p className="text-xs font-semibold text-slate-600">
                              {lv.leaveType} • {lv.totalDays} day(s) ({formatDateDMY(lv.fromDate)}
                              {lv.toDate !== lv.fromDate ? ` → ${formatDateDMY(lv.toDate)}` : ""})
                            </p>
                          </div>
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-800">
                            Pending
                          </span>
                        </div>
                        <p className="rounded-xl bg-white p-2.5 text-xs text-slate-700 border border-slate-200/80">
                          {lv.reason}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === `lv-${lv.id}`}
                            onClick={() => handleLeaveDecision(lv, "Approved")}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                            Approve Leave
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `lv-${lv.id}`}
                            onClick={() => handleLeaveDecision(lv, "Rejected")}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <X className="h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}

              {activeModal === "staff_today" && (
                <div className="space-y-3">
                  {todayStaffIssues.length === 0 ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                      <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                      <p className="text-sm font-extrabold text-emerald-900">
                        100% Punctuality Today ({todayLabel})!
                      </p>
                      <p className="text-xs text-emerald-700">
                        No leaves, late arrivals, or early departures recorded today.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {todayStaffIssues.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-extrabold text-[#0F2942]">
                              {item.teacherName}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {item.kind === "LATE_ENTRY" || item.kind === "HALF_DAY"
                                ? `${item.kind === "LATE_ENTRY" ? "Late Arrival" : "Early Leave"} at ${formatTime12hShort(item.detail)}`
                                : item.detail}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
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
                  <Link
                    href="/admin/salary?salTab=halfday"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300"
                  >
                    <span>Open Attendance &amp; Payroll Desk</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}

              {activeModal === "other_pending" && (
                <div className="space-y-2.5">
                  <Link
                    href="/admin/settings?tab=corrections"
                    className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs font-bold text-[#0F2942] hover:bg-rose-50"
                  >
                    <div>
                      <p className="text-sm font-extrabold">ID / Subject Corrections</p>
                      <p className="text-[11px] text-slate-600">Approve or reject correction requests</p>
                    </div>
                    <span className="rounded-xl bg-rose-600 px-3 py-1 text-xs font-black text-white">
                      {pendingCorrectionsCount} Open →
                    </span>
                  </Link>
                  <Link
                    href="/admin/admissions"
                    className="flex items-center justify-between rounded-2xl border border-cyan-200 bg-cyan-50/50 p-3.5 text-xs font-bold text-[#0F2942] hover:bg-cyan-50"
                  >
                    <div>
                      <p className="text-sm font-extrabold">New Admissions Enquiries</p>
                      <p className="text-[11px] text-slate-600">Review &amp; enroll new applicants</p>
                    </div>
                    <span className="rounded-xl bg-cyan-600 px-3 py-1 text-xs font-black text-white">
                      {pendingAdmissionsCount} Open →
                    </span>
                  </Link>
                  <Link
                    href="/record-office"
                    className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs font-bold text-[#0F2942] hover:bg-amber-50"
                  >
                    <div>
                      <p className="text-sm font-extrabold">Certificate Requests</p>
                      <p className="text-[11px] text-slate-600">Bonafide, TC, DOB &amp; Character issuance</p>
                    </div>
                    <span className="rounded-xl bg-amber-500 px-3 py-1 text-xs font-black text-[#0F2942]">
                      {pendingCertificatesCount} Open →
                    </span>
                  </Link>
                </div>
              )}

              {activeModal === "students_absent_today" && todayStudentAttendance && (
                <div className="space-y-3">
                  {todayStudentAttendance.absentStudents.length === 0 ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-center text-xs font-bold text-emerald-800">
                      {todayStudentAttendance.markedClasses === 0
                        ? "No classes have submitted today's roll call yet."
                        : "Zero students marked absent across marked classes today!"}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                      {todayStudentAttendance.absentStudents.map((st) => (
                        <div
                          key={st.studentId}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-[#0F2942]">
                              {st.studentName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Class {st.className} • Roll #{st.rollNumber}
                              {st.remark ? ` • ${st.remark}` : ""}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                            Absent
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link
                    href="/admin/attendance"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300"
                  >
                    <CalendarCheck2 className="h-4 w-4" />
                    <span>Open Full Student Attendance Desk</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}

              {activeModal === "exams" && (
                <div className="space-y-3">
                  {awardRolls.length === 0 ? (
                    <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500">
                      No classes have published or entered marks yet for the current session.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {awardRolls.map((ar, idx) => (
                        <Link
                          key={`${ar.className}-${ar.examName}-${idx}`}
                          href={`/admin/award-rolls?class=${encodeURIComponent(ar.className)}`}
                          className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold transition ${
                            ar.isPublished
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                              : "border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100"
                          }`}
                        >
                          <span>
                            Class {ar.className} ({ar.examName})
                          </span>
                          <span className="text-[11px]">
                            {ar.isPublished
                              ? "✓ Published"
                              : `Draft (${ar.marksCount ?? 0} marks)`}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link
                    href="/admin/award-rolls"
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300"
                  >
                    <Clock className="h-4 w-4" />
                    <span>Open Award Rolls &amp; Marks Cards</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
