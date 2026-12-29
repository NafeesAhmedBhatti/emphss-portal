import { isValidAwardMark } from "@/lib/weekly-tests";
import { isAbsentMark } from "@/lib/award-roll-utils";
import { readSeason, writeSeason } from "@/lib/teacher-award-store";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  CLASS_ORDER,
  getDefaultMarksForExam,
  getExamOptionsForSession,
  getSubjectsForClass,
  isBoardClass,
  sortSubjectsCanonically,
} from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  canReadAwardRoll,
  canWriteAwardRoll,
  canEditSubject,
  getAuthorizedTeacher,
} from "@/lib/teacher-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { invalidateAdminOverview } from "@/lib/admin-cache";

function classSection(className: string) {
  return className.match(/\(Section ([AB])\)$/)?.[1];
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const [authz, settings] = await Promise.all([
    getAuthorizedTeacher(session),
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, admissionsOpen: true },
    }),
  ]);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const className = (searchParams.get("className") || "").trim();
  const requestedExamRaw = (searchParams.get("examName") || "").trim().slice(0, 30);

  if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
    return privateJson(
      { error: "Valid class name is required." },
      { status: 400 }
    );
  }

  if (!canReadAwardRoll(authz, className)) {
    return privateJson(
      { error: "You are not assigned to this class Award Roll." },
      { status: 403 }
    );
  }

  const defaultSession = settings?.currentSession ?? "2026-27";
  const requestedSession = (searchParams.get("session") || "").trim();
  const currentSession = /^\d{4}-\d{2}$/.test(requestedSession)
    ? requestedSession
    : defaultSession;

  const validSessionExams = getExamOptionsForSession(currentSession, className);
  const examName =
    requestedExamRaw && validSessionExams.includes(requestedExamRaw)
      ? requestedExamRaw
      : validSessionExams[0] || requestedExamRaw || "U3";

  const [registeredStudents, manualStudents, existingRoll, distinctRollSessions, classSessionRolls] = await Promise.all([
    prisma.student.findMany({
      where: { status: "Active", currentClass: className },
      orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
      select: {
        id: true,
        referenceId: true,
        rollNumber: true,
        studentName: true,
        fatherName: true,
        subjects: true,
      },
    }),
    prisma.manualAwardStudent.findMany({
      where: { className, session: currentSession },
      orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
    }),
    prisma.awardRoll.findUnique({
      where: {
        className_examName_session: {
          className,
          examName,
          session: currentSession,
        },
      },
    }),
    prisma.awardRoll.findMany({
      distinct: ["session"],
      select: { session: true },
      orderBy: { session: "desc" },
      take: 10,
    }),
    prisma.awardRoll.findMany({
      where: { className, session: currentSession },
      select: { examName: true, isPublished: true, marksJson: true },
    }),
  ]);

  const sessionSet = new Set<string>([defaultSession, currentSession]);
  for (const r of distinctRollSessions) {
    if (/^\d{4}-\d{2}$/.test(r.session)) sessionSet.add(r.session);
  }
  // When Admissions are open, also include the upcoming session in the dropdown (without disturbing currentSession!)
  if (settings?.admissionsOpen) {
    const m = defaultSession.match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const nextY = Number.parseInt(m[1], 10) + 1;
      sessionSet.add(`${nextY}-${String((nextY + 1) % 100).padStart(2, "0")}`);
    }
  }
  const availableSessions = Array.from(sessionSet).sort((a, b) => b.localeCompare(a));

  const defaultSubjects = getSubjectsForClass(className);
  const examDefaults = getDefaultMarksForExam(examName);
  let subjects = defaultSubjects;
  let marks: Record<string, Record<string, string>> = {};
  let section = "A";
  let maxMarksPerSubject = examDefaults.maxMarks;
  let passMarksPerSubject = examDefaults.passMarks;
  let isPublished = false;
  let publishedAt: string | null = null;

  if (existingRoll) {
    try {
      marks = JSON.parse(existingRoll.marksJson) || {};
      section = existingRoll.section;
      maxMarksPerSubject = existingRoll.maxMarksPerSubject;
      passMarksPerSubject =
        existingRoll.passMarksPerSubject ??
        Math.ceil(existingRoll.maxMarksPerSubject * 0.33);
      isPublished = Boolean(existingRoll.isPublished);
      publishedAt = existingRoll.publishedAt
        ? existingRoll.publishedAt.toISOString()
        : null;
    } catch {
      // fallback to defaults
    }
    try {
      const parsedSubjects = JSON.parse(existingRoll.subjectsJson);
      if (Array.isArray(parsedSubjects) && parsedSubjects.length > 0) {
        subjects = sortSubjectsCanonically(parsedSubjects);
      }
    } catch {
      // fallback
    }
  }

  // Merge registered ID students + manual unregistered students sorted by Roll Number.
  // If a manually-entered student later registered an official ID Card with the same Roll No & Name,
  // carry their manual marks over onto their registered ID and hide the duplicate manual row!
  const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const mergedList: Array<{
    id: string;
    manualDbId?: string;
    isManual?: boolean;
    referenceId: string;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    subjects: string;
  }> = registeredStudents.map((s) => ({
    ...s,
    isManual: false,
  }));

  for (const m of manualStudents) {
    const manualKey = `manual_${m.id}`;
    const matchingRegistered = registeredStudents.find(
      (r) =>
        r.rollNumber === m.rollNumber &&
        (normName(r.studentName) === normName(m.studentName) ||
          normName(r.studentName).split(" ")[0] ===
            normName(m.studentName).split(" ")[0])
    );

    if (matchingRegistered) {
      if (
        marks[manualKey] &&
        (!marks[matchingRegistered.id] ||
          Object.keys(marks[matchingRegistered.id]).length === 0)
      ) {
        marks[matchingRegistered.id] = { ...marks[manualKey] };
      }
      continue;
    }

    mergedList.push({
      id: manualKey,
      manualDbId: m.id,
      isManual: true,
      referenceId: `MANUAL:${m.id}`,
      rollNumber: m.rollNumber,
      studentName: m.studentName,
      fatherName: m.fatherName,
      subjects: "",
    });
  }

  mergedList.sort((a, b) => {
    if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
    if (Boolean(a.isManual) !== Boolean(b.isManual)) {
      return a.isManual ? 1 : -1;
    }
    return a.studentName.localeCompare(b.studentName);
  });

  const savedExams = classSessionRolls.map((r) => {
    let hasMarks = false;
    try {
      const m = JSON.parse(r.marksJson) as Record<string, Record<string, string>>;
      hasMarks = Object.values(m || {}).some((row) =>
        Object.values(row || {}).some((v) => String(v || "").trim() !== "")
      );
    } catch {
      hasMarks = false;
    }
    return {
      examName: r.examName,
      isPublished: Boolean(r.isPublished),
      hasMarks,
    };
  });

  return privateJson({
    session: currentSession,
    availableSessions,
    className,
    examName,
    savedExams,
    section: classSection(className) || section,
    maxMarksPerSubject,
    passMarksPerSubject,
    subjects,
    availableSubjects: sortSubjectsCanonically(
      Array.from(new Set([...defaultSubjects, ...subjects]))
    ),
    students: mergedList,
    marks,
    isPublished,
    publishedAt,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const className =
      typeof body.className === "string" ? body.className.trim() : "";
    const examName =
      typeof body.examName === "string" && body.examName.trim()
        ? body.examName.trim().slice(0, 30)
        : "T1";
    const section = classSection(className) || (
      typeof body.section === "string" && body.section.trim()
        ? body.section.trim().slice(0, 10)
        : "A");
    const maxMarksPerSubject = Number(body.maxMarksPerSubject ?? 50);
    if (!Number.isInteger(maxMarksPerSubject) || maxMarksPerSubject < 1 || maxMarksPerSubject > 1000) {
      return privateJson({ error: "Select a valid maximum per subject." }, { status: 400 });
    }
    const rawPassMarks = Number(body.passMarksPerSubject);
    const passMarksPerSubject =
      !Number.isNaN(rawPassMarks) && rawPassMarks >= 1
        ? Math.min(maxMarksPerSubject, Math.floor(rawPassMarks))
        : Math.ceil(maxMarksPerSubject * 0.33);

    if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
      return privateJson(
        { error: "Valid class name is required." },
        { status: 400 }
      );
    }

    if (
      isBoardClass(className) &&
      (examName.toUpperCase() === "T2" || examName.toUpperCase() === "SA")
    ) {
      return privateJson(
        {
          error:
            "Class 10th, 11th & 12th are JKBOSE Board classes — Final Board Examination is conducted by JKBOSE. Use Pre-Board for school rehearsal or JKBOSE Board Results to publish board marks.",
        },
        { status: 400 }
      );
    }

    if (!canWriteAwardRoll(authz, className)) {
      return privateJson(
        { error: "You are not assigned to edit this class Award Roll." },
        { status: 403 }
      );
    }

    const rawSubjects: unknown[] = Array.isArray(body.subjects)
      ? body.subjects
      : getSubjectsForClass(className);
    const subjects = sortSubjectsCanonically(
      rawSubjects
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 60)
        .slice(0, 25)
    );

    if (subjects.length === 0) {
      return privateJson(
        { error: "At least one valid subject is required." },
        { status: 400 }
      );
    }

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true },
    });
    const bodySession = typeof body.session === "string" ? body.session.trim() : "";
    const currentSession = /^\d{4}-\d{2}$/.test(bodySession)
      ? bodySession
      : settings?.currentSession ?? "2026-27";

    const [activeClassStudents, manualClassStudents, existingRoll] =
      await Promise.all([
        prisma.student.findMany({
          where: { status: "Active", currentClass: className },
          select: { id: true },
        }),
        prisma.manualAwardStudent.findMany({
          where: { className, session: currentSession },
          select: { id: true },
        }),
        prisma.awardRoll.findUnique({
          where: {
            className_examName_session: {
              className,
              examName,
              session: currentSession,
            },
          },
        }),
      ]);

    const validStudentIds = new Set([
      ...activeClassStudents.map((s) => s.id),
      ...manualClassStudents.map((m) => `manual_${m.id}`),
    ]);

    let existingMarks: Record<string, Record<string, string>> = {};
    if (existingRoll) {
      try {
        existingMarks = JSON.parse(existingRoll.marksJson) || {};
      } catch {
        existingMarks = {};
      }
    }

    const isFormTeacherOrAdmin =
      authz.isAdmin || authz.teacher?.formTeacherClass === className;

    // A subject-only save is a patch. Rows omitted by the sender must survive.
    const sanitizedMarks: Record<string, Record<string, string>> = isFormTeacherOrAdmin ? {} : { ...existingMarks };
    if (body.marks && typeof body.marks === "object" && !Array.isArray(body.marks)) {
      for (const [stuId, subjObj] of Object.entries(
        body.marks as Record<string, unknown>
      )) {
        if (!validStudentIds.has(stuId)) continue;
        if (!subjObj || typeof subjObj !== "object" || Array.isArray(subjObj)) {
          continue;
        }
        const stuMarks: Record<string, string> = isFormTeacherOrAdmin
          ? {}
          : { ...(existingMarks[stuId] || {}) };

        for (const [subj, val] of Object.entries(
          subjObj as Record<string, unknown>
        )) {
          const cleanSubj = subj.slice(0, 60);
          if (typeof val !== "string" || val.length > 20) {
            return privateJson({ error: "Invalid mark for " + cleanSubj }, { status: 400 });
          }

          const normalizedMark = isAbsentMark(val) ? "AB" : val.trim();

          if (!isFormTeacherOrAdmin && !canEditSubject(authz, className, cleanSubj)) {
            // Preserve existing mark if unchanged; reject if subject teacher tried to alter another subject
            const prevVal = existingMarks[stuId]?.[cleanSubj] ?? "";
            const normalizedPrev = isAbsentMark(prevVal) ? "AB" : prevVal.trim();
            if (normalizedMark !== normalizedPrev) {
              return privateJson(
                {
                  error: `You are not assigned to edit marks for subject "${cleanSubj}".`,
                },
                { status: 403 }
              );
            }
            continue;
          }

          stuMarks[cleanSubj] = normalizedMark;
        }
        sanitizedMarks[stuId] = stuMarks;
      }
    }

    const publishAction =
      body.publishAction === "publish"
        ? "publish"
        : body.publishAction === "unpublish"
        ? "unpublish"
        : null;

    if (publishAction && !isFormTeacherOrAdmin) {
      return privateJson(
        {
          error:
            "Only the Class Form Teacher or School Admin can publish or unpublish results for this class.",
        },
        { status: 403 }
      );
    }

    if (!isFormTeacherOrAdmin && existingRoll) {
      if (existingRoll.isPublished) {
        return privateJson({ error: "Ask the form teacher to withdraw the result before editing." }, { status: 403 });
      }
      const allowedSubjects: string[] = JSON.parse(existingRoll.subjectsJson);
      for (const [id, row] of Object.entries(sanitizedMarks)) {
        for (const [subject, mark] of Object.entries(row)) {
          if (existingMarks[id]?.[subject] === mark) continue;
          if (!allowedSubjects.includes(subject) || !isValidAwardMark(mark, existingRoll.maxMarksPerSubject)) {
            return privateJson({ error: "Check the subject and maximum marks on the current sheet." }, { status: 400 });
          }
        }
      }
      const [saved] = await prisma.awardRoll.updateManyAndReturn({
        where: { id: existingRoll.id, updatedAt: existingRoll.updatedAt, isPublished: false },
        data: { marksJson: JSON.stringify(sanitizedMarks) },
      });
      if (!saved) return privateJson({ error: "The sheet changed. Refresh before saving." }, { status: 409 });
      invalidateAdminOverview();
      return privateJson({ success: true, awardRoll: saved });
    }

    // Allow withdrawal without overwriting even a historically invalid mark.
    if (publishAction === "unpublish" && existingRoll) {
      const awardRoll = await prisma.awardRoll.update({
        where: { id: existingRoll.id }, data: { isPublished: false, publishedAt: null },
      });
      invalidateAdminOverview();
      return privateJson({ success: true, awardRoll });
    }
    for (const row of Object.values(sanitizedMarks)) {
      for (const [subject, value] of Object.entries(row)) {
        if (!isValidAwardMark(value, maxMarksPerSubject)) {
          return privateJson({ error: "Enter 0–" + maxMarksPerSubject + " or AB for " + subject + "." }, { status: 400 });
        }
      }
    }

    const nextIsPublished =
      publishAction === "publish"
        ? true
        : publishAction === "unpublish"
        ? false
        : existingRoll?.isPublished ?? false;

    const nextPublishedAt =
      publishAction === "publish"
        ? new Date()
        : publishAction === "unpublish"
        ? null
        : existingRoll?.publishedAt ?? null;

    const key = { className, examName, session: currentSession };
    const fields = {
      section, maxMarksPerSubject, passMarksPerSubject,
      subjectsJson: JSON.stringify(subjects),
      marksJson: JSON.stringify(sanitizedMarks),
      isPublished: nextIsPublished, publishedAt: nextPublishedAt,
    };
    const save = (db: Pick<typeof prisma, "awardRoll">) => {
      // A new subject draft must not overwrite a concurrently created sheet.
      if (!isFormTeacherOrAdmin) return db.awardRoll.create({ data: { ...key, ...fields } });
      return db.awardRoll.upsert({
        where: { className_examName_session: key },
        update: fields,
        create: { ...key, ...fields },
      });
    };

    // The first release fixes teaching credit even after a correction or republication.
    const saved = publishAction === "publish" ? await prisma.$transaction(async tx => {
      const state = await readSeason(tx, currentSession, "edit");
      const result = await save(tx);
      const first = (state.firstPublished ??= {});
      if (!first[result.id]) {
        first[result.id] = (existingRoll?.publishedAt ?? new Date()).toISOString();
        await writeSeason(tx, currentSession, state);
      }
      return result;
    }) : await save(prisma);

    if (publishAction === "publish" && !existingRoll?.isPublished) {
      createNotificationAndDispatchPush({
        title: `🏆 ${examName} Result Published — Class ${className}!`,
        message: `Your Class ${className} ${examName} Examination Marks Card has been published. Tap here to view and download your official Report Card!`,
        category: "Class",
        targetType: "CLASS",
        targetValue: className,
        senderName: authz.teacher?.fullName
          ? `${authz.teacher.fullName} (Form Teacher)`
          : "EMPHSS Examination Cell",
        linkUrl: "/results",
      }).catch(() => {});
    }

    invalidateAdminOverview();
    return privateJson({ success: true, awardRoll: saved });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return privateJson({ error: "The sheet changed. Refresh before saving." }, { status: 409 });
    }
    console.error("Save award roll error:", error);
    return privateJson(
      { error: "Unable to save Award Roll draft." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const className =
      typeof body.className === "string" ? body.className.trim() : "";
    const manualDbId =
      typeof body.manualDbId === "string" ? body.manualDbId.trim() : "";
    const rollNumber = Number.parseInt(String(body.rollNumber ?? ""), 10);
    const studentName =
      typeof body.studentName === "string"
        ? body.studentName.trim().replace(/\s+/g, " ").toUpperCase()
        : "";
    const fatherName =
      typeof body.fatherName === "string"
        ? body.fatherName.trim().replace(/\s+/g, " ").toUpperCase()
        : "";

    if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
      return privateJson({ error: "Valid class name is required." }, { status: 400 });
    }
    if (!canWriteAwardRoll(authz, className)) {
      return privateJson(
        { error: "You are not assigned to edit this class Award Roll." },
        { status: 403 }
      );
    }
    if (Number.isNaN(rollNumber) || rollNumber < 1 || rollNumber > 500) {
      return privateJson(
        { error: "Please enter a valid Roll Number (1 to 500)." },
        { status: 400 }
      );
    }
    if (studentName.length < 2 || studentName.length > 100) {
      return privateJson(
        { error: "Please enter Student's Full Name." },
        { status: 400 }
      );
    }
    if (fatherName.length < 2 || fatherName.length > 100) {
      return privateJson(
        { error: "Please enter Father's Name." },
        { status: 400 }
      );
    }

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true },
    });
    const bodySession = typeof body.session === "string" ? body.session.trim() : "";
    const currentSession = /^\d{4}-\d{2}$/.test(bodySession)
      ? bodySession
      : settings?.currentSession ?? "2026-27";
    const createdBy = authz.teacher?.fullName || "School Administration";

    const record = manualDbId
      ? await prisma.manualAwardStudent.update({
          where: { id: manualDbId, className, session: currentSession },
          data: { rollNumber, studentName, fatherName },
        })
      : await prisma.manualAwardStudent.create({
          data: {
            className,
            session: currentSession,
            rollNumber,
            studentName,
            fatherName,
            createdBy,
          },
        });

    return privateJson({
      success: true,
      student: {
        id: `manual_${record.id}`,
        manualDbId: record.id,
        isManual: true,
        referenceId: `MANUAL:${record.id}`,
        rollNumber: record.rollNumber,
        studentName: record.studentName,
        fatherName: record.fatherName,
        subjects: "",
      },
    });
  } catch (error) {
    console.error("Add manual award student error:", error);
    return privateJson(
      { error: "Unable to save manual student entry." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const manualDbId = (searchParams.get("manualDbId") || "").trim();
    if (!manualDbId) {
      return privateJson({ error: "Missing manual student ID." }, { status: 400 });
    }

    const existing = await prisma.manualAwardStudent.findUnique({
      where: { id: manualDbId },
    });
    if (!existing) {
      return privateJson({ error: "Manual student entry not found." }, { status: 404 });
    }
    if (!canWriteAwardRoll(authz, existing.className)) {
      return privateJson(
        { error: "You are not assigned to this class." },
        { status: 403 }
      );
    }

    await prisma.manualAwardStudent.delete({
      where: { id: manualDbId },
    });

    return privateJson({ success: true });
  } catch (error) {
    console.error("Delete manual award student error:", error);
    return privateJson(
      { error: "Unable to remove manual student entry." },
      { status: 500 }
    );
  }
}
