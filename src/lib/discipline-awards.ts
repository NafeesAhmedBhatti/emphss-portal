const CLASS_ORDER = [
  "Nursery",
  "LKG",
  "UKG",
  "1st",
  "2nd (Section A)",
  "2nd (Section B)",
  "3rd (Section A)",
  "3rd (Section B)",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th (Section A)",
  "8th (Section B)",
  "9th",
  "10th",
  "11th (Arts)",
  "11th (Medical)",
  "12th (Arts)",
  "12th (Medical)",
] as const;

export type AwardTrack = "SENIOR_11_12" | "MAIN_N_10";

export const AWARD_TRACKS: Record<
  AwardTrack,
  {
    key: AwardTrack;
    label: string;
    shortLabel: string;
    defaultTitle: string;
    badgeLabel: string;
    description: string;
  }
> = {
  SENIOR_11_12: {
    key: "SENIOR_11_12",
    label: "Senior Wing (Class 11th & 12th)",
    shortLabel: "11th–12th Farewell",
    defaultTitle: "Senior Wing Star of the Batch",
    badgeLabel: "Class 11th & 12th • Direct Winner",
    description:
      "Direct 1-Round Farewell Voting for Class 11th & 12th — selects #1 Winner directly (automatic tie-breaker runoff only if Top 2 tie).",
  },
  MAIN_N_10: {
    key: "MAIN_N_10",
    label: "Main School (Nursery – Class 10th)",
    shortLabel: "Nursery–10th Annual",
    defaultTitle: "EMPHSS Student of the Year",
    badgeLabel: "Nursery – Class 10th",
    description:
      "Annual Student of the Year Track for Nursery to Class 10th — open before Result Day (all students including 11th–12th & teachers can vote).",
  },
};

export function isSeniorClass(className: string): boolean {
  const c = (className || "").trim();
  return c.startsWith("11th") || c.startsWith("12th");
}

export function isClassInTrack(className: string, track: AwardTrack): boolean {
  if (track === "SENIOR_11_12") return isSeniorClass(className);
  return !isSeniorClass(className);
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
}

export interface DisciplineSummary {
  hasRatings: boolean;
  pct: number;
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
  const avgScore = Number((sumTotal / n).toFixed(1));
  const pct = Math.round((sumTotal / (n * 20)) * 100);
  const uniformPct = Math.round((sumUniform / (n * 5)) * 100);
  const behaviorPct = Math.round((sumBehavior / (n * 5)) * 100);
  const disciplinePct = Math.round((sumDiscipline / (n * 5)) * 100);
  const regularityPct = Math.round((sumRegularity / (n * 5)) * 100);
  const latestNote = sorted.find((r) => (r.note || "").trim())?.note?.trim() || "";

  return {
    hasRatings: true,
    pct,
    uniformPct,
    behaviorPct,
    disciplinePct,
    regularityPct,
    avgScore,
    monthsRated: n,
    badge: getDisciplineBadge(pct),
    latestNote,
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
  avgScore: number;
  monthsRated: number;
  uniformPct: number;
  behaviorPct: number;
  disciplinePillarPct: number;
  regularityPct: number;
  badge: { label: string; tone: "emerald" | "blue" | "amber" | "rose" };
  rankInClass: number;
  qualified: boolean;
}

/**
 * Computes Class-wise Top 3 Disciplined Students for a given track (or all classes).
 * Uses dynamic 60% rule against the max months rated in that class so Session 2026-27
 * (Dec/Jan/Feb) works immediately even with 1–3 months of ratings!
 */
export function computeClassTop3ByTrack(
  students: SimpleStudentInfo[],
  ratings: DisciplineRatingRow[],
  track?: AwardTrack
): Array<{
  className: string;
  totalStudents: number;
  ratedStudents: number;
  maxMonthsInClass: number;
  top3: RankedDisciplineStudent[];
}> {
  const byStudent = new Map<string, DisciplineRatingRow[]>();
  for (const r of ratings) {
    const arr = byStudent.get(r.studentId) || [];
    arr.push(r);
    byStudent.set(r.studentId, arr);
  }

  const classesToScan = CLASS_ORDER.filter((cls) =>
    track ? isClassInTrack(cls, track) : true
  );

  const output: Array<{
    className: string;
    totalStudents: number;
    ratedStudents: number;
    maxMonthsInClass: number;
    top3: RankedDisciplineStudent[];
  }> = [];

  for (const cls of classesToScan) {
    const classStudents = students.filter((s) => s.currentClass === cls);
    if (classStudents.length === 0) continue;

    let maxMonthsInClass = 0;
    const scored = classStudents
      .map((stu) => {
        const rows = byStudent.get(stu.id) || [];
        if (rows.length > maxMonthsInClass) maxMonthsInClass = rows.length;
        const summary = computeDisciplineSummary(rows);
        return { stu, summary };
      })
      .filter((x) => x.summary.hasRatings);

    const minMonthsRequired =
      maxMonthsInClass > 0 ? Math.max(1, Math.ceil(maxMonthsInClass * 0.6)) : 1;

    const qualified = scored
      .filter((x) => x.summary.monthsRated >= minMonthsRequired)
      .sort((a, b) => {
        if (b.summary.pct !== a.summary.pct) return b.summary.pct - a.summary.pct;
        if (b.summary.avgScore !== a.summary.avgScore)
          return b.summary.avgScore - a.summary.avgScore;
        if (b.summary.monthsRated !== a.summary.monthsRated)
          return b.summary.monthsRated - a.summary.monthsRated;
        return a.stu.rollNumber - b.stu.rollNumber;
      });

    const top3: RankedDisciplineStudent[] = qualified
      .slice(0, 3)
      .map((item, idx) => ({
        studentId: item.stu.id,
        referenceId: item.stu.referenceId,
        studentName: item.stu.studentName,
        fatherName: item.stu.fatherName,
        currentClass: item.stu.currentClass,
        rollNumber: item.stu.rollNumber,
        photoData: item.stu.photoData,
        disciplinePct: item.summary.pct,
        avgScore: item.summary.avgScore,
        monthsRated: item.summary.monthsRated,
        uniformPct: item.summary.uniformPct,
        behaviorPct: item.summary.behaviorPct,
        disciplinePillarPct: item.summary.disciplinePct,
        regularityPct: item.summary.regularityPct,
        badge: item.summary.badge,
        rankInClass: idx + 1,
        qualified: true,
      }));

    output.push({
      className: cls,
      totalStudents: classStudents.length,
      ratedStudents: scored.length,
      maxMonthsInClass,
      top3,
    });
  }

  return output;
}

export interface VoteTallyItem {
  studentId: string;
  studentVotes: number;
  teacherVotes: number;
  totalVotes: number;
  totalPoints: number;
  disciplinePct: number;
}

export function tallyVotes(
  nomineeIds: string[],
  votes: Array<{
    nomineeStudentId: string;
    voterType: string;
    weight: number;
  }>,
  disciplinePctByStudent: Map<string, number>
): VoteTallyItem[] {
  const map = new Map<string, VoteTallyItem>();
  for (const id of nomineeIds) {
    map.set(id, {
      studentId: id,
      studentVotes: 0,
      teacherVotes: 0,
      totalVotes: 0,
      totalPoints: 0,
      disciplinePct: disciplinePctByStudent.get(id) ?? 0,
    });
  }

  for (const v of votes) {
    const entry = map.get(v.nomineeStudentId);
    if (!entry) continue;
    if (v.voterType === "TEACHER") entry.teacherVotes += 1;
    else entry.studentVotes += 1;
    entry.totalVotes += 1;
    entry.totalPoints += v.weight || 1;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.disciplinePct !== a.disciplinePct)
      return b.disciplinePct - a.disciplinePct;
    if (b.teacherVotes !== a.teacherVotes) return b.teacherVotes - a.teacherVotes;
    return b.studentVotes - a.studentVotes;
  });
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
