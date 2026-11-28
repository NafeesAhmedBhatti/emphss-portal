import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Download,
  Home,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER, TRANSPORT_ROUTES } from "@/lib/constants";
import {
  AdminRatingsDrawer,
  AdminTransportRoutesDrawer,
} from "@/components/AdminRatingsDrawer";

export const dynamic = "force-dynamic";

// High-performance 20-second cache so Admin tab switching & refreshes are 0ms instant
let overviewCache: {
  timestamp: number;
  data: {
    starCounts: Record<1 | 2 | 3 | 4 | 5, number>;
    totalRatings: number;
    averageRating: number;
    totalStudents: number;
    localCount: number;
    transportCount: number;
    classCounts: { cls: string; count: number }[];
    routeSummary: { route: string; count: number }[];
    pendingCount: number;
    recentStudents: {
      id: string;
      referenceId: string;
      studentName: string;
      currentClass: string;
      transportMode: string;
      vehicleRoute: string | null;
      mobileNumber: string;
      status: string;
      photoData: string | null;
    }[];
    teachersCount: number;
    recentRatings: {
      id: string;
      stars: number;
      studentName: string;
      className: string;
      referenceId: string;
      comment: string;
      updatedAt: Date;
    }[];
  };
} | null = null;

export async function getAdminOverviewData() {
  const now = Date.now();
  if (overviewCache && now - overviewCache.timestamp < 20_000) {
    return overviewCache.data;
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
      take: 50,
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

  const data = {
    starCounts,
    totalRatings,
    averageRating,
    totalStudents,
    localCount,
    transportCount,
    classCounts,
    routeSummary,
    pendingCount,
    recentStudents,
    teachersCount,
    recentRatings,
  };

  overviewCache = {
    timestamp: Date.now(),
    data,
  };

  return data;
}

export default async function AdminOverviewPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const {
    starCounts,
    totalRatings,
    averageRating,
    totalStudents,
    localCount,
    transportCount,
    classCounts,
    routeSummary,
    pendingCount,
    recentStudents,
    teachersCount,
    recentRatings,
  } = await getAdminOverviewData();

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

      {/* Class-Wise Student Strength */}
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:mt-8 sm:p-6">
        <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
          Class-Wise Student Strength
        </h2>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-6">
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

      {/* Transport Route Summary (Collapsible Dropdown Drawer) */}
      <AdminTransportRoutesDrawer
        transportCount={transportCount}
        routeSummary={routeSummary}
      />

      {/* Website Rating & Student Feedback Analytics (Collapsible Dropdown with Scrollable List) */}
      <AdminRatingsDrawer
        totalRatings={totalRatings}
        averageRating={averageRating}
        starCounts={starCounts}
        recentRatings={recentRatings.map((r) => ({
          ...r,
          updatedAt: r.updatedAt.toISOString(),
        }))}
      />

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
