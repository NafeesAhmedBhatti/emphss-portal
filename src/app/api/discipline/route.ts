import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { formatMonthYear, getCurrentIstMonth } from "@/lib/constants";
import {
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  hasDisciplineRedFlag,
  isValidAwardTrack,
  parseStringArrayJson,
  validateClassRatingCaps,
  validateDisciplineEntry,
  type AwardTrack,
} from "@/lib/discipline-awards";
import {
  buildStudentAttendancePctMap,
  computeStudentAttendanceSummary,
} from "@/lib/attendance";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = (searchParams.get("scope") || "").trim();
  const settings = await getCachedPublicSettings();
  const activeSession = (
    searchParams.get("session") ||
    settings.currentSession ||
    "2026-27"
  ).trim();

  // SCOPE 1: Student/Parent checking ONLY their own Discipline & Conduct Progress (Zero month keys leaked!)
  if (scope === "me") {
    const [stuSession, staffSession] = await Promise.all([
      getStudentSession(),
      getSession(),
    ]);
    const refParam = (searchParams.get("referenceId") || "").trim();

    let studentId: string | null = null;
    if (
      refParam &&
      staffSession &&
      (staffSession.role === "admin" || staffSession.role === "teacher")
    ) {
      // Staff / Principal / Admin inspecting a student's Progress Bar or 360° drawer
      // MUST resolve refParam first even if a stale student token exists on the same browser!
      const stu = await prisma.student.findUnique({
        where: { referenceId: refParam },
        select: { id: true, currentClass: true },
      });
      if (stu) {
        if (staffSession.role === "admin") {
          studentId = stu.id;
        } else {
          const authz = await getAuthorizedTeacher(staffSession);
          const role = (authz?.teacher?.roleSummary || "").toLowerCase();
          const canMonitor =
            isPrincipalRole(role) || /record|office|administrative|monitor|accountant|fee/.test(role);
          const isFormTeacherOfStudent =
            authz?.teacher?.formTeacherClass === stu.currentClass;
          if (canMonitor || isFormTeacherOfStudent) {
            studentId = stu.id;
          }
        }
      }
    } else if (stuSession?.studentId) {
      // Logged-in student ALWAYS sees ONLY their own assessment (refParam ignored for students!)
      studentId = stuSession.studentId;
    }

    if (!studentId) {
      return privateJson({ summary: computeDisciplineSummary([]) });
    }

    const rows = await prisma.studentDisciplineRating.findMany({
      where: { studentId, session: activeSession },
      orderBy: { monthKey: "desc" },
    });

    const summary = computeDisciplineSummary(rows);
    return privateJson({
      summary: {
        hasRatings: summary.hasRatings,
        pct: summary.pct,
        uniformPct: summary.uniformPct,
        behaviorPct: summary.behaviorPct,
        disciplinePct: summary.disciplinePct,
        regularityPct: summary.regularityPct,
        badge: summary.badge,
        latestNote: summary.latestNote,
      },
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
    return privateJson(
      { error: "Session expired. Please sign in again." },
      { status: 401 }
    );
  }

  const teacher = authz?.teacher || null;
  const isPrincipal = Boolean(teacher && isPrincipalRole(teacher.roleSummary));

  // SCOPE 2: Form Teacher (own Form Class only) or Admin rating a class for a given month
  if (scope === "my-class") {
    const monthKey = (searchParams.get("month") || getCurrentIstMonth()).trim();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return privateJson({ error: "Invalid month format." }, { status: 400 });
    }

    const requestedClass = (searchParams.get("className") || "").trim();
    const targetClass = isAdmin
      ? requestedClass
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson(
        {
          error:
            "Only assigned Form Teachers can submit monthly class discipline ratings.",
          hasFormClass: false,
          students: [],
        },
        { status: 200 }
      );
    }

    if (!isAdmin && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        { error: "You can only rate students in your own assigned Form Class." },
        { status: 403 }
      );
    }

    const [students, monthRatings, monthLock, recentAudits, monthAttendance, monthHolidays] =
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
            currentClass: true,
            photoData: true,
            createdAt: true,
          },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { className: targetClass, monthKey, session: activeSession },
        }),
        prisma.disciplineMonthLock.findUnique({
          where: {
            session_className_monthKey: {
              session: activeSession,
              className: targetClass,
              monthKey,
            },
          },
        }),
        prisma.disciplineRatingAudit.findMany({
          where: { session: activeSession, className: targetClass, monthKey },
          orderBy: { createdAt: "desc" },
          take: 15,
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

    const ratingByStudent = new Map(monthRatings.map((r) => [r.studentId, r]));
    const holidaysSet = new Set(monthHolidays.map((h) => h.date));
    const attendanceByStudent = new Map<string, Array<{ date: string; status: string }>>();
    for (const a of monthAttendance) {
      const arr = attendanceByStudent.get(a.studentId) || [];
      arr.push({ date: a.date, status: a.status });
      attendanceByStudent.set(a.studentId, arr);
    }

    return privateJson({
      hasFormClass: true,
      viewerRole: isAdmin ? "admin" : "teacher",
      className: targetClass,
      session: activeSession,
      monthKey,
      isMonthLocked: Boolean(monthLock?.isLocked),
      lockedBy: monthLock?.lockedBy || null,
      lockedAt: monthLock?.lockedAt?.toISOString() || null,
      ratedCount: monthRatings.length,
      totalCount: students.length,
      students: students.map((s) => {
        const existing = ratingByStudent.get(s.id);
        const admittedIso = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(s.createdAt);
        const attSum = computeStudentAttendanceSummary(
          attendanceByStudent.get(s.id) || [],
          { holidaysSet, admittedDateIso: admittedIso }
        );
        const hasAttendance = attSum.workingDays > 0 && attSum.autoRegularity !== null;
        return {
          id: s.id,
          referenceId: s.referenceId,
          studentName: s.studentName,
          fatherName: s.fatherName,
          rollNumber: s.rollNumber,
          currentClass: s.currentClass,
          photoData:
            s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
          attendanceInfo: {
            hasAttendance,
            present: attSum.present,
            absent: attSum.absent,
            leave: attSum.leave,
            workingDays: attSum.workingDays,
            pct: attSum.pct,
            autoRegularity: attSum.autoRegularity,
          },
          rating: existing
            ? {
                uniform: existing.uniform,
                behavior: existing.behavior,
                discipline: existing.discipline,
                regularity: hasAttendance && !existing.isLocked && attSum.autoRegularity !== null
                  ? attSum.autoRegularity
                  : existing.regularity,
                totalScore: hasAttendance && !existing.isLocked && attSum.autoRegularity !== null
                  ? existing.uniform + existing.behavior + existing.discipline + attSum.autoRegularity
                  : existing.totalScore,
                note: existing.note,
                isLocked: existing.isLocked,
                ratedByName: existing.ratedByName,
                updatedAt: existing.updatedAt.toISOString(),
              }
            : null,
        };
      }),
      auditLogs: recentAudits.map((a) => ({
        id: a.id,
        studentId: a.studentId,
        changedByName: a.changedByName,
        changedByRole: a.changedByRole,
        reason: a.reason,
        previousJson: a.previousJson,
        updatedJson: a.updatedJson,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  }

  // SCOPE 3: Private Class Top-3 Leaderboard & Class-Wise Completion Report (STRICTLY Admin & Principal!)
  if (scope === "leaderboard") {
    if (!isAdmin && !isPrincipal) {
      return privateJson(
        {
          error:
            "Discipline Leaderboard & Completion Reports are restricted strictly to Principal & Admin.",
        },
        { status: 403 }
      );
    }

    const monthFilter = (searchParams.get("month") || "ALL").trim();
    const trackParam = searchParams.get("track");
    const track: AwardTrack | undefined = isValidAwardTrack(trackParam)
      ? trackParam
      : undefined;

    const ratingWhere: Record<string, string> = { session: activeSession };
    if (monthFilter && monthFilter !== "ALL") {
      ratingWhere.monthKey = monthFilter;
    }

    const [
      students,
      ratings,
      allMonthKeysRaw,
      monthLocks,
      exceptions,
      recentAudits,
      sessionAttendance,
      sessionHolidays,
      classShortlists,
    ] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active" },
        orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }],
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          currentClass: true,
          rollNumber: true,
          photoData: true,
          createdAt: true,
        },
      }),
      prisma.studentDisciplineRating.findMany({
        where: ratingWhere,
      }),
      prisma.studentDisciplineRating.findMany({
        where: { session: activeSession },
        distinct: ["monthKey"],
        select: { monthKey: true },
        orderBy: { monthKey: "desc" },
      }),
      prisma.disciplineMonthLock.findMany({
        where: { session: activeSession },
      }),
      prisma.disciplineEligibilityException.findMany({
        where: { session: activeSession },
      }),
      prisma.disciplineRatingAudit.findMany({
        where: { session: activeSession },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.studentAttendance.findMany({
        where:
          monthFilter && monthFilter !== "ALL"
            ? { session: activeSession, monthKey: monthFilter }
            : { session: activeSession },
        select: { studentId: true, date: true, status: true },
      }),
      prisma.schoolHoliday.findMany({
        where: { session: activeSession },
        select: { date: true },
      }),
      prisma.disciplineClassShortlist.findMany({
        where: { session: activeSession },
      }),
    ]);

    const officialMonthsByClass = new Map<string, string[]>();
    const lockedSet = new Set<string>();
    for (const ml of monthLocks) {
      if (ml.isLocked) lockedSet.add(`${ml.className}::${ml.monthKey}`);
      if (ml.isOfficialMonth && ml.isLocked) {
        const arr = officialMonthsByClass.get(ml.className) || [];
        arr.push(ml.monthKey);
        officialMonthsByClass.set(ml.className, arr);
      }
    }

    const excusedMonthsByStudent = new Map<string, number>(
      exceptions.map((e) => [e.studentId, e.excusedMonths])
    );

    const cleanStudents = students.map((s) => ({
      id: s.id,
      referenceId: s.referenceId,
      studentName: s.studentName,
      fatherName: s.fatherName,
      currentClass: s.currentClass,
      rollNumber: s.rollNumber,
      photoData:
        s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
      admittedAt: s.createdAt,
    }));

    const ratingsByStudent = new Map<string, typeof ratings>();
    for (const r of ratings) {
      const arr = ratingsByStudent.get(r.studentId) || [];
      arr.push(r);
      ratingsByStudent.set(r.studentId, arr);
    }

    const attendancePctByStudent = buildStudentAttendancePctMap(
      cleanStudents,
      sessionAttendance,
      sessionHolidays
    );
    const classShortlistByClass = new Map<string, string[]>(
      classShortlists.map((cs) => [
        cs.className,
        parseStringArrayJson(cs.selectedStudentIdsJson),
      ])
    );

    const classGroups = computeClassTop3ByTrack(cleanStudents, ratings, track, {
      session: monthFilter === "ALL" ? activeSession : undefined,
      officialMonthsByClass:
        officialMonthsByClass.size > 0 ? officialMonthsByClass : undefined,
      excusedMonthsByStudent,
      attendancePctByStudent:
        attendancePctByStudent.size > 0 ? attendancePctByStudent : undefined,
      classShortlistByClass:
        monthFilter === "ALL" && classShortlistByClass.size > 0
          ? classShortlistByClass
          : undefined,
    }).map((grp) => {
      const classLockedCount = ratings.filter(
        (r) => r.className === grp.className && r.isLocked
      ).length;
      const isFilteredMonthLocked =
        monthFilter !== "ALL"
          ? lockedSet.has(`${grp.className}::${monthFilter}`)
          : false;
      const completionPct =
        grp.totalStudents > 0
          ? Math.round((grp.ratedStudents / grp.totalStudents) * 100)
          : 0;

      const classStudents = cleanStudents
        .filter((s) => s.currentClass === grp.className)
        .map((s) => {
          const sRows = ratingsByStudent.get(s.id) || [];
          const sum = computeDisciplineSummary(sRows);
          return {
            studentId: s.id,
            referenceId: s.referenceId,
            studentName: s.studentName,
            fatherName: s.fatherName,
            rollNumber: s.rollNumber,
            hasRatings: sum.hasRatings,
            disciplinePct: sum.pct,
            uniformPct: sum.uniformPct,
            behaviorPct: sum.behaviorPct,
            disciplinePillarPct: sum.disciplinePct,
            regularityPct: sum.regularityPct,
            monthsRated: sum.monthsRated,
            hasRedFlag: hasDisciplineRedFlag(sRows),
            badge: sum.badge,
            latestNote: sum.latestNote,
          };
        })
        .sort((a, b) => {
          if (Number(b.hasRatings) !== Number(a.hasRatings)) {
            return Number(b.hasRatings) - Number(a.hasRatings);
          }
          if (b.disciplinePct !== a.disciplinePct) {
            return b.disciplinePct - a.disciplinePct;
          }
          return a.rollNumber - b.rollNumber;
        });

      const ratedOnly = classStudents.filter((s) => s.hasRatings);
      const classAvgPct =
        ratedOnly.length > 0
          ? Math.round(
              ratedOnly.reduce((acc, s) => acc + s.disciplinePct, 0) /
                ratedOnly.length
            )
          : null;

      return {
        ...grp,
        lockedRatingsCount: classLockedCount,
        isMonthLocked: isFilteredMonthLocked,
        completionPct,
        classAvgPct,
        students: classStudents,
        top3: grp.top3.map((item) => ({
          ...item,
          academicPct:
            item.academicPct !== null ? Math.round(item.academicPct) : null,
        })),
      };
    });

    return privateJson({
      session: activeSession,
      monthFilter,
      availableMonths: allMonthKeysRaw.map((m) => m.monthKey),
      classGroups,
      totalRatedEntries: ratings.length,
      recentAudits: recentAudits.map((a) => ({
        id: a.id,
        className: a.className,
        monthKey: a.monthKey,
        changedByName: a.changedByName,
        changedByRole: a.changedByRole,
        reason: a.reason,
        previousJson: a.previousJson,
        updatedJson: a.updatedJson,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  }

  return privateJson({ error: "Invalid scope parameter." }, { status: 400 });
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
    return privateJson(
      { error: "Session expired. Please sign in again." },
      { status: 401 }
    );
  }

  const teacher = authz?.teacher || null;
  const settings = await getCachedPublicSettings();
  const activeSession = settings.currentSession || "2026-27";

  try {
    const body = await request.json();
    const action = typeof body.action === "string" ? body.action.trim() : "save";
    const monthKey =
      typeof body.monthKey === "string"
        ? body.monthKey.trim()
        : getCurrentIstMonth();
    const requestedClass =
      typeof body.className === "string" ? body.className.trim() : "";

    const raterId = teacher?.id || null;
    const raterName = teacher ? teacher.fullName : "School Admin";
    const actorRole = isAdmin ? "admin" : "teacher";

    // ACTION: Admin adds approved exceptional circumstance for 60% eligibility fairness
    if (action === "add_exception") {
      if (!isAdmin) {
        return privateJson(
          { error: "Only Admin can record approved eligibility exceptions." },
          { status: 403 }
        );
      }
      const studentId =
        typeof body.studentId === "string" ? body.studentId.trim() : "";
      const excusedMonths = Math.max(
        1,
        Math.min(6, Number(body.excusedMonths) || 1)
      );
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 240) : "";
      if (!studentId || reason.length < 10) {
        return privateJson(
          {
            error:
              "Student ID and a documented reason (at least 10 characters) are required.",
          },
          { status: 400 }
        );
      }
      await prisma.disciplineEligibilityException.upsert({
        where: { session_studentId: { session: activeSession, studentId } },
        create: {
          session: activeSession,
          studentId,
          excusedMonths,
          reason,
          approvedBy: raterName,
        },
        update: {
          excusedMonths,
          reason,
          approvedBy: raterName,
        },
      });
      return privateJson({ success: true });
    }

    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return privateJson(
        { error: "Invalid monthKey (expected YYYY-MM)." },
        { status: 400 }
      );
    }

    const targetClass = isAdmin
      ? requestedClass
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson(
        {
          error:
            "Only assigned Form Teachers or Admin can manage class discipline ratings.",
        },
        { status: 403 }
      );
    }

    if (!isAdmin && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        {
          error:
            "Form Teachers can only submit or finalize ratings for their own Form Class.",
        },
        { status: 403 }
      );
    }

    // ACTION: Finalize & Lock a class's monthly assessments
    if (action === "lock_month") {
      const existingCount = await prisma.studentDisciplineRating.count({
        where: { session: activeSession, className: targetClass, monthKey },
      });
      if (existingCount === 0) {
        return privateJson(
          {
            error:
              "Submit at least one student rating before finalizing and locking this month.",
          },
          { status: 400 }
        );
      }

      const now = new Date();
      await prisma.$transaction([
        prisma.disciplineMonthLock.upsert({
          where: {
            session_className_monthKey: {
              session: activeSession,
              className: targetClass,
              monthKey,
            },
          },
          create: {
            session: activeSession,
            className: targetClass,
            monthKey,
            isOfficialMonth: true,
            isLocked: true,
            lockedBy: raterName,
            lockedAt: now,
          },
          update: {
            isOfficialMonth: true,
            isLocked: true,
            lockedBy: raterName,
            lockedAt: now,
          },
        }),
        prisma.studentDisciplineRating.updateMany({
          where: { session: activeSession, className: targetClass, monthKey },
          data: { isLocked: true, lockedAt: now, lockedBy: raterName },
        }),
        prisma.disciplineRatingAudit.create({
          data: {
            studentId: "CLASS_LOCK",
            className: targetClass,
            session: activeSession,
            monthKey,
            changedByName: raterName,
            changedByRole: actorRole,
            reason: `Finalized and locked ${existingCount} student assessments for ${formatMonthYear(monthKey)}.`,
            previousJson: JSON.stringify({ isLocked: false }),
            updatedJson: JSON.stringify({ isLocked: true, count: existingCount }),
          },
        }),
      ]);

      return privateJson({
        success: true,
        isMonthLocked: true,
        lockedCount: existingCount,
      });
    }

    // ACTION: Controlled Admin Unlock of a finalized month (requires documented reason)
    if (action === "unlock_month") {
      if (!isAdmin) {
        return privateJson(
          {
            error:
              "Finalized monthly assessments are locked. Contact Admin for an audited correction.",
          },
          { status: 403 }
        );
      }
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 240) : "";
      if (reason.length < 8) {
        return privateJson(
          {
            error:
              "Please provide a documented reason (at least 8 characters) to unlock a finalized month.",
          },
          { status: 400 }
        );
      }

      await prisma.$transaction([
        prisma.disciplineMonthLock.upsert({
          where: {
            session_className_monthKey: {
              session: activeSession,
              className: targetClass,
              monthKey,
            },
          },
          create: {
            session: activeSession,
            className: targetClass,
            monthKey,
            isOfficialMonth: true,
            isLocked: false,
            unlockReason: reason,
          },
          update: {
            isLocked: false,
            unlockReason: reason,
          },
        }),
        prisma.studentDisciplineRating.updateMany({
          where: { session: activeSession, className: targetClass, monthKey },
          data: { isLocked: false },
        }),
        prisma.disciplineRatingAudit.create({
          data: {
            studentId: "CLASS_UNLOCK",
            className: targetClass,
            session: activeSession,
            monthKey,
            changedByName: raterName,
            changedByRole: actorRole,
            reason,
            previousJson: JSON.stringify({ isLocked: true }),
            updatedJson: JSON.stringify({ isLocked: false }),
          },
        }),
      ]);

      return privateJson({ success: true, isMonthLocked: false });
    }

    // DEFAULT ACTION: Save explicit validated discipline ratings (ZERO auto-defaults!)
    const entries = Array.isArray(body.ratings) ? body.ratings : [];
    const correctionReason =
      typeof body.correctionReason === "string"
        ? body.correctionReason.trim().slice(0, 240)
        : "";

    if (entries.length === 0) {
      return privateJson(
        { error: "Rate at least one student explicitly on all 4 criteria before saving." },
        { status: 400 }
      );
    }

    const monthLock = await prisma.disciplineMonthLock.findUnique({
      where: {
        session_className_monthKey: {
          session: activeSession,
          className: targetClass,
          monthKey,
        },
      },
    });

    if (monthLock?.isLocked && !isAdmin) {
      return privateJson(
        {
          error:
            "This class's monthly assessment is finalized and locked. Only Admin can authorize a documented correction.",
        },
        { status: 403 }
      );
    }

    if (monthLock?.isLocked && isAdmin && correctionReason.length < 8) {
      return privateJson(
        {
          error:
            "This month is finalized. Please enter a documented correction reason (at least 8 characters) to audit this change.",
        },
        { status: 400 }
      );
    }

    const [validClassStudents, existingRows, monthAttendance, monthHolidays] =
      await Promise.all([
        prisma.student.findMany({
          where: { status: "Active", currentClass: targetClass },
          select: { id: true, studentName: true, createdAt: true },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: activeSession, className: targetClass, monthKey },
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

    const validMap = new Map(validClassStudents.map((s) => [s.id, s.studentName]));
    const studentCreatedMap = new Map(
      validClassStudents.map((s) => [
        s.id,
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(s.createdAt),
      ])
    );
    const existingByStu = new Map(existingRows.map((r) => [r.studentId, r]));
    const holidaysSet = new Set(monthHolidays.map((h) => h.date));
    const attendanceByStu = new Map<string, Array<{ date: string; status: string }>>();
    for (const a of monthAttendance) {
      const arr = attendanceByStu.get(a.studentId) || [];
      arr.push({ date: a.date, status: a.status });
      attendanceByStu.set(a.studentId, arr);
    }

    const validatedEntries: Array<{
      studentId: string;
      uniform: number;
      behavior: number;
      discipline: number;
      regularity: number;
      totalScore: number;
      note: string;
    }> = [];

    for (const item of entries) {
      const rawStuId = typeof item?.studentId === "string" ? item.studentId.trim() : "";
      const attSum = rawStuId
        ? computeStudentAttendanceSummary(attendanceByStu.get(rawStuId) || [], {
            holidaysSet,
            admittedDateIso: studentCreatedMap.get(rawStuId),
          })
        : null;

      // STRICT SERVER-SIDE LOCK: Whenever attendance exists for this student in this month,
      // override regularity strictly from attendance percentage (unchangeable by teachers!).
      const lockedRegularity =
        attSum && attSum.workingDays > 0 && attSum.autoRegularity !== null
          ? attSum.autoRegularity
          : null;

      const effectiveItem =
        lockedRegularity !== null
          ? { ...(item || {}), regularity: lockedRegularity }
          : item || {};

      const res = validateDisciplineEntry(effectiveItem);
      if (!res.valid || !res.normalized) {
        const stuName =
          typeof item?.studentId === "string"
            ? validMap.get(item.studentId.trim())
            : undefined;
        return privateJson(
          {
            error: stuName ? `${stuName}: ${res.error}` : res.error,
          },
          { status: 400 }
        );
      }
      if (!validMap.has(res.normalized.studentId)) continue;

      const prev = existingByStu.get(res.normalized.studentId);
      if (prev?.isLocked && !isAdmin) {
        return privateJson(
          {
            error: `${validMap.get(res.normalized.studentId)}'s assessment is locked and cannot be edited without Admin authorization.`,
          },
          { status: 403 }
        );
      }
      if (prev?.isLocked && isAdmin && correctionReason.length < 8) {
        return privateJson(
          {
            error:
              "Modifying a locked rating requires a documented correction reason (at least 8 characters).",
          },
          { status: 400 }
        );
      }

      validatedEntries.push(res.normalized);
    }

    if (validatedEntries.length === 0) {
      return privateJson(
        { error: "No matching active students found for this class." },
        { status: 400 }
      );
    }

    // Strict Fairness Cap: Max 3 perfect 20/20 (Role Models) and Max 5 at 19/20 per class per month.
    const existingScoresMap = new Map<string, number>();
    for (const r of existingRows) {
      if (validMap.has(r.studentId)) {
        existingScoresMap.set(r.studentId, r.totalScore);
      }
    }
    const incomingScoresMap = new Map<string, number>();
    for (const v of validatedEntries) {
      incomingScoresMap.set(v.studentId, v.totalScore);
    }
    const capCheck = validateClassRatingCaps(existingScoresMap, incomingScoresMap);
    if (!capCheck.valid) {
      return privateJson({ error: capCheck.error }, { status: 400 });
    }

    const txOps = [];
    for (const v of validatedEntries) {
      const prev = existingByStu.get(v.studentId);
      const changed =
        prev &&
        (prev.uniform !== v.uniform ||
          prev.behavior !== v.behavior ||
          prev.discipline !== v.discipline ||
          prev.regularity !== v.regularity ||
          (prev.note || "") !== v.note);

      txOps.push(
        prisma.studentDisciplineRating.upsert({
          where: { studentId_monthKey: { studentId: v.studentId, monthKey } },
          create: {
            studentId: v.studentId,
            className: targetClass,
            session: activeSession,
            monthKey,
            uniform: v.uniform,
            behavior: v.behavior,
            discipline: v.discipline,
            regularity: v.regularity,
            totalScore: v.totalScore,
            note: v.note,
            ratedByTeacherId: raterId,
            ratedByName: raterName,
            isLocked: Boolean(monthLock?.isLocked),
          },
          update: {
            className: targetClass,
            session: activeSession,
            uniform: v.uniform,
            behavior: v.behavior,
            discipline: v.discipline,
            regularity: v.regularity,
            totalScore: v.totalScore,
            note: v.note,
            ratedByTeacherId: raterId,
            ratedByName: raterName,
          },
        })
      );

      if (changed && prev) {
        txOps.push(
          prisma.disciplineRatingAudit.create({
            data: {
              ratingId: prev.id,
              studentId: v.studentId,
              className: targetClass,
              session: activeSession,
              monthKey,
              changedByName: raterName,
              changedByRole: actorRole,
              reason:
                correctionReason ||
                "Updated draft monthly assessment prior to lock.",
              previousJson: JSON.stringify({
                uniform: prev.uniform,
                behavior: prev.behavior,
                discipline: prev.discipline,
                regularity: prev.regularity,
                totalScore: prev.totalScore,
                note: prev.note,
              }),
              updatedJson: JSON.stringify({
                uniform: v.uniform,
                behavior: v.behavior,
                discipline: v.discipline,
                regularity: v.regularity,
                totalScore: v.totalScore,
                note: v.note,
              }),
            },
          })
        );
      }
    }

    await prisma.$transaction(txOps);

    return privateJson({
      success: true,
      savedCount: validatedEntries.length,
      className: targetClass,
      monthKey,
    });
  } catch (error) {
    console.error("Save discipline ratings error:", error);
    return privateJson(
      { error: "Unable to save discipline ratings right now." },
      { status: 500 }
    );
  }
}
