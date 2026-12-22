import { prisma } from "@/lib/prisma";
import { getSubjectsForClass, sortSubjectsCanonically } from "@/lib/constants";
import { privateJson } from "@/lib/http";
import {
  getCurrentAcademicSession,
  getExamOptionsForSession,
} from "@/lib/constants";

export const HALL_OF_FAME_CLASSES = [
  "1st",
  "2nd (Section A)",
  "2nd (Section B)",
  "3rd (Section A)",
  "3rd (Section B)",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
  "10th",
  "11th (Arts)",
  "11th (Medical)",
  "11th (Non-Medical)",
  "11th (Combined)",
  "12th (Arts)",
  "12th (Medical)",
  "12th (Non-Medical)",
  "12th (Combined)",
] as const;

export interface TopperEntry {
  rank: 1 | 2 | 3;
  studentId: string;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
  photoData: string | null;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
}

export interface ClassToppersGroup {
  className: string;
  examName: string;
  maxMarksPerSubject: number;
  totalMax: number;
  qualifiedStudentsCount: number;
  toppers: TopperEntry[];
}

const EXAM_FULL_LABELS: Record<string, string> = {
  U3: "Unit Test 3 (U3)",
  T2: "Final / Term 2 Examination (T2)",
};

const EXAM_PRIORITY_ORDER = ["U3", "T2"];

function computeGrade(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 33) return "D";
  return "E";
}

/**
 * Ranks a list of qualified students into 1st, 2nd, and 3rd Positions using
 * competition ranking (ties share the same rank, e.g., two students at 97.50% both get 1st).
 */
function assignTopThreePositions(
  candidates: Omit<TopperEntry, "rank">[]
): TopperEntry[] {
  const sorted = [...candidates].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    if (b.totalObtained !== a.totalObtained)
      return b.totalObtained - a.totalObtained;
    return a.studentName.localeCompare(b.studentName);
  });

  const result: TopperEntry[] = [];
  let currentRank = 0;
  let lastPct: number | null = null;

  for (const stu of sorted) {
    if (lastPct === null || Math.abs(stu.percentage - lastPct) > 0.001) {
      currentRank += 1;
      lastPct = stu.percentage;
    }
    if (currentRank > 3) break;
    result.push({
      ...stu,
      rank: currentRank as 1 | 2 | 3,
    });
  }

  return result;
}

// High-performance in-memory cache: prevents repeated expensive DB scans & recalculations
let memoryCache: {
  key: string;
  timestamp: number;
  data: Record<string, unknown>;
} | null = null;
const CACHE_TTL_MS = 60_000; // 60 seconds

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedExam = (searchParams.get("examName") || "").trim().toUpperCase();
  const requestedSession = (searchParams.get("session") || "").trim();
  const cacheKey = `${requestedSession || "AUTO"}::${requestedExam || "DEFAULT"}`;

  const now = Date.now();
  if (memoryCache && memoryCache.key === cacheKey && now - memoryCache.timestamp < CACHE_TTL_MS) {
    return new Response(JSON.stringify(memoryCache.data), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  }

  const [settings, distinctPublishedSessions] = await Promise.all([
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true },
    }),
    prisma.awardRoll.findMany({
      where: {
        isPublished: true,
        className: { in: [...HALL_OF_FAME_CLASSES] },
      },
      distinct: ["session"],
      select: { session: true },
      orderBy: { session: "desc" },
      take: 10,
    }),
  ]);
  const activeSchoolSession =
    settings?.currentSession ?? getCurrentAcademicSession();
  const availableSessions = distinctPublishedSessions
    .map((r) => r.session)
    .filter((s) => /^\d{4}-\d{2}$/.test(s))
    .sort((a, b) => b.localeCompare(a));

  // Smart Hall of Fame Rule: NEVER wipe previous year's toppers when a new session opens!
  // Default to the latest session that ACTUALLY has published results.
  const currentSession =
    requestedSession && /^\d{4}-\d{2}$/.test(requestedSession)
      ? requestedSession
      : availableSessions[0] || activeSchoolSession;

  if (!availableSessions.includes(currentSession)) {
    availableSessions.unshift(currentSession);
  }

  // Fetch all published award rolls for Classes 1st to 10th in current session
  const allPublishedRolls = await prisma.awardRoll.findMany({
    where: {
      session: currentSession,
      isPublished: true,
      className: { in: [...HALL_OF_FAME_CLASSES] },
    },
  });

  // Determine available published exams across 1st-10th
  const publishedExamSet = new Set(allPublishedRolls.map((r) => r.examName));
  const publishedExams = EXAM_PRIORITY_ORDER.filter((ex) =>
    publishedExamSet.has(ex)
  );

  // Pick requestedExam if valid for the active session (U3/T2 in 2026-27; all 5 U1/U2/T1/U3/T2 from 1 Feb 2027 onwards)
  const allowedSessionExams = getExamOptionsForSession(currentSession);
  const activeExam =
    requestedExam && allowedSessionExams.includes(requestedExam)
      ? requestedExam
      : publishedExams[0] || allowedSessionExams[0] || "U3";

  const rollsForExam = allPublishedRolls.filter(
    (r) => r.examName === activeExam
  );

  // For U3 Examination (Classes 4th to 10th): Do NOT unlock Hall of Fame until ALL 7 classes (4th–10th) have published their U3 results!
  const REQUIRED_U3_CLASSES = ["4th", "5th", "6th", "7th", "8th", "9th", "10th"];
  const publishedClassSet = new Set(rollsForExam.map((r) => r.className));
  const isU3Incomplete =
    activeExam === "U3" &&
    REQUIRED_U3_CLASSES.some((cls) => !publishedClassSet.has(cls));

  if (rollsForExam.length === 0 || isU3Incomplete) {
    return privateJson({
      session: currentSession,
      availableSessions,
      examName: activeExam,
      examFullLabel:
        EXAM_FULL_LABELS[activeExam] || `Examination (${activeExam})`,
      publishedExams,
      overallSchoolToppers: [],
      classGroups: [],
      totalPublishedClasses: 0,
    });
  }

  // Collect ONLY the candidate student IDs that actually have marks in the published rolls
  const candidateIdSet = new Set<string>();
  const manualIdSet = new Set<string>();
  for (const roll of rollsForExam) {
    try {
      const marksMap = JSON.parse(roll.marksJson) || {};
      for (const stuId of Object.keys(marksMap)) {
        if (stuId.startsWith("manual_")) {
          manualIdSet.add(stuId.slice("manual_".length));
        } else {
          candidateIdSet.add(stuId);
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }

  // First fetch lightweight student metadata WITHOUT base64 photoData for fast math & ranking
  const [activeStudents, manualStudents] = await Promise.all([
    candidateIdSet.size > 0
      ? prisma.student.findMany({
          where: {
            id: { in: [...candidateIdSet] },
            status: "Active",
          },
          select: {
            id: true,
            referenceId: true,
            rollNumber: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
          },
        })
      : Promise.resolve([]),
    manualIdSet.size > 0
      ? prisma.manualAwardStudent.findMany({
          where: {
            id: { in: [...manualIdSet] },
            session: currentSession,
          },
        })
      : Promise.resolve([]),
  ]);

  const studentsByClass = new Map<string, typeof activeStudents>();
  for (const stu of activeStudents) {
    const arr = studentsByClass.get(stu.currentClass) || [];
    arr.push(stu);
    studentsByClass.set(stu.currentClass, arr);
  }
  for (const m of manualStudents) {
    const arr = studentsByClass.get(m.className) || [];
    arr.push({
      id: `manual_${m.id}`,
      referenceId: "",
      rollNumber: m.rollNumber,
      studentName: m.studentName,
      fatherName: m.fatherName,
      currentClass: m.className,
    });
    studentsByClass.set(m.className, arr);
  }

  const allSchoolQualifiedCandidates: Omit<TopperEntry, "rank">[] = [];
  const classGroups: ClassToppersGroup[] = [];

  for (const clsName of HALL_OF_FAME_CLASSES) {
    const roll = rollsForExam.find((r) => r.className === clsName);
    if (!roll) continue;

    let subjects = getSubjectsForClass(clsName);
    let marksMap: Record<string, Record<string, string>> = {};
    try {
      marksMap = JSON.parse(roll.marksJson) || {};
    } catch {
      marksMap = {};
    }
    try {
      const parsedSub = JSON.parse(roll.subjectsJson);
      if (Array.isArray(parsedSub) && parsedSub.length > 0) {
        subjects = sortSubjectsCanonically(parsedSub);
      }
    } catch {
      // fallback to default subjects
    }

    const maxPerSub = roll.maxMarksPerSubject || 50;
    const passThreshold = Math.ceil(maxPerSub * 0.33);
    const totalMax = subjects.length * maxPerSub;
    const clsStudents = studentsByClass.get(clsName) || [];

    const clsCandidates: Omit<TopperEntry, "rank">[] = [];

    for (const stu of clsStudents) {
      const stuMarks = marksMap[stu.id] || {};
      let sum = 0;
      let allEnteredAndPassed = subjects.length > 0;

      for (const sub of subjects) {
        const subKey =
          Object.keys(stuMarks).find(
            (k) => k.trim().toLowerCase() === sub.trim().toLowerCase()
          ) ?? sub;
        const raw = String(stuMarks[subKey] ?? "").trim().toUpperCase();
        if (!raw || raw === "AB" || raw === "A") {
          allEnteredAndPassed = false;
          break;
        }
        const num = Number(raw);
        if (Number.isNaN(num) || num < passThreshold || num > maxPerSub) {
          allEnteredAndPassed = false;
          break;
        }
        sum += num;
      }

      if (allEnteredAndPassed && totalMax > 0) {
        const pct = Number(((sum / totalMax) * 100).toFixed(2));
        const entry: Omit<TopperEntry, "rank"> = {
          studentId: stu.id,
          referenceId: stu.referenceId,
          rollNumber: stu.rollNumber,
          studentName: stu.studentName,
          fatherName: stu.fatherName,
          currentClass: stu.currentClass,
          photoData: null,
          totalObtained: sum,
          totalMax,
          percentage: pct,
          grade: computeGrade(pct),
        };
        clsCandidates.push(entry);
        allSchoolQualifiedCandidates.push(entry);
      }
    }

    const classToppers = assignTopThreePositions(clsCandidates);
    classGroups.push({
      className: clsName,
      examName: activeExam,
      maxMarksPerSubject: maxPerSub,
      totalMax,
      qualifiedStudentsCount: clsCandidates.length,
      toppers: classToppers,
    });
  }

  const overallSchoolToppers = assignTopThreePositions(
    allSchoolQualifiedCandidates
  );

  // Fetch photoData ONLY for the winning Top 3 students (at most ~30 students instead of the entire school)
  const winningIds = new Set<string>();
  for (const t of overallSchoolToppers) winningIds.add(t.studentId);
  for (const g of classGroups) {
    for (const t of g.toppers) winningIds.add(t.studentId);
  }

  if (winningIds.size > 0) {
    const photos = await prisma.student.findMany({
      where: { id: { in: [...winningIds] } },
      select: { id: true, photoData: true },
    });
    const photoMap = new Map(photos.map((p) => [p.id, p.photoData]));
    for (const t of overallSchoolToppers) {
      t.photoData = photoMap.get(t.studentId) ?? null;
    }
    for (const g of classGroups) {
      for (const t of g.toppers) {
        t.photoData = photoMap.get(t.studentId) ?? null;
      }
    }
  }

  const responsePayload = {
    session: currentSession,
    availableSessions,
    examName: activeExam,
    examFullLabel:
      EXAM_FULL_LABELS[activeExam] || `Examination (${activeExam})`,
    publishedExams,
    overallSchoolToppers,
    classGroups,
    totalPublishedClasses: classGroups.length,
  };

  memoryCache = {
    key: cacheKey,
    timestamp: Date.now(),
    data: responsePayload,
  };

  return new Response(JSON.stringify(responsePayload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
