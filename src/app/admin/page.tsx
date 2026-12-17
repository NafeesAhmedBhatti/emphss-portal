import { redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Bus,
  ChevronRight,
  ClipboardList,
  Download,
  Home,
  Phone,
  TrendingUp,
  User,
  UserCheck,
  Users,
  Wallet,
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
    pendingCorrectionsCount: number;
    pendingLeavesCount: number;
    activeNoticesCount: number;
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

export const getAdminOverviewData = unstable_cache(
  async () => {

  const [
    classGroupCounts,
    transportGroupCounts,
    routeGroupCounts,
    pendingCount,
    pendingCorrectionsCount,
    pendingLeavesCount,
    activeNoticesCount,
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
    prisma.correctionRequest.count({ where: { status: "Pending" } }),
    prisma.teacherLeave.count({ where: { status: "Pending" } }),
    prisma.notice.count({ where: { isActive: true } }),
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

  const officialRouteSummary = TRANSPORT_ROUTES.map((route) => ({
    route,
    count: routeCountByUpper.get(route.toUpperCase()) ?? 0,
  }));
  const routeSummary = officialRouteSummary;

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
    pendingCorrectionsCount,
    pendingLeavesCount,
    activeNoticesCount,
    recentStudents,
    teachersCount,
    recentRatings,
  };

  return data;
  },
  ["admin-overview-v1"],
  { revalidate: 20, tags: ["admin-overview"] }
);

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
    pendingCorrectionsCount,
    pendingLeavesCount,
    activeNoticesCount,
    recentStudents,
    teachersCount,
    recentRatings,
  } = await getAdminOverviewData();

  const activeRoutesCount = routeSummary.filter((r) => r.count > 0).length;
  const localSharePct =
    totalStudents > 0 ? Math.round((localCount / totalStudents) * 100) : 0;
  const transportSharePct =
    totalStudents > 0 ? Math.round((transportCount / totalStudents) * 100) : 0;
  const hasActionItems =
    pendingCount > 0 || pendingCorrectionsCount > 0 || pendingLeavesCount > 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              Principal &amp; Admin Command Center
            </p>
            <h1 className="font-heading mt-0.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              School Administration Overview
            </h1>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Live student strength, transport routes, faculty, and quick admin tools for EMPHSS Bawli.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:gap-2.5">
            <a
              href="/api/admin/students/export"
              download="EMPHSS-Students-Export.csv"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20 sm:px-4"
            >
              <Download className="h-4 w-4 shrink-0 text-amber-300" />
              Export CSV
            </a>
            <Link
              href="/admin/students"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-sm transition-colors hover:bg-amber-400 sm:px-4"
            >
              Manage Students
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* Action Required Banner (Only shown when there are pending approvals or correction requests) */}
      {hasActionItems && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 shadow-xs sm:p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-900 uppercase">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            Action Required
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {pendingCount > 0 && (
              <Link
                href="/admin/students?status=Pending"
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F2942] transition-colors hover:border-amber-400 hover:bg-amber-50/40"
              >
                <span>
                  <span className="mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-extrabold text-white">
                    {pendingCount}
                  </span>
                  Pending Student Registration{pendingCount > 1 ? "s" : ""}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-amber-600" />
              </Link>
            )}
            {pendingCorrectionsCount > 0 && (
              <Link
                href="/admin/settings"
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F2942] transition-colors hover:border-rose-400 hover:bg-rose-50/40"
              >
                <span>
                  <span className="mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-extrabold text-white">
                    {pendingCorrectionsCount}
                  </span>
                  Pending ID / Subject Correction{pendingCorrectionsCount > 1 ? "s" : ""}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-rose-600" />
              </Link>
            )}
            {pendingLeavesCount > 0 && (
              <Link
                href="/admin/leaves"
                className="flex items-center justify-between gap-2 rounded-xl border border-purple-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F2942] transition-colors hover:border-purple-400 hover:bg-purple-50/40"
              >
                <span>
                  <span className="mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-purple-600 px-1.5 text-[11px] font-extrabold text-white">
                    {pendingLeavesCount}
                  </span>
                  Pending Teacher Leave Request{pendingLeavesCount > 1 ? "s" : ""}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-purple-600" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* KPI Summary Cards (Executive Figma-style with ratio pills & top accent) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Link
          href="/admin/students"
          className="group rounded-2xl border border-slate-200 border-t-4 border-t-[#0F2942] bg-white p-3.5 shadow-xs transition-all hover:border-[#0F2942]/40 hover:shadow-sm sm:p-5"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Active Students
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942] transition-colors group-hover:bg-[#0F2942] group-hover:text-white">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            {totalStudents}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-medium text-slate-500">
              Nursery to 12th
            </span>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
              {classCounts.filter((c) => c.count > 0).length} classes
            </span>
          </div>
        </Link>

        <Link
          href="/admin/students?transport=Local"
          className="group rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 bg-white p-3.5 shadow-xs transition-all hover:border-emerald-400 hover:shadow-sm sm:p-5"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Local Students
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
              <Home className="h-4 w-4" />
            </span>
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-emerald-700 sm:text-3xl">
            {localCount}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-medium text-slate-500">
              Self / Walking
            </span>
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
              {localSharePct}%
            </span>
          </div>
        </Link>

        <Link
          href="/admin/students?transport=School%20Transport"
          className="group rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-3.5 shadow-xs transition-all hover:border-amber-400 hover:shadow-sm sm:p-5"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              School Transport
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
              <Bus className="h-4 w-4" />
            </span>
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-amber-700 sm:text-3xl">
            {transportCount}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-medium text-slate-500">
              {activeRoutesCount} routes
            </span>
            <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
              {transportSharePct}%
            </span>
          </div>
        </Link>

        <Link
          href="/admin/teachers"
          className="group rounded-2xl border border-slate-200 border-t-4 border-t-purple-500 bg-white p-3.5 shadow-xs transition-all hover:border-purple-400 hover:shadow-sm sm:p-5"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Active Faculty
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600 transition-colors group-hover:bg-purple-600 group-hover:text-white">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            {teachersCount}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-medium text-slate-500">
              Staff &amp; Faculty
            </span>
            <span className="shrink-0 rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-extrabold text-purple-700">
              {totalRatings > 0 ? `${averageRating.toFixed(1)}★` : "Active"}
            </span>
          </div>
        </Link>
      </div>

      {/* Quick Admin Actions Hub */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Quick Admin Tools
            </h2>
            <p className="text-xs text-slate-500">
              Tap any tool below to manage school records easily.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/admin/students"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Students Directory
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Search, edit roll no., view ID &amp; marks cards
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/teachers"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-purple-600 text-white">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Teachers &amp; Staff
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Manage profiles, reset PINs &amp; teacher IDs
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/award-rolls"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Award Rolls &amp; Results
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Monitor class marks, publish results &amp; Hall of Fame
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/settings"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-[#0F2942]">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-extrabold text-[#0F2942]">
                  Notices &amp; Alerts
                </p>
                {pendingCorrectionsCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {pendingCorrectionsCount}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {activeNoticesCount} active notices • Push alerts &amp; corrections
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/finance"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Accounts &amp; Budget
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Daily fee collection, expenses &amp; monthly profit/loss
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/salary"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                School Payroll
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Staff salaries, half-day cuts &amp; monthly pay sheet
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/admissions"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-600 text-white">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                New Admissions
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Review admission applications &amp; enroll students
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <Link
            href="/admin/promotion"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Class Promotion
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Promote students to next class &amp; session
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </Link>

          <a
            href="/api/admin/students/export"
            download="EMPHSS-Students-Export.csv"
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-xs"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-amber-300">
              <Download className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Export Full Register
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Download all student records as Excel/CSV
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </a>
        </div>
      </div>

      {/* Class-Wise Student Strength — Executive Wing & Progress Analytics */}
      {(() => {
        const maxClsCount = Math.max(1, ...classCounts.map((c) => c.count));
        const prePrimaryCount = classCounts
          .filter(
            (c) =>
              c.cls === "Nursery" || c.cls === "LKG" || c.cls.startsWith("UKG")
          )
          .reduce((acc, c) => acc + c.count, 0);
        const primaryMiddleCount = classCounts
          .filter((c) =>
            ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].some((p) =>
              c.cls.startsWith(p)
            )
          )
          .reduce((acc, c) => acc + c.count, 0);
        const higherSecCount = classCounts
          .filter((c) =>
            ["9th", "10th", "11th", "12th"].some((p) => c.cls.startsWith(p))
          )
          .reduce((acc, c) => acc + c.count, 0);

        return (
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                  Class-Wise Student Strength
                </h2>
                <p className="text-xs text-slate-500">
                  Live enrollment distribution across all academic wings — tap any class to open its directory.
                </p>
              </div>
              <span className="shrink-0 rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300 shadow-2xs">
                Total Enrolled: {totalStudents}
              </span>
            </div>

            {/* 3 Academic Wing Summary Strips */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5">
                <div>
                  <p className="text-[10.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                    Pre-Primary Wing
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    Nursery • LKG • UKG
                  </p>
                </div>
                <span className="font-heading text-xl font-extrabold text-[#0F2942]">
                  {prePrimaryCount}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-sky-200/80 bg-sky-50/50 px-3.5 py-2.5">
                <div>
                  <p className="text-[10.5px] font-extrabold tracking-wider text-sky-800 uppercase">
                    Primary &amp; Middle Wing
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    Class 1st to 8th
                  </p>
                </div>
                <span className="font-heading text-xl font-extrabold text-[#0F2942]">
                  {primaryMiddleCount}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5">
                <div>
                  <p className="text-[10.5px] font-extrabold tracking-wider text-emerald-800 uppercase">
                    Higher Secondary Wing
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    Class 9th to 12th
                  </p>
                </div>
                <span className="font-heading text-xl font-extrabold text-[#0F2942]">
                  {higherSecCount}
                </span>
              </div>
            </div>

            {/* Clean Class-Wise Student Count Tiles (No confusing % share or bars) */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {classCounts.map((item) => {
                const label =
                  item.cls === "Nursery" ||
                  item.cls === "LKG" ||
                  item.cls.startsWith("UKG")
                    ? item.cls
                    : `Class ${item.cls}`;
                return (
                  <Link
                    key={item.cls}
                    href={`/admin/students?class=${encodeURIComponent(item.cls)}`}
                    className={`group flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 transition-all ${
                      item.count > 0
                        ? "border-slate-200/90 bg-white shadow-2xs hover:border-[#0F2942] hover:bg-amber-50/30 hover:shadow-sm"
                        : "border-slate-200/60 bg-slate-50/70 opacity-65 hover:opacity-100"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-extrabold text-[#0F2942] group-hover:text-amber-700 sm:text-[13px]">
                        {label}
                      </span>
                      <span className="text-[10.5px] font-semibold text-slate-500">
                        {item.count === 1 ? "1 Student" : `${item.count} Students`}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-2.5 py-1 font-heading text-sm font-extrabold ${
                        item.count > 0
                          ? "bg-[#0F2942] text-amber-300"
                          : "bg-slate-200/70 text-slate-500"
                      }`}
                    >
                      {item.count}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })()}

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
          updatedAt:
            typeof r.updatedAt === "string"
              ? r.updatedAt
              : new Date(r.updatedAt).toISOString(),
        }))}
      />

      {/* Recent Registrations */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Recent Student Submissions
            </h2>
            <p className="text-xs text-slate-500">
              Latest 5 students added to the portal.
            </p>
          </div>
          <Link
            href="/admin/students"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-[#0F2942] transition-colors hover:bg-slate-200"
          >
            View All
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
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
                className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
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
                    <p className="truncate text-sm font-extrabold text-[#0F2942]">
                      {s.studentName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">
                        Class {s.currentClass}
                      </span>{" "}
                      • {s.referenceId} •{" "}
                      {s.transportMode === "School Transport"
                        ? s.vehicleRoute
                        : "Local"}
                    </p>
                  </div>
                </div>
                <a
                  href={`tel:${s.mobileNumber}`}
                  className="inline-flex w-fit items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0F2942] transition-colors hover:border-[#0F2942]/40 hover:bg-white sm:self-auto"
                >
                  <Phone className="h-3.5 w-3.5 text-emerald-600" />
                  {s.mobileNumber}
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
