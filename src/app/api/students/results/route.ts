import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import {
  getSubjectsForClass,
  sortSubjectsCanonically,
} from "@/lib/constants";
import { privateJson } from "@/lib/http";
import { LOCAL_DEMO_EXAMS, LOCAL_DEMO_STUDENT } from "@/lib/local-demo";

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
};

const EXAM_SORT_ORDER = ["U1", "U2", "T1", "U3", "T2"];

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
  const queryRefId = (searchParams.get("referenceId") || "").trim().toUpperCase();

  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  const isStaffViewer = Boolean(
    staffSession && (staffSession.role === "admin" || staffSession.role === "teacher")
  );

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

  const [student, settings] = await Promise.all([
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

  if (!student) {
    return privateJson({ student: null, exams: [], isStaffViewer });
  }

  const currentSession = settings?.currentSession ?? student.academicYear ?? "2026-27";

  const awardRolls = await prisma.awardRoll.findMany({
    where: {
      className: student.currentClass,
      session: currentSession,
      // IMPORTANT: Students can ONLY receive published exams! Teachers/Admin can preview drafts too.
      ...(isStaffViewer ? {} : { isPublished: true }),
    },
  });

  const defaultSubjects = getSubjectsForClass(student.currentClass);
  const exams: ExamReportCard[] = [];

  const sortedRolls = [...awardRolls].sort((a, b) => {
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

    const stuMarks = marksMap[student.id] || {};
    const maxPerSub = roll.maxMarksPerSubject || 50;
    const passMark =
      roll.passMarksPerSubject ?? Math.ceil(maxPerSub * 0.33);

    // Filter subjects strictly to the ones this student selected (when available)
    const studentSelectedList = (student.subjects || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    let effectiveSubjects = rollSubjects;
    if (studentSelectedList.length > 0) {
      const selectedSet = new Set(studentSelectedList);
      const matched = rollSubjects.filter((sub) =>
        selectedSet.has(sub.trim().toLowerCase())
      );
      if (matched.length > 0) {
        effectiveSubjects = matched;
      }
    }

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
          totalObtained += num;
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

  return privateJson({
    student: {
      ...student,
      photoData: student.status === "Pending" ? null : student.photoData,
    },
    session: currentSession,
    defaultSubjects,
    isStaffViewer,
    exams,
  });
}
