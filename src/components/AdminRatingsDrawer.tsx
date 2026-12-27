"use client";

import { useState } from "react";
import Link from "next/link";
import { Bus, CheckCircle2, ChevronDown, Loader2, MessageSquareReply, Send, Star } from "lucide-react";

export interface AdminRatingItem {
  id: string;
  stars: number;
  studentName: string;
  className: string;
  referenceId: string;
  comment: string;
  adminReply?: string;
  repliedAt?: string | null;
  updatedAt: string;
}

const ROUTE_COLORS = [
  "#0F2942",
  "#F59E0B",
  "#059669",
  "#0284C7",
  "#7C3AED",
  "#E11D48",
  "#EA580C",
  "#0D9488",
  "#4F46E5",
];

export function AdminTransportRoutesDrawer({
  transportCount,
  routeSummary,
}: {
  transportCount: number;
  routeSummary: { route: string; count: number }[];
}) {
  const [hoveredRoute, setHoveredRoute] = useState<string | null>(null);
  const activeRoutes = routeSummary.filter((r) => r.count > 0).length;
  const sortedRoutes = [...routeSummary].sort((a, b) => b.count - a.count);
  const maxCount = Math.max(1, ...sortedRoutes.map((r) => r.count));

  // Build SVG Donut Ring segments (Top 3 routes + "Other Routes" = max 4 clean slices per UX best practice)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const activeSorted = sortedRoutes.filter((r) => r.count > 0);
  const top3 = activeSorted.slice(0, 3);
  const otherCount = activeSorted.slice(3).reduce((acc, r) => acc + r.count, 0);
  const donutItems =
    otherCount > 0
      ? [...top3, { route: `Other (${activeSorted.length - 3} Routes)`, count: otherCount }]
      : top3;
  const segments = donutItems.map((r, idx) => {
    const pct = transportCount > 0 ? r.count / transportCount : 0;
    const dashLength = pct * circumference;
    const prior = donutItems.slice(0, idx).reduce((sum, item) => sum + item.count, 0);
    const dashOffset = transportCount ? -prior * circumference / transportCount : 0;
    return {
      ...r,
      color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
      dashLength,
      dashOffset,
      pctText: Math.round(pct * 100),
    };
  });

  const focusedSegment =
    segments.find((s) => s.route === hoveredRoute) || segments[0] || null;

  return (
    <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:mt-8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              School Transport Route Analytics
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
              {transportCount} students across {activeRoutes} active school van
              routes — tap any route to view its students.
            </p>
          </div>
        </div>

        <span className="rounded-full bg-[#0F2942] px-3 py-1 text-xs font-extrabold text-amber-300">
          Total Vans: {transportCount} Students
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        {/* Interactive Donut Chart */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-4">
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="18"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.route}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredRoute === seg.route ? "22" : "18"}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredRoute(seg.route)}
                  onMouseLeave={() => setHoveredRoute(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <span className="font-heading text-xl font-extrabold text-[#0F2942]">
                {focusedSegment ? focusedSegment.count : transportCount}
              </span>
              <span className="max-w-[82px] truncate text-[10px] font-bold text-slate-500">
                {focusedSegment ? focusedSegment.route : "Total"}
              </span>
              {focusedSegment && (
                <span className="text-[10px] font-extrabold text-amber-600">
                  {focusedSegment.pctText}%
                </span>
              )}
            </div>
          </div>
          <p className="mt-2 text-[10.5px] font-semibold text-slate-500 text-center">
            Hover or tap a route bar to inspect share
          </p>
        </div>

        {/* Route Bars Grid */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-8">
          {sortedRoutes.map(({ route, count }, idx) => {
            const pctWidth =
              count > 0 ? Math.max(8, Math.round((count / maxCount) * 100)) : 0;
            const sharePct =
              transportCount > 0 ? Math.round((count / transportCount) * 100) : 0;
            const color = ROUTE_COLORS[idx % ROUTE_COLORS.length];
            return (
              <Link
                key={route}
                href={`/admin/students?transport=${encodeURIComponent(
                  "School Transport"
                )}&route=${encodeURIComponent(route)}`}
                onMouseEnter={() => setHoveredRoute(route)}
                onMouseLeave={() => setHoveredRoute(null)}
                className={`group rounded-2xl border p-3 transition-all ${
                  hoveredRoute === route
                    ? "border-[#0F2942] bg-white shadow-xs"
                    : "border-slate-200/80 bg-slate-50/70 hover:border-[#0F2942]/45 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 font-extrabold text-[#0F2942] group-hover:text-amber-700">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="truncate">{route}</span>
                  </span>
                  <span className="shrink-0 font-bold text-slate-600">
                    {count}{" "}
                    <span className="text-[10.5px] text-slate-400">
                      ({sharePct}%)
                    </span>
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pctWidth}%`, backgroundColor: color }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminRatingsDrawer({
  totalRatings,
  averageRating,
  starCounts,
  recentRatings,
}: {
  totalRatings: number;
  averageRating: number;
  starCounts: Record<1 | 2 | 3 | 4 | 5, number>;
  recentRatings: AdminRatingItem[];
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminRatingItem[]>(recentRatings);
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [replyFeedback, setReplyFeedback] = useState<string | null>(null);

  async function handleSendReply(ratingId: string) {
    if (replyDraft.trim().length < 3) return;
    setSendingId(ratingId);
    setReplyFeedback(null);
    try {
      const res = await fetch("/api/ratings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ratingId, adminReply: replyDraft.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === ratingId
              ? {
                  ...item,
                  adminReply: data.adminReply,
                  repliedAt: data.repliedAt,
                }
              : item
          )
        );
        setReplyOpenId(null);
        setReplyDraft("");
        setReplyFeedback(
          data.notifiedStudent
            ? "Reply saved & sent to student as a live notification!"
            : "Reply saved on the feedback card!"
        );
      }
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="mt-6 overflow-hidden rounded-3xl border border-amber-200/90 bg-white shadow-xs sm:mt-8">
      {/* Compact Collapsible Summary Bar */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-amber-50/40 sm:px-6 sm:py-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Website Rating &amp; Student Feedback
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
              {totalRatings > 0
                ? `${averageRating.toFixed(1)} ★ Average • ${totalRatings} Total Rating${
                    totalRatings === 1 ? "" : "s"
                  } (Tap to view list)`
                : "No ratings yet — tap to view details"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 sm:px-3 sm:text-xs">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {totalRatings > 0 ? `${averageRating.toFixed(1)} / 5` : "0"}
          </span>
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform ${
              open
                ? "rotate-180 bg-[#0F2942] text-amber-400"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            <ChevronDown className="h-4 w-4" />
          </span>
        </div>
      </button>

      {/* Expandable Dropdown Body with Scrollable Ratings List */}
      {open && (
        <div className="border-t border-amber-100 bg-slate-50/50 p-4 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left: Overall Rating Score + 5-to-1 Star Breakdown */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center lg:col-span-5 lg:flex-col lg:items-stretch">
              <div className="flex items-center gap-4">
                <div className="flex h-15 w-15 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0F2942] text-white shadow-sm">
                  <span className="font-heading text-xl font-extrabold text-amber-400">
                    {totalRatings > 0 ? averageRating.toFixed(1) : "—"}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-300">
                    out of 5
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          totalRatings > 0 && star <= Math.round(averageRating)
                            ? "fill-amber-400 text-amber-400"
                            : "fill-slate-200 text-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="font-heading mt-1 text-sm font-extrabold text-[#0F2942]">
                    {totalRatings} Total Student Rating
                    {totalRatings === 1 ? "" : "s"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {starCounts[5]} student{starCounts[5] === 1 ? "" : "s"} gave
                    5 ★
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-2 border-t border-slate-200/80 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 lg:border-t lg:border-l-0 lg:pt-3 lg:pl-0">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = starCounts[star];
                  const pct =
                    totalRatings > 0
                      ? Math.round((count / totalRatings) * 100)
                      : 0;
                  return (
                    <div
                      key={star}
                      className="flex items-center gap-2.5 text-xs"
                    >
                      <span className="flex w-9 shrink-0 items-center gap-0.5 font-bold text-[#0F2942]">
                        {star}
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-20 shrink-0 text-right text-[11px] font-semibold text-slate-600">
                        {count} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Scrollable Student Ratings List with Direct Admin Reply */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                  Student Ratings &amp; Suggestions ({items.length})
                </h3>
                {items.length > 4 && (
                  <span className="text-[10.5px] font-semibold text-slate-400">
                    Scroll ↓
                  </span>
                )}
              </div>

              {replyFeedback && (
                <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{replyFeedback}</span>
                </div>
              )}

              {items.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No students have submitted a rating yet.
                </p>
              ) : (
                <div className="mt-2.5 max-h-80 divide-y divide-slate-100 overflow-y-auto pr-1">
                  {items.map((r) => (
                    <div key={r.id} className="py-2.5 space-y-1.5">
                      <div className="flex flex-col justify-between gap-1.5 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                              {r.studentName || "EMPHSS Student / Parent"}
                            </span>
                            {r.className && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                                Class {r.className}
                              </span>
                            )}
                            {r.referenceId && (
                              <span className="text-[10px] font-semibold text-slate-400">
                                ({r.referenceId})
                              </span>
                            )}
                          </div>
                          {r.comment && (
                            <p className="mt-0.5 text-xs text-slate-600">
                              &ldquo;{r.comment}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <div className="flex items-center gap-0.5 rounded-lg bg-amber-50 px-2 py-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3 w-3 ${
                                  s <= r.stars
                                    ? "fill-amber-400 text-amber-400"
                                    : "fill-slate-200 text-slate-300"
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] font-extrabold text-amber-900">
                              {r.stars}.0
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyOpenId(replyOpenId === r.id ? null : r.id);
                              setReplyDraft(r.adminReply || "");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-bold text-[#0F2942] hover:bg-amber-50"
                          >
                            <MessageSquareReply className="h-3 w-3 text-amber-600" />
                            <span>{r.adminReply ? "Edit" : "Reply"}</span>
                          </button>
                        </div>
                      </div>

                      {r.adminReply && replyOpenId !== r.id && (
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-2.5 py-1.5 text-[11px] text-emerald-950">
                          <span className="font-extrabold text-emerald-800">
                            Admin Reply:{" "}
                          </span>
                          {r.adminReply}
                        </div>
                      )}

                      {replyOpenId === r.id && (
                        <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2 sm:flex-row">
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={
                              r.referenceId
                                ? "Write reply (notifies student directly)..."
                                : "Write official admin reply..."
                            }
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F2942] outline-none focus:border-[#0F2942]"
                          />
                          <button
                            type="button"
                            disabled={sendingId === r.id || replyDraft.trim().length < 3}
                            onClick={() => void handleSendReply(r.id)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300 disabled:opacity-50"
                          >
                            {sendingId === r.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            <span>Send</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
