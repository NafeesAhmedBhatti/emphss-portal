import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { CLASS_ORDER, getCurrentAcademicSession, sessionOfMonth, getSessionMonths } from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import {
  buildMasterWeeklyAwardRoll,
  buildStudentWeeklyProgress,
  canTeacherEditWeeklyTest,
  canViewClassMasterWeeklyRoll,
  isValidIsoDateYmd,
  normalizeTextKey,
  parseTeacherAllowedClasses,
  parseTeacherSubjectOptions,
  validateWeeklyTestMark,
  type WeeklyTestActor,
} from "@/lib/weekly-tests";

function sessionDates(session: string) {
  const [start] = getSessionMonths(session);
  return { gte: start.ym + "-01", lt: (Number(start.ym.slice(0, 4)) + 1) + "-03-01" };
}

function cleanText(v: unknown, maxLen: number): string {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : "";
}

function getTodayIstYmd(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

async function getActiveSession(): Promise<string> {
  const row = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true },
  });
  return row?.currentSession || getCurrentAcademicSession();
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = cleanText(searchParams.get("scope"), 20).toLowerCase() || "student";
  const activeSession = await getActiveSession();

  // =========================================================================
  // SCOPE 1: Strictly Private Student / Parent Weekly Test Progress View
  // (Ignores any Staff/Admin cookie on the same browser — ZERO data leak!)
  // =========================================================================
  if (scope === "student") {
    const stuSession = await getStudentSession();
    if (!stuSession?.studentId) {
      return privateJson(
        { error: "Please open your Student Corner profile first." },
        { status: 401 }
      );
    }

    const student = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
        rollNumber: true,
        status: true,
      },
    });

    if (!student || student.status !== "Active") {
      return privateJson({
        session: activeSession,
        student: null,
        progress: buildStudentWeeklyProgress([]),
      });
    }

    const markRows = await prisma.weeklyTestMark.findMany({
      where: {
        studentId: student.id,
        weeklyTest: {
          session: activeSession,
          className: student.currentClass,
          testDate: sessionDates(activeSession),
        },
      },
      include: {
        weeklyTest: {
          select: {
            id: true,
            subject: true,
            topic: true,
            testDate: true,
            monthKey: true,
            maxMarks: true,
            teacherName: true,
          },
        },
      },
      orderBy: [{ weeklyTest: { testDate: "desc" } }, { createdAt: "desc" }],
    });

    const progress = buildStudentWeeklyProgress(
      markRows.map((m) => ({
        id: m.weeklyTest.id,
        subject: m.weeklyTest.subject,
        topic: m.weeklyTest.topic,
        testDate: m.weeklyTest.testDate,
        monthKey: m.weeklyTest.monthKey,
        maxMarks: m.weeklyTest.maxMarks,
        teacherName: m.weeklyTest.teacherName,
        marksObtained: m.marksObtained,
        isAbsent: m.isAbsent,
      }))
    );

    return privateJson({
      session: activeSession,
      student: {
        referenceId: student.referenceId,
        studentName: student.studentName,
        currentClass: student.currentClass,
        rollNumber: student.rollNumber,
      },
      progress,
    });
  }

  // =========================================================================
  // SCOPE 2: Teacher / Form Teacher / Principal / Admin Weekly Tests Console
  // =========================================================================
  const staffSession = await getSession();
  if (!staffSession || (staffSession.role !== "admin" && staffSession.role !== "teacher")) {
    return privateJson({ error: "Staff authentication required." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(staffSession);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const schoolWideView = hasSchoolWideMonitoringAccess(authz);
  const teacherAllowedClasses = parseTeacherAllowedClasses(
    authz.teacher?.formTeacherClass,
    authz.teacher?.classesTaught
  );
  const teacherSubjects = parseTeacherSubjectOptions(authz.teacher?.subjects || "");
  const formTeacherClass =
    authz.teacher?.formTeacherClass && authz.teacher.formTeacherClass !== "None"
      ? authz.teacher.formTeacherClass.trim()
      : null;

  const actor: WeeklyTestActor = {
    isAdmin: authz.isAdmin,
    schoolWideView,
    teacherId: authz.teacher?.id ?? null,
    formTeacherClass,
    classesTaught: teacherAllowedClasses,
    subjects: teacherSubjects,
  };

  const allowedClasses = schoolWideView
    ? [...CLASS_ORDER]
    : teacherAllowedClasses.sort((a, b) => {
        const ia = CLASS_ORDER.indexOf(a as (typeof CLASS_ORDER)[number]);
        const ib = CLASS_ORDER.indexOf(b as (typeof CLASS_ORDER)[number]);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });

  const requestedClass = cleanText(searchParams.get("className"), 40);
  const selectedClass =
    requestedClass && allowedClasses.includes(requestedClass)
      ? requestedClass
      : formTeacherClass && allowedClasses.includes(formTeacherClass)
        ? formTeacherClass
        : allowedClasses[0] || "";

  if (!selectedClass) {
    return privateJson({
      session: activeSession,
      todayIst: getTodayIstYmd(),
      allowedClasses: [],
      selectedClass: "",
      teacherSubjects,
      formTeacherClass,
      isAdmin: authz.isAdmin,
      canViewMasterSheet: false,
      students: [],
      tests: [],
      masterRoll: { columns: [], rows: [] },
      availableMonths: [],
    });
  }

  const canViewMasterSheet = canViewClassMasterWeeklyRoll(actor, selectedClass);
  const requestedMonth = cleanText(searchParams.get("monthKey"), 10); // "ALL" or "YYYY-MM"

  const [students, allClassTests] = await Promise.all([
    prisma.student.findMany({
      where: { status: "Active", currentClass: selectedClass },
      orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        rollNumber: true,
      },
    }),
    prisma.weeklyTest.findMany({
      where: {
        session: activeSession,
        className: selectedClass,
        testDate: sessionDates(activeSession),
      },
      include: {
        marks: {
          select: {
            studentId: true,
            referenceId: true,
            studentName: true,
            rollNumber: true,
            marksObtained: true,
            isAbsent: true,
          },
        },
      },
      orderBy: [{ testDate: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  // Visibility filter: Form Teacher (of Form Class), Principal, Monitors & Admin see ALL subjects;
  // Subject Teacher on a non-form class sees ONLY their own tests / own subjects.
  const teacherSubjectKeys = new Set(teacherSubjects.map(normalizeTextKey));
  const visibleTestsAllMonths = canViewMasterSheet
    ? allClassTests
    : allClassTests.filter(
        (t) =>
          (actor.teacherId && t.teacherId === actor.teacherId) ||
          teacherSubjectKeys.has(normalizeTextKey(t.subject))
      );

  const monthSet = new Set<string>([getTodayIstYmd().slice(0, 7)]);
  for (const t of visibleTestsAllMonths) {
    if (t.monthKey) monthSet.add(t.monthKey);
  }
  const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const filteredTests =
    requestedMonth && requestedMonth !== "ALL"
      ? visibleTestsAllMonths.filter((t) => t.monthKey === requestedMonth)
      : visibleTestsAllMonths;

  const masterRoll = buildMasterWeeklyAwardRoll(students, filteredTests, actor);

  const serializedTests = filteredTests.map((t) => {
    const perm = canTeacherEditWeeklyTest(
      actor,
      t.className,
      t.subject,
      t.teacherId
    );
    return {
      id: t.id,
      session: t.session,
      className: t.className,
      subject: t.subject,
      topic: t.topic,
      testDate: t.testDate,
      monthKey: t.monthKey,
      maxMarks: t.maxMarks,
      teacherId: t.teacherId,
      teacherCode: t.teacherCode,
      teacherName: t.teacherName,
      canEdit: perm.allowed,
      marks: t.marks,
      updatedAt: t.updatedAt.toISOString(),
    };
  });

  return privateJson({
    session: activeSession,
    todayIst: getTodayIstYmd(),
    allowedClasses,
    selectedClass,
    teacherSubjects,
    formTeacherClass,
    isAdmin: authz.isAdmin,
    schoolWideView,
    canViewMasterSheet,
    students,
    tests: serializedTests,
    masterRoll,
    availableMonths,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const staffSession = await getSession();
  if (!staffSession || (staffSession.role !== "admin" && staffSession.role !== "teacher")) {
    return privateJson({ error: "Staff authentication required." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(staffSession);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const editId = cleanText(body.id, 60) || null;
    const className = cleanText(body.className, 40);
    const subject = cleanText(body.subject, 60);
    const topic = cleanText(body.topic, 140);
    const testDate = cleanText(body.testDate, 10) || getTodayIstYmd();
    const maxMarks = Math.round(Number(body.maxMarks));
    const entries = Array.isArray(body.entries) ? body.entries : [];

    if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
      return privateJson({ error: "Please select a valid class." }, { status: 400 });
    }
    if (!subject) {
      return privateJson({ error: "Please select a subject." }, { status: 400 });
    }
    if (!isValidIsoDateYmd(testDate)) {
      return privateJson(
        { error: "Please select a valid test date (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(maxMarks) || maxMarks < 5 || maxMarks > 100) {
      return privateJson(
        { error: "Maximum marks must be between 5 and 100." },
        { status: 400 }
      );
    }

    const activeSession = await getActiveSession();
    const monthKey = testDate.slice(0, 7);
    if (sessionOfMonth(monthKey) !== activeSession) {
      return privateJson({ error: "Select a date within session " + activeSession + " (March to February)." }, { status: 400 });
    }

    const formTeacherClass =
      authz.teacher?.formTeacherClass && authz.teacher.formTeacherClass !== "None"
        ? authz.teacher.formTeacherClass.trim()
        : null;
    const actor: WeeklyTestActor = {
      isAdmin: authz.isAdmin,
      schoolWideView: hasSchoolWideMonitoringAccess(authz),
      teacherId: authz.teacher?.id ?? null,
      formTeacherClass,
      classesTaught: parseTeacherAllowedClasses(
        authz.teacher?.formTeacherClass,
        authz.teacher?.classesTaught
      ),
      subjects: parseTeacherSubjectOptions(authz.teacher?.subjects || ""),
    };

    // Locate any existing test either by id or natural unique key (session+class+subject+date)
    const existingById = editId
      ? await prisma.weeklyTest.findUnique({ where: { id: editId } })
      : null;
    if (editId && (!existingById || existingById.session !== activeSession || existingById.className !== className)) {
      return privateJson({ error: "This test is not in the selected class and session." }, { status: 409 });
    }
    const existingByKey = await prisma.weeklyTest.findUnique({
      where: {
        session_className_subject_testDate: {
          session: activeSession,
          className,
          subject,
          testDate,
        },
      },
    });
    const targetExisting = existingById || existingByKey;

    if (
      existingById &&
      existingByKey &&
      existingById.id !== existingByKey.id
    ) {
      return privateJson(
        {
          error: `A weekly test for ${className} • ${subject} on ${testDate} already exists.`,
        },
        { status: 409 }
      );
    }

    // Strict subject-lock & ownership check
    const perm = canTeacherEditWeeklyTest(
      actor,
      className,
      subject,
      targetExisting?.teacherId ?? null
    );
    if (!perm.allowed) {
      return privateJson(
        { error: perm.reason || "You are not allowed to edit this weekly test." },
        { status: 403 }
      );
    }

    // Validate students belong strictly to selected active class
    const classStudents = await prisma.student.findMany({
      where: { status: "Active", currentClass: className },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        rollNumber: true,
      },
    });
    const stuMap = new Map(classStudents.map((s) => [s.id, s]));

    const validatedRows: Array<{
      studentId: string;
      referenceId: string;
      studentName: string;
      rollNumber: number;
      marksObtained: number | null;
      isAbsent: boolean;
    }> = [];

    for (const raw of entries) {
      const studentId = cleanText(raw?.studentId, 60);
      const stu = stuMap.get(studentId);
      if (!stu) continue;
      const isAbsent = Boolean(raw?.isAbsent);
      const check = validateWeeklyTestMark(raw?.marksObtained, isAbsent, maxMarks);
      if (!check.ok) {
        return privateJson(
          { error: `${stu.studentName}: ${check.error}` },
          { status: 400 }
        );
      }
      // Only persist rows where teacher entered a mark or marked Absent
      if (check.isAbsent || check.marksObtained !== null) {
        validatedRows.push({
          studentId: stu.id,
          referenceId: stu.referenceId,
          studentName: stu.studentName,
          rollNumber: stu.rollNumber,
          marksObtained: check.marksObtained,
          isAbsent: check.isAbsent,
        });
      }
    }

    if (validatedRows.length === 0) {
      return privateJson(
        {
          error:
            "Please enter marks (or mark Absent) for at least one student before saving.",
        },
        { status: 400 }
      );
    }

    const saved = await prisma.$transaction(async (tx) => {
      const test = targetExisting
        ? await tx.weeklyTest.update({
            where: { id: targetExisting.id },
            data: {
              className,
              subject,
              topic,
              testDate,
              monthKey,
              maxMarks,
            },
          })
        : await tx.weeklyTest.create({
            data: {
              session: activeSession,
              className,
              subject,
              topic,
              testDate,
              monthKey,
              maxMarks,
              teacherId: authz.teacher?.id ?? null,
              teacherCode: authz.teacher?.teacherCode ?? "ADMIN",
              teacherName: authz.teacher?.fullName ?? "School Admin",
            },
          });

      // Replace marks for this test cleanly so cleared inputs don't leave stale marks
      await tx.weeklyTestMark.deleteMany({
        where: { weeklyTestId: test.id },
      });

      await tx.weeklyTestMark.createMany({
        data: validatedRows.map((r) => ({
          weeklyTestId: test.id,
          studentId: r.studentId,
          referenceId: r.referenceId,
          studentName: r.studentName,
          rollNumber: r.rollNumber,
          marksObtained: r.marksObtained,
          isAbsent: r.isAbsent,
        })),
      });

      return test;
    });

    revalidatePath("/student");
    revalidatePath("/teacher/dashboard");
    revalidatePath("/admin");

    return privateJson({
      success: true,
      testId: saved.id,
      savedCount: validatedRows.length,
    });
  } catch (err) {
    console.error("POST /api/weekly-tests error:", err);
    return privateJson(
      { error: "Unable to save weekly test marks right now." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const staffSession = await getSession();
  if (!staffSession || (staffSession.role !== "admin" && staffSession.role !== "teacher")) {
    return privateJson({ error: "Staff authentication required." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(staffSession);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const id = cleanText(new URL(request.url).searchParams.get("id"), 60);
  if (!id) {
    return privateJson({ error: "Weekly test ID is required." }, { status: 400 });
  }

  const existing = await prisma.weeklyTest.findUnique({
    where: { id },
    select: { id: true, teacherId: true, subject: true },
  });
  if (!existing) {
    return privateJson({ error: "Weekly test not found." }, { status: 404 });
  }

  const isOwner = Boolean(
    authz.teacher?.id && existing.teacherId && existing.teacherId === authz.teacher.id
  );
  if (!authz.isAdmin && !isOwner) {
    return privateJson(
      {
        error:
          "Only the subject teacher who created this weekly test (or Admin) can delete it.",
      },
      { status: 403 }
    );
  }

  await prisma.weeklyTest.delete({ where: { id: existing.id } });
  revalidatePath("/student");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/admin");

  return privateJson({ success: true });
}
