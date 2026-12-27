import { after } from "next/server";
import { revalidatePath } from "next/cache";
import {sessionRange,firstFullSession,validSession} from "@/lib/constants";
import { activeClassMarks } from "@/lib/active-attendance";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, hasSchoolWideMonitoringAccess, isPrincipalRole } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { CLASS_ORDER, formatDateDMY, getSessionMonths } from "@/lib/constants";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import {
  canFormTeacherEditAttendanceDate,
  computeStudentAttendanceSummary,
  formatMonthLong,
  getCurrentIstMonthKey,
  getMonthDatesIso,
  getTodayIstIso,
  isSundayIso,
  isValidIsoDate,
  isValidMonthKey,
  type AttendanceStatus,
} from "@/lib/attendance";

export const dynamic = "force-dynamic";

function toIsoDateOnly(dt: Date | null | undefined): string | null {
  if (!dt) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

function buildAvailableMonths(sessionYear: string, recordedMonths: string[]): Array<{ ym: string; label: string }> {
  const curMonth = getCurrentIstMonthKey();
  const allowed=getSessionMonths(sessionYear).map(m=>m.ym);
  const set=new Set(allowed.filter(m=>m<=curMonth||recordedMonths.includes(m)));
  set.add(allowed[0]);
  return Array.from(set)
    .sort((a, b) => b.localeCompare(a))
    .map((ym) => ({ ym, label: formatMonthLong(ym) }));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = (searchParams.get("scope") || "").trim();
  const settings = await getCachedPublicSettings();
  const activeSession = (
    searchParams.get("session") ||
    settings.currentSession ||
    "2026-27"
  ).trim();
  if(!validSession(activeSession)||activeSession>settings.currentSession)
    return privateJson({error:"Session unavailable."},{status:400});
  const todayIst = getTodayIstIso();
  const currentMonth = getCurrentIstMonthKey();

  // =========================================================================
  // SCOPE 1: Student's own Attendance Calendar & Summary (or Staff 360° view)
  // =========================================================================
  if (scope === "me") {
    const [stuSession, staffSession] = await Promise.all([
      getStudentSession(),
      getSession(),
    ]);
    const refParam = (searchParams.get("referenceId") || "").trim().toUpperCase();
    const stuIdParam = (searchParams.get("studentId") || "").trim();
    const rawMonth = (searchParams.get("month") || currentMonth).trim();
    const availableSessions=sessionRange(settings.currentSession,2027,0).reverse();
    const months=getSessionMonths(activeSession).map(m=>m.ym);
    const monthKey=months.includes(rawMonth)?rawMonth:months[0];

    let studentRow: {
      id: string;
      referenceId: string;
      studentName: string;
      currentClass: string;
      rollNumber: number;
      createdAt: Date;
    } | null = null;

    if (stuSession?.studentId) {
      if (!settings.attendanceOpen || activeSession<firstFullSession) {
        return privateJson({
          attendanceOpen: false,
          student: null,
          monthKey,
          availableMonths: [],
          days: [],
          monthSummary: computeStudentAttendanceSummary([]),
          sessionSummary: computeStudentAttendanceSummary([]),
        });
      }
      studentRow = await prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
          rollNumber: true,
          createdAt: true,
        },
      });
    } else if (
      staffSession &&
      (staffSession.role === "admin" || staffSession.role === "teacher") &&
      (stuIdParam || refParam)
    ) {
      const candidate = await prisma.student.findFirst({
        where: stuIdParam ? { id: stuIdParam } : { referenceId: refParam },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
          rollNumber: true,
          createdAt: true,
        },
      });
      if (candidate) {
        if (staffSession.role === "admin") {
          studentRow = candidate;
        } else {
          const authz = await getAuthorizedTeacher(staffSession);
          const canMonitor = Boolean(authz && hasSchoolWideMonitoringAccess(authz));
          const isFormTeacher =
            authz?.teacher?.formTeacherClass === candidate.currentClass;
          if (canMonitor || isFormTeacher) {
            studentRow = candidate;
          }
        }
      }
    }

    if (!studentRow) {
      return privateJson({ error: "Unauthorized or student not found." }, { status: 401 });
    }

    const [sessionRecords, holidays] = await Promise.all([
      prisma.studentAttendance.findMany({
        where: { studentId: studentRow.id, session: activeSession },
        orderBy: { date: "asc" },
        select: { date: true, monthKey: true, status: true, remark: true },
      }),
      prisma.schoolHoliday.findMany({
        where: { session: activeSession },
        select: { date: true, monthKey: true, title: true },
      }),
    ]);

    const holidayMap = new Map(holidays.map((h) => [h.date, h.title]));
    const holidaysSet = new Set(holidays.map((h) => h.date));
    const admittedDateIso = toIsoDateOnly(studentRow.createdAt);

    const monthRecords = sessionRecords.filter((r) => r.monthKey === monthKey);
    const recordByDate = new Map(monthRecords.map((r) => [r.date, r]));

    const monthDates = getMonthDatesIso(monthKey);
    const days = monthDates.map((dt) => {
      const rec = recordByDate.get(dt);
      const holidayTitle = holidayMap.get(dt) || null;
      const isSun = isSundayIso(dt);
      const isFuture = dt > todayIst;
      let cellStatus: "P" | "A" | "L" | "H" | "SUN" | "UNMARKED" = "UNMARKED";
      if (holidayTitle) cellStatus = "H";
      else if (rec && (rec.status === "P" || rec.status === "A" || rec.status === "L")) {
        cellStatus = rec.status;
      } else if (isSun) {
        cellStatus = "SUN";
      }

      return {
        date: dt,
        dayNum: Number(dt.slice(8, 10)),
        status: cellStatus,
        remark: rec?.remark || "",
        holidayTitle,
        isSunday: isSun,
        isFuture,
        isToday: dt === todayIst,
      };
    });

    const monthSummary = computeStudentAttendanceSummary(monthRecords, {
      holidaysSet,
      admittedDateIso,
    });
    const sessionSummary = computeStudentAttendanceSummary(sessionRecords, {
      holidaysSet,
      admittedDateIso,
    });

    const recordedMonths = Array.from(new Set(sessionRecords.map((r) => r.monthKey)));
    const availableMonths = buildAvailableMonths(activeSession, recordedMonths);

    return privateJson({
      attendanceOpen: settings.attendanceOpen,availableSessions,
      session: activeSession,
      todayIst,
      monthKey,
      monthLabel: formatMonthLong(monthKey),
      availableMonths,
      student: {
        id: studentRow.id,
        referenceId: studentRow.referenceId,
        studentName: studentRow.studentName,
        currentClass: studentRow.currentClass,
        rollNumber: studentRow.rollNumber,
      },
      days,
      monthSummary,
      sessionSummary,
      holidays: holidays
        .filter((h) => h.monthKey === monthKey)
        .sort((a, b) => a.date.localeCompare(b.date)),
    });
  }

  // Staff / Admin scopes below
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const isAdmin = session.role === "admin";
  const authz = !isAdmin ? await getAuthorizedTeacher(session) : null;
  if (!isAdmin && !authz?.teacher) {
    return privateJson({ error: "Please verify your Teacher Profile PIN first." }, { status: 403 });
  }

  const teacher = authz?.teacher || null;
  const isPrincipal = Boolean(teacher && isPrincipalRole(teacher.roleSummary));
  const isAdminOrPrincipal = isAdmin || isPrincipal;

  // =========================================================================
  // SCOPE 2: Daily Roll Call (15-Second Class Attendance Marking)
  // =========================================================================
  if (scope === "roll-call") {
    const rawDate = (searchParams.get("date") || todayIst).trim();
    const date = isValidIsoDate(rawDate) ? rawDate : todayIst;
    const requestedClass = (searchParams.get("className") || "").trim();

    const targetClass = isAdminOrPrincipal
      ? requestedClass || "Nursery"
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson({
        hasFormClass: false,
        error: "Only assigned Form Teachers, Principal, or Admin can mark daily class attendance.",
        students: [],
      });
    }

    if (!isAdminOrPrincipal && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        { error: "Form Teachers can only mark attendance for their own assigned Form Class." },
        { status: 403 }
      );
    }

    const monthKey = date.slice(0, 7);
    const [students, existingRecords, classLog, holiday, monthRecords] =
      await Promise.all([
        prisma.student.findMany({
          where: { status: "Active", currentClass: targetClass },
          orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            rollNumber: true,
            photoData: true,
            createdAt: true,
          },
        }),
        prisma.studentAttendance.findMany({
          where: { className: targetClass, date, session: activeSession },
          select: { studentId: true, status: true, remark: true, updatedAt: true },
        }),
        prisma.classAttendanceLog.findUnique({
          where: { className_date: { className: targetClass, date } },
        }),
        prisma.schoolHoliday.findUnique({
          where: { date },
        }),
        prisma.studentAttendance.findMany({
          where: { className: targetClass, monthKey, session: activeSession },
          select: { studentId: true, date: true, status: true },
        }),
      ]);

    const existingMap = new Map(existingRecords.map((r) => [r.studentId, r]));
    const alreadyMarked = students.some(s => existingMap.has(s.id));
    const activeLog = alreadyMarked && classLog?.session === activeSession ? classLog : null;
    const monthByStu = new Map<string, Array<{ date: string; status: string }>>();
    for (const r of monthRecords) {
      const arr = monthByStu.get(r.studentId) || [];
      arr.push({ date: r.date, status: r.status });
      monthByStu.set(r.studentId, arr);
    }

    const editCheck = isAdminOrPrincipal
      ? date > todayIst
        ? { allowed: false, reason: "Cannot mark attendance for a future date." }
        : { allowed: true }
      : canFormTeacherEditAttendanceDate(date, todayIst);

    const rows = students.map((s) => {
      const rec = existingMap.get(s.id);
      const status: AttendanceStatus =
        rec && (rec.status === "A" || rec.status === "L" || rec.status === "P")
          ? rec.status
          : "P";
      const monthSum = computeStudentAttendanceSummary(monthByStu.get(s.id) || [], {
        admittedDateIso: toIsoDateOnly(s.createdAt),
      });

      return {
        id: s.id,
        referenceId: s.referenceId,
        studentName: s.studentName,
        fatherName: s.fatherName,
        rollNumber: s.rollNumber,
        photoData: s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
        status,
        remark: rec?.remark || "",
        monthPct: monthSum.pct,
        monthPresent: monthSum.present,
        monthWorking: monthSum.workingDays,
        consecutiveAbsent: monthSum.consecutiveAbsent,
      };
    });

    return privateJson({
      hasFormClass: true,
      attendanceOpen: settings.attendanceOpen,
      session: activeSession,
      todayIst,
      date,
      className: targetClass,
      isSunday: isSundayIso(date),
      holiday: holiday ? { id: holiday.id, date: holiday.date, title: holiday.title } : null,
      alreadyMarked,
      markedByName: activeLog?.markedByName || null,
      markedAt: activeLog?.updatedAt?.toISOString() || null,
      canEdit: editCheck.allowed,
      lockReason: editCheck.reason || null,
      isAdminOrPrincipal,
      students: rows,
    });
  }

  // =========================================================================
  // SCOPE 3: Monthly Printable Attendance Register (Class × Month Matrix)
  // =========================================================================
  if (scope === "register") {
    const rawMonth = (searchParams.get("month") || currentMonth).trim();
    const monthKey = isValidMonthKey(rawMonth) ? rawMonth : currentMonth;
    const requestedClass = (searchParams.get("className") || "").trim();

    const targetClass = isAdminOrPrincipal
      ? requestedClass || "Nursery"
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson(
        { error: "Only Form Teachers, Principal, or Admin can view class attendance registers." },
        { status: 403 }
      );
    }

    if (!isAdminOrPrincipal && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        { error: "Form Teachers can only view their own Form Class register." },
        { status: 403 }
      );
    }

    const [students, monthRecords, holidays, recordedMonthRows] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active", currentClass: targetClass },
        orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          rollNumber: true,
          createdAt: true,
        },
      }),
      prisma.studentAttendance.findMany({
        where: { className: targetClass, monthKey, session: activeSession },
        select: { studentId: true, date: true, status: true },
      }),
      prisma.schoolHoliday.findMany({
        where: { monthKey },
        select: { date: true, title: true },
      }),
      prisma.classAttendanceLog.findMany({
        where: { className: targetClass, session: activeSession },
        distinct: ["monthKey"],
        select: { monthKey: true },
      }),
    ]);

    const holidaysMap = new Map(holidays.map((h) => [h.date, h.title]));
    const holidaysSet = new Set(holidays.map((h) => h.date));
    const dates = getMonthDatesIso(monthKey);

    const byStudentDate = new Map<string, Map<string, string>>();
    const byStudentList = new Map<string, Array<{ date: string; status: string }>>();
    for (const r of monthRecords) {
      let dm = byStudentDate.get(r.studentId);
      if (!dm) {
        dm = new Map();
        byStudentDate.set(r.studentId, dm);
      }
      dm.set(r.date, r.status);

      const list = byStudentList.get(r.studentId) || [];
      list.push({ date: r.date, status: r.status });
      byStudentList.set(r.studentId, list);
    }

    const matrixRows = students.map((s) => {
      const dm = byStudentDate.get(s.id);
      const summary = computeStudentAttendanceSummary(byStudentList.get(s.id) || [], {
        holidaysSet,
        admittedDateIso: toIsoDateOnly(s.createdAt),
      });
      const cells: Record<string, string> = {};
      for (const dt of dates) {
        if (holidaysMap.has(dt)) cells[dt] = "H";
        else if (dm?.has(dt)) cells[dt] = dm.get(dt)!;
        else if (isSundayIso(dt)) cells[dt] = "SUN";
        else cells[dt] = "";
      }
      const isShortage =
        summary.workingDays > 0 && summary.pct !== null && summary.pct < 75;
      return {
        id: s.id,
        referenceId: s.referenceId,
        rollNumber: s.rollNumber,
        studentName: s.studentName,
        fatherName: s.fatherName,
        cells,
        present: summary.present,
        absent: summary.absent,
        leave: summary.leave,
        workingDays: summary.workingDays,
        pct: summary.pct,
        autoRegularity: summary.autoRegularity,
        isShortage,
      };
    });

    const roster = new Set(students.map(s => s.id));
    const recordedDatesInMonth = new Set(
      monthRecords
        .filter((r) => roster.has(r.studentId) && !holidaysSet.has(r.date))
        .map((r) => r.date)
    );
    const shortageStudents = matrixRows
      .filter((r) => r.isShortage)
      .map((r) => ({
        rollNumber: r.rollNumber,
        studentName: r.studentName,
        present: r.present,
        workingDays: r.workingDays,
        pct: r.pct ?? 0,
      }));

    return privateJson({
      session: activeSession,
      className: targetClass,
      monthKey,
      monthLabel: formatMonthLong(monthKey),
      workingDaysRecorded: recordedDatesInMonth.size,
      shortageCount: shortageStudents.length,
      shortageStudents,
      availableMonths: buildAvailableMonths(
        activeSession,
        recordedMonthRows.map((m) => m.monthKey)
      ),
      dates: dates.map((dt) => ({
        date: dt,
        day: Number(dt.slice(8, 10)),
        isSunday: isSundayIso(dt),
        holidayTitle: holidaysMap.get(dt) || null,
      })),
      students: matrixRows,
    });
  }

  // =========================================================================
  // SCOPE 4: Admin & Principal Live School-Wide Attendance Command Center
  // =========================================================================
  if (scope === "overview") {
    if (!isAdminOrPrincipal) {
      return privateJson(
        { error: "School-wide attendance overview is restricted to Admin and Principal." },
        { status: 403 }
      );
    }

    const rawDate = (searchParams.get("date") || todayIst).trim();
    const date = isValidIsoDate(rawDate) ? rawDate : todayIst;
    const rawMonth = (searchParams.get("month") || date.slice(0, 7)).trim();
    const monthKey = isValidMonthKey(rawMonth) ? rawMonth : currentMonth;

    const [
      classStrengthGroups,
      todayLogs,
      holidays,
      monthRecords,
      activeStudents,
      recordedMonthRows,
    ] = await Promise.all([
      prisma.student.groupBy({
        by: ["currentClass"],
        where: { status: "Active" },
        _count: { _all: true },
      }),
      activeClassMarks(date, activeSession),
      prisma.schoolHoliday.findMany({
        where: { session: activeSession },
        orderBy: { date: "desc" },
      }),
      prisma.studentAttendance.findMany({
        where: { monthKey, session: activeSession },
        select: { studentId: true, date: true, status: true },
      }),
      prisma.student.findMany({
        where: { status: "Active" },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          mobileNumber: true,
          currentClass: true,
          rollNumber: true,
          createdAt: true,
        },
      }),
      prisma.classAttendanceLog.findMany({
        where: { session: activeSession },
        distinct: ["monthKey"],
        select: { monthKey: true },
      }),
    ]);

    const strengthMap = new Map(
      classStrengthGroups.map((g) => [g.currentClass, g._count._all])
    );
    const logMap = new Map(todayLogs.map((l) => [l.className, l]));
    const holidayForDate = holidays.find((h) => h.date === date) || null;
    const holidaysSet = new Set(holidays.map((h) => h.date));

    const classStatuses = CLASS_ORDER.filter(
      (c) => (strengthMap.get(c) || 0) > 0 || logMap.has(c)
    ).map((className) => {
      const strength = strengthMap.get(className) || 0;
      const log = logMap.get(className);
      return {
        className,
        totalStudents: strength,
        marked: Boolean(log),
        presentCount: log?.presentCount ?? 0,
        absentCount: log?.absentCount ?? 0,
        leaveCount: log?.leaveCount ?? 0,
        markedByName: log?.markedByName ?? null,
        updatedAt: log?.updatedAt?.toISOString() ?? null,
      };
    });

    let totalActiveStudents = 0;
    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    let markedClassesCount = 0;

    for (const c of classStatuses) {
      totalActiveStudents += c.totalStudents;
      if (c.marked) {
        markedClassesCount += 1;
        presentToday += c.presentCount;
        absentToday += c.absentCount;
        leaveToday += c.leaveCount;
      }
    }

    // Detect chronic absentees (3+ consecutive absences OR <75% with >= 3 working days this month)
    const recordsByStudent = new Map<string, Array<{ date: string; status: string }>>();
    for (const r of monthRecords) {
      const arr = recordsByStudent.get(r.studentId) || [];
      arr.push({ date: r.date, status: r.status });
      recordsByStudent.set(r.studentId, arr);
    }

    const alerts: Array<{
      studentId: string;
      referenceId: string;
      studentName: string;
      fatherName: string;
      mobileNumber: string;
      className: string;
      rollNumber: number;
      present: number;
      absent: number;
      workingDays: number;
      pct: number;
      consecutiveAbsent: number;
      reason: string;
    }> = [];

    for (const stu of activeStudents) {
      const recs = recordsByStudent.get(stu.id);
      if (!recs || recs.length === 0) continue;
      const sum = computeStudentAttendanceSummary(recs, {
        holidaysSet,
        admittedDateIso: toIsoDateOnly(stu.createdAt),
      });
      if (
        sum.consecutiveAbsent >= 3 ||
        (sum.workingDays >= 3 && sum.pct !== null && sum.pct < 75)
      ) {
        alerts.push({
          studentId: stu.id,
          referenceId: stu.referenceId,
          studentName: stu.studentName,
          fatherName: stu.fatherName,
          mobileNumber: stu.mobileNumber,
          className: stu.currentClass,
          rollNumber: stu.rollNumber,
          present: sum.present,
          absent: sum.absent,
          workingDays: sum.workingDays,
          pct: sum.pct ?? 0,
          consecutiveAbsent: sum.consecutiveAbsent,
          reason:
            sum.consecutiveAbsent >= 3
              ? `${sum.consecutiveAbsent} days absent in a row`
              : `Low monthly attendance (${sum.pct}%)`,
        });
      }
    }

    alerts.sort((a, b) => {
      if (b.consecutiveAbsent !== a.consecutiveAbsent) {
        return b.consecutiveAbsent - a.consecutiveAbsent;
      }
      return a.pct - b.pct;
    });

    const markedTotal = presentToday + absentToday + leaveToday;
    const todayPresentPct =
      markedTotal > 0 ? Math.round((presentToday / markedTotal) * 1000) / 10 : null;

    return privateJson({
      session: activeSession,
      todayIst,
      date,
      monthKey,
      monthLabel: formatMonthLong(monthKey),
      isSunday: isSundayIso(date),
      holidayForDate: holidayForDate
        ? { id: holidayForDate.id, date: holidayForDate.date, title: holidayForDate.title }
        : null,
      availableMonths: buildAvailableMonths(
        activeSession,
        recordedMonthRows.map((m) => m.monthKey)
      ),
      summary: {
        totalActiveStudents,
        totalClassesCount: classStatuses.length,
        markedClassesCount,
        pendingClassesCount: Math.max(0, classStatuses.length - markedClassesCount),
        presentToday,
        absentToday,
        leaveToday,
        todayPresentPct,
      },
      classStatuses,
      chronicAlerts: alerts.slice(0, 50),
      holidays: holidays.map((h) => ({
        id: h.id,
        date: h.date,
        monthKey: h.monthKey,
        title: h.title,
        createdBy: h.createdBy,
      })),
    });
  }

  return privateJson({ error: "Invalid attendance scope." }, { status: 400 });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const isAdmin = session.role === "admin";
  const authz = !isAdmin ? await getAuthorizedTeacher(session) : null;
  if (!isAdmin && !authz?.teacher) {
    return privateJson({ error: "Please verify your Teacher Profile PIN first." }, { status: 403 });
  }

  const teacher = authz?.teacher || null;
  const isPrincipal = Boolean(teacher && isPrincipalRole(teacher.roleSummary));
  const isAdminOrPrincipal = isAdmin || isPrincipal;
  const actorName = teacher ? teacher.fullName : "School Admin";
  const actorRole = isAdmin ? "admin" : isPrincipal ? "principal" : "teacher";

  const settings=await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"}});
  const activeSession=settings.currentSession;
  const todayIst = getTodayIstIso();

  try {
    const body = await request.json();
    const dateKey=String(body.date || todayIst).slice(0,7);
    if(activeSession<firstFullSession || !getSessionMonths(activeSession).some(m=>m.ym===dateKey))
      return privateJson({error:"Choose a date in the active school session. Attendance starts in March 2027."},{status:409});
    const action = typeof body.action === "string" ? body.action.trim() : "mark_class";

    // =========================================================================
    // ACTION 1: Admin / Principal Adds Official School Holiday
    // =========================================================================
    if (action === "add_holiday") {
      if (!isAdminOrPrincipal) {
        return privateJson(
          { error: "Only Admin or Principal can mark School Holidays." },
          { status: 403 }
        );
      }
      const date = typeof body.date === "string" ? body.date.trim() : "";
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 100) : "";
      if (!isValidIsoDate(date) || title.length < 2) {
        return privateJson(
          { error: "Valid date (YYYY-MM-DD) and holiday title are required." },
          { status: 400 }
        );
      }
      const monthKey = date.slice(0, 7);
      const saved = await prisma.schoolHoliday.upsert({
        where: { date },
        create: {
          date,
          monthKey,
          session: activeSession,
          title,
          createdBy: actorName,
        },
        update: {
          title,
          session: activeSession,
          createdBy: actorName,
        },
      });
      return privateJson({ success: true, holiday: saved });
    }

    // =========================================================================
    // ACTION 2: Admin / Principal Removes School Holiday
    // =========================================================================
    if (action === "remove_holiday") {
      if (!isAdminOrPrincipal) {
        return privateJson(
          { error: "Only Admin or Principal can remove School Holidays." },
          { status: 403 }
        );
      }
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const date = typeof body.date === "string" ? body.date.trim() : "";
      if (!id && !isValidIsoDate(date)) {
        return privateJson({ error: "Holiday ID or date is required." }, { status: 400 });
      }
      await prisma.schoolHoliday.deleteMany({
        where: id ? { id } : { date },
      });
      return privateJson({ success: true });
    }

    // =========================================================================
    // ACTION 3: Mark Daily Class Attendance (Single Atomic Transaction + Sync)
    // =========================================================================
    if (action === "mark_class") {
      const requestedClass =
        typeof body.className === "string" ? body.className.trim() : "";
      const date = typeof body.date === "string" ? body.date.trim() : todayIst;
      const rawEntries = Array.isArray(body.entries) ? body.entries : [];

      const targetClass = isAdminOrPrincipal
        ? requestedClass
        : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
          ? teacher.formTeacherClass.trim()
          : "";

      if (!targetClass) {
        return privateJson(
          { error: "Only assigned Form Teachers, Principal, or Admin can mark class attendance." },
          { status: 403 }
        );
      }
      if (!isAdminOrPrincipal && requestedClass && requestedClass !== targetClass) {
        return privateJson(
          { error: "Form Teachers can only mark attendance for their own Form Class." },
          { status: 403 }
        );
      }
      if (!isValidIsoDate(date)) {
        return privateJson({ error: "Invalid attendance date." }, { status: 400 });
      }
      if (date > todayIst) {
        return privateJson(
          { error: "Cannot mark attendance for a future date." },
          { status: 400 }
        );
      }
      if (!isAdminOrPrincipal) {
        const editCheck = canFormTeacherEditAttendanceDate(date, todayIst);
        if (!editCheck.allowed) {
          return privateJson({ error: editCheck.reason }, { status: 403 });
        }
      }

      const monthKey = date.slice(0, 7);

      const [classStudents, prevDayRecords] = await Promise.all([
        prisma.student.findMany({
          where: { status: "Active", currentClass: targetClass },
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            createdAt: true,
          },
        }),
        prisma.studentAttendance.findMany({
          where: { className: targetClass, date },
          select: { studentId: true, status: true },
        }),
      ]);

      if (classStudents.length === 0) {
        return privateJson(
          { error: `No active students found in Class ${targetClass}.` },
          { status: 400 }
        );
      }

      const validStuMap = new Map(classStudents.map((s) => [s.id, s]));
      const prevStatusMap = new Map(prevDayRecords.map((r) => [r.studentId, r.status]));

      // This endpoint replaces the full class register. Missing is never present.
      const submittedMap = new Map<string, { status: AttendanceStatus; remark: string }>();
      for (const item of rawEntries) {
        const sid = typeof item?.studentId === "string" ? item.studentId.trim() : "";
        const status = typeof item?.status === "string" ? item.status.trim().toUpperCase() : "";
        if (!validStuMap.has(sid) || submittedMap.has(sid) ||
            (status !== "A" && status !== "L" && status !== "P")) {
          return privateJson({ error: "Invalid or repeated attendance entry. Refresh the class register." }, { status: 400 });
        }
        const remark =
          typeof item.remark === "string" ? item.remark.trim().slice(0, 120) : "";
        submittedMap.set(sid, { status, remark });
      }

      if (submittedMap.size !== classStudents.length) {
        return privateJson({ error: "Incomplete attendance. Refresh and mark every student before saving." }, { status: 400 });
      }

      let presentCount = 0;
      let absentCount = 0;
      let leaveCount = 0;
      const notifyStatusChanges: Array<{
        studentId: string;
        referenceId: string;
        studentName: string;
        status: AttendanceStatus;
      }> = [];

      const txOps = [];
      for (const stu of classStudents) {
        const chosen = submittedMap.get(stu.id)!;
        const prevStatus = prevStatusMap.get(stu.id);
        if (chosen.status === "P") presentCount += 1;
        else if (chosen.status === "A") absentCount += 1;
        else leaveCount += 1;

        if (prevStatus !== chosen.status) {
          notifyStatusChanges.push({
            studentId: stu.id,
            referenceId: stu.referenceId,
            studentName: stu.studentName,
            status: chosen.status,
          });
        }

        txOps.push(
          prisma.studentAttendance.upsert({
            where: { studentId_date: { studentId: stu.id, date } },
            create: {
              studentId: stu.id,
              className: targetClass,
              session: activeSession,
              date,
              monthKey,
              status: chosen.status,
              remark: chosen.remark,
              markedBy: actorName,
            },
            update: {
              className: targetClass,
              session: activeSession,
              monthKey,
              status: chosen.status,
              remark: chosen.remark,
              markedBy: actorName,
            },
          })
        );
      }

      txOps.push(
        prisma.classAttendanceLog.upsert({
          where: { className_date: { className: targetClass, date } },
          create: {
            className: targetClass,
            date,
            monthKey,
            session: activeSession,
            presentCount,
            absentCount,
            leaveCount,
            totalStudents: classStudents.length,
            markedByTeacherId: teacher?.id || null,
            markedByName: actorName,
            markedByRole: actorRole,
          },
          update: {
            monthKey,
            session: activeSession,
            presentCount,
            absentCount,
            leaveCount,
            totalStudents: classStudents.length,
            markedByTeacherId: teacher?.id || null,
            markedByName: actorName,
            markedByRole: actorRole,
          },
        })
      );

      await prisma.$transaction(txOps);

      // AUTO-SYNC UNLOCKED DISCIPLINE RATINGS FOR THIS CLASS & MONTH!
      // Keeps Student of the Year Regularity 100% locked to true attendance in real time.
      try {
        const [unlockedRatings, monthRecs, monthHolidays] = await Promise.all([
          prisma.studentDisciplineRating.findMany({
            where: {
              session: activeSession,
              className: targetClass,
              monthKey,
              isLocked: false,
            },
          }),
          prisma.studentAttendance.findMany({
            where: { className: targetClass, monthKey, session: activeSession },
            select: { studentId: true, date: true, status: true },
          }),
          prisma.schoolHoliday.findMany({
            where: { monthKey },
            select: { date: true },
          }),
        ]);

        if (unlockedRatings.length > 0) {
          const holSet = new Set(monthHolidays.map((h) => h.date));
          const byStu = new Map<string, Array<{ date: string; status: string }>>();
          for (const r of monthRecs) {
            const arr = byStu.get(r.studentId) || [];
            arr.push({ date: r.date, status: r.status });
            byStu.set(r.studentId, arr);
          }

          const syncOps = [];
          for (const dr of unlockedRatings) {
            const stu = validStuMap.get(dr.studentId);
            const sum = computeStudentAttendanceSummary(byStu.get(dr.studentId) || [], {
              holidaysSet: holSet,
              admittedDateIso: toIsoDateOnly(stu?.createdAt),
            });
            if (sum.autoRegularity !== null && sum.autoRegularity !== dr.regularity) {
              const newTotal =
                dr.uniform + dr.behavior + dr.discipline + sum.autoRegularity;
              syncOps.push(
                prisma.studentDisciplineRating.update({
                  where: { id: dr.id },
                  data: {
                    regularity: sum.autoRegularity,
                    totalScore: newTotal,
                  },
                })
              );
            }
          }
          if (syncOps.length > 0) {
            await prisma.$transaction(syncOps);
          }
        }
      } catch (syncErr) {
        console.error("Attendance -> Discipline regularity sync warning:", syncErr);
      }

      // PERSONALIZED STUDENT/PARENT ATTENDANCE NOTIFICATIONS (Strictly ONLY to each student's own ID!)
      // Includes daily Present/Leave/Absent confirmation + SERIOUS 3+ Day Consecutive Absence Warning!
      let alertsSent = 0;
      let seriousAlertsSent = 0;
      if (
        settings.attendanceAbsentAlertsOpen &&
        date === todayIst &&
        notifyStatusChanges.length > 0
      ) {
        const dmy = formatDateDMY(date);
        const absentIds = notifyStatusChanges
          .filter((x) => x.status === "A")
          .map((x) => x.studentId);

        const recentHistoryByStu = new Map<string, Array<{ date: string; status: string }>>();
        if (absentIds.length > 0) {
          const histRows = await prisma.studentAttendance.findMany({
            where: {
              studentId: { in: absentIds },
              session: activeSession,
              date: { lte: date },
            },
            orderBy: { date: "desc" },
            select: { studentId: true, date: true, status: true },
          });
          for (const hr of histRows) {
            const arr = recentHistoryByStu.get(hr.studentId) || [];
            if (arr.length < 15) {
              arr.push({ date: hr.date, status: hr.status });
              recentHistoryByStu.set(hr.studentId, arr);
            }
          }
        }

        const notifPayloads = notifyStatusChanges.map((item) => {
          if (item.status === "A") {
            const streakSummary = computeStudentAttendanceSummary(
              recentHistoryByStu.get(item.studentId) || [{ date, status: "A" }]
            );
            const streak = streakSummary.consecutiveAbsent;
            if (streak >= 3) {
              seriousAlertsSent += 1;
              return {
                targetType: "STUDENT" as const,
                targetValue: item.referenceId,
                title: `Important Attendance Notice (${streak} Days Absent)`,
                message: `Respected Parent, we noticed that ${item.studentName} (Class ${targetClass}) has been absent for ${streak} consecutive school days (up to ${dmy}). We hope everything is well at home — kindly inform the school office or class teacher so we can support your child and help keep attendance above 75%.`,
                category: "Personal" as const,
                senderName: "EMPHSS Attendance Office",
                linkUrl: "/student?tab=attendance",
              };
            }
            return {
              targetType: "STUDENT" as const,
              targetValue: item.referenceId,
              title: `Attendance Notice: Absent (${dmy})`,
              message: `Respected Parent, ${item.studentName} (Class ${targetClass}) was marked absent today (${dmy}). We hope all is well at home — kindly inform the school office if this was unexpected.`,
              category: "Personal" as const,
              senderName: `Class ${targetClass} Attendance`,
              linkUrl: "/student?tab=attendance",
            };
          }

          if (item.status === "L") {
            return {
              targetType: "STUDENT" as const,
              targetValue: item.referenceId,
              title: `Attendance Update: On Leave (${dmy})`,
              message: `Respected Parent, ${item.studentName} (Class ${targetClass}) has been marked On Leave for ${dmy}. Wishing them well.`,
              category: "Personal" as const,
              senderName: `Class ${targetClass} Attendance`,
              linkUrl: "/student?tab=attendance",
            };
          }

          return {
            targetType: "STUDENT" as const,
            targetValue: item.referenceId,
            title: `Attendance Update: Present (${dmy})`,
            message: `Respected Parent, ${item.studentName} (Class ${targetClass}) has arrived safely and is marked Present in school today (${dmy}).`,
            category: "Personal" as const,
            senderName: `Class ${targetClass} Attendance`,
            linkUrl: "/student?tab=attendance",
          };
        });

        alertsSent = notifPayloads.length;
        // Run in PgBouncer-safe chunks inside Next.js after() so Vercel Serverless
        // guarantees every Absent & 3+ Day Serious Warning reaches DB + Web Push!
        after(async () => {
          try {
            for (let i = 0; i < notifPayloads.length; i += 8) {
              const chunk = notifPayloads.slice(i, i + 8);
              await Promise.allSettled(
                chunk.map((p) => createNotificationAndDispatchPush(p))
              );
            }
          } catch (pushErr) {
            console.error("Attendance notification background dispatch error:", pushErr);
          }
        });
      }

      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/attendance");
      revalidatePath("/teacher/dashboard");
      revalidatePath("/student");

      return privateJson({
        success: true,
        className: targetClass,
        date,
        presentCount,
        absentCount,
        leaveCount,
        totalStudents: classStudents.length,
        alertsSent,
        seriousAlertsSent,
      });
    }

    return privateJson({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    console.error("Attendance POST error:", error);
    return privateJson(
      { error: "Unable to save attendance right now. Please try again." },
      { status: 500 }
    );
  }
}
