import { CANONICAL_SUBJECT_PRIORITY, CLASS_ORDER } from "@/lib/constants";
import {
  countUniqueManualFullDaysInMonth,
  getApprovedLeaveDatesInMonth,
  getDaysInMonth,
} from "@/lib/salary";
import { excluded } from "@/lib/teacher-awards";

export const PRINCIPAL_RATING_CRITERIA = [
  "Teaching Quality",
  "Behaviour",
  "Discipline",
  "Responsibility",
] as const;

export interface PrincipalReviewEntryInput {
  values: number[];
  at?: string;
}

export interface PrincipalRatingSummary {
  averageStars: number;
  scorePct: number;
  awardPoints: number;
  criteria: [number, number, number, number];
  reviewerCount: number;
  myValues: [number, number, number, number] | null;
  ratedByNames: string[];
  updatedAt: string | null;
}

export interface PerformanceTeacherInput {
  id: string;
  teacherCode: string;
  fullName: string;
  roleSummary: string;
  classesTaught: string;
  formTeacherClass: string | null;
  subjects: string;
  photoData?: string | null;
  isActive: boolean;
}

export interface PerformanceLeaveInput {
  id: string;
  teacherId: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  status: string;
  reason: string;
}

export interface PerformanceAdjustmentInput {
  id: string;
  teacherId: string;
  billingMonth: string;
  entryDate: string;
  kind: string;
  departureTime: string;
  missedMinutes: number;
  note: string;
}

export interface PerformanceAwardRollInput {
  id: string;
  className: string;
  examName: string;
  session: string;
  maxMarksPerSubject: number;
  passMarksPerSubject: number | null;
  subjectsJson: string;
  marksJson: string;
  isPublished: boolean;
  updatedAt: Date | string;
}

export interface SubjectResultMetric {
  rollId: string;
  className: string;
  examName: string;
  subject: string;
  isPublished: boolean;
  appeared: number;
  absentCount: number;
  passed: number;
  distinctions: number;
  maxMarksPerSubject: number;
  passMarksPerSubject: number;
  passPct: number;
  avgPct: number;
}

export interface PunctualityEventDetail {
  id: string;
  date: string;
  kind: "APPROVED_LEAVE" | "MANUAL_LEAVE" | "LATE_ENTRY" | "HALF_DAY";
  label: string;
  detail: string;
  missedMinutes: number;
}

export type PerformanceTier =
  | "Excellent"
  | "Strong"
  | "Satisfactory"
  | "Needs Attention";

export type StaffPerformanceCategory = "Teaching" | "Admin" | "Support";

export type PerformanceEvaluationBasis =
  | "COMBINED"
  | "COMBINED_WITH_PRINCIPAL"
  | "PUNCTUALITY_AND_PRINCIPAL"
  | "PUNCTUALITY_AWAITING_EXAMS"
  | "PUNCTUALITY_ADMIN"
  | "PUNCTUALITY_SUPPORT";

export interface PerformanceSupportStaffInput {
  id: string;
  staffCode: string;
  fullName: string;
  staffType: string;
  isActive: boolean;
}

export interface TeacherPerformanceSummary {
  teacherId: string;
  teacherCode: string;
  fullName: string;
  roleSummary: string;
  staffCategory: StaffPerformanceCategory;
  evaluationBasis: PerformanceEvaluationBasis;
  classesTaught: string;
  formTeacherClass: string | null;
  subjects: string;
  normalizedSubjects: string[];
  hasPhoto: boolean;
  isAcademicStaff: boolean;

  // Pillar 1: Punctuality & Attendance
  billingMonth: string;
  daysInMonth: number;
  approvedLeaveDays: number;
  extraFullDays: number;
  totalFullDayLeaves: number;
  lateCount: number;
  earlyCount: number;
  missedMinutes: number;
  punctualityScore: number;
  punctualityEvents: PunctualityEventDetail[];

  // Pillar 2: Academic / Exam Results (AwardRoll ONLY — no Homework)
  hasExamData: boolean;
  examsEvaluated: number;
  totalStudentsAppeared: number;
  totalPassed: number;
  totalDistinctions: number;
  resultPassPct: number | null;
  resultAvgPct: number | null;
  academicScore: number | null;
  subjectResults: SubjectResultMetric[];

  // Pillar 3: Principal Evaluation Rating (4 criteria × 1–5 stars)
  principalRating: PrincipalRatingSummary | null;
  canBeRatedByPrincipal: boolean;

  // Combined Overall Rating
  overallScore: number;
  tier: PerformanceTier;
}

export interface SchoolPerformanceOverview {
  billingMonth: string;
  currentSession: string;
  totalTeachers: number;
  teachingStaffCount: number;
  adminStaffCount: number;
  supportStaffCount: number;
  evaluatedWithResultsCount: number;
  awaitingExamCount: number;
  ratedByPrincipalCount: number;
  rateableStaffCount: number;
  avgPrincipalRatingPct: number | null;
  avgPrincipalStars: number | null;
  avgPunctualityScore: number;
  totalLeavesCount: number;
  totalLateEarlyCount: number;
  avgResultPassPct: number | null;
  avgResultAvgPct: number | null;
  avgOverallScore: number;
  perfectPunctualityCount: number;
  tierCounts: Record<PerformanceTier, number>;
}

const KNOWN_SUBJECTS_LOWER = CANONICAL_SUBJECT_PRIORITY.map((s) =>
  s.toLowerCase()
);

const SUBJECT_ALIASES: Array<[string, string]> = [
  ["mathematics", "math"],
  ["maths", "math"],
  ["math", "math"],
  ["social studies", "sst"],
  ["social science", "sst"],
  ["sst", "sst"],
  ["information practice", "ip (information practice)"],
  ["informatics practices", "ip (information practice)"],
  ["computer science", "computer"],
  ["physical education", "physical education"],
  ["political science", "political science"],
  ["english", "english"],
  ["science", "science"],
  ["urdu", "urdu"],
  ["hindi", "hindi"],
  ["arabic", "arabic"],
  ["computer", "computer"],
  ["physics", "physics"],
  ["chemistry", "chemistry"],
  ["botany", "botany"],
  ["zoology", "zoology"],
  ["history", "history"],
  ["geography", "geography"],
  ["evs", "science"],
];

/**
 * Normalizes messy comma- or space-separated teacher subjects (e.g.
 * `"URDU PHYSICAL EDUCATION"`, `"COMPUTER,SCIENCE"`) into canonical lowercase keys.
 */
export function normalizeTeacherSubjects(rawSubjects: string): string[] {
  const upperClean = (rawSubjects || "").trim().toLowerCase();
  if (!upperClean) return [];

  const found = new Set<string>();
  const commaParts = upperClean
    .split(/[,;/|]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of commaParts) {
    let matchedInPart = false;

    for (const [alias, canonical] of SUBJECT_ALIASES) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(`\\b${escaped}\\b`, "i");
      if (rx.test(part)) {
        found.add(canonical);
        matchedInPart = true;
      }
    }

    if (!matchedInPart && part !== "none" && part !== "all" && part !== "n/a") {
      found.add(part);
    }
  }

  return Array.from(found);
}

export function canonicalizeAwardSubject(subj: string): string {
  const low = subj.trim().toLowerCase();
  for (const [alias, canonical] of SUBJECT_ALIASES) {
    if (low === alias || low === canonical) return canonical;
  }
  if (low.includes("information practice") || low === "ip") {
    return "ip (information practice)";
  }
  return low;
}

function doesTeacherTeachClass(
  teacherClassesRaw: string,
  formTeacherClass: string | null,
  rollClass: string
): boolean {
  const target = rollClass.trim().toLowerCase();
  const targetBase = target.split("(")[0].trim();

  if (formTeacherClass && formTeacherClass.trim().toLowerCase() === target) {
    return true;
  }

  const tokens = (teacherClassesRaw || "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  return tokens.some((tok) => {
    if (tok === target) return true;
    // Base class like "2nd" or "11th" without section matches "2nd (Section A/B)"
    if (!tok.includes("(") && tok === targetBase) return true;
    return false;
  });
}

function computePunctualityScore(params: {
  totalFullDayLeaves: number;
  lateCount: number;
  earlyCount: number;
  missedMinutes: number;
}): number {
  let penalty = 0;

  if (params.totalFullDayLeaves > 0) {
    // 1 leave is school monthly allowance -> minimal 3pt impact; extra leaves weigh more
    penalty += 3 + Math.max(0, params.totalFullDayLeaves - 1) * 7;
  }

  const timingEvents = params.lateCount + params.earlyCount;
  if (timingEvents > 0) {
    // 1 warning is school monthly allowance -> minimal 2pt impact; repeated lates weigh more
    penalty += 2 + Math.max(0, timingEvents - 1) * 4;
  }

  if (params.missedMinutes > 90) {
    penalty += Math.min(8, Math.floor(params.missedMinutes / 90));
  }

  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

export function getPerformanceTier(score: number): PerformanceTier {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Strong";
  if (score >= 60) return "Satisfactory";
  return "Needs Attention";
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function inferAcademicStaff(teacher: PerformanceTeacherInput): boolean {
  const roleLow = (teacher.roleSummary || "").toLowerCase();
  const classesLow = (teacher.classesTaught || "").toLowerCase();
  const isNonClassWing =
    classesLow.includes("all wings") ||
    classesLow.includes("school office") ||
    classesLow.includes("administration");
  const hasRealClass =
    !isNonClassWing &&
    CLASS_ORDER.some((c) => {
      const base = c.split("(")[0].trim().toLowerCase();
      return (
        classesLow.includes(c.toLowerCase()) ||
        new RegExp(`\\b${base}\\b`).test(classesLow)
      );
    });
  const subjTokens = normalizeTeacherSubjects(teacher.subjects);
  const hasAcademicSubj = subjTokens.some((s) =>
    KNOWN_SUBJECTS_LOWER.includes(s)
  );

  if (
    roleLow.includes("accountant") ||
    roleLow.includes("office") ||
    roleLow.includes("administrative")
  ) {
    return Boolean(teacher.formTeacherClass || hasRealClass);
  }
  if (roleLow === "principal" && isNonClassWing && !teacher.formTeacherClass) {
    return false;
  }
  return Boolean(teacher.formTeacherClass || hasRealClass || hasAcademicSubj);
}

function isValidRatingTuple(values: unknown): values is [number, number, number, number] {
  return (
    Array.isArray(values) &&
    values.length === 4 &&
    values.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5)
  );
}

export function summarizePrincipalRating(
  reviewsByReviewer: Record<string, PrincipalReviewEntryInput> | undefined,
  reviewerNames?: Record<string, string>,
  viewerTeacherId?: string | null
): PrincipalRatingSummary | null {
  if (!reviewsByReviewer || typeof reviewsByReviewer !== "object") return null;

  const validEntries: Array<{
    reviewerId: string;
    values: [number, number, number, number];
    at: string | null;
  }> = [];

  for (const [reviewerId, entry] of Object.entries(reviewsByReviewer)) {
    if (!entry || !isValidRatingTuple(entry.values)) continue;
    validEntries.push({
      reviewerId,
      values: [
        entry.values[0],
        entry.values[1],
        entry.values[2],
        entry.values[3],
      ],
      at: typeof entry.at === "string" && entry.at ? entry.at : null,
    });
  }

  if (validEntries.length === 0) return null;

  const count = validEntries.length;
  const sums: [number, number, number, number] = [0, 0, 0, 0];
  let latestAt: string | null = null;
  let myValues: [number, number, number, number] | null = null;
  const ratedByNames: string[] = [];

  for (const item of validEntries) {
    for (let i = 0; i < 4; i++) {
      sums[i] += item.values[i];
    }
    if (item.at && (!latestAt || item.at > latestAt)) {
      latestAt = item.at;
    }
    if (viewerTeacherId && item.reviewerId === viewerTeacherId) {
      myValues = item.values;
    }
    const resolvedName = reviewerNames?.[item.reviewerId];
    if (resolvedName && !ratedByNames.includes(resolvedName)) {
      ratedByNames.push(resolvedName);
    }
  }

  const criteria: [number, number, number, number] = [
    Math.round((sums[0] / count) * 10) / 10,
    Math.round((sums[1] / count) * 10) / 10,
    Math.round((sums[2] / count) * 10) / 10,
    Math.round((sums[3] / count) * 10) / 10,
  ];
  const totalSum = sums[0] + sums[1] + sums[2] + sums[3];
  const scorePct = Math.round((totalSum / (20 * count)) * 100);
  const averageStars = Math.round((totalSum / (4 * count)) * 10) / 10;
  const awardPoints = Math.round(((totalSum * 15) / (20 * count)) * 100) / 100;

  return {
    averageStars,
    scorePct,
    awardPoints,
    criteria,
    reviewerCount: count,
    myValues,
    ratedByNames,
    updatedAt: latestAt,
  };
}

/**
 * Computes EMPHSS Teacher Performance from Punctuality (Leaves + Late/Early
 * payroll adjustments), Published Exam Results (AwardRoll marks), and Principal
 * Evaluation Ratings (TeacherAwardSeason reviews). Homework is intentionally
 * excluded per administrative rules.
 */
export function computeTeachersPerformance(params: {
  teachers: PerformanceTeacherInput[];
  supportStaff?: PerformanceSupportStaffInput[];
  leaves: PerformanceLeaveInput[];
  adjustments: PerformanceAdjustmentInput[];
  awardRolls: PerformanceAwardRollInput[];
  billingMonth: string;
  currentSession: string;
  principalReviews?: Record<string, Record<string, PrincipalReviewEntryInput>>;
  reviewerNames?: Record<string, string>;
  viewerTeacherId?: string | null;
  subjectOwner?: (rollId: string, subject: string) => string | undefined;
}): {
  teachers: TeacherPerformanceSummary[];
  overview: SchoolPerformanceOverview;
} {
  const {
    teachers,
    supportStaff = [],
    leaves,
    adjustments,
    awardRolls,
    billingMonth,
    currentSession,
    principalReviews = {},
    reviewerNames = {},
    viewerTeacherId = null,
  } = params;
  const daysInMonth = getDaysInMonth(billingMonth);

  // Pre-group leaves & adjustments by teacherId for O(1) lookup
  const leavesByTeacher = new Map<string, PerformanceLeaveInput[]>();
  for (const lv of leaves) {
    const arr = leavesByTeacher.get(lv.teacherId) || [];
    arr.push(lv);
    leavesByTeacher.set(lv.teacherId, arr);
  }

  const adjByTeacher = new Map<string, PerformanceAdjustmentInput[]>();
  for (const adj of adjustments) {
    if (adj.billingMonth !== billingMonth) continue;
    const arr = adjByTeacher.get(adj.teacherId) || [];
    arr.push(adj);
    adjByTeacher.set(adj.teacherId, arr);
  }

  // Pre-parse PUBLISHED AwardRolls ONLY (Draft rolls and Homework are strictly excluded)
  const parsedRolls = awardRolls
    .filter((r) => r.isPublished && (!currentSession || r.session === currentSession))
    .map((r) => {
      const subjects = safeParseJson<string[]>(r.subjectsJson, []);
      const marks = safeParseJson<Record<string, Record<string, string>>>(
        r.marksJson,
        {}
      );
      const maxMarks = Math.max(1, r.maxMarksPerSubject || 50);
      const passMarks =
        r.passMarksPerSubject !== null && r.passMarksPerSubject !== undefined
          ? r.passMarksPerSubject
          : Math.ceil(maxMarks * 0.33);
      return {
        ...r,
        subjects,
        marks,
        maxMarks,
        passMarks,
      };
    });

  const summaries: TeacherPerformanceSummary[] = teachers.map((teacher) => {
    const tLeaves = leavesByTeacher.get(teacher.id) || [];
    const tAdjs = adjByTeacher.get(teacher.id) || [];

    const approvedDates = getApprovedLeaveDatesInMonth(tLeaves, billingMonth);
    const approvedLeaveDays = approvedDates.size;
    const extraFullDays = countUniqueManualFullDaysInMonth(
      tAdjs,
      approvedDates,
      billingMonth
    );
    const totalFullDayLeaves = approvedLeaveDays + extraFullDays;

    let lateCount = 0;
    let earlyCount = 0;
    let missedMinutes = 0;
    const punctualityEvents: PunctualityEventDetail[] = [];

    for (const dt of Array.from(approvedDates).sort()) {
      const matchingLeave = tLeaves.find(
        (l) => l.status === "Approved" && l.fromDate <= dt && l.toDate >= dt
      );
      punctualityEvents.push({
        id: `lv-${dt}`,
        date: dt,
        kind: "APPROVED_LEAVE",
        label: "Approved Leave",
        detail: matchingLeave?.leaveType || "Full-day leave",
        missedMinutes: 0,
      });
    }

    const seenManualDates = new Set<string>();
    for (const adj of tAdjs) {
      if (adj.kind === "FULL_DAY") {
        if (!approvedDates.has(adj.entryDate) && !seenManualDates.has(adj.entryDate)) {
          seenManualDates.add(adj.entryDate);
          punctualityEvents.push({
            id: adj.id,
            date: adj.entryDate,
            kind: "MANUAL_LEAVE",
            label: "Full-Day Absence",
            detail: adj.note || "Marked absent in register",
            missedMinutes: adj.missedMinutes || 0,
          });
        }
      } else if (adj.kind === "LATE_ENTRY") {
        lateCount += 1;
        missedMinutes += Math.max(0, adj.missedMinutes || 0);
        punctualityEvents.push({
          id: adj.id,
          date: adj.entryDate,
          kind: "LATE_ENTRY",
          label: "Late Arrival",
          detail: adj.departureTime
            ? `Arrived at ${adj.departureTime}${adj.missedMinutes ? ` (${adj.missedMinutes}m missed)` : ""}`
            : adj.note || "Late entry logged",
          missedMinutes: Math.max(0, adj.missedMinutes || 0),
        });
      } else if (adj.kind === "HALF_DAY") {
        earlyCount += 1;
        missedMinutes += Math.max(0, adj.missedMinutes || 0);
        punctualityEvents.push({
          id: adj.id,
          date: adj.entryDate,
          kind: "HALF_DAY",
          label: "Early Departure",
          detail: adj.departureTime
            ? `Left at ${adj.departureTime}${adj.missedMinutes ? ` (${adj.missedMinutes}m missed)` : ""}`
            : adj.note || "Half-day logged",
          missedMinutes: Math.max(0, adj.missedMinutes || 0),
        });
      }
    }

    punctualityEvents.sort((a, b) => b.date.localeCompare(a.date));

    const punctualityScore = computePunctualityScore({
      totalFullDayLeaves,
      lateCount,
      earlyCount,
      missedMinutes,
    });

    // Academic / Exam Result evaluation (strictly AwardRoll only)
    const normSubjects = normalizeTeacherSubjects(teacher.subjects);
    const subjectResults: SubjectResultMetric[] = [];

    for (const roll of parsedRolls) {
      if (
        !params.subjectOwner && !doesTeacherTeachClass(
          teacher.classesTaught,
          teacher.formTeacherClass,
          roll.className
        )
      ) {
        continue;
      }

      const rollSubjects = roll.subjects.length > 0 ? roll.subjects : [];
      for (const rollSubj of rollSubjects) {
        const canonRollSubj = canonicalizeAwardSubject(rollSubj);
        const teachesThisSubject = params.subjectOwner
          ? params.subjectOwner(roll.id, rollSubj) === teacher.id
          : normSubjects.length === 0
            ? teacher.formTeacherClass === roll.className
            : normSubjects.includes(canonRollSubj);

        if (!teachesThisSubject) continue;

        let appeared = 0;
        let absentCount = 0;
        let passed = 0;
        let distinctions = 0;
        let sumScore = 0;

        for (const studentMarks of Object.values(roll.marks)) {
          if (!studentMarks || typeof studentMarks !== "object") continue;
          const rawVal = (studentMarks[rollSubj] ?? "").toString().trim();
          if (!rawVal) continue;

          if (/^ab/i.test(rawVal)) {
            absentCount += 1;
            continue;
          }

          const numeric = Number(rawVal);
          if (!Number.isFinite(numeric) || numeric < 0 || numeric > roll.maxMarks) continue;

          appeared += 1;
          sumScore += numeric;
          if (numeric >= roll.passMarks) passed += 1;
          if (numeric / roll.maxMarks >= 0.75) distinctions += 1;
        }

        if (appeared === 0) continue;

        const passPct = Math.round((passed / appeared) * 1000) / 10;
        const avgPct =
          Math.round((sumScore / (appeared * roll.maxMarks)) * 1000) / 10;

        subjectResults.push({
          rollId: roll.id,
          className: roll.className,
          examName: roll.examName,
          subject: rollSubj,
          isPublished: roll.isPublished,
          appeared,
          absentCount,
          passed,
          distinctions,
          maxMarksPerSubject: roll.maxMarks,
          passMarksPerSubject: roll.passMarks,
          passPct,
          avgPct,
        });
      }
    }

    const hasExamData = subjectResults.length > 0;
    let totalStudentsAppeared = 0;
    let totalPassed = 0;
    let totalDistinctions = 0;
    let weightedAvgAccumulator = 0;

    for (const sr of subjectResults) {
      totalStudentsAppeared += sr.appeared;
      totalPassed += sr.passed;
      totalDistinctions += sr.distinctions;
      weightedAvgAccumulator += sr.avgPct * sr.appeared;
    }

    const resultPassPct =
      hasExamData && totalStudentsAppeared > 0
        ? Math.round((totalPassed / totalStudentsAppeared) * 1000) / 10
        : null;
    const resultAvgPct =
      hasExamData && totalStudentsAppeared > 0
        ? Math.round((weightedAvgAccumulator / totalStudentsAppeared) * 10) / 10
        : null;

    const academicScore =
      resultPassPct !== null && resultAvgPct !== null
        ? Math.round(resultPassPct * 0.55 + resultAvgPct * 0.45)
        : null;

    const principalRating = summarizePrincipalRating(
      principalReviews[teacher.id],
      reviewerNames,
      viewerTeacherId
    );
    const canBeRatedByPrincipal =
      !excluded(teacher.teacherCode, teacher.fullName) &&
      teacher.id !== viewerTeacherId;

    const overallScore =
      academicScore !== null && principalRating !== null
        ? Math.round(
            academicScore * 0.55 +
              punctualityScore * 0.25 +
              principalRating.scorePct * 0.2
          )
        : academicScore !== null
          ? Math.round(academicScore * 0.6 + punctualityScore * 0.4)
          : principalRating !== null
            ? Math.round(
                punctualityScore * 0.65 + principalRating.scorePct * 0.35
              )
            : punctualityScore;

    const isAcademicStaff = inferAcademicStaff(teacher) || hasExamData;
    const staffCategory: StaffPerformanceCategory = isAcademicStaff
      ? "Teaching"
      : "Admin";
    const evaluationBasis: PerformanceEvaluationBasis =
      hasExamData && principalRating !== null
        ? "COMBINED_WITH_PRINCIPAL"
        : hasExamData
          ? "COMBINED"
          : principalRating !== null
            ? "PUNCTUALITY_AND_PRINCIPAL"
            : isAcademicStaff
              ? "PUNCTUALITY_AWAITING_EXAMS"
              : "PUNCTUALITY_ADMIN";

    return {
      teacherId: teacher.id,
      teacherCode: teacher.teacherCode,
      fullName: teacher.fullName,
      roleSummary: teacher.roleSummary,
      staffCategory,
      evaluationBasis,
      classesTaught: teacher.classesTaught,
      formTeacherClass: teacher.formTeacherClass,
      subjects: teacher.subjects,
      normalizedSubjects: normSubjects,
      hasPhoto: Boolean(teacher.photoData),
      isAcademicStaff,
      billingMonth,
      daysInMonth,
      approvedLeaveDays,
      extraFullDays,
      totalFullDayLeaves,
      lateCount,
      earlyCount,
      missedMinutes,
      punctualityScore,
      punctualityEvents,
      hasExamData,
      examsEvaluated: new Set(subjectResults.map((s) => `${s.className}:${s.examName}`)).size,
      totalStudentsAppeared,
      totalPassed,
      totalDistinctions,
      resultPassPct,
      resultAvgPct,
      academicScore,
      subjectResults,
      principalRating,
      canBeRatedByPrincipal,
      overallScore,
      tier: getPerformanceTier(overallScore),
    };
  });

  const supportSummaries: TeacherPerformanceSummary[] = supportStaff.map((s) => {
    const tAdjs = adjByTeacher.get(s.id) || [];
    const emptyApproved = new Set<string>();
    const extraFullDays = countUniqueManualFullDaysInMonth(
      tAdjs,
      emptyApproved,
      billingMonth
    );
    const totalFullDayLeaves = extraFullDays;

    let lateCount = 0;
    let earlyCount = 0;
    let missedMinutes = 0;
    const punctualityEvents: PunctualityEventDetail[] = [];

    const seenManualDates = new Set<string>();
    for (const adj of tAdjs) {
      if (adj.kind === "FULL_DAY") {
        if (!seenManualDates.has(adj.entryDate)) {
          seenManualDates.add(adj.entryDate);
          punctualityEvents.push({
            id: adj.id,
            date: adj.entryDate,
            kind: "MANUAL_LEAVE",
            label: "Full-Day Absence",
            detail: adj.note || "Marked absent in register",
            missedMinutes: adj.missedMinutes || 0,
          });
        }
      } else if (adj.kind === "LATE_ENTRY") {
        lateCount += 1;
        missedMinutes += Math.max(0, adj.missedMinutes || 0);
        punctualityEvents.push({
          id: adj.id,
          date: adj.entryDate,
          kind: "LATE_ENTRY",
          label: "Late Arrival",
          detail: adj.departureTime
            ? `Arrived at ${adj.departureTime}${adj.missedMinutes ? ` (${adj.missedMinutes}m missed)` : ""}`
            : adj.note || "Late entry logged",
          missedMinutes: Math.max(0, adj.missedMinutes || 0),
        });
      } else if (adj.kind === "HALF_DAY") {
        earlyCount += 1;
        missedMinutes += Math.max(0, adj.missedMinutes || 0);
        punctualityEvents.push({
          id: adj.id,
          date: adj.entryDate,
          kind: "HALF_DAY",
          label: "Early Departure",
          detail: adj.departureTime
            ? `Left at ${adj.departureTime}${adj.missedMinutes ? ` (${adj.missedMinutes}m missed)` : ""}`
            : adj.note || "Half-day logged",
          missedMinutes: Math.max(0, adj.missedMinutes || 0),
        });
      }
    }

    punctualityEvents.sort((a, b) => b.date.localeCompare(a.date));

    const punctualityScore = computePunctualityScore({
      totalFullDayLeaves,
      lateCount,
      earlyCount,
      missedMinutes,
    });

    const roleLabel =
      s.staffType === "Driver"
        ? "School Bus Driver"
        : s.staffType === "Peon"
          ? "School Peon / Helper"
          : `Support Staff (${s.staffType || "Other"})`;

    return {
      teacherId: s.id,
      teacherCode: s.staffCode,
      fullName: s.fullName,
      roleSummary: roleLabel,
      staffCategory: "Support",
      evaluationBasis: "PUNCTUALITY_SUPPORT",
      classesTaught: "School Operations & Support",
      formTeacherClass: null,
      subjects: "",
      normalizedSubjects: [],
      hasPhoto: false,
      isAcademicStaff: false,
      billingMonth,
      daysInMonth,
      approvedLeaveDays: 0,
      extraFullDays,
      totalFullDayLeaves,
      lateCount,
      earlyCount,
      missedMinutes,
      punctualityScore,
      punctualityEvents,
      hasExamData: false,
      examsEvaluated: 0,
      totalStudentsAppeared: 0,
      totalPassed: 0,
      totalDistinctions: 0,
      resultPassPct: null,
      resultAvgPct: null,
      academicScore: null,
      subjectResults: [],
      principalRating: null,
      canBeRatedByPrincipal: false,
      overallScore: punctualityScore,
      tier: getPerformanceTier(punctualityScore),
    };
  });

  const allSummaries = [...summaries, ...supportSummaries];

  const categoryPriority: Record<StaffPerformanceCategory, number> = {
    Teaching: 0,
    Admin: 1,
    Support: 2,
  };

  // Sort evaluated teachers first, then by category priority, then by overall score, then alphabetically
  allSummaries.sort((a, b) => {
    if (Number(b.hasExamData) !== Number(a.hasExamData)) {
      return Number(b.hasExamData) - Number(a.hasExamData);
    }
    if (categoryPriority[a.staffCategory] !== categoryPriority[b.staffCategory]) {
      return categoryPriority[a.staffCategory] - categoryPriority[b.staffCategory];
    }
    if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
    return a.fullName.localeCompare(b.fullName);
  });

  const teachingStaff = allSummaries.filter((s) => s.staffCategory === "Teaching");
  const adminStaff = allSummaries.filter((s) => s.staffCategory === "Admin");
  const supportStaffRows = allSummaries.filter((s) => s.staffCategory === "Support");
  const withResults = allSummaries.filter((s) => s.hasExamData);
  const awaitingExamCount = teachingStaff.filter((s) => !s.hasExamData).length;
  const rateableStaff = allSummaries.filter((s) => s.canBeRatedByPrincipal);
  const ratedByPrincipal = allSummaries.filter((s) => s.principalRating !== null);
  const avgPrincipalRatingPct =
    ratedByPrincipal.length > 0
      ? Math.round(
          ratedByPrincipal.reduce(
            (acc, s) => acc + (s.principalRating?.scorePct ?? 0),
            0
          ) / ratedByPrincipal.length
        )
      : null;
  const avgPrincipalStars =
    ratedByPrincipal.length > 0
      ? Math.round(
          (ratedByPrincipal.reduce(
            (acc, s) => acc + (s.principalRating?.averageStars ?? 0),
            0
          ) /
            ratedByPrincipal.length) *
            10
        ) / 10
      : null;

  const avgPunctualityScore =
    allSummaries.length > 0
      ? Math.round(
          allSummaries.reduce((acc, s) => acc + s.punctualityScore, 0) /
            allSummaries.length
        )
      : 100;

  const totalLeavesCount = allSummaries.reduce(
    (acc, s) => acc + s.totalFullDayLeaves,
    0
  );
  const totalLateEarlyCount = allSummaries.reduce(
    (acc, s) => acc + s.lateCount + s.earlyCount,
    0
  );

  const avgResultPassPct =
    withResults.length > 0
      ? Math.round(
          (withResults.reduce((acc, s) => acc + (s.resultPassPct ?? 0), 0) /
            withResults.length) *
            10
        ) / 10
      : null;

  const avgResultAvgPct =
    withResults.length > 0
      ? Math.round(
          (withResults.reduce((acc, s) => acc + (s.resultAvgPct ?? 0), 0) /
            withResults.length) *
            10
        ) / 10
      : null;

  const avgOverallScore =
    allSummaries.length > 0
      ? Math.round(
          allSummaries.reduce((acc, s) => acc + s.overallScore, 0) /
            allSummaries.length
        )
      : 100;

  const tierCounts: Record<PerformanceTier, number> = {
    Excellent: 0,
    Strong: 0,
    Satisfactory: 0,
    "Needs Attention": 0,
  };
  for (const s of allSummaries) {
    tierCounts[s.tier] += 1;
  }

  return {
    teachers: allSummaries,
    overview: {
      billingMonth,
      currentSession,
      totalTeachers: allSummaries.length,
      teachingStaffCount: teachingStaff.length,
      adminStaffCount: adminStaff.length,
      supportStaffCount: supportStaffRows.length,
      evaluatedWithResultsCount: withResults.length,
      awaitingExamCount,
      ratedByPrincipalCount: ratedByPrincipal.length,
      rateableStaffCount: rateableStaff.length,
      avgPrincipalRatingPct,
      avgPrincipalStars,
      avgPunctualityScore,
      totalLeavesCount,
      totalLateEarlyCount,
      avgResultPassPct,
      avgResultAvgPct,
      avgOverallScore,
      perfectPunctualityCount: allSummaries.filter((s) => s.punctualityScore === 100)
        .length,
      tierCounts,
    },
  };
}
