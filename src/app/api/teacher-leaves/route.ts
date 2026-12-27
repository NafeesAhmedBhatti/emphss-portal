import { getAuthorizedTeacher, isRecordSectionRole } from "@/lib/teacher-authz";
import { isValidIsoDate } from "@/lib/attendance";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export const dynamic = "force-dynamic";

function isPrincipalRole(roleSummary?: string | null): boolean {
  const role = (roleSummary || "").trim().toLowerCase();
  return role === "principal";
}

function sortLeaves<T extends { status: string; createdAt: Date }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aPending = a.status === "Pending" ? 0 : 1;
    const bPending = b.status === "Pending" ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

function calculateDays(fromDate: string, toDate: string): number {
  const start = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(diff, 60));
}

export async function GET() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role === "admin") {
    const leaves = await prisma.teacherLeave.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({
      canApprove: true,
      myLeaves: [],
      allLeaves: sortLeaves(leaves),
    });
  }

  const teacher = (await getAuthorizedTeacher(session))?.teacher;

  if (!teacher) {
    return NextResponse.json({ error: "Teacher not found" }, { status: 404 });
  }

  const canApprove = isPrincipalRole(teacher.roleSummary);

  const canMonitor = isRecordSectionRole(teacher.roleSummary);
  const [myLeaves, allLeaves] = await Promise.all([
    prisma.teacherLeave.findMany({
      where: { teacherId: teacher.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    canApprove || canMonitor
      ? prisma.teacherLeave.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    canApprove,
    canMonitor,
    myLeaves: sortLeaves(myLeaves),
    allLeaves: sortLeaves(allLeaves).map(leave => canApprove ? leave : {
      id: leave.id, teacherName: leave.teacherName, teacherCode: leave.teacherCode,
      teacherRole: leave.teacherRole, fromDate: leave.fromDate, toDate: leave.toDate,
      totalDays: leave.totalDays, status: leave.status, createdAt: leave.createdAt,
      leaveType: "Leave", reason: "",
    }),
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "teacher" || !session.teacherId) {
    return NextResponse.json(
      { error: "Only logged-in teachers can apply for leave." },
      { status: 401 }
    );
  }

  const teacher = (await getAuthorizedTeacher(session))?.teacher;

  if (!teacher) {
    return NextResponse.json({ error: "Teacher account not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const leaveType = String(body.leaveType || "Casual Leave").trim();
  const fromDate = String(body.fromDate || "").trim();
  const toDate = String(body.toDate || fromDate).trim();
  const reason = String(body.reason || "").trim();

  if (!isValidIsoDate(fromDate)) {
    return NextResponse.json(
      { error: "Please select a valid From Date." },
      { status: 400 }
    );
  }
  if (!isValidIsoDate(toDate) || toDate < fromDate) {
    return NextResponse.json(
      { error: "To Date must be on or after From Date." },
      { status: 400 }
    );
  }
  if (reason.length < 3 || reason.length > 500) {
    return NextResponse.json(
      { error: "Please write a short reason (3 to 500 characters)." },
      { status: 400 }
    );
  }

  const totalDays = calculateDays(fromDate, toDate);

  const created = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('staff-leave'), hashtext(${teacher.id}))`;
    const overlap = await tx.teacherLeave.findFirst({
      where: {
        teacherId: teacher.id, status: { in: ["Pending", "Approved"] },
        fromDate: { lte: toDate }, toDate: { gte: fromDate },
      },
      select: { id: true },
    });
    if (overlap) return null;
    return tx.teacherLeave.create({
      data: {
        teacherId: teacher.id,
        teacherCode: teacher.teacherCode,
        teacherName: teacher.fullName,
        teacherRole: teacher.roleSummary || "Teaching Faculty",
        leaveType,
        fromDate,
        toDate,
        totalDays,
        reason,
        status: "Pending",
      },
    });
  });
  if (!created) {
    return NextResponse.json({ error: "You already have pending or approved leave during these dates." }, { status: 409 });
  }

  // Notify all Principals (e.g., Kifait Sir, Ehtesham Bhatti) so they see the request immediately
  try {
    const principals = await prisma.teacher.findMany({
      where: { isActive: true },
      select: { teacherCode: true, roleSummary: true },
    });
    const principalCodes = principals
      .filter((p) => isPrincipalRole(p.roleSummary) && p.teacherCode !== teacher.teacherCode)
      .map((p) => p.teacherCode);

    if (principalCodes.length > 0) {
      await prisma.portalNotification.createMany({
        data: principalCodes.map((code) => ({
          title: `Leave Request: ${teacher.fullName}`,
          message: `${teacher.fullName} requested ${totalDays} day(s) ${leaveType} (${fromDate}${toDate !== fromDate ? ` to ${toDate}` : ""}). Reason: ${reason}`,
          category: "Approval",
          targetType: "TEACHER",
          targetValue: code,
          senderName: teacher.fullName,
          linkUrl: "/teacher/dashboard",
        })),
      });
    }
  } catch {
    // Non-blocking notification failure
  }

  invalidateAdminOverview();
  return NextResponse.json({ leave: created }, { status: 201 });
}
