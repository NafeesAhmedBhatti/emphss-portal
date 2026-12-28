import { publicPortrait } from "@/lib/r2-storage";
import { prisma } from "@/lib/prisma";
import {
  getCurrentAcademicSession,
  getSubjectsForClass,
  sortSubjectsCanonically,
} from "@/lib/constants";
import { privateJson } from "@/lib/http";
import {
  assignAnnualTopThree,
  computeClassAnnualCombinedCandidates,
} from "@/lib/jkbose-grading";

// Nursery to Class 9th (School Internal Annual Combined Result).
// Board Classes (10th, 11th & 12th) are showcased separately in the JKBOSE Board Results section!
export const HALL_OF_FAME_CLASSES = [
  "Nursery",
  "LKG",
  "UKG (Section A)",
  "UKG (Section B)",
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
  division: string;
}

export interface ClassToppersGroup {
  className: string;
  examsIncluded: string[];
  totalMax: number;
  qualifiedStudentsCount: number;
  toppers: TopperEntry[];
}

function stripSectionAndStream(rawClass: string): string {
  return String(rawClass || "")
    .replace(/\s*\((?:Section\s*[A-Z0-9]+|Medical|Non-Medical|Arts|Combined|Commerce)[^)]*\)/gi, "")
    .replace(/\s*[-–]\s*Sec(?:tion)?\s*[A-Z0-9]+$/i, "")
    .trim();
}

function computeSchoolDivision(pct: number): string {
  if (pct >= 90) return "Position";
  if (pct >= 75) return "Distinction";
  if (pct >= 60) return "1st Division";
  if (pct >= 48) return "2nd Division";
  return "Pass";
}

let memoryCache: {
  key: string;
  timestamp: number;
  data: Record<string, unknown>;
} | null = null;
const CACHE_TTL_MS = 60_000;

export function invalidateHallOfFameCache() {
  memoryCache = null;
}

function buildLocalhostAnnualDemo(session: string) {
  const sampleClasses: Array<{
    className: string;
    totalMax: number;
    toppers: Array<{ name: string; father: string; roll: number; obt: number }>;
  }> = [
    {
      className: "9th",
      totalMax: 500,
      toppers: [
        { name: "AYAAN TARIQ", father: "TARIQ AHMED", roll: 1, obt: 492 },
        { name: "NOOR UL AIN", father: "SHAHID IQBAL", roll: 4, obt: 478 },
        { name: "HAMZA FAROOQ", father: "FAROOQ AHMED", roll: 7, obt: 461 },
      ],
    },
    {
      className: "8th",
      totalMax: 500,
      toppers: [
        { name: "MARIYAM FATIMA", father: "ZAKIR HUSSAIN", roll: 2, obt: 488 },
        { name: "SAAD MANZOOR", father: "MANZOOR AHMED", roll: 5, obt: 471 },
        { name: "ZARA PARVEEN", father: "MOHD RASHID", roll: 9, obt: 454 },
      ],
    },
    {
      className: "7th",
      totalMax: 500,
      toppers: [
        { name: "ARHAM JAVED", father: "JAVED IQBAL", roll: 3, obt: 486 },
        { name: "FATIMA NOOR", father: "NOOR HUSSAIN", roll: 6, obt: 465 },
        { name: "BILAL AHMED", father: "BASHIR AHMED", roll: 11, obt: 450 },
      ],
    },
    {
      className: "6th",
      totalMax: 500,
      toppers: [
        { name: "INAYA SHABIR", father: "SHABIR HUSSAIN", roll: 1, obt: 482 },
        { name: "RAYAAN KHAN", father: "PERVAIZ KHAN", roll: 3, obt: 460 },
        { name: "AIZAH BATOOL", father: "MOHD ARIF", roll: 8, obt: 446 },
      ],
    },
    {
      className: "5th",
      totalMax: 500,
      toppers: [
        { name: "ZAINAB BASHARAT", father: "BASHARAT AHMED", roll: 2, obt: 490 },
        { name: "UMER FAROOQ", father: "MOHD FAROOQ", roll: 5, obt: 468 },
        { name: "SANA KOUSER", father: "ABDUL MAJEED", roll: 10, obt: 452 },
      ],
    },
    {
      className: "4th",
      totalMax: 500,
      toppers: [
        { name: "ANAYA RASHAD", father: "MOHD RASHAD", roll: 1, obt: 484 },
        { name: "REHAN AHMED", father: "SHAHZAD AHMED", roll: 4, obt: 462 },
        { name: "HAFSA DAR", father: "MOHD SHAHRUK", roll: 7, obt: 448 },
      ],
    },
    {
      className: "3rd",
      totalMax: 400,
      toppers: [
        { name: "SAYAM UL HAQ", father: "SHOKIT HUSSAIN", roll: 1, obt: 386 },
        { name: "ATIF IRFAN", father: "IRFAN MAJEED", roll: 2, obt: 374 },
        { name: "INSHA FATIMA", father: "MOHD ZAKIR", roll: 3, obt: 360 },
      ],
    },
    {
      className: "2nd",
      totalMax: 400,
      toppers: [
        { name: "SUMAIYA FAROOQ", father: "MOHD FAROOQ", roll: 1, obt: 392 },
        { name: "HAYA FATIMA", father: "ZAKIR HUSSAIN", roll: 2, obt: 380 },
        { name: "ALIA RASHAD", father: "MOHD RASHAD", roll: 3, obt: 368 },
      ],
    },
    {
      className: "1st",
      totalMax: 400,
      toppers: [
        { name: "AARIB AL HASAN", father: "MOHD ARIF", roll: 1, obt: 388 },
        { name: "ALIZA IQBAL", father: "SHAHID IQBAL", roll: 2, obt: 372 },
        { name: "AQSA BASHARAT", father: "BASHARAT AHMED", roll: 3, obt: 360 },
      ],
    },
  ];

  const allCandidates: Array<Omit<TopperEntry, "rank">> = [];
  const classGroups: ClassToppersGroup[] = [];

  for (const cls of sampleClasses) {
    const clsCandidates = cls.toppers.map((t, i) => {
      const pct = Number(((t.obt / cls.totalMax) * 100).toFixed(2));
      const entry: Omit<TopperEntry, "rank"> = {
        studentId: `demo-annual-${cls.className}-${i + 1}`,
        referenceId: "",
        rollNumber: t.roll,
        studentName: t.name,
        fatherName: t.father,
        currentClass: cls.className,
        photoData: null,
        totalObtained: t.obt,
        totalMax: cls.totalMax,
        percentage: pct,
        division: computeSchoolDivision(pct),
      };
      allCandidates.push(entry);
      return entry;
    });

    classGroups.push({
      className: cls.className,
      examsIncluded: ["U1", "U2", "T1", "U3", "T2"],
      totalMax: cls.totalMax,
      qualifiedStudentsCount: 24,
      toppers: assignAnnualTopThree(clsCandidates),
    });
  }

  return {
    session,
    availableSessions: [session],
    isPublished: true,
    overallSchoolToppers: assignAnnualTopThree(allCandidates),
    classGroups,
    totalPublishedClasses: classGroups.length,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedSession = (searchParams.get("session") || "").trim();
  const host = (request.headers.get("host") || "").toLowerCase();
  const isLocalDemo =
    process.env.NODE_ENV !== "production" &&
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")) &&
    searchParams.get("demo") === "1";

  if (isLocalDemo) {
    return new Response(
      JSON.stringify(buildLocalhostAnnualDemo(requestedSession || "2026-27")),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }
    );
  }
  const cacheKey = `${requestedSession || "AUTO"}::ANNUAL`;

  const now = Date.now();
  if (
    memoryCache &&
    memoryCache.key === cacheKey &&
    now - memoryCache.timestamp < CACHE_TTL_MS
  ) {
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
      select: { currentSession: true, hallOfFameToppersOpen: true },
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
  const isPublishedByAdmin = Boolean(settings?.hallOfFameToppersOpen);

  const availableSessions = distinctPublishedSessions
    .map((r) => r.session)
    .filter((s) => /^\d{4}-\d{2}$/.test(s))
    .sort((a, b) => b.localeCompare(a));

  const currentSession =
    requestedSession && /^\d{4}-\d{2}$/.test(requestedSession)
      ? requestedSession
      : availableSessions[0] || activeSchoolSession;

  if (!availableSessions.includes(currentSession)) {
    availableSessions.unshift(currentSession);
  }

  // Strictly gated by Admin "Publish Annual School Toppers" control!
  if (!isPublishedByAdmin) {
    return privateJson({
      session: currentSession,
      availableSessions,
      isPublished: false,
      overallSchoolToppers: [],
      classGroups: [],
      totalPublishedClasses: 0,
    });
  }

  // Fetch ALL published Award Rolls for Nursery–9th in this session (supports both legacy U1–T2 and CCE F1–F6 + SA, excluding Pre-Board)
  const allPublishedRolls = await prisma.awardRoll.findMany({
    where: {
      session: currentSession,
      isPublished: true,
      className: { in: [...HALL_OF_FAME_CLASSES] },
      examName: { not: "Pre-Board" },
    },
  });

  if (allPublishedRolls.length === 0) {
    return privateJson({
      session: currentSession,
      availableSessions,
      isPublished: true,
      overallSchoolToppers: [],
      classGroups: [],
      totalPublishedClasses: 0,
    });
  }

  const rollsByClass = new Map<string, typeof allPublishedRolls>();
  const candidateIdSet = new Set<string>();
  const manualIdSet = new Set<string>();

  for (const roll of allPublishedRolls) {
    const arr = rollsByClass.get(roll.className) || [];
    arr.push(roll);
    rollsByClass.set(roll.className, arr);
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

  const [activeStudents, manualStudents] = await Promise.all([
    candidateIdSet.size > 0
      ? prisma.student.findMany({
          where: { id: { in: [...candidateIdSet] }, status: "Active" },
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
          where: { id: { in: [...manualIdSet] }, session: currentSession },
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
  const mergedClassBuckets = new Map<
    string,
    {
      exams: Set<string>;
      totalMax: number;
      candidates: Omit<TopperEntry, "rank">[];
    }
  >();

  for (const clsName of HALL_OF_FAME_CLASSES) {
    const clsRolls = rollsByClass.get(clsName);
    if (!clsRolls || clsRolls.length === 0) continue;

    // Parse each exam roll for this class so we combine overall marks across U1, U2, T1, U3, T2!
    const parsedRolls = clsRolls.map((roll) => {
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
        // fallback to defaults
      }
      const maxPerSub = roll.maxMarksPerSubject || 50;
      const passThreshold = Math.ceil(maxPerSub * 0.33);
      return {
        examName: roll.examName,
        subjects,
        marksMap,
        maxPerSub,
        passThreshold,
        rollMax: subjects.length * maxPerSub,
      };
    });

    const combinedClassMax = parsedRolls.reduce((s, r) => s + r.rollMax, 0);
    const baseClassName = stripSectionAndStream(clsName);
    const clsStudents = studentsByClass.get(clsName) || [];
    const clsCandidates = computeClassAnnualCombinedCandidates(
      clsStudents.map((s) => ({
        studentId: s.id,
        referenceId: s.referenceId,
        rollNumber: s.rollNumber,
        studentName: s.studentName,
        fatherName: s.fatherName,
        currentClass: baseClassName,
      })),
      parsedRolls.map((r) => ({
        examName: r.examName,
        subjects: r.subjects,
        maxMarksPerSubject: r.maxPerSub,
        marksByStudentId: r.marksMap,
      }))
    );

    allSchoolQualifiedCandidates.push(...clsCandidates);

    const bucket = mergedClassBuckets.get(baseClassName) || {
      exams: new Set<string>(),
      totalMax: combinedClassMax,
      candidates: [],
    };
    for (const r of parsedRolls) bucket.exams.add(r.examName);
    bucket.totalMax = Math.max(bucket.totalMax, combinedClassMax);
    bucket.candidates.push(...clsCandidates);
    mergedClassBuckets.set(baseClassName, bucket);
  }

  // Order Class Toppers cleanly from highest class (9th) down to Nursery
  const classGroups: ClassToppersGroup[] = Array.from(
    mergedClassBuckets.entries()
  )
    .reverse()
    .map(([baseClassName, bucket]) => ({
      className: baseClassName,
      examsIncluded: Array.from(bucket.exams),
      totalMax: bucket.totalMax,
      qualifiedStudentsCount: bucket.candidates.length,
      toppers: assignAnnualTopThree(bucket.candidates),
    }));

  const overallSchoolToppers = assignAnnualTopThree(
    allSchoolQualifiedCandidates
  );

  // Fetch photoData ONLY for winning Top 3 students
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
      t.photoData = publicPortrait(photoMap.get(t.studentId) ?? null);
    }
    for (const g of classGroups) {
      for (const t of g.toppers) {
        t.photoData = publicPortrait(photoMap.get(t.studentId) ?? null);
      }
    }
  }

  const responsePayload = {
    session: currentSession,
    availableSessions,
    isPublished: true,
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
