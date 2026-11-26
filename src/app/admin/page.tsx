import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Download,
  Home,
  Star,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER, TRANSPORT_ROUTES } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [
    classGroupCounts,
    transportGroupCounts,
    routeGroupCounts,
    pendingCount,
    recentStudents,
    teachersCount,
    ratingGrouped,
    recentRatings,
  ] = await Promise.all([
    prisma.student.groupBy({
      by: ["currentClass"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
    prisma.student.groupBy({
      by: ["transportMode"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
    prisma.student.groupBy({
      by: ["vehicleRoute"],
      where: { status: "Active", transportMode: "School Transport" },
      _count: { _all: true },
    }),
    prisma.student.count({ where: { status: "Pending" } }),
    prisma.student.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
        transportMode: true,
        vehicleRoute: true,
        mobileNumber: true,
        status: true,
        photoData: true,
      },
    }),
    prisma.teacher.count({ where: { isActive: true } }),
    prisma.portalRating.groupBy({
      by: ["stars"],
      _count: { stars: true },
    }),
    prisma.portalRating.findMany({
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: {
        id: true,
        stars: true,
        studentName: true,
        className: true,
        referenceId: true,
        comment: true,
        updatedAt: true,
      },
    }),
  ]);

  const starCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let totalRatings = 0;
  let weightedStarSum = 0;
  for (const row of ratingGrouped) {
    const s = row.stars as 1 | 2 | 3 | 4 | 5;
    if (s >= 1 && s <= 5) {
      starCounts[s] = row._count.stars;
      totalRatings += row._count.stars;
      weightedStarSum += s * row._count.stars;
    }
  }
  const averageRating =
    totalRatings > 0 ? Number((weightedStarSum / totalRatings).toFixed(1)) : 0;

  const classCountMap = new Map<string, number>();
  let totalStudents = 0;
  for (const row of classGroupCounts) {
    classCountMap.set(row.currentClass, row._count._all);
    totalStudents += row._count._all;
  }

  let localCount = 0;
  let transportCount = 0;
  for (const row of transportGroupCounts) {
    if (row.transportMode === "Local") localCount += row._count._all;
    if (row.transportMode === "School Transport")
      transportCount += row._count._all;
  }

  const classCounts = CLASS_ORDER.map((cls) => ({
    cls,
    count: classCountMap.get(cls) ?? 0,
  }));

  // Group school transport routes (standardize official routes + include any custom stops)
  const routeCountByUpper = new Map<string, number>();
  for (const row of routeGroupCounts) {
    const key = (row.vehicleRoute?.trim() || "Unspecified Route").toUpperCase();
    routeCountByUpper.set(
      key,
      (routeCountByUpper.get(key) ?? 0) + row._count._all
    );
  }

  const officialUpperSet = new Set(
    TRANSPORT_ROUTES.map((r) => r.toUpperCase())
  );
  const officialRouteSummary = TRANSPORT_ROUTES.map((route) => ({
    route,
    count: routeCountByUpper.get(route.toUpperCase()) ?? 0,
  }));
  const otherRouteSummary = Array.from(routeCountByUpper.entries())
    .filter(([upper]) => !officialUpperSet.has(upper))
    .sort((a, b) => b[1] - a[1])
    .map(([route, count]) => ({ route, count }));
  const routeSummary = [...officialRouteSummary, ...otherRouteSummary];

  return (
    <>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#0F2942] sm:text-2xl">
            School Administration Overview
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Live student, transport, and faculty summary for EMPHSS Bawli.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
          <a
            href="/api/admin/students/export"
            download="EMPHSS-Students-Export.csv"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F2942] shadow-xs hover:bg-slate-50 sm:px-4"
          >
            <Download className="h-4 w-4 shrink-0 text-amber-600" />
            Export All CSV
          </a>
          <Link
            href="/admin/students"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#163B5E] sm:px-4"
          >
            Manage Students
            <ArrowRight className="h-4 w-4 shrink-0 text-amber-400" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-slate-500 sm:text-xs">
              Active Students
            </span>
            <Users className="h-4 w-4 shrink-0 text-[#0F2942] sm:h-5 sm:w-5" />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold text-[#0F2942] sm:mt-2 sm:text-3xl">
            {totalStudents}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-400 sm:text-xs">
            {pendingCount > 0 ? (
              <Link
                href="/admin/students?status=Pending"
                className="font-semibold text-amber-700 underline"
              >
                {pendingCount} pending approval →
              </Link>
            ) : (
              "Nursery to Class 12th"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-slate-500 sm:text-xs">
              Local Students
            </span>
            <Home className="h-4 w-4 shrink-0 text-emerald-600 sm:h-5 sm:w-5" />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold text-emerald-700 sm:mt-2 sm:text-3xl">
            {localCount}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-400 sm:text-xs">
            Self / Walking / Cycle
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-slate-500 sm:text-xs">
              School Transport
            </span>
            <Bus className="h-4 w-4 shrink-0 text-amber-600 sm:h-5 sm:w-5" />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold text-amber-700 sm:mt-2 sm:text-3xl">
            {transportCount}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-400 sm:text-xs">
            {routeSummary.filter((r) => r.count > 0).length} active route(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-slate-500 sm:text-xs">
              Active Faculty
            </span>
            <UserCheck className="h-4 w-4 shrink-0 text-purple-600 sm:h-5 sm:w-5" />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold text-[#0F2942] sm:mt-2 sm:text-3xl">
            {teachersCount}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-400 sm:text-xs">
            Registered Teachers
          </p>
        </div>
      </div>

      {/* Class Distribution & Transport Route Summary */}
      <div className="mt-6 grid gap-5 sm:mt-8 sm:gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-7">
          <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
            Class-Wise Student Strength
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-5">
            {classCounts.map((item) => (
              <Link
                key={item.cls}
                href={`/admin/students?class=${encodeURIComponent(item.cls)}`}
                className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-center transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs sm:p-3"
              >
                <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                  {item.cls}
                </span>
                <span className="font-heading mt-1 text-lg font-bold text-[#0F2942] sm:text-xl">
                  {item.count}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading flex items-center gap-2 text-base font-extrabold text-[#0F2942]">
              <Bus className="h-5 w-5 shrink-0 text-amber-600" />
              Transport Route Summary
            </h2>
            <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
              Total: {transportCount}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {routeSummary.map(({ route, count }) => (
              <Link
                key={route}
                href={`/admin/students?transport=${encodeURIComponent(
                  "School Transport"
                )}&route=${encodeURIComponent(route)}`}
                className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50 px-3.5 py-2.5 text-sm transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs sm:px-4"
              >
                <span className="font-semibold text-slate-800">{route}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    count > 0
                      ? "bg-[#0F2942] text-amber-300"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {count} student{count === 1 ? "" : "s"}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Website Rating & Student Feedback Analytics */}
      <div className="mt-6 rounded-3xl border border-amber-200/90 bg-white p-4 shadow-xs sm:mt-8 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
              </div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                Website Rating &amp; Student Feedback
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Live 5-star rating summary submitted by students and parents on the
              official portal.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold text-amber-900 sm:self-center">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {totalRatings > 0
              ? `${averageRating.toFixed(1)} / 5.0 • ${totalRatings} Rating${
                  totalRatings === 1 ? "" : "s"
                }`
              : "No Ratings Yet"}
          </span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Left: Overall Rating Score + 5-to-1 Star Breakdown */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:flex-row sm:items-center lg:col-span-5 lg:flex-col lg:items-stretch">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0F2942] text-white shadow-sm">
                <span className="font-heading text-2xl font-extrabold text-amber-400">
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
                  {totalRatings} Total Student Rating{totalRatings === 1 ? "" : "s"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {starCounts[5]} student{starCounts[5] === 1 ? "" : "s"} gave 5 ★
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
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className=" flex w-9 shrink-0 items-center gap-0.5 font-bold text-[#0F2942]">
                      {star}
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    </span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right text-[11px] font-semibold text-slate-600">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Recent Student Rating Details */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 lg:col-span-7">
            <h3 className="font-heading text-xs font-extrabold tracking-wide text-slate-500 uppercase">
              Recent Student Ratings ({recentRatings.length})
            </h3>
            {recentRatings.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No students have submitted a rating yet. Ratings submitted on the
                home page will appear here immediately with star count and student
                details.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {recentRatings.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between gap-1.5 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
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
                            className={`h-3.5 w-3.5 ${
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
                      <span className="text-[11px] text-slate-400">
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

      {/* Recent Registrations */}
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:mt-8 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
            Recent Student Submissions
          </h2>
          <Link
            href="/admin/students"
            className="text-xs font-bold text-[#0F2942] hover:underline"
          >
            View All →
          </Link>
        </div>

        {recentStudents.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No student registrations submitted yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recentStudents.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                    {s.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.photoData}
                        alt={s.studentName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0F2942]">
                      {s.studentName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {s.referenceId} • Class {s.currentClass} •{" "}
                      {s.transportMode === "School Transport"
                        ? s.vehicleRoute
                        : "Local"}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-semibold text-slate-500">
                  {s.mobileNumber}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
