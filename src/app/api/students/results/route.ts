import { isValidAwardMark } from "@/lib/weekly-tests";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import {
  getExamOptionsForSession,
  getSubjectsForClass,
  sortSubjectsCanonically,
} from "@/lib/constants";
import { privateJson } from "@/lib/http";
import { LOCAL_DEMO_EXAMS, LOCAL_DEMO_STUDENT } from "@/lib/local-demo";
import {
  canReadAwardRoll,
  getAuthorizedTeacher,
} from "@/lib/teacher-authz";
import { computeStudentAttendanceSummary } from "@/lib/attendance";

export interface SubjectMarkItem {
  subject: string;
  rawMark: string; // e.g. "45", "AB", or ""
  numericMark: number | null;
  maxMarks: number;
  passed: boolean | null;
  grade: string;
}

export interface ExamReportCard {
  examName: string;
  examFullLabel: string;
  session: string;
  isPublished: boolean;
  publishedAt: string | null;
  maxMarksPerSubject: number;
  passMarksPerSubject: number;
  subjects: SubjectMarkItem[];
  enteredCount: number;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  resultStatus: "PASSED" | "NEEDS IMPROVEMENT" | "IN PROGRESS";
  updatedAt: string;
}

const EXAM_FULL_LABELS: Record<string, string> = {
  U1: "Unit Test 1 (U1)",
  U2: "Unit Test 2 (U2)",
  T1: "Term 1 Examination (T1)",
  U3: "Unit Test 3 (U3)",
  T2: "Final / Term 2 Examination (T2)",
  F1: "Formative Assessment 1 (F1)",
  F2: "Formative Assessment 2 (F2)",
  F3: "Formative Assessment 3 (F3)",
  F4: "Formative Assessment 4 (F4)",
  F5: "Formative Assessment 5 (F5)",
  F6: "Formative Assessment 6 (F6)",
  "Pre-Board": "Pre-Board Examination (10th–12th)",
  SA: "Summative Assessment (SA)",
};

const EXAM_SORT_ORDER = [
  "U1",
  "U2",
  "T1",
  "U3",
  "T2",
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "Pre-Board",
  "SA",
];

function computeGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 33) return "D";
  return "E";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawRefParam = (searchParams.get("referenceId") || "").trim();
  const isManualRef = /^manual:/i.test(rawRefParam);
  const manualDbId = isManualRef ? rawRefParam.slice(7).trim() : "";
  const queryRefId = isManualRef ? rawRefParam : rawRefParam.toUpperCase();

  const [staffSession, stuSession] = await Promise.all([
    searchParams.get("scope") === "student" || !queryRefId ? null : getSession(),
    getStudentSession(),
  ]);

  const isStaffViewer = Boolean(
    staffSession && (staffSession.role === "admin" || staffSession.role === "teacher")
  );

  if (
    process.env.NODE_ENV !== "production" &&
    manualDbId.toUpperCase() === "LOCAL-DEMO"
  ) {
    return privateJson({
      student: {
        id: "manual_local_demo",
        referenceId: "",
        isManualEntry: true,
        rollNumber: 14,
        studentName: "MOHD ARSLAN",
        fatherName: "ABDUL RASHID",
        motherName: "",
        gender: "",
        dateOfBirth: "",
        currentClass: "8th",
        academicYear: "2026-27",
        subjects: "",
        photoData: null,
        status: "Manual",
      },
      session: "2026-27",
      defaultSubjects: getSubjectsForClass("8th"),
      isStaffViewer: true,
      exams: LOCAL_DEMO_EXAMS,
    });
  }

  if (
    process.env.NODE_ENV !== "production" &&
    (queryRefId === "EMPHSS-DEMO" ||
      stuSession?.referenceId === "EMPHSS-DEMO" ||
      stuSession?.studentId === LOCAL_DEMO_STUDENT.id)
  ) {
    return privateJson({
      student: LOCAL_DEMO_STUDENT,
      session: "2026-27",
      defaultSubjects: getSubjectsForClass(LOCAL_DEMO_STUDENT.currentClass),
      isStaffViewer,
      exams: LOCAL_DEMO_EXAMS,
    });
  }

  let student: {
    id: string;
    referenceId: string;
    isManualEntry?: boolean;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    motherName: string;
    gender: string;
    dateOfBirth: string;
    currentClass: string;
    academicYear: string;
    subjects: string;
    photoData: string | null;
    status: string;
  } | null = null;
  let activeYear = "";
  let currentSession = "2026-27";

  if (isManualRef) {
    // Manual unregistered Award Roll students have NO public Student ID — strictly accessible to Teachers & Admin!
    if (!isStaffViewer || !manualDbId) {
      return privateJson({ student: null, exams: [], isStaffViewer });
    }
    const [manualRow, settings] = await Promise.all([
      prisma.manualAwardStudent.findUnique({
        where: { id: manualDbId },
      }),
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true },
      }),
    ]);
    if (!manualRow) {
      return privateJson({ student: null, exams: [], isStaffViewer });
    }
    currentSession = settings?.currentSession ?? manualRow.session ?? "2026-27";
    student = {
      id: `manual_${manualRow.id}`,
      referenceId: "",
      isManualEntry: true,
      rollNumber: manualRow.rollNumber,
      studentName: manualRow.studentName,
      fatherName: manualRow.fatherName,
      motherName: "",
      gender: "",
      dateOfBirth: "",
      currentClass: manualRow.className,
      academicYear: manualRow.session || currentSession,
      subjects: "",
      photoData: null,
      status: "Manual",
    };
  } else {
    let targetStudentId = "";

    if (queryRefId) {
      if (isStaffViewer) {
        const found = await prisma.student.findUnique({
          where: { referenceId: queryRefId },
          select: { id: true },
        });
        if (found) targetStudentId = found.id;
      } else if (stuSession && stuSession.referenceId.toUpperCase() === queryRefId) {
        targetStudentId = stuSession.studentId;
      }
    } else if (stuSession) {
      targetStudentId = stuSession.studentId;
    }

    if (!targetStudentId) {
      return privateJson({ student: null, exams: [], isStaffViewer });
    }

    const [foundStu, settings] = await Promise.all([
      prisma.student.findUnique({
        where: { id: targetStudentId },
        select: {
          id: true,
          referenceId: true,
          rollNumber: true,
          studentName: true,
          fatherName: true,
          motherName: true,
          gender: true,
          dateOfBirth: true,
          currentClass: true,
          academicYear: true,
          subjects: true,
          photoData: true,
          status: true,
        },
      }),
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true },
      }),
    ]);

    if (!foundStu) {
      return privateJson({ student: null, exams: [], isStaffViewer });
    }
    student = foundStu;
    const defaultSess = settings?.currentSession ?? foundStu.academicYear ?? "2026-27";
    activeYear=defaultSess;
    const reqSess = (searchParams.get("session") || "").trim();
    currentSession = /^\d{4}-\d{2}$/.test(reqSess) ? reqSess : defaultSess;
  }

  // Enforce strict class-level authorization for teacher viewers:
  // Regular teachers can ONLY view students in their assigned classes;
  // Only academic monitors and admins have school-wide results access.
  if (staffSession && staffSession.role === "teacher") {
    const authz = await getAuthorizedTeacher(staffSession);
    if (!authz || !canReadAwardRoll(authz, student.currentClass)) {
      return privateJson(
        { error: "You can only view progress for students in your assigned class." },
        { status: 403 }
      );
    }
  }

  // Also check if this registered student previously had marks entered manually under the same Roll No & Name
  const matchingManualIds: string[] = [];
  if (!student.isManualEntry) {
    const manualPeers = await prisma.manualAwardStudent.findMany({
      where: {
        className: student.currentClass,
        session: currentSession,
        rollNumber: student.rollNumber,
      },
    });
    const stuFirst = student.studentName.trim().toLowerCase().split(/\s+/)[0] || "";
    for (const mp of manualPeers) {
      const mpFirst = mp.studentName.trim().toLowerCase().split(/\s+/)[0] || "";
      if (stuFirst && stuFirst === mpFirst) {
        matchingManualIds.push(`manual_${mp.id}`);
      }
    }
  }

  const [awardRolls, distinctSessions, publishedBoardEntries] = await Promise.all([
    prisma.awardRoll.findMany({
      where: {
        session: currentSession,
        // Match current class OR any past class where this student has marks (so promoted & Passed Out alumni keep their Marks Cards!)
        OR: [
          { className: student.currentClass },
          ...(!student.isManualEntry
            ? [{ marksJson: { contains: student.id } }]
            : []),
        ],
        // IMPORTANT: Students can ONLY receive published exams! Teachers/Admin can preview drafts too.
        ...(isStaffViewer ? {} : { isPublished: true }),
      },
    }),
    prisma.awardRoll.findMany({
      where: {
        ...(isStaffViewer ? {} : { isPublished: true }),
      },
      distinct: ["session"],
      select: { session: true },
      orderBy: { session: "desc" },

    }),
    !student.isManualEntry
      ? prisma.boardResultEntry.findMany({
          where: {
            studentId: student.id,
            batch: { isPublished: true },
          },
          include: {
            batch: {
              select: {
                session: true,
                boardClass: true,
                publishedAt: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const stuSessionSet = new Set<string>([currentSession]);
  if (activeYear) stuSessionSet.add(activeYear);
  if (student.academicYear && /^\d{4}-\d{2}$/.test(student.academicYear)) {
    stuSessionSet.add(student.academicYear);
  }
  for (const r of distinctSessions) {
    if (/^\d{4}-\d{2}$/.test(r.session)) stuSessionSet.add(r.session);
  }
  const availableSessions = Array.from(stuSessionSet).sort((a, b) =>
    b.localeCompare(a)
  );

  const resultOwner=student.id;
  const historicalRoll=awardRolls.find(row=>{
    try{return Object.hasOwn(JSON.parse(row.marksJson),resultOwner)}catch{return false}
  });
  if(historicalRoll) student={...student,currentClass:historicalRoll.className,academicYear:currentSession};
  const defaultSubjects = getSubjectsForClass(student.currentClass);
  const exams: ExamReportCard[] = [];

  const allowedExamCodes = new Set(
    getExamOptionsForSession(currentSession, student.currentClass)
  );
  const sortedRolls = [...awardRolls]
    .filter((r) => allowedExamCodes.has(r.examName))
    .sort((a, b) => {
      const ia = EXAM_SORT_ORDER.indexOf(a.examName);
      const ib = EXAM_SORT_ORDER.indexOf(b.examName);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  for (const roll of sortedRolls) {
    let rollSubjects = defaultSubjects;
    let marksMap: Record<string, Record<string, string>> = {};
    try {
      marksMap = JSON.parse(roll.marksJson) || {};
    } catch {
      marksMap = {};
    }
    try {
      const parsedSub = JSON.parse(roll.subjectsJson);
      if (Array.isArray(parsedSub) && parsedSub.length > 0) {
        rollSubjects = sortSubjectsCanonically(parsedSub);
      }
    } catch {
      // ignore JSON errors
    }

    let stuMarks = marksMap[student.id] || {};
    if (Object.keys(stuMarks).length === 0 && matchingManualIds.length > 0) {
      for (const mKey of matchingManualIds) {
        if (marksMap[mKey] && Object.keys(marksMap[mKey]).length > 0) {
          stuMarks = marksMap[mKey];
          break;
        }
      }
    }
    const maxPerSub = roll.maxMarksPerSubject || 50;
    // Never turn an invalid legacy mark into a percentage or a partial result.
    if (rollSubjects.some(sub => !isValidAwardMark(stuMarks[sub] ?? "", maxPerSub))) continue;
    const passMark =
      roll.passMarksPerSubject ?? Math.ceil(maxPerSub * 0.33);

    // STRICT RULE (All Classes): Only include subjects where marks (or AB) were actually entered in the Award Roll!
    // Never show blank / ungraded subjects on any student's Marks Card.
    const enteredSubjects = rollSubjects.filter((sub) => {
      const val = (stuMarks[sub] ?? "").trim();
      return val !== "" && val !== "-" && val !== "—";
    });

    const effectiveSubjects = enteredSubjects;

    let enteredCount = 0;
    let totalObtained = 0;
    let totalMax = 0;
    let anyFailed = false;

    const subjectItems: SubjectMarkItem[] = effectiveSubjects.map((sub) => {
      const raw = (stuMarks[sub] ?? "").trim().toUpperCase();
      if (raw === "AB" || raw === "A") {
        enteredCount += 1;
        totalMax += maxPerSub;
        anyFailed = true;
        return {
          subject: sub,
          rawMark: "AB",
          numericMark: 0,
          maxMarks: maxPerSub,
          passed: false,
          grade: "AB",
        };
      }
      if (raw !== "") {
        const num = Number(raw);
        if (!Number.isNaN(num)) {
          enteredCount += 1;
          totalObtained = Math.round((totalObtained + num) * 100) / 100;
          totalMax += maxPerSub;
          const passed = num >= passMark;
          if (!passed) anyFailed = true;
          const subPct = maxPerSub > 0 ? (num / maxPerSub) * 100 : 0;
          return {
            subject: sub,
            rawMark: String(num),
            numericMark: num,
            maxMarks: maxPerSub,
            passed,
            grade: computeGrade(subPct),
          };
        }
      }
      return {
        subject: sub,
        rawMark: "—",
        numericMark: null,
        maxMarks: maxPerSub,
        passed: null,
        grade: "—",
      };
    });

    const percentage =
      totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const overallGrade = enteredCount > 0 ? computeGrade(percentage) : "—";
    const resultStatus: ExamReportCard["resultStatus"] =
      enteredCount === 0
        ? "IN PROGRESS"
        : anyFailed
        ? "NEEDS IMPROVEMENT"
        : "PASSED";

    exams.push({
      examName: roll.examName,
      examFullLabel: EXAM_FULL_LABELS[roll.examName] || `Examination (${roll.examName})`,
      session: roll.session,
      isPublished: Boolean(roll.isPublished),
      publishedAt: roll.publishedAt ? roll.publishedAt.toISOString() : null,
      maxMarksPerSubject: maxPerSub,
      passMarksPerSubject: passMark,
      subjects: subjectItems,
      enteredCount,
      totalObtained,
      totalMax,
      percentage,
      overallGrade,
      resultStatus,
      updatedAt: roll.updatedAt.toISOString(),
    });
  }

  let attendanceSummary = null;
  if (!student.isManualEntry && student.id) {
    const [attRows, holRows] = await Promise.all([
      prisma.studentAttendance.findMany({
        where: { studentId: student.id, session: currentSession },
        select: { date: true, status: true },
      }),
      prisma.schoolHoliday.findMany({
        where: { session: currentSession },
        select: { date: true },
      }),
    ]);
    if (attRows.length > 0) {
      attendanceSummary = computeStudentAttendanceSummary(attRows, {
        holidaysSet: new Set(holRows.map((h) => h.date)),
      });
    }
  }

  return privateJson({
    student: {
      ...student,
      photoData: student.status === "Pending" ? null : student.photoData,
    },
    session: currentSession,
    availableSessions,
    defaultSubjects,
    isStaffViewer,
    exams,
    attendanceSummary,
    boardResults: publishedBoardEntries.map((b) => ({
      session: b.batch.session,
      boardClass: b.batch.boardClass,
      stream: b.stream,
      jkboseRollNo: b.jkboseRollNo,
      marksObtained: b.marksObtained,
      maxMarks: b.maxMarks,
      percentage: b.percentage,
      division: b.division,
      resultStatus: b.resultStatus,
      jkboseMeritPosition: b.jkboseMeritPosition,
      publishedAt: b.batch.publishedAt?.toISOString() ?? null,
    })),
  });
}
