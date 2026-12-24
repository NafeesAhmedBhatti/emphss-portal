import { getCachedPublicSettings } from "@/lib/public-settings";
import { activeClassMarks } from "@/lib/active-attendance";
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

  const { currentSession: activeSession } = await getCachedPublicSettings();
  const [
    teachers,
    supportStaff,
    approvedLeaves,
    adjustments,
    pendingLeaves,
    pendingStudentsCount,
    todayClassLogs,
    todayStudentAbsences,
    activeClassGroups,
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
    activeClassMarks(date, activeSession),
    prisma.studentAttendance.findMany({
      where: { date, session: activeSession, status: { in: ["A", "L"] } },
      orderBy: [{ className: "asc" }, { updatedAt: "desc" }],
      take: 100,
      select: {
        studentId: true,
        className: true,
        status: true,
        remark: true,
      },
    }),
    prisma.student.groupBy({
      by: ["currentClass"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
  ]);

  const absentStudentIds = todayStudentAbsences.map((a) => a.studentId);
  const absentStudentDetails =
    absentStudentIds.length > 0
      ? await prisma.student.findMany({
          where: { id: { in: absentStudentIds }, status: "Active" },
          select: {
            id: true,
            studentName: true,
            fatherName: true,
            rollNumber: true,
            currentClass: true,
          },
        })
      : [];
  const stuDetailMap = new Map(absentStudentDetails.map((s) => [s.id, s]));

  let stuPresentToday = 0;
  let stuAbsentToday = 0;
  let stuLeaveToday = 0;
  for (const l of todayClassLogs) {
    stuPresentToday += l.presentCount;
    stuAbsentToday += l.absentCount;
    stuLeaveToday += l.leaveCount;
  }
  const totalActiveStudents = activeClassGroups.reduce(
    (acc, g) => acc + g._count._all,
    0
  );
  const absentStudentsToday: Array<{
    studentId: string;
    studentName: string;
    className: string;
    rollNumber: number;
    remark: string;
  }> = [];
  const leaveStudentsToday: Array<{
    studentId: string;
    studentName: string;
    className: string;
    rollNumber: number;
    remark: string;
  }> = [];
  for (const a of todayStudentAbsences) {
    const info = stuDetailMap.get(a.studentId);
    if (!info || info.currentClass !== a.className) continue;
    const entry = {
      studentId: a.studentId,
      studentName: info?.studentName || "Student",
      className: info?.currentClass || a.className,
      rollNumber: info?.rollNumber || 0,
      remark: a.remark || "",
    };
    if (a.status === "A") absentStudentsToday.push(entry);
    else leaveStudentsToday.push(entry);
  }

  const teacherIdSet = new Set<string>(teachers.map((t) => t.id));
  const nameById = new Map<string, string>(
    teachers.map((t) => [t.id, t.fullName])
  );
  const absentMap = new Map<string, { teacherId: string; teacherName: string; detail: string }>();
  for (const lv of approvedLeaves) {
    if (!teacherIdSet.has(lv.teacherId)) continue;
    absentMap.set(lv.teacherId, {
      teacherId: lv.teacherId,
      teacherName: lv.teacherName,
      detail: `Approved ${lv.leaveType} (${lv.totalDays}d)`,
    });
  }

  const late: { teacherId: string; teacherName: string; kind: string; detail: string }[] = [];
  const early: { teacherId: string; teacherName: string; kind: string; detail: string }[] = [];
  for (const adj of adjustments) {
    // Today at School teacher attendance strictly counts Teachers only (excludes Drivers & Peons)
    if (!teacherIdSet.has(adj.teacherId)) continue;
    const teacherName = nameById.get(adj.teacherId) || "Teacher";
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
  const payload = {
    date,
    totalTeachers: teachers.length,
    totalTeachingAndOffice: teachers.length,
    totalSupportStaff: supportStaff.length,
    presentCount: Math.max(0, teachers.length - absent.length),
    absent,
    late,
    early,
    lateOrHalf: [...late, ...early],
    supportStaff,
    pendingLeaves,
    pendingStudentsCount,
    studentAttendance: {
      totalActiveStudents,
      markedClasses: todayClassLogs.length,
      totalClasses: activeClassGroups.length,
      presentToday: stuPresentToday,
      absentToday: stuAbsentToday,
      leaveToday: stuLeaveToday,
      absentStudents: absentStudentsToday,
      leaveStudents: leaveStudentsToday,
    },
  };
  todayCache = { ts: Date.now(), date, payload };
  return privateJson(payload);
}
