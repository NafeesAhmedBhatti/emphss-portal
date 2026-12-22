import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";

export const dynamic = "force-dynamic";

function todayIst(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

let todayCache: { ts: number; date: string; payload: unknown } | null = null;

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }
  const authz = await getAuthorizedTeacher(session);
  if (!authz || !hasSchoolWideMonitoringAccess(authz)) {
    return privateJson({ error: "Monitor access required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const bypassCache = searchParams.get("fresh") === "1";

  const date = todayIst();
  if (
    !bypassCache &&
    todayCache &&
    todayCache.date === date &&
    Date.now() - todayCache.ts < 30_000
  ) {
    return privateJson(todayCache.payload);
  }

  const [
    teachers,
    supportStaff,
    approvedLeaves,
    adjustments,
    pendingLeaves,
    pendingStudentsCount,
  ] = await Promise.all([
    prisma.teacher.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true },
    }),
    prisma.supportStaff.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, staffCode: true, staffType: true },
    }),
    prisma.teacherLeave.findMany({
      where: { status: "Approved", fromDate: { lte: date }, toDate: { gte: date } },
      select: { teacherId: true, teacherName: true, leaveType: true, totalDays: true },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      where: { entryDate: date, kind: { in: ["FULL_DAY", "LATE_ENTRY", "HALF_DAY"] } },
      select: { teacherId: true, kind: true, departureTime: true },
    }),
    prisma.teacherLeave.findMany({
      where: { status: "Pending" },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, teacherName: true, leaveType: true, fromDate: true, toDate: true },
    }),
    prisma.student.count({ where: { status: "Pending" } }),
  ]);

  const nameById = new Map<string, string>(
    teachers.map((t) => [t.id, t.fullName])
  );
  for (const s of supportStaff) {
    nameById.set(s.id, `${s.fullName} (${s.staffType || "Support"})`);
  }
  const absentMap = new Map<string, { teacherId: string; teacherName: string; detail: string }>();
  for (const lv of approvedLeaves) {
    absentMap.set(lv.teacherId, {
      teacherId: lv.teacherId,
      teacherName: lv.teacherName,
      detail: `Approved ${lv.leaveType} (${lv.totalDays}d)`,
    });
  }

  const late: { teacherId: string; teacherName: string; kind: string; detail: string }[] = [];
  const early: { teacherId: string; teacherName: string; kind: string; detail: string }[] = [];
  for (const adj of adjustments) {
    const teacherName = nameById.get(adj.teacherId) || "Staff Member";
    if (adj.kind === "FULL_DAY") {
      if (!absentMap.has(adj.teacherId)) {
        absentMap.set(adj.teacherId, {
          teacherId: adj.teacherId,
          teacherName,
          detail: "Marked Full-Day Absent",
        });
      }
    } else if (adj.kind === "LATE_ENTRY") {
      late.push({
        teacherId: adj.teacherId,
        teacherName,
        kind: adj.kind,
        detail: adj.departureTime || "Late",
      });
    } else {
      early.push({
        teacherId: adj.teacherId,
        teacherName,
        kind: adj.kind,
        detail: adj.departureTime || "Early Exit",
      });
    }
  }

  const absent = Array.from(absentMap.values());
  const totalStaff = teachers.length + supportStaff.length;
  const payload = {
    date,
    totalTeachers: totalStaff,
    totalTeachingAndOffice: teachers.length,
    totalSupportStaff: supportStaff.length,
    presentCount: Math.max(0, totalStaff - absent.length),
    absent,
    late,
    early,
    lateOrHalf: [...late, ...early],
    supportStaff,
    pendingLeaves,
    pendingStudentsCount,
  };
  todayCache = { ts: Date.now(), date, payload };
  return privateJson(payload);
}
