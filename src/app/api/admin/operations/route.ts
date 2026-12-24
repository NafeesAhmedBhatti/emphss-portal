import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { checkPrivateStorage } from "@/lib/r2-storage";
export const dynamic = "force-dynamic";
type Item = { actor: string; action: string; at: string; area: string };
async function history() {
  const events: Item[] = [];
  function add(
    area: string,
    actor: string | null,
    action: string,
    at: Date | null,
  ) {
    if (at)
      events.push({
        area,
        actor: actor || "Not recorded",
        action,
        at: at.toISOString(),
      });
  }
  const latest = { orderBy: { createdAt: "desc" as const }, take: 40 };
  const updated = { orderBy: { updatedAt: "desc" as const }, take: 40 };
  const [
    rates,
    payments,
    salary,
    leaves,
    attendance,
    awards,
    certs,
    admissions,
    ratings,
    finance,
    permissions,
  ] = await Promise.all([
    prisma.studentFeeRate.findMany({
      ...latest,
      select: { createdBy: true, createdAt: true, effectiveMonth: true },
    }),
    prisma.feePayment.findMany({
      ...latest,
      select: { recordedBy: true, createdAt: true, receiptNo: true },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      ...latest,
      select: {
        recordedBy: true,
        kind: true,
        createdAt: true,
        entryDate: true,
      },
    }),
    prisma.teacherLeave.findMany({
      ...updated,
      where: { reviewedAt: { not: null } },
      select: {
        reviewedBy: true,
        status: true,
        reviewedAt: true,
        teacherName: true,
      },
    }),
    prisma.classAttendanceLog.findMany({
      ...updated,
      select: {
        markedByName: true,
        className: true,
        date: true,
        updatedAt: true,
      },
    }),
    prisma.awardCampaignAuditLog.findMany({
      ...latest,
      select: { actorName: true, action: true, createdAt: true, track: true },
    }),
    prisma.certificateRequest.findMany({
      ...updated,
      where: { reviewedAt: { not: null } },
      select: {
        reviewedBy: true,
        reviewedAt: true,
        status: true,
        certType: true,
      },
    }),
    prisma.admissionEnquiry.findMany({
      ...updated,
      where: { approvedAt: { not: null } },
      select: { approvedBy: true, approvedAt: true, enquiryNo: true },
    }),
    prisma.disciplineRatingAudit.findMany({
      ...latest,
      select: {
        changedByName: true,
        createdAt: true,
        className: true,
        monthKey: true,
      },
    }),
    prisma.financeEntry.findMany({
      ...latest,
      where: { source: "MANUAL" },
      select: {
        recordedBy: true,
        category: true,
        entryType: true,
        createdAt: true,
      },
    }),
    prisma.feeRegisterGrant.findMany({
      ...updated,
      select: { grantedBy: true, permission: true, updatedAt: true },
    }),
  ]);
  for (const x of rates)
    add("Fees", x.createdBy, "Set rate · " + x.effectiveMonth, x.createdAt);
  for (const x of payments)
    add("Fees", x.recordedBy, "Recorded receipt " + x.receiptNo, x.createdAt);
  for (const x of salary)
    add(
      "Payroll",
      x.recordedBy,
      x.kind.replaceAll("_", " ") + " · " + x.entryDate,
      x.createdAt,
    );
  for (const x of leaves)
    add("Leave", x.reviewedBy, x.teacherName + " · " + x.status, x.reviewedAt);
  for (const x of attendance)
    add(
      "Attendance",
      x.markedByName,
      x.className + " · " + x.date,
      x.updatedAt,
    );
  for (const x of awards)
    add(
      "Awards",
      x.actorName,
      x.action.replaceAll("_", " ") + " · " + x.track,
      x.createdAt,
    );
  for (const x of certs)
    add("Records", x.reviewedBy, x.certType + " · " + x.status, x.reviewedAt);
  for (const x of admissions)
    add("Records", x.approvedBy, "Approved " + x.enquiryNo, x.approvedAt);
  for (const x of ratings)
    add(
      "Ratings",
      x.changedByName,
      x.className + " · " + x.monthKey,
      x.createdAt,
    );
  for (const x of finance)
    add("Budget", x.recordedBy, x.entryType + " · " + x.category, x.createdAt);
  for (const x of permissions)
    add("Access", x.grantedBy, x.permission.replaceAll("_", " "), x.updatedAt);
  return events.sort((a, b) => b.at.localeCompare(a.at));
}
export async function GET(req: Request) {
  const a = await getSession();
  if (a?.role !== "admin")
    return privateJson({ error: "Admin only." }, { status: 403 });
  const start = Date.now();
  try {
    const s = await prisma.schoolSettings.findUniqueOrThrow({
      where: { id: "main" },
      select: { sessionVersion: true, currentSession: true },
    });
    if (a.v !== s.sessionVersion)
      return privateJson({ error: "Sign in again." }, { status: 403 });
    if (new URL(req.url).searchParams.get("view") === "history")
      return privateJson({ events: await history() });
    const ms = Date.now() - start;
    const [rolls, pending, leaves, certs, attendance, storage] =
      await Promise.all([
        prisma.student.groupBy({
          by: ["currentClass", "rollNumber"],
          where: { status: "Active", academicYear: s.currentSession },
          _count: { _all: true },
        }),
        prisma.student.count({ where: { status: "Pending" } }),
        prisma.teacherLeave.count({ where: { status: "Pending" } }),
        prisma.certificateRequest.count({ where: { status: "Pending" } }),
        prisma.$queryRaw<
          { n: number }[]
        >`SELECT count(*)::int n FROM "StudentAttendance" a LEFT JOIN "Student" s ON s.id=a."studentId" WHERE s.id IS NULL`,
        checkPrivateStorage().catch(() => "Check connection"),
      ]);
    return privateJson({
      checks: {
        "Portal API": "Online",
        Database: "Connected · " + ms + " ms",
        "Cloud storage": storage,
        "Backup restore": "Not verified",
        "Storage usage": "Provider only",
        "Failed jobs": "Not monitored",
      },
      pending: {
        "Student approvals": pending,
        "Leave decisions": leaves,
        Certificates: certs,
        "Duplicate roll groups": rolls.filter((x) => x._count._all > 1).length,
        "Unlinked attendance": attendance[0].n,
      },
      at: new Date().toISOString(),
    });
  } catch {
    return privateJson(
      { error: "Status unavailable. Check server and database connectivity." },
      { status: 503 },
    );
  }
}
