"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateDMY } from "@/lib/constants";
import {
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  X,
} from "lucide-react";

export interface OverviewPendingLeaveItem {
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

export interface OverviewActivityItem {
  id: string;
  category: "fee" | "certificate" | "leave" | "admission";
  title: string;
  subtitle: string;
  timeIso: string;
}

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function AdminOverviewLivePanel({
  initialPendingLeaves,
  activities,
  hideLeaves = false,
}: {
  initialPendingLeaves: OverviewPendingLeaveItem[];
  activities: OverviewActivityItem[];
  hideLeaves?: boolean;
}) {
  const router = useRouter();
  const [pendingLeaves, setPendingLeaves] = useState(initialPendingLeaves);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPendingLeaves(initialPendingLeaves);
  }, [initialPendingLeaves]);

  async function handleLeaveDecision(
    id: string,
    teacherName: string,
    status: "Approved" | "Rejected"
  ) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/teacher-leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setPendingLeaves((prev) => prev.filter((item) => item.id !== id));
        setFeedback(`${teacherName}'s leave ${status.toLowerCase()}.`);
        router.refresh();
      } else {
        setFeedback("Unable to update leave status. Please try again.");
      }
    } catch {
      setFeedback("Network error while updating leave.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={hideLeaves ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 gap-4 lg:grid-cols-2"}>
      {/* Left: Inline Teacher Leave Approvals */}
      {!hideLeaves && <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <CalendarCheck2 className="h-4 w-4" />
              </span>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Inline Leave Approvals
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Approve or reject pending staff leaves directly from Overview.
            </p>
          </div>
          <Link
            href="/admin/leaves"
            className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
          >
            All Leaves →
          </Link>
        </div>

        {feedback && (
          <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>{feedback}</span>
          </div>
        )}

        {pendingLeaves.length === 0 ? (
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>No pending teacher leave requests — all clear!</span>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {pendingLeaves.map((lv) => {
              const isBusy = busyId === lv.id;
              return (
                <div
                  key={lv.id}
                  className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {lv.teacherName}
                      </span>
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        {lv.leaveType}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                      {formatDateDMY(lv.fromDate)}
                      {lv.toDate !== lv.fromDate ? ` → ${formatDateDMY(lv.toDate)}` : ""} ({lv.totalDays}d) •{" "}
                      {lv.teacherRole}
                    </p>
                    {lv.reason && (
                      <p className="mt-1 line-clamp-1 text-[11px] text-slate-600">
                        &ldquo;{lv.reason}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleLeaveDecision(lv.id, lv.teacherName, "Approved")
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs transition-colors hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Reject ${lv.teacherName}`}
                      onClick={() =>
                        handleLeaveDecision(lv.id, lv.teacherName, "Rejected")
                      }
                      className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>}

      {/* Right: Live School Activity Timeline */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <Clock className="h-4 w-4" />
              </span>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Live School Activity Timeline
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Real-time feed of fees, certificates, admissions, and staff leaves.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Live
          </span>
        </div>

        {activities.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No recent school activity recorded yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {activities.map((act) => {
              const dotColor =
                act.category === "fee"
                  ? "bg-emerald-500"
                  : act.category === "certificate"
                  ? "bg-amber-500"
                  : act.category === "admission"
                  ? "bg-sky-500"
                  : "bg-purple-500";
              return (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/75 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        {act.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {act.subtitle}
                      </p>
                    </div>
                  </div>
                  <span
                    suppressHydrationWarning
                    className="shrink-0 text-[10.5px] font-bold text-slate-600"
                  >
                    {formatRelativeTime(act.timeIso)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
