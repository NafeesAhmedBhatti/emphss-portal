import { assignedClasses, getAuthorizedTeacher, hasSchoolWideMonitoringAccess, isRecordSectionRole } from "@/lib/teacher-authz";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import type { AiRole } from "./knowledge";

export interface ResolvedAiIdentity {
  role: AiRole;
  displayName: string;
  userRef: string;
  teacherId?: string;
  formTeacherClass?: string | null;
  classesTaught?: string;
  studentClass?: string;
  canMonitorSchool: boolean;
  canViewFinance: boolean;
  canManageFinance: boolean;
  canApproveLeaves: boolean;
}

export async function resolveAiIdentity(
  currentPath?: string
): Promise<ResolvedAiIdentity> {
  const path = (currentPath || "/").trim();
  const isStaffPortalPath =
    path.startsWith("/admin") || path.startsWith("/teacher");

  const [staffSession, studentSession] = await Promise.all([
    isStaffPortalPath ? getSession() : Promise.resolve(null),
    getStudentSession(),
  ]);

  if (isStaffPortalPath && staffSession?.role === "admin" && path.startsWith("/admin")) {
    return {
      role: "admin",
      displayName: "School Administrator",
      userRef: "ADMIN",
      canMonitorSchool: true,
      canViewFinance: true,
      canManageFinance: true,
      canApproveLeaves: true,
    };
  }

  if (isStaffPortalPath && staffSession?.role === "teacher" && staffSession.teacherId) {
    const authz = await getAuthorizedTeacher(staffSession);
    if (authz?.teacher) {
      const teacher = authz.teacher;
      const finance = await getFeeRegisterAccess(staffSession);
      const normalized = (teacher.roleSummary || "").trim().toLowerCase();
      const isPrincipal = normalized === "principal";
      const isAccountant =
        normalized.includes("accountant") || normalized.includes("fee section");
      const isOffice = isRecordSectionRole(normalized);

      const role: AiRole = isPrincipal
        ? "principal"
        : isAccountant
          ? "accountant"
          : isOffice
            ? "office"
            : "teacher";

      return {
        role,
        displayName: teacher.fullName,
        userRef: teacher.teacherCode,
        teacherId: teacher.id,
        formTeacherClass: teacher.formTeacherClass,
        classesTaught: teacher.classesTaught,
        canMonitorSchool: hasSchoolWideMonitoringAccess(authz),
        canViewFinance: finance.ok && finance.actor.canRead,
        canManageFinance: finance.ok && finance.actor.canWrite,
        canApproveLeaves: isPrincipal,
      };
    }
  }

  if (studentSession?.studentId) {
    const student = await prisma.student.findUnique({
      where: { id: studentSession.studentId },
      select: {
        referenceId: true,
        studentName: true,
        currentClass: true,
      },
    });
    if (student) {
      return {
        role: "student",
        displayName: student.studentName,
        userRef: student.referenceId,
        studentClass: student.currentClass,
        canMonitorSchool: false,
        canViewFinance: false,
        canManageFinance: false,
        canApproveLeaves: false,
      };
    }
  }

  return {
    role: "public",
    displayName: "Visitor",
    userRef: "GUEST",
    canMonitorSchool: false,
    canViewFinance: false,
    canManageFinance: false,
    canApproveLeaves: false,
  };
}

let cachedPublicNotices: {
  ts: number;
  data: {
    id: string;
    title: string;
    category: string;
    isPinned: boolean;
    createdAt: Date;
  }[];
} | null = null;

export async function getPublicNoticesAndDateSheets() {
  const now = Date.now();
  if (cachedPublicNotices && now - cachedPublicNotices.ts < 30_000) {
    return cachedPublicNotices.data;
  }
  const notices = await prisma.notice.findMany({
    where: {
      isActive: true,
      category: { not: "Staff Only" },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 5,
    select: {
      id: true,
      title: true,
      category: true,
      isPinned: true,
      createdAt: true,
    },
  });
  cachedPublicNotices = { ts: now, data: notices };
  return notices;
}

export async function getProactiveAlert(identity: ResolvedAiIdentity): Promise<string | null> {
  try {
    if (identity.role === "admin" || identity.role === "principal") {
      const [pendingStudents, pendingLeaves, pendingCorrections] = await Promise.all([
        prisma.student.count({ where: { status: "Pending" } }),
        prisma.teacherLeave.count({ where: { status: "Pending" } }),
        prisma.correctionRequest.count({ where: { status: "Pending" } }),
      ]);
      const parts: string[] = [];
      if (pendingStudents > 0) parts.push(`${pendingStudents} pending student approval${pendingStudents > 1 ? "s" : ""}`);
      if (pendingLeaves > 0) parts.push(`${pendingLeaves} pending teacher leave${pendingLeaves > 1 ? "s" : ""}`);
      if (pendingCorrections > 0 && identity.role === "admin") {
        parts.push(`${pendingCorrections} pending correction${pendingCorrections > 1 ? "s" : ""}`);
      }
      return parts.length > 0 ? `Action Needed: ${parts.join(" • ")}` : null;
    }

    if (identity.role === "teacher" && identity.formTeacherClass) {
      const pending = await prisma.student.count({
        where: { currentClass: identity.formTeacherClass, status: "Pending" },
      });
      if (pending > 0) {
        return `${pending} pending student approval${pending > 1 ? "s" : ""} in Class ${identity.formTeacherClass}`;
      }
      return null;
    }

    const notices = await getPublicNoticesAndDateSheets();
    const pinned = notices.find((n) => n.isPinned) || notices[0];
    return pinned ? `Latest Notice: ${pinned.title}` : null;
  } catch {
    return null;
  }
}

export async function getPendingLeavesDetails(identity: ResolvedAiIdentity) {
  if (!identity.canApproveLeaves && identity.role !== "admin") {
    throw new Error("FORBIDDEN");
  }
  return prisma.teacherLeave.findMany({
    where: { status: "Pending" },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      teacherName: true,
      leaveType: true,
      fromDate: true,
      toDate: true,
      totalDays: true,
      reason: true,
    },
  });
}

export async function getClassOrRouteSummary(
  identity: ResolvedAiIdentity,
  { classQuery, routeQuery }: { classQuery?: string; routeQuery?: string }
) {
  if (identity.role === "public" || identity.role === "student") {
    throw new Error("FORBIDDEN");
  }

  const isSchoolWide = Boolean(identity.canMonitorSchool);

  if (classQuery) {
    if (!isSchoolWide) {
      const teacherClasses = assignedClasses({
        formTeacherClass: identity.formTeacherClass ?? null,
        classesTaught: identity.classesTaught ?? "",
      });
      const allowed = teacherClasses.some((c: string) =>
        c.toLowerCase().includes(classQuery.toLowerCase())
      );
      if (!allowed) throw new Error("FORBIDDEN");
    }
    const count = await prisma.student.count({
      where: {
        status: "Active",
        currentClass: { contains: classQuery, mode: "insensitive" },
      },
    });
    return { type: "class" as const, label: classQuery, count };
  }

  if (routeQuery) {
    if (!isSchoolWide) {
      throw new Error("FORBIDDEN");
    }
    const count = await prisma.student.count({
      where: {
        status: "Active",
        transportMode: "School Transport",
        vehicleRoute: { contains: routeQuery, mode: "insensitive" },
      },
    });
    return { type: "route" as const, label: routeQuery.toUpperCase(), count };
  }

  return null;
}

export async function getSchoolMonitoringStats(identity: ResolvedAiIdentity) {
  if (!identity.canMonitorSchool && identity.role !== "admin") {
    throw new Error("FORBIDDEN");
  }

  const [
    activeStudents,
    pendingStudents,
    activeTeachers,
    pendingCorrections,
    pendingLeaves,
    classGroups,
  ] = await Promise.all([
    prisma.student.count({ where: { status: "Active" } }),
    prisma.student.count({ where: { status: "Pending" } }),
    prisma.teacher.count({ where: { isActive: true } }),
    prisma.correctionRequest.count({ where: { status: "Pending" } }),
    prisma.teacherLeave.count({ where: { status: "Pending" } }),
    prisma.student.groupBy({
      by: ["currentClass"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
  ]);

  const topClasses = [...classGroups]
    .sort((a, b) => b._count._all - a._count._all)
    .slice(0, 6)
    .map((c) => `${c.currentClass}: ${c._count._all}`);

  return {
    activeStudents,
    pendingStudents,
    activeTeachers,
    pendingCorrections,
    pendingLeaves,
    topClasses,
  };
}

export async function getTeacherClassSummary(identity: ResolvedAiIdentity) {
  if (!identity.teacherId) {
    throw new Error("FORBIDDEN");
  }
  const formClass = identity.formTeacherClass;
  if (!formClass) {
    return {
      formTeacherClass: null,
      activeInClass: 0,
      pendingInClass: 0,
      classesTaught: identity.classesTaught || "Not assigned",
    };
  }
  const [activeInClass, pendingInClass] = await Promise.all([
    prisma.student.count({
      where: { currentClass: formClass, status: "Active" },
    }),
    prisma.student.count({
      where: { currentClass: formClass, status: "Pending" },
    }),
  ]);
  return {
    formTeacherClass: formClass,
    activeInClass,
    pendingInClass,
    classesTaught: identity.classesTaught || formClass,
  };
}

function getMonthKey(offsetMonths = 0): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export async function searchStudentsForStaff(
  identity: ResolvedAiIdentity,
  query: string
) {
  if (identity.role === "public" || identity.role === "student") {
    throw new Error("FORBIDDEN");
  }

  const trimmed = query.trim();
  if (!trimmed) return [];

  const isRefId = /^emphss-\d+/i.test(trimmed);
  const rollMatch = trimmed.match(/\broll\s*(?:no\.?|number)?\s*(\d+)\b/i);

  const students = await prisma.student.findMany({
    where: {
      ...(identity.canMonitorSchool ? {} : {
        status: "Active",
        currentClass: { in: assignedClasses(identity) },
      }),
      ...(isRefId
      ? { referenceId: { contains: trimmed, mode: "insensitive" } }
      : rollMatch
        ? { rollNumber: Number(rollMatch[1]) }
        : {
            OR: [
              { studentName: { contains: trimmed, mode: "insensitive" } },
              { fatherName: { contains: trimmed, mode: "insensitive" } },
              { referenceId: { contains: trimmed, mode: "insensitive" } },
            ],
          }),
    },
    orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }],
    take: 10,
    select: {
      referenceId: true,
      rollNumber: true,
      studentName: true,
      fatherName: true,
      currentClass: true,
      mobileNumber: true,
      transportMode: true,
      vehicleRoute: true,
      status: true,
    },
  });

  return students;
}

export async function getAuthorizedFinanceReport(
  identity: ResolvedAiIdentity,
  period: "today" | "this_month" | "last_month" | "all"
) {
  if (!identity.canViewFinance) {
    throw new Error("FORBIDDEN");
  }

  const today = getTodayKey();
  const thisMonth = getMonthKey(0);
  const lastMonth = getMonthKey(-1);

  const where: Record<string, string> = {};
  let periodLabel = "All Recorded Periods";
  if (period === "today") {
    where.entryDate = today;
    periodLabel = `Today (${today})`;
  } else if (period === "this_month") {
    where.billingMonth = thisMonth;
    periodLabel = `This Month (${thisMonth})`;
  } else if (period === "last_month") {
    where.billingMonth = lastMonth;
    periodLabel = `Last Month (${lastMonth})`;
  }

  const entries = await prisma.financeEntry.findMany({
    where,
    select: {
      entryType: true,
      category: true,
      amount: true,
      paymentMode: true,
    },
  });

  // Decimal-safe integer paise arithmetic
  let incomePaise = 0;
  let expensePaise = 0;
  let cashPaise = 0;
  let onlinePaise = 0;
  let arrearsPaise = 0;
  const expenseMap = new Map<string, number>();

  for (const e of entries) {
    const p = Math.round(e.amount * 100);
    if (e.entryType === "INCOME") {
      incomePaise += p;
      if (e.paymentMode.toLowerCase().includes("online")) onlinePaise += p;
      else cashPaise += p;
      if (e.category.toLowerCase().includes("previous")) arrearsPaise += p;
    } else {
      expensePaise += p;
      expenseMap.set(e.category, (expenseMap.get(e.category) ?? 0) + p);
    }
  }

  const topExpenses = Array.from(expenseMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([cat, paise]) => `${cat}: ₹${Math.round(paise / 100).toLocaleString("en-IN")}`);

  return {
    periodLabel,
    entryCount: entries.length,
    totalIncome: Math.round(incomePaise / 100),
    totalExpense: Math.round(expensePaise / 100),
    netProfit: Math.round((incomePaise - expensePaise) / 100),
    cashIncome: Math.round(cashPaise / 100),
    onlineIncome: Math.round(onlinePaise / 100),
    previousArrears: Math.round(arrearsPaise / 100),
    topExpenses,
  };
}
