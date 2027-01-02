export const SCHOOL_CLASSES = [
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

export type AwardTrack = "JUNIOR_N_3" | "MIDDLE_4_10" | "SENIOR_11_12";

export const ALL_AWARD_TRACKS: AwardTrack[] = [
  "JUNIOR_N_3",
  "MIDDLE_4_10",
  "SENIOR_11_12",
];

export const SCORING_WEIGHTS = {
  discipline: 2,
  voting: 1,
  teacherPoints: 3,
  studentPoints: 1,
} as const;

/** Strict minimum conduct percentage required to qualify as a Student of the Year nominee (all sessions). */
export const MIN_NOMINEE_DISCIPLINE_PCT = 85;

/** Zero Red-Flag rule: any rating <= 2 (Poor or Below Average) on any pillar in any official month disqualifies nomination. */
export const RED_FLAG_MAX_SCORE = 2;

/** Strict monthly rating distribution caps per class so genuine Role Models stand out cleanly. */
export const MAX_PERFECT_20_PER_CLASS = 3;
export const MAX_SCORE_19_PER_CLASS = 5;

/** Strict maximum nominees advancing from any single class to Round 1 voting. */
export const MAX_NOMINEES_PER_CLASS = 3;

export function hasDisciplineRedFlag(rows: DisciplineRatingRow[]): boolean {
  return rows.some(
    (r) =>
      r.uniform <= RED_FLAG_MAX_SCORE ||
      r.behavior <= RED_FLAG_MAX_SCORE ||
      r.discipline <= RED_FLAG_MAX_SCORE ||
      r.regularity <= RED_FLAG_MAX_SCORE
  );
}

/**
 * Validates that a monthly class rating save respects the strict Role-Model caps:
 * - Max 3 students at 20/20 (Perfect 5,5,5,5) per class per month
 * - Max 5 students at 19/20 per class per month
 * Backward-safe for already-saved historical months: never blocks editing/rating unrelated students
 * unless the save introduces a NEW student above the cap.
 */
export function validateClassRatingCaps(
  existingScoresByStudent: Map<string, number>,
  incomingScoresByStudent: Map<string, number>
):
  | { valid: true; perfect20Count: number; score19Count: number }
  | { valid: false; error: string; perfect20Count: number; score19Count: number } {
  const merged = new Map<string, number>(existingScoresByStudent);
  for (const [sid, score] of incomingScoresByStudent.entries()) {
    merged.set(sid, score);
  }

  let perfect20Count = 0;
  let score19Count = 0;
  for (const score of merged.values()) {
    if (score === 20) perfect20Count += 1;
    else if (score === 19) score19Count += 1;
  }

  let addingNew20 = false;
  let addingNew19 = false;
  for (const [sid, score] of incomingScoresByStudent.entries()) {
    const prev = existingScoresByStudent.get(sid);
    if (score === 20 && prev !== 20) addingNew20 = true;
    if (score === 19 && prev !== 19) addingNew19 = true;
  }

  if (perfect20Count > MAX_PERFECT_20_PER_CLASS && addingNew20) {
    return {
      valid: false,
      perfect20Count,
      score19Count,
      error: `Strict Cap: Maximum ${MAX_PERFECT_20_PER_CLASS} students per class can receive a perfect 20/20 (Role Model) in a month (currently ${perfect20Count}/${MAX_PERFECT_20_PER_CLASS}). Rate other strong students 19/20 or 18/20.`,
    };
  }

  if (score19Count > MAX_SCORE_19_PER_CLASS && addingNew19) {
    return {
      valid: false,
      perfect20Count,
      score19Count,
      error: `Strict Cap: Maximum ${MAX_SCORE_19_PER_CLASS} students per class can receive 19/20 in a month (currently ${score19Count}/${MAX_SCORE_19_PER_CLASS}). Rate other strong students 18/20 or below.`,
    };
  }

  return { valid: true, perfect20Count, score19Count };
}

/**
 * Fully dynamic across all sessions (2026-27, 2027-28, ...):
 * Every month that teachers actually rate (Dec, Jan, Feb, Mar, etc.) is automatically included;
 * any month skipped/left unrated is automatically excluded via the >=50% / locked official-month rule.
 */
export function awardMonths(_session: string): string[] | undefined {
  void _session;
  return undefined;
}

export const RATING_GUIDELINES: Array<{
  score: 1 | 2 | 3 | 4 | 5;
  short: string;
  label: string;
  description: string;
  requiresRemark: boolean;
}> = [
  {
    score: 1,
    short: "Poor",
    label: "Needs Immediate Attention",
    description: "Frequent misconduct or severe non-compliance (remark required)",
    requiresRemark: true,
  },
  {
    score: 2,
    short: "Below Avg",
    label: "Below Expectation",
    description: "Repeated reminders needed in class or uniform (remark required)",
    requiresRemark: true,
  },
  {
    score: 3,
    short: "Satisfactory",
    label: "Satisfactory",
    description: "Meets basic school rules with occasional reminders",
    requiresRemark: false,
  },
  {
    score: 4,
    short: "Very Good",
    label: "Very Good",
    description: "Consistently polite, punctual, and well-behaved",
    requiresRemark: false,
  },
  {
    score: 5,
    short: "Excellent",
    label: "Excellent / Exemplary",
    description: "Role model for peers in uniform, respect, and regularity",
    requiresRemark: false,
  },
];

export const AWARD_TRACKS: Record<
  AwardTrack,
  {
    key: AwardTrack;
    label: string;
    shortLabel: string;
    defaultTitle: string;
    badgeLabel: string;
    description: string;
    defaultSampleClass: string;
  }
> = {
  JUNIOR_N_3: {
    key: "JUNIOR_N_3",
    label: "Junior Wing (Nursery – Class 3rd)",
    shortLabel: "Junior (N–3rd)",
    defaultTitle: "Junior Wing Student of the Year",
    badgeLabel: "Nursery – 3rd",
    description:
      "Independent 2-round award for Nursery, LKG, UKG, 1st, 2nd & 3rd — conduct ratings and voting. A student ballot counts once and a teacher ballot counts three times.",
    defaultSampleClass: "3rd (Section A)",
  },
  MIDDLE_4_10: {
    key: "MIDDLE_4_10",
    label: "Middle Wing (Class 4th – 10th)",
    shortLabel: "Middle (4th–10th)",
    defaultTitle: "Middle Wing Student of the Year",
    badgeLabel: "Class 4th – 10th",
    description:
      "Independent 2-round award for Class 4th to 10th — conduct ratings and voting. A student ballot counts once and a teacher ballot counts three times.",
    defaultSampleClass: "10th",
  },
  SENIOR_11_12: {
    key: "SENIOR_11_12",
    label: "Senior Wing (Class 11th & 12th)",
    shortLabel: "Senior (11th–12th)",
    defaultTitle: "Senior Wing Student of the Year",
    badgeLabel: "Class 11th & 12th",
    description:
      "Independent 2-round Farewell award for Class 11th & 12th — conduct ratings and voting. A student ballot counts once and a teacher ballot counts three times.",
    defaultSampleClass: "12th (Arts)",
  },
};

export function isValidAwardTrack(value: unknown): value is AwardTrack {
  return (
    value === "JUNIOR_N_3" ||
    value === "MIDDLE_4_10" ||
    value === "SENIOR_11_12"
  );
}

export function isJuniorClass(className: string): boolean {
  const c = (className || "").trim().toLowerCase();
  return (
    c === "nursery" ||
    c === "lkg" ||
    c.startsWith("ukg") ||
    c === "1st" ||
    c.startsWith("1st ") ||
    c === "2nd" ||
    c.startsWith("2nd ") ||
    c === "3rd" ||
    c.startsWith("3rd ")
  );
}

export function isSeniorClass(className: string): boolean {
  const c = (className || "").trim().toLowerCase();
  return c.startsWith("11th") || c.startsWith("12th");
}

export function getWingForClass(className: string): AwardTrack {
  if (isJuniorClass(className)) return "JUNIOR_N_3";
  if (isSeniorClass(className)) return "SENIOR_11_12";
  return "MIDDLE_4_10";
}

export function isClassInTrack(className: string, track: AwardTrack): boolean {
  return getWingForClass(className) === track;
}

/**
 * Junior Wing (Nursery – Class 3rd) voting is strictly isolated to Junior Wing students
 * (plus all active teachers). Classes 4th–12th cannot see or vote in Junior Wing while live.
 */
export function canStudentVoteInTrack(
  studentClass: string,
  track: AwardTrack
): boolean {
  if (track === "JUNIOR_N_3") {
    return isJuniorClass(studentClass);
  }
  return true;
}

export function getDisciplineBadge(pct: number): {
  label: string;
  tone: "emerald" | "blue" | "amber" | "rose";
} {
  if (pct >= 90) return { label: "Exemplary", tone: "emerald" };
  if (pct >= 80) return { label: "Very Good", tone: "blue" };
  if (pct >= 65) return { label: "Good", tone: "amber" };
  return { label: "Developing", tone: "rose" };
}

export interface DisciplineRatingRow {
  studentId: string;
  className: string;
  monthKey: string;
  uniform: number;
  behavior: number;
  discipline: number;
  regularity: number;
  totalScore: number;
  note?: string;
  isLocked?: boolean;
}

export interface DisciplineSummary {
  hasRatings: boolean;
  precisePct: number; // full floating-point precision for fair tie-breaking
  pct: number; // rounded integer for compact badges
  uniformPct: number;
  behaviorPct: number;
  disciplinePct: number;
  regularityPct: number;
  avgScore: number; // out of 20
  monthsRated: number;
  badge: { label: string; tone: "emerald" | "blue" | "amber" | "rose" };
  latestNote: string;
}

export function computeDisciplineSummary(
  rows: DisciplineRatingRow[]
): DisciplineSummary {
  if (!rows || rows.length === 0) {
    return {
      hasRatings: false,
      precisePct: 0,
      pct: 0,
      uniformPct: 0,
      behaviorPct: 0,
      disciplinePct: 0,
      regularityPct: 0,
      avgScore: 0,
      monthsRated: 0,
      badge: { label: "Not Rated Yet", tone: "amber" },
      latestNote: "",
    };
  }

  let sumUniform = 0;
  let sumBehavior = 0;
  let sumDiscipline = 0;
  let sumRegularity = 0;
  let sumTotal = 0;

  const sorted = [...rows].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  for (const r of sorted) {
    sumUniform += r.uniform;
    sumBehavior += r.behavior;
    sumDiscipline += r.discipline;
    sumRegularity += r.regularity;
    sumTotal += r.totalScore;
  }

  const n = sorted.length;
  const precisePct = (sumTotal / (n * 20)) * 100;
  const avgScore = Number((sumTotal / n).toFixed(2));
  const pct = Math.round(precisePct);
  const uniformPct = Math.round((sumUniform / (n * 5)) * 100);
  const behaviorPct = Math.round((sumBehavior / (n * 5)) * 100);
  const disciplinePct = Math.round((sumDiscipline / (n * 5)) * 100);
  const regularityPct = Math.round((sumRegularity / (n * 5)) * 100);
  const latestNote =
    sorted.find((r) => (r.note || "").trim())?.note?.trim() || "";

  return {
    hasRatings: true,
    precisePct,
    pct,
    uniformPct,
    behaviorPct,
    disciplinePct,
    regularityPct,
    avgScore,
    monthsRated: n,
    badge: getDisciplineBadge(precisePct),
    latestNote,
  };
}

export function validateDisciplineEntry(entry: {
  studentId?: unknown;
  uniform?: unknown;
  behavior?: unknown;
  discipline?: unknown;
  regularity?: unknown;
  note?: unknown;
}): {
  valid: boolean;
  error?: string;
  normalized?: {
    studentId: string;
    uniform: number;
    behavior: number;
    discipline: number;
    regularity: number;
    totalScore: number;
    note: string;
  };
} {
  const studentId =
    typeof entry.studentId === "string" ? entry.studentId.trim() : "";
  if (!studentId) {
    return { valid: false, error: "Missing student ID." };
  }

  const fields = ["uniform", "behavior", "discipline", "regularity"] as const;
  const nums: Record<(typeof fields)[number], number> = {
    uniform: 0,
    behavior: 0,
    discipline: 0,
    regularity: 0,
  };

  for (const f of fields) {
    const raw = entry[f];
    if (
      raw === null ||
      raw === undefined ||
      raw === "" ||
      typeof raw === "boolean"
    ) {
      return {
        valid: false,
        error: `All four criteria (Uniform, Behavior, Discipline, Regularity) must be explicitly rated (1–5). Missing: ${f}.`,
      };
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      return {
        valid: false,
        error: `Invalid rating for ${f}. Expected an explicit integer from 1 to 5.`,
      };
    }
    nums[f] = n;
  }

  const note =
    typeof entry.note === "string" ? entry.note.trim().slice(0, 240) : "";
  const lowest = Math.min(
    nums.uniform,
    nums.behavior,
    nums.discipline,
    nums.regularity
  );
  if (lowest <= 2 && note.length < 10) {
    return {
      valid: false,
      error:
        "An explanatory remark (at least 10 characters) is required whenever any criterion is rated 1 or 2.",
    };
  }

  return {
    valid: true,
    normalized: {
      studentId,
      uniform: nums.uniform,
      behavior: nums.behavior,
      discipline: nums.discipline,
      regularity: nums.regularity,
      totalScore:
        nums.uniform + nums.behavior + nums.discipline + nums.regularity,
      note,
    },
  };
}

export interface SimpleStudentInfo {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  photoData: string | null;
  admittedAt?: Date | string | null;
}

export interface RankedDisciplineStudent {
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  photoData: string | null;
  disciplinePct: number;
  preciseDisciplinePct: number;
  academicPct: number | null;
  avgScore: number;
  monthsRated: number;
  requiredMonths: number;
  uniformPct: number;
  behaviorPct: number;
  disciplinePillarPct: number;
  regularityPct: number;
  badge: { label: string; tone: "emerald" | "blue" | "amber" | "rose" };
  rankInClass: number;
  qualified: boolean;
  attendancePct?: number | null;
}

function toMonthKey(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(dt);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    if (y && m) return `${y}-${m}`;
  } catch {
    // fallback to UTC below
  }
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const EPS = 1e-9;

export interface ClassTieShortlistMeta {
  lockedInIds: string[];
  tiedCutoffIds: string[];
  slotsNeeded: number;
  shortlistApplied: boolean;
  savedShortlistIds: string[];
  tiedScorePct: number;
}

export interface EligibilityOptions {
  /** Official completed assessment calendar months per class (YYYY-MM). */
  officialMonthsByClass?: Map<string, string[]>;
  /** Approved excused months per studentId (medical / exceptional circumstances). */
  excusedMonthsByStudent?: Map<string, number>;
  /** Optional real attendance percentage (0..100) per studentId for automatic fair tie-breaking (2027-28+). */
  attendancePctByStudent?: Map<string, number>;
  /** Optional audited Admin/Principal tie-break shortlist per class (strictly choosing from tied cutoff candidates only!). */
  classShortlistByClass?: Map<string, string[]>;
  session?: string;
}

/**
 * Computes Class-wise Top 3 Disciplined Students for a wing (or all wings).
 * Fair eligibility rules:
 * - Official calendar months per class = months where >= 50% of active students were assessed (or explicitly finalized/locked), preventing incomplete teacher drafts from penalizing students.
 * - Mid-session admissions only count official months on/after the student's admission month.
 * - Approved exceptional circumstances reduce the denominator via excusedMonthsByStudent.
 * - Missing months are NEVER treated as 0.
 * - Ties at the Top-3 boundary are NEVER broken by roll number, student ID, or alphabetical order — tied merit students are preserved together.
 */
export function computeClassTop3ByTrack(
  students: SimpleStudentInfo[],
  ratings: DisciplineRatingRow[],
  track?: AwardTrack,
  options?: EligibilityOptions
): Array<{
  className: string;
  wing: AwardTrack;
  totalStudents: number;
  ratedStudents: number;
  pendingStudents: number;
  officialMonthsCount: number;
  excludedRedFlagCount?: number;
  excludedBelowFloorCount?: number;
  needsTieShortlist?: boolean;
  tieShortlistMeta?: ClassTieShortlistMeta | null;
  top3: RankedDisciplineStudent[];
}> {
  const activeClassByStudentId = new Map<string, string>();
  for (const s of students) {
    if (s.id && s.currentClass) {
      activeClassByStudentId.set(s.id, s.currentClass);
    }
  }

  const byStudent = new Map<string, DisciplineRatingRow[]>();
  const byClassMonth = new Map<string, Map<string, Set<string>>>();

  const windowMonths = awardMonths(options?.session ?? "");
  for (const r of ratings) {
    if (windowMonths && !windowMonths.includes(r.monthKey)) continue;
    const activeCls = activeClassByStudentId.get(r.studentId);
    if (!activeCls) continue; // Ignore ratings for inactive/deleted students

    const arr = byStudent.get(r.studentId) || [];
    arr.push(r);
    byStudent.set(r.studentId, arr);

    // Count coverage strictly against the student's current active class so deleted/moved records never skew 50% coverage
    if (r.className === activeCls) {
      let monthMap = byClassMonth.get(activeCls);
      if (!monthMap) {
        monthMap = new Map();
        byClassMonth.set(activeCls, monthMap);
      }
      let stuSet = monthMap.get(r.monthKey);
      if (!stuSet) {
        stuSet = new Set();
        monthMap.set(r.monthKey, stuSet);
      }
      stuSet.add(r.studentId);
    }
  }

  // Include all canonical school classes plus any extra class present in active roster
  const classSet = new Set<string>(SCHOOL_CLASSES);
  for (const s of students) {
    if (s.currentClass) classSet.add(s.currentClass);
  }
  const orderedClasses = Array.from(classSet).filter((cls) =>
    track ? isClassInTrack(cls, track) : true
  );

  const output: Array<{
    className: string;
    wing: AwardTrack;
    totalStudents: number;
    ratedStudents: number;
    pendingStudents: number;
    officialMonthsCount: number;
    excludedRedFlagCount?: number;
    excludedBelowFloorCount?: number;
    needsTieShortlist?: boolean;
    tieShortlistMeta?: ClassTieShortlistMeta | null;
    top3: RankedDisciplineStudent[];
  }> = [];

  for (const cls of orderedClasses) {
    const classStudents = students.filter((s) => s.currentClass === cls);
    if (classStudents.length === 0) continue;

    // Determine official assessment calendar months for this class:
    // A month is official when explicitly finalized/locked OR when >= 50% of active students in the class are rated.
    // Partial drafts (e.g., 1 of 33 students started in Jan while Dec is complete) NEVER disqualify the rest of the class
    // and NEVER give early-roll draft students an unfair extra-month tie-break advantage!
    let officialMonths: string[] = [];
    const mMap = byClassMonth.get(cls);
    const minClassCoverage = Math.max(1, Math.ceil(classStudents.length * 0.5));
    const explicitOfficial = options?.officialMonthsByClass?.get(cls);

    if (windowMonths) {
      const qualifiedInWindow = windowMonths.filter(
        (m) =>
          Boolean(explicitOfficial?.includes(m)) ||
          (mMap?.get(m)?.size || 0) >= minClassCoverage
      );
      if (qualifiedInWindow.length > 0) {
        officialMonths = Array.from(new Set(qualifiedInWindow)).sort();
      } else {
        const anyInWindow = windowMonths.filter((m) => Boolean(mMap?.has(m)));
        officialMonths =
          anyInWindow.length > 0
            ? Array.from(new Set(anyInWindow)).sort()
            : Array.from(new Set(windowMonths)).sort();
      }
    } else if (explicitOfficial && explicitOfficial.length > 0) {
      officialMonths = Array.from(new Set(explicitOfficial)).sort();
    } else if (mMap) {
      const validMonths: string[] = [];
      const allClassMonths: string[] = [];
      for (const [mKey, set] of mMap.entries()) {
        allClassMonths.push(mKey);
        if (set.size >= minClassCoverage) {
          validMonths.push(mKey);
        }
      }
      officialMonths = (
        validMonths.length > 0 ? validMonths : allClassMonths
      ).sort();
    }

    const officialMonthSet = new Set(officialMonths);

    const scored = classStudents
      .map((stu) => {
        const allStuRows = byStudent.get(stu.id) || [];
        const rows =
          officialMonthSet.size > 0
            ? allStuRows.filter((r) => officialMonthSet.has(r.monthKey))
            : allStuRows;
        const summary = computeDisciplineSummary(rows);
        const admittedMonth = toMonthKey(stu.admittedAt);
        const applicableMonths =
          admittedMonth && officialMonths.length > 0
            ? officialMonths.filter((m) => m >= admittedMonth)
            : officialMonths;
        const excused = Math.max(
          0,
          options?.excusedMonthsByStudent?.get(stu.id) ?? 0
        );
        const effectiveDenom = Math.max(
          0,
          applicableMonths.length - excused
        );
        const requiredMonths =
          effectiveDenom > 0 ? Math.max(1, Math.ceil(effectiveDenom * 0.6)) : 1;
        const academicPct = null;
        const redFlag = hasDisciplineRedFlag(rows);
        const meetsMinFloor =
          summary.precisePct + EPS >= MIN_NOMINEE_DISCIPLINE_PCT;
        const attendancePct =
          options?.attendancePctByStudent?.has(stu.id)
            ? (options.attendancePctByStudent.get(stu.id) ?? null)
            : null;
        return {
          stu,
          summary,
          requiredMonths,
          academicPct,
          redFlag,
          meetsMinFloor,
          attendancePct,
          qualified:
            summary.hasRatings &&
            summary.monthsRated >= requiredMonths &&
            meetsMinFloor &&
            !redFlag,
        };
      })
      .filter((x) => x.summary.hasRatings);

    const excludedRedFlagCount = scored.filter((x) => x.redFlag).length;
    const excludedBelowFloorCount = scored.filter(
      (x) => !x.redFlag && !x.meetsMinFloor
    ).length;

    const qualified = scored
      .filter((x) => x.qualified)
      .sort((a, b) => {
        if (Math.abs(b.summary.precisePct - a.summary.precisePct) > EPS) {
          return b.summary.precisePct - a.summary.precisePct;
        }
        if (b.summary.monthsRated !== a.summary.monthsRated) {
          return b.summary.monthsRated - a.summary.monthsRated;
        }
        // When real daily attendance records exist (2027-28+), break exact conduct ties by higher attendance %!
        if (a.attendancePct !== null && b.attendancePct !== null) {
          if (Math.abs(b.attendancePct - a.attendancePct) > EPS) {
            return b.attendancePct - a.attendancePct;
          }
        }
        return 0; // NEVER break merit ties by roll number, student ID, or alphabet!
      });

    // Include top 3 — plus any exact merit tie at position 3 so no student is excluded arbitrarily!
    const selected: typeof qualified = [];
    for (let i = 0; i < qualified.length; i++) {
      const item = qualified[i];
      if (selected.length < MAX_NOMINEES_PER_CLASS) {
        selected.push(item);
      } else {
        const third = selected[MAX_NOMINEES_PER_CLASS - 1];
        const sameDisc =
          Math.abs(item.summary.precisePct - third.summary.precisePct) <= EPS;
        const sameMonths =
          item.summary.monthsRated === third.summary.monthsRated;
        const sameAtt =
          item.attendancePct !== null && third.attendancePct !== null
            ? Math.abs(item.attendancePct - third.attendancePct) <= EPS
            : true;
        if (sameDisc && sameMonths && sameAtt) {
          selected.push(item);
        } else {
          break;
        }
      }
    }

    // Strict Max-3 per Class Tie Shortlist support:
    // If >3 students tie across the #3 boundary, separate strictly-higher lockedIn students
    // from tiedAtCutoff students, and apply any valid audited shortlist strictly choosing
    // `slotsNeeded` students ONLY from `tiedAtCutoff`!
    let finalSelected = selected;
    let needsTieShortlist = false;
    let tieShortlistMeta: ClassTieShortlistMeta | null = null;

    if (selected.length > MAX_NOMINEES_PER_CLASS) {
      const third = selected[MAX_NOMINEES_PER_CLASS - 1];
      const isTiedWithThird = (item: (typeof selected)[number]) => {
        const sameDisc =
          Math.abs(item.summary.precisePct - third.summary.precisePct) <= EPS;
        const sameMonths =
          item.summary.monthsRated === third.summary.monthsRated;
        const sameAtt =
          item.attendancePct !== null && third.attendancePct !== null
            ? Math.abs(item.attendancePct - third.attendancePct) <= EPS
            : true;
        return sameDisc && sameMonths && sameAtt;
      };
      const lockedIn = selected.filter((item) => !isTiedWithThird(item));
      const tiedAtCutoff = selected.filter((item) => isTiedWithThird(item));
      const slotsNeeded = Math.max(1, MAX_NOMINEES_PER_CLASS - lockedIn.length);
      const tiedIdSet = new Set(tiedAtCutoff.map((x) => x.stu.id));

      const rawSaved = options?.classShortlistByClass?.get(cls) || [];
      const validSaved = Array.from(new Set(rawSaved)).filter((id) =>
        tiedIdSet.has(id)
      );

      if (validSaved.length === slotsNeeded) {
        const chosenMap = new Map(tiedAtCutoff.map((x) => [x.stu.id, x]));
        const chosenItems = validSaved
          .map((id) => chosenMap.get(id))
          .filter((x): x is (typeof selected)[number] => Boolean(x));
        finalSelected = [...lockedIn, ...chosenItems].slice(
          0,
          MAX_NOMINEES_PER_CLASS
        );
        needsTieShortlist = false;
        tieShortlistMeta = {
          lockedInIds: lockedIn.map((x) => x.stu.id),
          tiedCutoffIds: tiedAtCutoff.map((x) => x.stu.id),
          slotsNeeded,
          shortlistApplied: true,
          savedShortlistIds: validSaved,
          tiedScorePct: Number(third.summary.precisePct.toFixed(1)),
        };
      } else {
        needsTieShortlist = true;
        tieShortlistMeta = {
          lockedInIds: lockedIn.map((x) => x.stu.id),
          tiedCutoffIds: tiedAtCutoff.map((x) => x.stu.id),
          slotsNeeded,
          shortlistApplied: false,
          savedShortlistIds: [],
          tiedScorePct: Number(third.summary.precisePct.toFixed(1)),
        };
      }
    }

    const top3: RankedDisciplineStudent[] = finalSelected.map((item, idx) => ({
      studentId: item.stu.id,
      referenceId: item.stu.referenceId,
      studentName: item.stu.studentName,
      fatherName: item.stu.fatherName,
      currentClass: item.stu.currentClass,
      rollNumber: item.stu.rollNumber,
      photoData: item.stu.photoData,
      disciplinePct: item.summary.pct,
      preciseDisciplinePct: item.summary.precisePct,
      academicPct: item.academicPct,
      avgScore: item.summary.avgScore,
      monthsRated: item.summary.monthsRated,
      requiredMonths: item.requiredMonths,
      uniformPct: item.summary.uniformPct,
      behaviorPct: item.summary.behaviorPct,
      disciplinePillarPct: item.summary.disciplinePct,
      regularityPct: item.summary.regularityPct,
      badge: item.summary.badge,
      rankInClass: idx + 1,
      qualified: true,
      attendancePct: item.attendancePct,
    }));

    output.push({
      className: cls,
      wing: getWingForClass(cls),
      totalStudents: classStudents.length,
      ratedStudents: scored.length,
      pendingStudents: Math.max(0, classStudents.length - scored.length),
      officialMonthsCount: officialMonths.length,
      excludedRedFlagCount,
      excludedBelowFloorCount,
      needsTieShortlist,
      tieShortlistMeta,
      top3,
    });
  }

  return output;
}

export interface FrozenNomineeSnapshot {
  studentId: string;
  studentName: string;
  currentClass: string;
  photoData: string | null;
  disciplinePct: number; // full float precision (0..100)
  academicPct: number | null; // full float precision (0..100) or null if no published exams
  uniformPct: number;
  behaviorPct: number;
  disciplinePillarPct: number;
  regularityPct: number;
  badge: { label: string; tone: "emerald" | "blue" | "amber" | "rose" };
}

export interface FrozenCampaignSnapshot {
  frozenAt: string;
  eligibleVotersCount: number;
  eligibleStudentsCount: number;
  eligibleTeachersCount: number;
  weights: typeof SCORING_WEIGHTS;
  nominees: Record<string, FrozenNomineeSnapshot>;
}

export interface CompositeScoreBreakdown {
  studentId: string;
  studentVotes: number;
  teacherVotes: number;
  totalVotes: number;
  votePoints: number;
  // Normalized 0..100 components (full floating-point precision)
  disciplinePct: number;
  academicPct: number | null;
  studentVotePct: number;
  teacherVotePct: number;
  // Weighted contributions summing to compositeScore (0..100)
  disciplineContribution: number;
  academicContribution: number;
  studentVoteContribution: number;
  teacherVoteContribution: number;
  academicMissingNotPenalized: boolean;
  compositeScore: number;
  rank: number;
  tiedWithNext: boolean;
}

export interface RoundEvaluationResult {
  ranked: CompositeScoreBreakdown[];
  unresolvedTieAtTop: boolean;
  tiedTopIds: string[];
  unresolvedTieAtCutoff3: boolean;
  tiedCutoffIds: string[];
  totalStudentVotes: number;
  totalTeacherVotes: number;
  totalUniqueVotes: number;
}

function compareNomineeMerit(
  a: CompositeScoreBreakdown,
  b: CompositeScoreBreakdown
): number {
  // 1. Higher precise composite score
  if (Math.abs(b.compositeScore - a.compositeScore) > EPS) {
    return b.compositeScore - a.compositeScore;
  }
  // 2. Higher precise discipline percentage
  if (Math.abs(b.disciplinePct - a.disciplinePct) > EPS) {
    return b.disciplinePct - a.disciplinePct;
  }
  return 0;
}

// Ratings retain their 2:1 share against a single pool of weighted votes.
// Turnout always counts distinct ballots, never points.
export function scoreAndRankRound(
  nomineeIds: string[],
  votes: Array<{
    nomineeStudentId: string;
    voterType: string;
  }>,
  metricsByStudent: Map<
    string,
    { disciplinePct: number; academicPct: number | null }
  >
): RoundEvaluationResult {
  const stuVoteCount = new Map<string, number>();
  const tchVoteCount = new Map<string, number>();
  for (const id of nomineeIds) {
    stuVoteCount.set(id, 0);
    tchVoteCount.set(id, 0);
  }

  let totalStudentVotes = 0;
  let totalTeacherVotes = 0;

  for (const v of votes) {
    if (!stuVoteCount.has(v.nomineeStudentId)) continue;
    if (v.voterType === "TEACHER") {
      tchVoteCount.set(
        v.nomineeStudentId,
        (tchVoteCount.get(v.nomineeStudentId) || 0) + 1
      );
      totalTeacherVotes += 1;
    } else {
      stuVoteCount.set(
        v.nomineeStudentId,
        (stuVoteCount.get(v.nomineeStudentId) || 0) + 1
      );
      totalStudentVotes += 1;
    }
  }

  let maxPoints = 1;
  for (const id of nomineeIds) {
    maxPoints = Math.max(maxPoints, (stuVoteCount.get(id) || 0) +
      (tchVoteCount.get(id) || 0) * SCORING_WEIGHTS.teacherPoints);
  }

  const rows: CompositeScoreBreakdown[] = nomineeIds.map((id) => {
    const sv = stuVoteCount.get(id) || 0;
    const tv = tchVoteCount.get(id) || 0;
    const metric = metricsByStudent.get(id) || {
      disciplinePct: 0,
      academicPct: null,
    };
    const disciplinePct = Math.max(0, Math.min(100, metric.disciplinePct));
    const academicPct = null;
    const studentVotePct = sv * 100 / maxPoints;
    const teacherVotePct = tv * SCORING_WEIGHTS.teacherPoints * 100 / maxPoints;
    const denominator = SCORING_WEIGHTS.discipline + SCORING_WEIGHTS.voting;
    const disciplineContribution = disciplinePct * SCORING_WEIGHTS.discipline / denominator;
    const academicContribution = 0;
    const studentVoteContribution = studentVotePct * SCORING_WEIGHTS.voting / denominator;
    const teacherVoteContribution = teacherVotePct * SCORING_WEIGHTS.voting / denominator;
    const compositeScore = disciplineContribution + studentVoteContribution + teacherVoteContribution;

    return {
      studentId: id,
      studentVotes: sv,
      teacherVotes: tv,
      totalVotes: sv + tv,
      votePoints: sv + tv * SCORING_WEIGHTS.teacherPoints,
      disciplinePct,
      academicPct,
      studentVotePct,
      teacherVotePct,
      disciplineContribution,
      academicContribution,
      studentVoteContribution,
      teacherVoteContribution,
      academicMissingNotPenalized: true,
      compositeScore,
      rank: 1,
      tiedWithNext: false,
    };
  });

  rows.sort(compareNomineeMerit);

  // Assign competition ranks (1, 1, 3...) and detect unresolved ties accurately
  for (let i = 0; i < rows.length; i++) {
    if (i === 0) {
      rows[i].rank = 1;
    } else {
      const cmpPrev = compareNomineeMerit(rows[i - 1], rows[i]);
      rows[i].rank = cmpPrev === 0 ? rows[i - 1].rank : i + 1;
    }
    if (i < rows.length - 1) {
      rows[i].tiedWithNext = compareNomineeMerit(rows[i], rows[i + 1]) === 0;
    }
  }

  const tiedTop = rows.filter((r) => r.rank === 1);
  const unresolvedTieAtTop = tiedTop.length > 1;
  const tiedTopIds = unresolvedTieAtTop ? tiedTop.map((r) => r.studentId) : [];

  // Detect unresolved tie crossing the Top-3 Finalists cutoff (index 2 vs index 3)
  let unresolvedTieAtCutoff3 = false;
  let tiedCutoffIds: string[] = [];
  if (rows.length > 3 && compareNomineeMerit(rows[2], rows[3]) === 0) {
    unresolvedTieAtCutoff3 = true;
    const cutoffRank = rows[2].rank;
    tiedCutoffIds = rows
      .filter((r) => r.rank === cutoffRank)
      .map((r) => r.studentId);
  }

  return {
    ranked: rows,
    unresolvedTieAtTop,
    tiedTopIds,
    unresolvedTieAtCutoff3,
    tiedCutoffIds,
    totalStudentVotes,
    totalTeacherVotes,
    totalUniqueVotes: totalStudentVotes + totalTeacherVotes,
  };
}

export interface ParticipationReport {
  eligibleVoters: number;
  actualUniqueVoters: number;
  participationPct: number;
  requiredMinVotes: number;
  requiredMinPct: number;
  meetsParticipation: boolean;
  reason: string;
}

export function evaluateParticipation(params: {
  eligibleVoters: number;
  actualUniqueVoters: number;
  minParticipationPct: number;
  minTotalVotes: number;
}): ParticipationReport {
  const eligibleVoters = Math.max(0, Math.floor(params.eligibleVoters));
  const actualUniqueVoters = Math.max(0, Math.floor(params.actualUniqueVoters));
  const requiredMinPct = Math.max(1, Math.min(100, Math.floor(params.minParticipationPct || 25)));
  const requiredMinVotes = Math.max(
    1,
    Math.min(
      Math.max(1, eligibleVoters),
      Math.floor(params.minTotalVotes || 15)
    )
  );
  const participationPct =
    eligibleVoters > 0 ? (actualUniqueVoters / eligibleVoters) * 100 : 0;

  if (actualUniqueVoters === 0) {
    return {
      eligibleVoters,
      actualUniqueVoters,
      participationPct,
      requiredMinVotes,
      requiredMinPct,
      meetsParticipation: false,
      reason: `0 votes cast so far. At least ${requiredMinVotes} votes (${requiredMinPct}% participation) are required before finalizing.`,
    };
  }

  if (actualUniqueVoters < requiredMinVotes) {
    return {
      eligibleVoters,
      actualUniqueVoters,
      participationPct,
      requiredMinVotes,
      requiredMinPct,
      meetsParticipation: false,
      reason: `Only ${actualUniqueVoters} of ${requiredMinVotes} minimum votes cast (${participationPct.toFixed(1)}%). Extend voting to reach minimum participation.`,
    };
  }

  if (participationPct + EPS < requiredMinPct) {
    return {
      eligibleVoters,
      actualUniqueVoters,
      participationPct,
      requiredMinVotes,
      requiredMinPct,
      meetsParticipation: false,
      reason: `Participation is ${participationPct.toFixed(1)}% (${actualUniqueVoters}/${eligibleVoters}), below the required ${requiredMinPct}%. Extend voting instead of closing early.`,
    };
  }

  return {
    eligibleVoters,
    actualUniqueVoters,
    participationPct,
    requiredMinVotes,
    requiredMinPct,
    meetsParticipation: true,
    reason: `Participation threshold met (${actualUniqueVoters}/${eligibleVoters} — ${participationPct.toFixed(1)}%).`,
  };
}

export function parseStringArrayJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function computeRound1TieSlotsNeeded(
  currentFinalists: string[],
  tiedIds: string[],
  totalNomineesCount: number
): { nonTied: string[]; slotsNeeded: number } {
  const tiedSet = new Set(tiedIds);
  const nonTied = currentFinalists.filter((id) => !tiedSet.has(id));
  const targetFinalists = Math.min(3, Math.max(nonTied.length + 1, totalNomineesCount));
  const slotsNeeded = Math.max(1, targetFinalists - nonTied.length);
  return { nonTied, slotsNeeded };
}

export function resolveRound1CutoffTie(
  currentFinalists: string[],
  tiedIds: string[],
  selectedIds: string[],
  totalNomineesCount: number
): { ok: true; finalists: string[] } | { ok: false; error: string } {
  const { nonTied, slotsNeeded } = computeRound1TieSlotsNeeded(
    currentFinalists,
    tiedIds,
    totalNomineesCount
  );
  const uniqueChosen = Array.from(
    new Set(selectedIds.map((x) => x.trim()).filter(Boolean))
  );
  if (uniqueChosen.length !== slotsNeeded) {
    return {
      ok: false,
      error: `Please select exactly ${slotsNeeded} tied candidate${slotsNeeded > 1 ? "s" : ""} to complete the Top-${nonTied.length + slotsNeeded} Finalists.`,
    };
  }
  const tiedSet = new Set(tiedIds);
  if (uniqueChosen.some((id) => !tiedSet.has(id))) {
    return {
      ok: false,
      error: "Every selected student must be one of the officially tied candidates.",
    };
  }
  return {
    ok: true,
    finalists: [...nonTied, ...uniqueChosen].slice(0, 3),
  };
}

export function parseFrozenSnapshotJson(
  raw: string | null | undefined
): FrozenCampaignSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.nominees &&
      typeof parsed.nominees === "object"
    ) {
      return parsed as FrozenCampaignSnapshot;
    }
    return null;
  } catch {
    return null;
  }
}
