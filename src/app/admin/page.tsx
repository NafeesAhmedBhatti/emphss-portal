import SchoolOperations from "@/components/SchoolOperations";
import { activeClassMarks } from "@/lib/active-attendance";
import { redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import Link from "@/components/IntentLink";
import {
  ArrowRight,
  Bell,
  Bus,
  ChevronRight,
  ClipboardList,
  Download,
  Home,
  TrendingUp,
  User,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER, getCurrentAcademicSession, TRANSPORT_ROUTES } from "@/lib/constants";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { AdminRatingsDrawer } from "@/components/AdminRatingsDrawer";
import {
  AdminBudgetOverviewCard,
  AdminOverviewAnalytics,
  type BudgetOverviewData,
} from "@/components/AdminOverviewVisuals";
import {
  AdminSchoolPulseHub,
  type PulsePendingStudent,
  type PulseTodayStaffIssue,
  type PulseTodayStudentAttendance,
} from "@/components/AdminSchoolPulseHub";
import {
  AdminOverviewLivePanel,
  type OverviewActivityItem,
} from "@/components/AdminOverviewLivePanel";

export const dynamic = "force-dynamic";

function getIstDates() {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const todayIso = ist.toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const [y, m, d] = todayIso.split("-");
  const todayLabel = `${d} ${months[Number(m) - 1] || m} ${y}`;
  const monthLabel = `${months[Number(m) - 1] || m} ${y}`;
  return { todayIso, currentMonth, todayLabel, monthLabel };
}

function getLastSixMonths(currentMonth: string) {
  const shortMonths = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const [yStr, mStr] = currentMonth.split("-");
  const baseYear = Number(yStr) || 2026;
  const baseMonth = Number(mStr) || 1;
  const result: Array<{ monthKey: string; label: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(baseYear, baseMonth - 1 - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const monthKey = `${y}-${String(m).padStart(2, "0")}`;
    result.push({
      monthKey,
      label: `${shortMonths[m - 1]} ${String(y).slice(-2)}`,
    });
  }
  return result;
}

const getAdminOverviewData = unstable_cache(
  async () => {
    const { todayIso, currentMonth, todayLabel, monthLabel } = getIstDates();
    const publicSettings = await getCachedPublicSettings();
    const activeSession = publicSettings.currentSession || getCurrentAcademicSession();
    const lastSixMonths = getLastSixMonths(currentMonth);
    const sixMonthKeys = lastSixMonths.map((m) => m.monthKey);

    const [
      classGroupCounts,
      transportGroupCounts,
      routeGroupCounts,
      pendingStudentsRows,
      pendingCorrectionsCount,
      pendingAdmissionsCount,
      pendingCertificatesCount,
      activeNoticesCount,
      activeTeachers,
      activeSupportStaff,
      ratingGrouped,
      recentRatings,
      pendingLeaveRows,
      todayApprovedLeaves,
      todayAdjustments,
      monthFinanceGroups,
      todayFinanceGroups,
      sixMonthFinanceGroups,
      sessionFinanceGroups,
      monthExpenseCategoryGroups,
      monthIncomeModeGroups,
      awardRollsRows,
      recentPayments,
      recentCerts,
      recentAdmissions,
      recentLeaves,
      todayClassAttLogs,
      todayStuAbsences,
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
      prisma.student.findMany({
        where: { status: "Pending" },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          motherName: true,
          gender: true,
          dateOfBirth: true,
          mobileNumber: true,
          currentClass: true,
          academicYear: true,
          address: true,
          transportMode: true,
          vehicleRoute: true,
          createdAt: true,
        },
      }),
      prisma.correctionRequest.count({ where: { status: "Pending" } }),
      prisma.admissionEnquiry.count({ where: { status: "New" } }),
      prisma.certificateRequest.count({ where: { status: "Pending" } }),
      prisma.notice.count({ where: { isActive: true } }),
      prisma.teacher.findMany({
        where: { isActive: true },
        select: { id: true, fullName: true },
      }),
      prisma.supportStaff.findMany({
        where: { isActive: true },
        select: { id: true, fullName: true, staffType: true },
      }),
      prisma.portalRating.groupBy({
        by: ["stars"],
        _count: { stars: true },
      }),
      prisma.portalRating.findMany({
        orderBy: { updatedAt: "desc" },
        take: 25,
        select: {
          id: true,
          stars: true,
          studentName: true,
          className: true,
          referenceId: true,
          comment: true,
          adminReply: true,
          repliedAt: true,
          updatedAt: true,
        },
      }),
      prisma.teacherLeave.findMany({
        where: { status: "Pending" },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          teacherName: true,
          teacherCode: true,
          teacherRole: true,
          leaveType: true,
          fromDate: true,
          toDate: true,
          totalDays: true,
          reason: true,
        },
      }),
      prisma.teacherLeave.findMany({
        where: {
          status: "Approved",
          fromDate: { lte: todayIso },
          toDate: { gte: todayIso },
        },
        select: {
          id: true,
          teacherName: true,
          leaveType: true,
          totalDays: true,
        },
      }),
      prisma.teacherSalaryAdjustment.findMany({
        where: {
          entryDate: todayIso,
          kind: { in: ["FULL_DAY", "LATE_ENTRY", "HALF_DAY"] },
        },
        select: {
          id: true,
          teacherId: true,
          kind: true,
          departureTime: true,
        },
      }),
      prisma.financeEntry.groupBy({
        by: ["entryType"],
        where: { billingMonth: currentMonth },
        _sum: { amount: true },
      }),
      prisma.financeEntry.groupBy({
        by: ["entryType"],
        where: { entryDate: todayIso },
        _sum: { amount: true },
      }),
      prisma.financeEntry.groupBy({
        by: ["billingMonth", "entryType"],
        where: { billingMonth: { in: sixMonthKeys } },
        _sum: { amount: true },
      }),
      prisma.financeEntry.groupBy({
        by: ["entryType"],
        where: { sessionYear: activeSession },
        _sum: { amount: true },
      }),
      prisma.financeEntry.groupBy({
        by: ["category"],
        where: { billingMonth: currentMonth, entryType: "EXPENSE" },
        _sum: { amount: true },
      }),
      prisma.financeEntry.groupBy({
        by: ["paymentMode"],
        where: { billingMonth: currentMonth, entryType: "INCOME" },
        _sum: { amount: true },
      }),
      prisma.awardRoll.findMany({
        where: { session: activeSession },
        select: { className: true, examName: true, isPublished: true, marksJson: true },
      }),
      prisma.feePayment.findMany({
        where: { status: "CONFIRMED" },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: {
          id: true,
          amount: true,
          billingMonth: true,
          receiptNo: true,
          paymentMode: true,
          createdAt: true,
        },
      }),
      prisma.certificateRequest.findMany({
        orderBy: { updatedAt: "desc" },
        take: 4,
        select: {
          id: true,
          studentName: true,
          certType: true,
          status: true,
          updatedAt: true,
        },
      }),
      prisma.admissionEnquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 4,
        select: {
          id: true,
          studentName: true,
          applyingClass: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.teacherLeave.findMany({
        orderBy: { createdAt: "desc" },
        take: 4,
        select: {
          id: true,
          teacherName: true,
          leaveType: true,
          status: true,
          createdAt: true,
        },
      }),
      activeClassMarks(todayIso, activeSession),
      prisma.studentAttendance.findMany({
        where: { date: todayIso, session: activeSession, status: { in: ["A", "L"] } },
        orderBy: [{ className: "asc" }, { updatedAt: "desc" }],
        take: 80,
        select: {
          studentId: true,
          className: true,
          status: true,
          remark: true,
        },
      }),
    ]);

    const teachersCount = activeTeachers.length;
    const teacherNameById = new Map<string, string>(
      activeTeachers.map((t) => [t.id, t.fullName])
    );
    for (const s of activeSupportStaff) {
      teacherNameById.set(s.id, `${s.fullName} (${s.staffType || "Support"})`);
    }

    const todayStaffIssues: PulseTodayStaffIssue[] = [
      ...todayApprovedLeaves.map((lv) => ({
        id: `lv-${lv.id}`,
        teacherName: lv.teacherName,
        kind: "APPROVED_LEAVE" as const,
        detail: `${lv.leaveType} (${lv.totalDays}d)`,
      })),
      ...todayAdjustments.map((adj) => ({
        id: `adj-${adj.id}`,
        teacherName: teacherNameById.get(adj.teacherId) || "Staff Member",
        kind: adj.kind as "FULL_DAY" | "LATE_ENTRY" | "HALF_DAY",
        detail:
          adj.kind === "FULL_DAY" ? "Full-Day Absent" : adj.departureTime || "Marked",
      })),
    ];

    let todayIncome = 0;
    let todayExpense = 0;
    for (const row of todayFinanceGroups) {
      if (row.entryType === "INCOME") todayIncome += row._sum.amount || 0;
      else todayExpense += row._sum.amount || 0;
    }

    let monthIncome = 0;
    let monthExpense = 0;
    for (const row of monthFinanceGroups) {
      if (row.entryType === "INCOME") monthIncome += row._sum.amount || 0;
      else monthExpense += row._sum.amount || 0;
    }

    let sessionIncome = 0;
    let sessionExpense = 0;
    for (const row of sessionFinanceGroups) {
      if (row.entryType === "INCOME") sessionIncome += row._sum.amount || 0;
      else sessionExpense += row._sum.amount || 0;
    }

    let cashIncome = 0;
    let onlineIncome = 0;
    for (const row of monthIncomeModeGroups) {
      const amt = row._sum.amount || 0;
      if ((row.paymentMode || "").toLowerCase().includes("online")) {
        onlineIncome += amt;
      } else {
        cashIncome += amt;
      }
    }

    const trendMap = new Map<string, { income: number; expense: number }>();
    for (const row of sixMonthFinanceGroups) {
      const cur = trendMap.get(row.billingMonth) || { income: 0, expense: 0 };
      if (row.entryType === "INCOME") cur.income += row._sum.amount || 0;
      else cur.expense += row._sum.amount || 0;
      trendMap.set(row.billingMonth, cur);
    }

    const monthlyTrend = lastSixMonths.map((m) => {
      const vals = trendMap.get(m.monthKey) || { income: 0, expense: 0 };
      return {
        monthKey: m.monthKey,
        label: m.label,
        income: Math.round(vals.income),
        expense: Math.round(vals.expense),
        net: Math.round(vals.income - vals.expense),
      };
    });

    const topExpenseCategories = monthExpenseCategoryGroups
      .map((row) => ({
        category: row.category || "General Expense",
        amount: Math.round(row._sum.amount || 0),
      }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const budgetOverview: BudgetOverviewData = {
      activeSession,
      currentMonthLabel: monthLabel,
      todayIncome: Math.round(todayIncome),
      todayExpense: Math.round(todayExpense),
      monthIncome: Math.round(monthIncome),
      monthExpense: Math.round(monthExpense),
      sessionIncome: Math.round(sessionIncome),
      sessionExpense: Math.round(sessionExpense),
      cashIncome: Math.round(cashIncome),
      onlineIncome: Math.round(onlineIncome),
      monthlyTrend,
      topExpenseCategories,
    };

    const pendingStudents: PulsePendingStudent[] = pendingStudentsRows.map((s) => ({
      id: s.id,
      referenceId: s.referenceId,
      studentName: s.studentName,
      fatherName: s.fatherName,
      motherName: s.motherName,
      gender: s.gender,
      dateOfBirth: s.dateOfBirth,
      mobileNumber: s.mobileNumber,
      currentClass: s.currentClass,
      academicYear: s.academicYear,
      address: s.address,
      transportMode: s.transportMode,
      vehicleRoute: s.vehicleRoute,
      createdAtIso: s.createdAt.toISOString(),
    }));

    const activeAwardRolls = awardRollsRows
      .map((r) => {
        let marksCount = 0;
        try {
          const parsed = JSON.parse(r.marksJson || "{}");
          if (parsed && typeof parsed === "object") {
            marksCount = Object.keys(parsed).length;
          }
        } catch {
          marksCount = 0;
        }
        return {
          className: r.className,
          examName: r.examName,
          isPublished: Boolean(r.isPublished),
          marksCount,
        };
      })
      .filter((r) => r.isPublished || r.marksCount > 0);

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

  const activities: OverviewActivityItem[] = [
    ...recentPayments.map((p) => ({
      id: `fee-${p.id}`,
      category: "fee" as const,
      title: `₹${p.amount.toLocaleString("en-IN")} Fee Collected`,
      subtitle: `${p.paymentMode} • Receipt ${p.receiptNo} (${p.billingMonth})`,
      timeIso: p.createdAt.toISOString(),
    })),
    ...recentCerts.map((c) => ({
      id: `cert-${c.id}`,
      category: "certificate" as const,
      title: `${c.certType.toUpperCase()} Certificate (${c.status})`,
      subtitle: `Student: ${c.studentName}`,
      timeIso: c.updatedAt.toISOString(),
    })),
    ...recentAdmissions.map((a) => ({
      id: `adm-${a.id}`,
      category: "admission" as const,
      title: `Admission: ${a.studentName} (${a.status})`,
      subtitle: `Class ${a.applyingClass}`,
      timeIso: a.createdAt.toISOString(),
    })),
    ...recentLeaves.map((l) => ({
      id: `lv-${l.id}`,
      category: "leave" as const,
      title: `${l.teacherName} — ${l.leaveType} (${l.status})`,
      subtitle: "Faculty Leave Desk",
      timeIso: l.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.timeIso).getTime() - new Date(a.timeIso).getTime())
    .slice(0, 6);

  const absentIdsForToday = todayStuAbsences.map((a) => a.studentId);
  const absentStuMeta =
    absentIdsForToday.length > 0
      ? await prisma.student.findMany({
          where: { id: { in: absentIdsForToday }, status: "Active" },
          select: {
            id: true,
            studentName: true,
            rollNumber: true,
            currentClass: true,
          },
        })
      : [];
  const absentMetaMap = new Map(absentStuMeta.map((s) => [s.id, s]));

  let stuPresentToday = 0;
  let stuAbsentToday = 0;
  let stuLeaveToday = 0;
  for (const lg of todayClassAttLogs) {
    stuPresentToday += lg.presentCount;
    stuAbsentToday += lg.absentCount;
    stuLeaveToday += lg.leaveCount;
  }

  const todayStudentAttendance: PulseTodayStudentAttendance = {
    presentToday: stuPresentToday,
    absentToday: stuAbsentToday,
    leaveToday: stuLeaveToday,
    markedClasses: todayClassAttLogs.length,
    totalClasses: classGroupCounts.length,
    absentStudents: todayStuAbsences
      .filter((a) => a.status === "A" && absentMetaMap.get(a.studentId)?.currentClass === a.className)
      .map((a) => {
        const info = absentMetaMap.get(a.studentId);
        return {
          studentId: a.studentId,
          studentName: info?.studentName || "Student",
          className: info?.currentClass || a.className,
          rollNumber: info?.rollNumber || 0,
          remark: a.remark || "",
        };
      }),
  };

  const data = {
    todayLabel,
    monthLabel,
    starCounts,
    totalRatings,
    averageRating,
    totalStudents,
    localCount,
    transportCount,
    classCounts,
    routeSummary,
    pendingCount: pendingStudents.length,
    pendingStudents,
    pendingCorrectionsCount,
    pendingAdmissionsCount,
    pendingCertificatesCount,
    pendingLeavesCount: pendingLeaveRows.length,
    activeNoticesCount,
    teachersCount,
    todayStaffIssues,
    todayStudentAttendance,
    todayIncome,
    todayExpense,
    monthIncome,
    monthExpense,
    budgetOverview,
    awardRolls: activeAwardRolls,
    pendingLeaves: pendingLeaveRows,
    activities,
    recentRatings,
  };

  return data;
  },
  ["admin-overview-v5"],
  { revalidate: 8, tags: ["admin-overview"] }
);

export default async function AdminOverviewPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const {
    todayLabel,
    monthLabel,
    starCounts,
    totalRatings,
    averageRating,
    totalStudents,
    localCount,
    transportCount,
    classCounts,
    routeSummary,
    pendingStudents,
    pendingCorrectionsCount,
    pendingAdmissionsCount,
    pendingCertificatesCount,
    activeNoticesCount,
    teachersCount,
    todayStaffIssues,
    todayStudentAttendance,
    todayIncome,
    todayExpense,
    monthIncome,
    monthExpense,
    budgetOverview,
    awardRolls,
    pendingLeaves,
    activities,
    recentRatings,
  } = await getAdminOverviewData();

  const activeRoutesCount = routeSummary.filter((r) => r.count > 0).length;
  const localSharePct =
    totalStudents > 0 ? Math.round((localCount / totalStudents) * 100) : 0;
  const transportSharePct =
    totalStudents > 0 ? Math.round((transportCount / totalStudents) * 100) : 0;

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

      <SchoolOperations />
      {/* Live School Operations Pulse Hub (Approvals, Staff Today, Finance & Exam Readiness) */}
      <AdminSchoolPulseHub
        todayLabel={todayLabel}
        currentMonthLabel={monthLabel}
        teachersCount={teachersCount}
        initialPendingStudents={pendingStudents}
        initialPendingLeaves={pendingLeaves}
        pendingCorrectionsCount={pendingCorrectionsCount}
        pendingAdmissionsCount={pendingAdmissionsCount}
        pendingCertificatesCount={pendingCertificatesCount}
        todayStaffIssues={todayStaffIssues}
        todayStudentAttendance={todayStudentAttendance}
        todayIncome={todayIncome}
        todayExpense={todayExpense}
        monthIncome={monthIncome}
        monthExpense={monthExpense}
        awardRolls={awardRolls}
        totalClassCount={classCounts.filter((c) => c.count > 0).length}
      />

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

      {/* Executive Visual Analytics (Animated Enrollment Columns/Curve + Transport Donut) */}
      <AdminOverviewAnalytics
        classCounts={classCounts}
        totalStudents={totalStudents}
        transportCount={transportCount}
        routeSummary={routeSummary}
      />

      {/* Read-Only School Budget & Finance Data Visualization */}
      <AdminBudgetOverviewCard budget={budgetOverview} />

      {/* Quick Admin Tools (Every School Control Accessible in 1 Tap) */}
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
            href={
              pendingCorrectionsCount > 0
                ? "/admin/settings?tab=corrections"
                : "/admin/settings?tab=notices"
            }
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

      {/* Live School Activity Timeline */}
      <AdminOverviewLivePanel
        initialPendingLeaves={pendingLeaves}
        activities={activities}
        hideLeaves
      />

      {/* Website Rating & Student Feedback Analytics (Collapsible Dropdown with Scrollable List) */}
      <AdminRatingsDrawer
        totalRatings={totalRatings}
        averageRating={averageRating}
        starCounts={starCounts}
        recentRatings={recentRatings.map((r) => ({
          ...r,
          repliedAt: r.repliedAt
            ? typeof r.repliedAt === "string"
              ? r.repliedAt
              : new Date(r.repliedAt).toISOString()
            : null,
          updatedAt:
            typeof r.updatedAt === "string"
              ? r.updatedAt
              : new Date(r.updatedAt).toISOString(),
        }))}
      />
    </div>
  );
}
