import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { validSession } from "@/lib/constants";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export const dynamic = "force-dynamic";

import { getFeeRegisterAccess } from "@/lib/fee-register-authz";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized" }, { status: 401 });
  }

  const permission = await getFeeRegisterAccess(session);
  if (!permission.ok) return privateJson({error:permission.error},{status:permission.status});
  const access = { canMonitor: true, canManage: permission.actor.canWrite };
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
    currentSession:(await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true}})).currentSession,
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

  const permission = await getFeeRegisterAccess(session);
  if (!permission.ok) return privateJson({error:permission.error},{status:permission.status});
  const recordedBy = permission.actor.actorName;
  const recordedByRole = permission.actor.actorRole;
  const access = { canMonitor: permission.ok, canManage: permission.ok && permission.actor.canWrite };
  if (!access.canManage) {
    return privateJson(
      { error: "Only Fee Section Accountant or Admin can add financial entries." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return privateJson({ error: "Invalid JSON body." }, { status: 400 });
  }
  const entryType = String(body.entryType || "").toUpperCase();
  const category = String(body.category || "").trim();
  const amount = Number(body.amount);
  const paymentMode = String(body.paymentMode || "Offline (Cash)").trim();
  const entryDate = String(body.entryDate || "").trim();
  const billingMonth = String(body.billingMonth || entryDate.slice(0, 7)).trim();
  const sessionYear = String(
    body.sessionYear || (await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true}})).currentSession
  ).trim();
  if(!validSession(sessionYear))return privateJson({error:"Invalid session."},{status:400});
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
