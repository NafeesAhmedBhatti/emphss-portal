"use client";

import { useState } from "react";
import Link from "next/link";
import { Bus, ChevronDown, Star } from "lucide-react";

export interface AdminRatingItem {
  id: string;
  stars: number;
  studentName: string;
  className: string;
  referenceId: string;
  comment: string;
  updatedAt: string;
}

export function AdminTransportRoutesDrawer({
  transportCount,
  routeSummary,
}: {
  transportCount: number;
  routeSummary: { route: string; count: number }[];
}) {
  const [open, setOpen] = useState(false);
  const activeRoutes = routeSummary.filter((r) => r.count > 0).length;

  return (
    <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs sm:mt-8">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 sm:px-6 sm:py-4"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Transport Route Summary
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
              {transportCount} students across {activeRoutes} active school van
              route(s) (Tap to view list)
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 sm:px-3 sm:text-xs">
            Total: {transportCount}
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

      {open && (
        <div className="border-t border-slate-100 bg-slate-50/50 p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {routeSummary.map(({ route, count }) => (
              <Link
                key={route}
                href={`/admin/students?transport=${encodeURIComponent(
                  "School Transport"
                )}&route=${encodeURIComponent(route)}`}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm shadow-2xs transition-all hover:border-[#0F2942]/40 hover:shadow-xs sm:px-4"
              >
                <span className="font-semibold text-slate-800">{route}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    count > 0
                      ? "bg-[#0F2942] text-amber-300"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {count} student{count === 1 ? "" : "s"}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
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

            {/* Right: Scrollable Student Ratings List (Fixed Max-Height so Card Never Grows Endlessly) */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                  Student Ratings List ({recentRatings.length})
                </h3>
                {recentRatings.length > 4 && (
                  <span className="text-[10.5px] font-semibold text-slate-400">
                    Scroll inside list ↓
                  </span>
                )}
              </div>

              {recentRatings.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No students have submitted a rating yet.
                </p>
              ) : (
                <div className="mt-2.5 max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1">
                  {recentRatings.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-col justify-between gap-1.5 py-2.5 sm:flex-row sm:items-center"
                    >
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
                      <div className="flex shrink-0 items-center gap-2">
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
                        <span className="text-[10.5px] text-slate-400">
                          {new Date(r.updatedAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                          })}
                        </span>
                      </div>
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
