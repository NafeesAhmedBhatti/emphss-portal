export interface WeeklyTestActor {
  isAdmin: boolean;
  schoolWideView: boolean;
  teacherId: string | null;
  formTeacherClass: string | null;
  classesTaught: string[];
  subjects: string[];
}

export interface WeeklyTestStudentRow {
  id: string;
  referenceId: string;
  studentName: string;
  rollNumber: number;
}

export interface WeeklyTestMarkEntry {
  studentId: string;
  referenceId: string;
  studentName: string;
  rollNumber: number;
  marksObtained: number | null;
  isAbsent: boolean;
}

export interface WeeklyTestWithMarks {
  id: string;
  session: string;
  className: string;
  subject: string;
  topic: string;
  testDate: string;
  monthKey: string;
  maxMarks: number;
  teacherId: string | null;
  teacherCode: string;
  teacherName: string;
  marks: WeeklyTestMarkEntry[];
}

export interface MasterWeeklyColumn {
  id: string;
  subject: string;
  topic: string;
  testDate: string;
  monthKey: string;
  maxMarks: number;
  teacherId: string | null;
  teacherName: string;
  canEdit: boolean;
  classAvgPct: number | null;
}

export interface MasterWeeklyStudentRow {
  studentId: string;
  referenceId: string;
  studentName: string;
  rollNumber: number;
  cells: Record<
    string,
    {
      marksObtained: number | null;
      isAbsent: boolean;
      maxMarks: number;
      pct: number | null;
    }
  >;
  totalObtained: number;
  totalMax: number;
  testsAppeared: number;
  testsAbsent: number;
  averagePct: number | null;
}

export interface StudentWeeklySubjectBar {
  subject: string;
  testsCount: number;
  absentCount: number;
  obtainedTotal: number;
  maxTotal: number;
  percentage: number;
  latestScoreLabel: string;
  latestPct: number;
  trend: "up" | "down" | "steady";
  band: "excellent" | "good" | "practice";
}

export interface StudentWeeklyTimelineItem {
  id: string;
  subject: string;
  topic: string;
  testDate: string;
  monthKey: string;
  marksObtained: number | null;
  maxMarks: number;
  isAbsent: boolean;
  percentage: number | null;
  teacherName: string;
}

export interface StudentWeeklyProgressSummary {
  totalTestsScheduled: number;
  totalTestsTaken: number;
  totalAbsent: number;
  overallAveragePct: number | null;
  bestSubject: { subject: string; percentage: number } | null;
  latestTest: StudentWeeklyTimelineItem | null;
  subjectBars: StudentWeeklySubjectBar[];
  recentTests: StudentWeeklyTimelineItem[];
}

const NON_SUBJECT_PATTERN =
  /institutional\s+leadership|school\s+office|administration|general\s+faculty|all\s+wings|awaiting|none|n\/a/i;

export function normalizeTextKey(v: string): string {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function parseTeacherSubjectOptions(subjectsStr: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(subjectsStr || "").split(",")) {
    const clean = part.trim();
    if (!clean || NON_SUBJECT_PATTERN.test(clean)) continue;
    const key = normalizeTextKey(clean);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

const SECTIONED_CLASS_EXPANSIONS: Record<string, string[]> = {
  ukg: ["UKG (Section A)", "UKG (Section B)"],
  "2nd": ["2nd (Section A)", "2nd (Section B)"],
  "3rd": ["3rd (Section A)", "3rd (Section B)"],
  "11th": [
    "11th (Arts)",
    "11th (Medical)",
    "11th (Non-Medical)",
    "11th (Combined)",
  ],
  "12th": [
    "12th (Arts)",
    "12th (Medical)",
    "12th (Non-Medical)",
    "12th (Combined)",
  ],
};

/**
 * Resolves a teacher's valid active classes cleanly:
 * - Drops stale bare labels ("2nd", "3rd", "UKG", "11th", "12th") whenever the
 *   teacher already has a specific Section/Stream selected (e.g. "2nd (Section B)"),
 *   so they NEVER see an empty phantom "Class 2nd" option!
 * - If a teacher ONLY has a legacy bare label with no specific section yet
 *   (e.g. "UKG"), automatically expands it to its real active sections so they
 *   can immediately see their students.
 */
export function parseTeacherAllowedClasses(
  formTeacherClass: string | null | undefined,
  classesTaughtStr: string | null | undefined
): string[] {
  const rawTokens = [
    ...(formTeacherClass && formTeacherClass !== "None"
      ? [formTeacherClass]
      : []),
    ...String(classesTaughtStr || "").split(","),
  ]
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== "None");

  const specificPrefixes = new Set<string>();
  for (const tok of rawTokens) {
    const parenIdx = tok.indexOf(" (");
    if (parenIdx > 0) {
      specificPrefixes.add(normalizeTextKey(tok.slice(0, parenIdx)));
    }
  }

  const seen = new Set<string>();
  const out: string[] = [];
  const pushUnique = (cls: string) => {
    const key = normalizeTextKey(cls);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cls);
    }
  };

  for (const tok of rawTokens) {
    const key = normalizeTextKey(tok);
    const expansion = SECTIONED_CLASS_EXPANSIONS[key];
    if (expansion) {
      // If teacher already chose specific section(s) like "2nd (Section B)", drop stale bare "2nd"
      if (specificPrefixes.has(key)) continue;
      // Otherwise expand bare legacy label to valid active sections/streams
      for (const expanded of expansion) pushUnique(expanded);
      continue;
    }
    pushUnique(tok);
  }

  return out;
}

export function isValidIsoDateYmd(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * STRICT SUBJECT-LOCK PERMISSION CHECK:
 * - Admin can edit/create any weekly test.
 * - A Teacher can ONLY create/edit a weekly test for:
 *   1. A class they actually teach (or their formTeacherClass),
 *   2. A subject listed in their own profile subjects,
 *   3. And NEVER an existing test owned by a different teacher (even if they are the Form Teacher!).
 */
export function canTeacherEditWeeklyTest(
  actor: WeeklyTestActor,
  targetClass: string,
  targetSubject: string,
  existingTestTeacherId?: string | null
): { allowed: boolean; reason?: string } {
  if (actor.isAdmin) {
    return { allowed: true };
  }
  if (!actor.teacherId) {
    return { allowed: false, reason: "Teacher authentication required." };
  }

  // Strict ownership lock: nobody except the creator (or Admin) can modify/overwrite another teacher's subject test!
  if (existingTestTeacherId && existingTestTeacherId !== actor.teacherId) {
    return {
      allowed: false,
      reason:
        "This weekly test belongs to another subject teacher and is locked (read-only) for fairness.",
    };
  }

  const classKey = normalizeTextKey(targetClass);
  const allowedClassKeys = new Set(
    [
      ...(actor.formTeacherClass ? [actor.formTeacherClass] : []),
      ...actor.classesTaught,
    ].map(normalizeTextKey)
  );
  if (!allowedClassKeys.has(classKey)) {
    return {
      allowed: false,
      reason: `You can only enter weekly tests for your assigned classes (not ${targetClass}).`,
    };
  }

  const subjectKey = normalizeTextKey(targetSubject);
  const allowedSubjectKeys = new Set(actor.subjects.map(normalizeTextKey));
  if (allowedSubjectKeys.size === 0) {
    return {
      allowed: false,
      reason:
        "No teaching subjects are set in your profile yet. Please add your subjects in My Profile first.",
    };
  }
  if (!allowedSubjectKeys.has(subjectKey)) {
    return {
      allowed: false,
      reason: `You can only enter marks for your own assigned subject(s): ${actor.subjects.join(", ")}.`,
    };
  }

  return { allowed: true };
}

/**
 * Form Teacher (for their own Form Class), Principal, Monitors & Admin can view
 * the consolidated auto-merged Class Master Weekly Award Roll (all subjects).
 */
export function canViewClassMasterWeeklyRoll(
  actor: WeeklyTestActor,
  targetClass: string
): boolean {
  if (actor.isAdmin || actor.schoolWideView) return true;
  if (!actor.formTeacherClass) return false;
  return normalizeTextKey(actor.formTeacherClass) === normalizeTextKey(targetClass);
}

/**
 * Validates and normalizes submitted marks against maxMarks (1..100).
 */
export function validateWeeklyTestMark(
  rawMark: unknown,
  isAbsent: boolean,
  maxMarks: number
): { ok: true; marksObtained: number | null; isAbsent: boolean } | { ok: false; error: string } {
  if (isAbsent) {
    return { ok: true, marksObtained: null, isAbsent: true };
  }
  if (rawMark === "" || rawMark === null || rawMark === undefined) {
    return { ok: true, marksObtained: null, isAbsent: false };
  }
  const num = Number(rawMark);
  if (!Number.isFinite(num)) {
    return { ok: false, error: "Marks must be a valid number." };
  }
  if (num < 0 || num > maxMarks) {
    return {
      ok: false,
      error: `Marks (${num}) must be between 0 and ${maxMarks}.`,
    };
  }
  // Round to at most 1 decimal place (supports half marks like 17.5)
  const rounded = Math.round(num * 10) / 10;
  return { ok: true, marksObtained: rounded, isAbsent: false };
}

/**
 * Builds the Auto-Merged Form Teacher Master Weekly Award Roll from all subject tests.
 */
export function buildMasterWeeklyAwardRoll(
  students: WeeklyTestStudentRow[],
  tests: WeeklyTestWithMarks[],
  actor: WeeklyTestActor
): {
  columns: MasterWeeklyColumn[];
  rows: MasterWeeklyStudentRow[];
} {
  const sortedStudents = [...students].sort((a, b) => {
    if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
    return a.studentName.localeCompare(b.studentName);
  });

  const sortedTests = [...tests].sort((a, b) => {
    if (a.testDate !== b.testDate) return a.testDate.localeCompare(b.testDate);
    return a.subject.localeCompare(b.subject);
  });

  const markMapByTest = new Map<string, Map<string, WeeklyTestMarkEntry>>();
  const columns: MasterWeeklyColumn[] = sortedTests.map((t) => {
    const mMap = new Map<string, WeeklyTestMarkEntry>();
    let sumObt = 0;
    let sumMax = 0;
    for (const m of t.marks) {
      mMap.set(m.studentId, m);
      if (!m.isAbsent && m.marksObtained !== null && t.maxMarks > 0) {
        sumObt += m.marksObtained;
        sumMax += t.maxMarks;
      }
    }
    markMapByTest.set(t.id, mMap);

    const perm = canTeacherEditWeeklyTest(
      actor,
      t.className,
      t.subject,
      t.teacherId
    );
    return {
      id: t.id,
      subject: t.subject,
      topic: t.topic,
      testDate: t.testDate,
      monthKey: t.monthKey,
      maxMarks: t.maxMarks,
      teacherId: t.teacherId,
      teacherName: t.teacherName,
      canEdit: perm.allowed,
      classAvgPct: sumMax > 0 ? Math.round((sumObt / sumMax) * 100) : null,
    };
  });

  const rows: MasterWeeklyStudentRow[] = sortedStudents.map((stu) => {
    const cells: MasterWeeklyStudentRow["cells"] = {};
    let totalObtained = 0;
    let totalMax = 0;
    let testsAppeared = 0;
    let testsAbsent = 0;

    for (const t of sortedTests) {
      const m = markMapByTest.get(t.id)?.get(stu.id);
      if (!m) continue;
      if (m.isAbsent) {
        testsAbsent += 1;
        cells[t.id] = {
          marksObtained: null,
          isAbsent: true,
          maxMarks: t.maxMarks,
          pct: null,
        };
      } else if (m.marksObtained !== null) {
        testsAppeared += 1;
        totalObtained += m.marksObtained;
        totalMax += t.maxMarks;
        cells[t.id] = {
          marksObtained: m.marksObtained,
          isAbsent: false,
          maxMarks: t.maxMarks,
          pct: t.maxMarks > 0 ? Math.round((m.marksObtained / t.maxMarks) * 100) : 0,
        };
      }
    }

    return {
      studentId: stu.id,
      referenceId: stu.referenceId,
      studentName: stu.studentName,
      rollNumber: stu.rollNumber,
      cells,
      totalObtained: Math.round(totalObtained * 10) / 10,
      totalMax,
      testsAppeared,
      testsAbsent,
      averagePct:
        totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : null,
    };
  });

  return { columns, rows };
}

/**
 * Builds Parent-Friendly Weekly Test Progress + Subject Bar Chart data for one student.
 */
export function buildStudentWeeklyProgress(
  items: Array<{
    id: string;
    subject: string;
    topic: string;
    testDate: string;
    monthKey: string;
    maxMarks: number;
    teacherName: string;
    marksObtained: number | null;
    isAbsent: boolean;
  }>
): StudentWeeklyProgressSummary {
  const sortedNewest = [...items].sort((a, b) => {
    if (a.testDate !== b.testDate) return b.testDate.localeCompare(a.testDate);
    return a.subject.localeCompare(b.subject);
  });

  const recentTests: StudentWeeklyTimelineItem[] = sortedNewest.map((item) => ({
    id: item.id,
    subject: item.subject,
    topic: item.topic,
    testDate: item.testDate,
    monthKey: item.monthKey,
    marksObtained: item.isAbsent ? null : item.marksObtained,
    maxMarks: item.maxMarks,
    isAbsent: item.isAbsent,
    percentage:
      !item.isAbsent && item.marksObtained !== null && item.maxMarks > 0
        ? Math.round((item.marksObtained / item.maxMarks) * 100)
        : null,
    teacherName: item.teacherName,
  }));

  let overallObt = 0;
  let overallMax = 0;
  let totalTestsTaken = 0;
  let totalAbsent = 0;

  // Group chronologically (oldest -> newest) per subject to compute trend accurately
  const bySubject = new Map<
    string,
    {
      displayName: string;
      taken: Array<{ obt: number; max: number; pct: number }>;
      absentCount: number;
    }
  >();

  const oldestFirst = [...sortedNewest].reverse();
  for (const item of oldestFirst) {
    const key = normalizeTextKey(item.subject);
    if (!bySubject.has(key)) {
      bySubject.set(key, {
        displayName: item.subject,
        taken: [],
        absentCount: 0,
      });
    }
    const bucket = bySubject.get(key)!;
    if (item.isAbsent) {
      totalAbsent += 1;
      bucket.absentCount += 1;
    } else if (item.marksObtained !== null && item.maxMarks > 0) {
      totalTestsTaken += 1;
      overallObt += item.marksObtained;
      overallMax += item.maxMarks;
      bucket.taken.push({
        obt: item.marksObtained,
        max: item.maxMarks,
        pct: Math.round((item.marksObtained / item.maxMarks) * 100),
      });
    }
  }

  const subjectBars: StudentWeeklySubjectBar[] = [];
  for (const bucket of bySubject.values()) {
    if (bucket.taken.length === 0) continue;
    const obtainedTotal =
      Math.round(bucket.taken.reduce((s, x) => s + x.obt, 0) * 10) / 10;
    const maxTotal = bucket.taken.reduce((s, x) => s + x.max, 0);
    const percentage = maxTotal > 0 ? Math.round((obtainedTotal / maxTotal) * 100) : 0;
    const last = bucket.taken[bucket.taken.length - 1];
    const prev = bucket.taken.length >= 2 ? bucket.taken[bucket.taken.length - 2] : null;
    const trend: "up" | "down" | "steady" =
      prev === null
        ? "steady"
        : last.pct > prev.pct
          ? "up"
          : last.pct < prev.pct
            ? "down"
            : "steady";
    const band: "excellent" | "good" | "practice" =
      percentage >= 80 ? "excellent" : percentage >= 60 ? "good" : "practice";

    subjectBars.push({
      subject: bucket.displayName,
      testsCount: bucket.taken.length,
      absentCount: bucket.absentCount,
      obtainedTotal,
      maxTotal,
      percentage,
      latestScoreLabel: `${last.obt}/${last.max}`,
      latestPct: last.pct,
      trend,
      band,
    });
  }

  subjectBars.sort((a, b) => b.percentage - a.percentage);

  const bestSubject =
    subjectBars.length > 0
      ? { subject: subjectBars[0].subject, percentage: subjectBars[0].percentage }
      : null;

  return {
    totalTestsScheduled: recentTests.length,
    totalTestsTaken,
    totalAbsent,
    overallAveragePct:
      overallMax > 0 ? Math.round((overallObt / overallMax) * 100) : null,
    bestSubject,
    latestTest: recentTests[0] ?? null,
    subjectBars,
    recentTests,
  };
}

// Award sheets allow blanks and absence codes, but no numeric coercion of arbitrary text.
export function isValidAwardMark(value: unknown, maxMarks: number): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim().toUpperCase();
  if (raw === "" || raw === "A" || raw === "AB") return true;
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) && validateWeeklyTestMark(raw, false, maxMarks).ok;
}
