import { getAuthorizedTeacher } from "@/lib/teacher-authz";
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let reviewerLabel = "EMPHSS Admin";
  if (session.role === "teacher") {
    const teacher = (await getAuthorizedTeacher(session))?.teacher;
    if (!teacher || !isPrincipalRole(teacher.roleSummary)) {
      return NextResponse.json(
        { error: "Only Admin or Principal can approve/reject leave requests." },
        { status: 403 }
      );
    }
    reviewerLabel = `${teacher.roleSummary} (${teacher.fullName})`;
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const status = String(body.status || "").trim();
  const reviewNote = String(body.reviewNote || "").trim().slice(0, 300);

  if (status !== "Approved" && status !== "Rejected") {
    return NextResponse.json(
      { error: "Status must be Approved or Rejected." },
      { status: 400 }
    );
  }

  const existing = await prisma.teacherLeave.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
  }

  const decision = await prisma.teacherLeave.updateMany({
    where: { id, status: "Pending" },
    data: {
      status,
      reviewedBy: reviewerLabel,
      reviewNote: reviewNote || null,
      reviewedAt: new Date(),
    },
  });

  if (!decision.count) return NextResponse.json({ error: "Leave already reviewed. Refresh the list." }, { status: 409 });
  const updated = await prisma.teacherLeave.findUniqueOrThrow({ where: { id } });

  // Notify the teacher about the decision
  try {
    await prisma.portalNotification.create({
      data: {
        title: `Leave ${status}: ${existing.fromDate}`,
        message: `Your ${existing.leaveType} (${existing.totalDays} day${existing.totalDays > 1 ? "s" : ""}) has been ${status} by ${reviewerLabel}.${reviewNote ? ` Note: ${reviewNote}` : ""}`,
        category: "Approval",
        targetType: "TEACHER",
        targetValue: existing.teacherCode,
        senderName: reviewerLabel,
        linkUrl: "/teacher/dashboard",
      },
    });
  } catch {
    // Non-blocking
  }

  invalidateAdminOverview();
  return NextResponse.json({ leave: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.teacherLeave.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
  }

  if (session.role === "teacher") {
    if (existing.teacherId !== session.teacherId || existing.status !== "Pending") {
      return NextResponse.json(
        { error: "You can only cancel your own pending leave requests." },
        { status: 403 }
      );
    }
  }

  await prisma.teacherLeave.delete({ where: { id } });
  invalidateAdminOverview();
  return NextResponse.json({ success: true });
}
