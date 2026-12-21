import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getCurrentAcademicSession } from "@/lib/constants";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export const dynamic = "force-dynamic";

function checkFinanceAccess(role: string, roleSummary?: string | null) {
  if (role === "admin") {
    return { canManage: true, canMonitor: true };
  }
  const normalized = (roleSummary || "").trim().toLowerCase();
  const isAccountant =
    normalized.includes("accountant") || normalized.includes("fee section");
  const isPrincipal = normalized === "principal";
  const isOfficeRecord =
    normalized.includes("office") || normalized.includes("administrative");

  return {
    canManage: isAccountant,
    canMonitor: isAccountant || isPrincipal || isOfficeRecord,
  };
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized" }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Session expired or staff account inactive. Please sign in again." },
      { status: 401 }
    );
  }

  const roleSummary = authz.teacher?.roleSummary || null;

  const access = checkFinanceAccess(session.role, roleSummary);
  if (!access.canMonitor) {
    return privateJson(
      { error: "Access restricted to Fee Section, Principals, Office Staff, and Admin." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") || "";
  const sessionFilter = searchParams.get("session") || "";
  const includeStudents = searchParams.get("includeStudents") === "1";

  const where: Record<string, string> = {};
  if (month && month !== "ALL") where.billingMonth = month;
  if (sessionFilter && sessionFilter !== "ALL") where.sessionYear = sessionFilter;

  const [entries, students] = await Promise.all([
    prisma.financeEntry.findMany({
      where,
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      take: 500,
    }),
    includeStudents && access.canManage
      ? prisma.student.findMany({
          where: { status: "Active" },
          orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }, { studentName: "asc" }],
          select: {
            id: true,
            referenceId: true,
            rollNumber: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return privateJson({
    canManage: access.canManage,
    canMonitor: access.canMonitor,
    entries,
    students,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized" }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Session expired or staff account inactive. Please sign in again." },
      { status: 401 }
    );
  }

  const recordedBy = authz.isAdmin
    ? "EMPHSS Admin"
    : authz.teacher?.fullName || "Fee Section";
  const recordedByRole = authz.isAdmin
    ? "Administrator"
    : authz.teacher?.roleSummary || "Accountant (Fee Section)";
  const roleSummary = authz.teacher?.roleSummary || null;

  const access = checkFinanceAccess(session.role, roleSummary);
  if (!access.canManage) {
    return privateJson(
      { error: "Only Fee Section Accountant or Admin can add financial entries." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const entryType = String(body.entryType || "").toUpperCase();
  const category = String(body.category || "").trim();
  const amount = Number(body.amount);
  const paymentMode = String(body.paymentMode || "Offline (Cash)").trim();
  const entryDate = String(body.entryDate || "").trim();
  const billingMonth = String(body.billingMonth || entryDate.slice(0, 7)).trim();
  const sessionYear = String(
    body.sessionYear || getCurrentAcademicSession()
  ).trim();
  const description = String(body.description || "").trim().slice(0, 500);

  if (entryType !== "INCOME" && entryType !== "EXPENSE") {
    return privateJson({ error: "Invalid entry type." }, { status: 400 });
  }
  if (!category) {
    return privateJson({ error: "Please select a category." }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return privateJson(
      { error: "Please enter a valid amount greater than 0." },
      { status: 400 }
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
    return privateJson({ error: "Please select a valid date." }, { status: 400 });
  }

  const created = await prisma.financeEntry.create({
    data: {
      entryType,
      category,
      amount: Math.round(amount * 100) / 100,
      paymentMode,
      entryDate,
      billingMonth: /^\d{4}-\d{2}$/.test(billingMonth)
        ? billingMonth
        : entryDate.slice(0, 7),
      sessionYear,
      studentId: body.studentId ? String(body.studentId) : null,
      studentRefId: body.studentRefId ? String(body.studentRefId) : null,
      studentName: body.studentName ? String(body.studentName) : null,
      studentClass: body.studentClass ? String(body.studentClass) : null,
      description,
      recordedBy,
      recordedByRole,
    },
  });

  invalidateAdminOverview();
  return privateJson({ entry: created }, { status: 201 });
}
