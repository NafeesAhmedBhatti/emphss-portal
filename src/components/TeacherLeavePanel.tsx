"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Send,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";

export interface TeacherLeaveRecord {
  id: string;
  teacherId: string;
  teacherCode: string;
  teacherName: string;
  teacherRole: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string;
  status: string;
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

const LEAVE_TYPES = [
  "Casual Leave",
  "Medical / Sick Leave",
  "Emergency Leave",
  "Personal / Family Leave",
  "Official Duty",
];

function formatDateNice(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function TeacherLeavePanel({
  mode = "teacher",
  onPendingCountChange,
  forceHideApprovals = false,
  initialSubTab,
}: {
  mode?: "teacher" | "admin";
  onPendingCountChange?: (count: number) => void;
  forceHideApprovals?: boolean;
  initialSubTab?: "apply" | "approvals";
}) {
  const [loading, setLoading] = useState(true);
  const [canMonitor, setCanMonitor] = useState(false);
  const [canApprove, setCanApprove] = useState(mode === "admin");
  const [myLeaves, setMyLeaves] = useState<TeacherLeaveRecord[]>([]);
  const [allLeaves, setAllLeaves] = useState<TeacherLeaveRecord[]>([]);
  const [leaveFilter, setLeaveFilter] = useState<
    "All" | "Pending" | "Approved" | "Rejected"
  >("All");
  const [activeSubTab, setActiveSubTab] = useState<"apply" | "approvals">(
    initialSubTab ?? (mode === "admin" ? "approvals" : "apply")
  );

  // Form state
  const today = getTodayISO();
  const [leaveType, setLeaveType] = useState(LEAVE_TYPES[0]);
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Approval action state — auto-expand when coming from ?tab=leaves or when pending requests exist
  const [approvalsExpanded, setApprovalsExpanded] = useState<boolean>(() => {
    if (mode !== "admin") return true;
    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("tab") === "leaves"
    ) {
      return true;
    }
    return false;
  });
  const [actingId, setActingId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  async function loadLeaves() {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher-leaves", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCanMonitor(Boolean(data.canMonitor));
      setCanApprove(forceHideApprovals ? false : Boolean(data.canApprove));
      setMyLeaves(data.myLeaves || []);
      setAllLeaves(data.allLeaves || []);
      const pendingApprovals = (data.allLeaves || []).filter(
        (l: TeacherLeaveRecord) => l.status === "Pending"
      ).length;
      if (onPendingCountChange) {
        onPendingCountChange(pendingApprovals);
      }
      if (mode === "admin" && pendingApprovals > 0) {
        setApprovalsExpanded(true);
        setLeaveFilter("Pending");
      }
      if (mode === "teacher" && data.canApprove && pendingApprovals > 0) {
        setActiveSubTab("approvals");
        setLeaveFilter("Pending");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadLeaves(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computedDays = (() => {
    const s = new Date(`${fromDate}T00:00:00Z`);
    const e = new Date(`${toDate}T00:00:00Z`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 1;
    return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  })();

  async function handleSubmitLeave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (reason.trim().length < 3) {
      setFeedback({ type: "err", text: "Please write a short reason for your leave." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/teacher-leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveType,
          fromDate,
          toDate: toDate < fromDate ? fromDate : toDate,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Could not submit leave." });
        return;
      }
      setReason("");
      setFeedback({
        type: "ok",
        text: "Leave application submitted! Sent to Principal & Admin for approval.",
      });
      await loadLeaves();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReview(id: string, status: "Approved" | "Rejected") {
    setActingId(id);
    try {
      const res = await fetch(`/api/teacher-leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNote: noteById[id]?.trim() || "",
        }),
      });
      if (res.ok) {
        await loadLeaves();
      }
    } finally {
      setActingId(null);
    }
  }

  async function handleCancelPending(id: string) {
    setActingId(id);
    try {
      const res = await fetch(`/api/teacher-leaves/${id}`, { method: "DELETE" });
      if (res.ok) {
        await loadLeaves();
      }
    } finally {
      setActingId(null);
    }
  }

  const pendingApprovalsCount = allLeaves.filter((l) => l.status === "Pending").length;

  function renderStatusBadge(status: string) {
    if (status === "Approved") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Approved
        </span>
      );
    }
    if (status === "Rejected") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-800">
          <XCircle className="h-3.5 w-3.5" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800">
        <Clock className="h-3.5 w-3.5" />
        Pending
      </span>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs when a Principal is logged into Teacher Portal */}
      {mode === "teacher" && (canApprove || canMonitor) && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveSubTab("approvals")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all ${
              activeSubTab === "approvals"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            <span>{canApprove ? "Principal Approvals" : "Staff leave"}</span>
            {pendingApprovalsCount > 0 && (
              <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {pendingApprovalsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("apply")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all ${
              activeSubTab === "apply"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <CalendarCheck2 className="h-4 w-4" />
            <span>My Leave</span>
          </button>
        </div>
      )}

      {/* Teacher Leave Application Form + My Leaves */}
      {mode === "teacher" && activeSubTab === "apply" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSubmitLeave}
            className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <Calendar className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Apply for Leave
                </h2>
                <p className="text-xs text-slate-500">
                  Sent directly to Principal &amp; Admin for quick approval.
                </p>
              </div>
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                  feedback.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Leave Type
                </label>
                <CustomSelect
                  ariaLabel="Select Leave Type"
                  value={leaveType}
                  onChange={setLeaveType}
                  options={LEAVE_TYPES.map((t) => ({
                    value: t,
                    label: t,
                  }))}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    From Date
                  </label>
                  <RoyalDatePicker
                    ariaLabel="Leave From Date"
                    value={fromDate}
                    onChange={(val) => {
                      setFromDate(val);
                      if (toDate < val) setToDate(val);
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    To Date ({computedDays} day{computedDays > 1 ? "s" : ""})
                  </label>
                  <RoyalDatePicker
                    ariaLabel="Leave To Date"
                    value={toDate}
                    min={fromDate}
                    align="right"
                    onChange={setToDate}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Reason for Leave
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Urgent family work at home / Not feeling well today"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-[#0F2942] placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-colors hover:bg-[#163B5E] disabled:opacity-60 sm:w-auto"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Submit Leave Application
              </button>
            </div>
          </form>

          {/* My Leave History */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
              My Leave History &amp; Status
            </h3>
            {loading ? (
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading leave records...
              </div>
            ) : myLeaves.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                You have not applied for any leave yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {myLeaves.map((leave) => (
                  <div
                    key={leave.id}
                    className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0F2942]">
                        {leave.leaveType} • {leave.totalDays} day
                        {leave.totalDays > 1 ? "s" : ""}
                      </span>
                      {renderStatusBadge(leave.status)}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-600">
                      Date: {formatDateNice(leave.fromDate)}
                      {leave.toDate !== leave.fromDate
                        ? ` to ${formatDateNice(leave.toDate)}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">{leave.reason}</p>
                    {leave.reviewedBy && (
                      <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
                        {leave.status} by{" "}
                        <strong className="text-[#0F2942]">{leave.reviewedBy}</strong>
                        {leave.reviewNote ? ` — "${leave.reviewNote}"` : ""}
                      </p>
                    )}
                    {leave.status === "Pending" && (
                      <button
                        type="button"
                        disabled={actingId === leave.id}
                        onClick={() => handleCancelPending(leave.id)}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3 w-3" />
                        Cancel Request
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Principal / Admin Leave Approvals — Executive Hero + Direct Filterable Queue in Admin Mode */}
      {(mode === "admin" || ((canApprove || canMonitor) && activeSubTab === "approvals")) && (() => {
        const approvedCount = allLeaves.filter((l) => l.status === "Approved").length;
        const rejectedCount = allLeaves.filter((l) => l.status === "Rejected").length;
        const displayedLeaves =
          mode === "admin" && leaveFilter !== "All"
            ? allLeaves.filter((l) => l.status === leaveFilter)
            : allLeaves;

        return (
        <div className="space-y-4">
          {mode === "admin" && (
            <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
                    Faculty Leave Desk
                  </span>
                  <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    {canApprove ? "Teacher Leave Approvals" : "Staff leave · View only"}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
                    Review, approve, or reject staff leave applications directly.
                  </p>
                </div>
                {pendingApprovalsCount > 0 ? (
                  <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                    {pendingApprovalsCount} Pending Action
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-extrabold text-emerald-200">
                    All Reviewed ✓
                  </span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-4 divide-x divide-white/15 rounded-2xl border border-white/12 bg-white/8 py-2.5 text-center">
                <div className="px-1">
                  <p className="whitespace-nowrap text-[9.5px] font-bold text-slate-300 uppercase">Total</p>
                  <p className="font-heading mt-0.5 text-base font-extrabold text-white sm:text-lg">{allLeaves.length}</p>
                </div>
                <div className="px-1">
                  <p className="whitespace-nowrap text-[9.5px] font-bold text-amber-300 uppercase">Pending</p>
                  <p className="font-heading mt-0.5 text-base font-extrabold text-amber-300 sm:text-lg">{pendingApprovalsCount}</p>
                </div>
                <div className="px-1">
                  <p className="whitespace-nowrap text-[9.5px] font-bold text-emerald-300 uppercase">Approved</p>
                  <p className="font-heading mt-0.5 text-base font-extrabold text-emerald-300 sm:text-lg">{approvedCount}</p>
                </div>
                <div className="px-1">
                  <p className="whitespace-nowrap text-[9.5px] font-bold text-slate-300 uppercase">Rejected</p>
                  <p className="font-heading mt-0.5 text-base font-extrabold text-slate-200 sm:text-lg">{rejectedCount}</p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-3xl border border-slate-200 bg-white shadow-xs">
          {mode === "admin" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
              <p className="text-xs font-extrabold text-[#0F2942]">
                Leave Applications ({displayedLeaves.length})
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["All", "Pending", "Approved", "Rejected"] as const).map((st) => {
                  const cnt =
                    st === "All"
                      ? allLeaves.length
                      : st === "Pending"
                      ? pendingApprovalsCount
                      : st === "Approved"
                      ? approvedCount
                      : rejectedCount;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setLeaveFilter(st)}
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
                        leaveFilter === st
                          ? "bg-[#0F2942] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st} ({cnt})
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
          <button
            type="button"
            onClick={() => setApprovalsExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left sm:p-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  {canApprove ? "Teacher Leave Approvals" : "Staff leave · View only"}
                </h2>
                {pendingApprovalsCount > 0 ? (
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                    {pendingApprovalsCount} Pending
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500">
                    {allLeaves.length} Total
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {canApprove ? "Tap to view, approve, or reject staff leave applications." : "View staff leave dates and status."}
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942] transition-colors">
              <ChevronDown
                className={`h-5 w-5 transition-transform duration-200 ${
                  approvalsExpanded ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>
          )}

          {(mode === "admin" || approvalsExpanded) && (
            <div className="border-t border-slate-100 p-4 pt-3 sm:p-6 sm:pt-4">
              {loading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading teacher leave requests...
                </div>
              ) : displayedLeaves.length === 0 ? (
                <p className="py-6 text-center text-xs font-medium text-slate-500">
                  {leaveFilter === "All"
                    ? "No teacher leave requests submitted yet."
                    : `No ${leaveFilter.toLowerCase()} leave applications found.`}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {displayedLeaves.map((leave) => (
                    <div
                      key={leave.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 shadow-2xs transition-shadow hover:shadow-sm sm:p-5 ${
                        leave.status === "Pending"
                          ? "border-amber-200 bg-amber-50/25"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Header: Avatar Initials + Teacher Name + Status */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] font-heading text-xs font-extrabold text-amber-300 shadow-2xs">
                              {(leave.teacherName || "T")
                                .split(" ")
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((w) => w[0]?.toUpperCase() || "")
                                .join("")}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="font-heading truncate text-sm font-extrabold leading-snug text-[#0F2942] sm:text-base">
                                {leave.teacherName}
                              </h3>
                              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-slate-500">
                                <span>{leave.teacherRole}</span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0F2942]">
                                  {leave.teacherCode}
                                </span>
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {renderStatusBadge(leave.status)}
                            {mode === "admin" && (
                              <button
                                type="button"
                                disabled={actingId === leave.id}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete leave request for ${leave.teacherName} permanently?`
                                    )
                                  ) {
                                    void handleCancelPending(leave.id);
                                  }
                                }}
                                title="Delete leave request"
                                aria-label="Delete leave request"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Clean 2-Box Date & Duration Strip */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                              Leave Dates
                            </p>
                            <p className="mt-0.5 font-extrabold text-[#0F2942]">
                              {formatDateNice(leave.fromDate)}
                              {leave.toDate !== leave.fromDate
                                ? ` → ${formatDateNice(leave.toDate)}`
                                : ""}
                            </p>
                          </div>
                          <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                              Duration &amp; Type
                            </p>
                            <p className="mt-0.5 font-extrabold text-[#0F2942]">
                              {leave.totalDays} Day{leave.totalDays > 1 ? "s" : ""} •{" "}
                              <span className="text-amber-700">{leave.leaveType}</span>
                            </p>
                          </div>
                        </div>

                        {/* Reason Box */}
                        <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                          <span className="font-bold text-[#0F2942]">Reason: </span>
                          {leave.reason}
                        </div>
                      </div>

                      {canApprove && leave.status === "Pending" ? (
                        <div className="mt-4 space-y-2.5 border-t border-slate-200/70 pt-3.5">
                          <input
                            type="text"
                            value={noteById[leave.id] || ""}
                            onChange={(e) =>
                              setNoteById((prev) => ({
                                ...prev,
                                [leave.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional remark (e.g. Approved, take care)"
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={actingId === leave.id}
                              onClick={() => handleReview(leave.id, "Approved")}
                              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Check className="h-4 w-4" />
                              Approve Leave
                            </button>
                            <button
                              type="button"
                              disabled={actingId === leave.id}
                              onClick={() => handleReview(leave.id, "Rejected")}
                              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                            >
                              <X className="h-4 w-4" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        leave.reviewedBy && (
                          <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-500">
                            {leave.status} by{" "}
                            <strong className="text-[#0F2942]">{leave.reviewedBy}</strong>
                            {leave.reviewNote ? ` — "${leave.reviewNote}"` : ""}
                          </p>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        </div>
        );
      })()}
    </div>
  );
}
