/**
 * Official JKBOSE (Jammu & Kashmir Board of School Education)
 * Division & 9-Point Grading criteria for Class 10th, 11th & 12th.
 *
 * Official Division brackets (Aggregate %):
 *  - 75% – 100%  : Distinction  (Highest official JKBOSE division)
 *  - 60% – 74.9% : 1st Division
 *  - 48% – 59.9% : 2nd Division
 *  - 36% – 47.9% : 3rd Division (Class 11th / 12th; 33% – 47.9% for Class 10th)
 *  - Below pass  : Reappear
 *
 * Official JKBOSE 9-Point Grade Scale:
 *  - 90% – 100%  : A1 (Outstanding)
 *  - 80% – 89.9% : A2 (Excellent)
 *  - 70% – 79.9% : B1 (Very Good)
 *  - 60% – 69.9% : B2 (Good)
 *  - 50% – 59.9% : C1 (Above Average)
 *  - 40% – 49.9% : C2 (Average)
 *  - 33/36–39.9% : D  (Pass)
 *  - Below pass  : E  (Reappear)
 */

export function getJkbosePassThreshold(boardClass?: string): number {
  return boardClass === "10th" ? 33 : 36;
}

export function formatBoardPercentage(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return "0%";
  const rounded = Number(pct.toFixed(2));
  return `${Number.isInteger(rounded) ? rounded : Number(rounded.toFixed(2))}%`;
}

export function computeJkboseDivision(
  pct: number,
  resultStatus: string,
  boardClass?: string
): string {
  if (resultStatus === "ABSENT") return "Absent";
  const passMin = getJkbosePassThreshold(boardClass);
  if (resultStatus === "REAPPEAR" || pct < passMin) return "Reappear";
  if (pct >= 90) return "Position";
  if (pct >= 75) return "Distinction";
  if (pct >= 60) return "1st Division";
  if (pct >= 48) return "2nd Division";
  return "3rd Division";
}

export function computeJkboseGrade(
  pct: number,
  resultStatus: string,
  boardClass?: string
): string {
  if (resultStatus === "ABSENT") return "AB";
  const passMin = getJkbosePassThreshold(boardClass);
  if (resultStatus === "REAPPEAR" || pct < passMin) return "E";
  if (pct >= 90) return "A1";
  if (pct >= 80) return "A2";
  if (pct >= 70) return "B1";
  if (pct >= 60) return "B2";
  if (pct >= 50) return "C1";
  if (pct >= 40) return "C2";
  return "D";
}

export interface RankedBoardItem {
  marksObtained: number;
  percentage: number;
  studentName: string;
  resultStatus: string;
}

/**
 * Sorts passed students strictly by highest percentage (then marksObtained, then name)
 * and assigns 1-based merit position (ties share rank).
 */
export function rankBoardPassedStudents<T extends RankedBoardItem>(
  entries: T[]
): Array<T & { meritRank: number; rank: number | null }> {
  const sorted = [...entries]
    .filter((e) => e.resultStatus === "PASS" && e.marksObtained > 0)
    .sort((a, b) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      if (b.marksObtained !== a.marksObtained)
        return b.marksObtained - a.marksObtained;
      return a.studentName.localeCompare(b.studentName);
    });

  const out: Array<T & { meritRank: number; rank: number | null }> = [];
  let currentRank = 0;
  let lastPct: number | null = null;
  let lastMarks: number | null = null;

  for (const stu of sorted) {
    const isTie =
      lastPct !== null &&
      lastMarks !== null &&
      Math.abs(stu.percentage - lastPct) <= 0.001 &&
      stu.marksObtained === lastMarks;
    if (!isTie) {
      currentRank += 1;
      lastPct = stu.percentage;
      lastMarks = stu.marksObtained;
    }
    out.push({
      ...stu,
      meritRank: currentRank,
      rank: currentRank <= 3 ? currentRank : null,
    });
  }

  return out;
}

export interface AnnualExamRollInput {
  examName: string;
  subjects: string[];
  maxMarksPerSubject: number;
  marksByStudentId: Record<string, Record<string, string | number | null | undefined>>;
}

export interface AnnualStudentInput {
  studentId: string;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
  photoData?: string | null;
}

export interface AnnualTopperResult {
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

/**
 * Pure, deterministic combined annual marks calculator for Nursery–Class 9th:
 * Sums ALL published exams (U1 + U2 + T1 + U3 + T2) for each student in a class,
 * enforces passing marks (>= 33% per subject in every exam, no absents),
 * and assigns 1st / 2nd / 3rd positions with competition tie-handling.
 */
export function computeClassAnnualCombinedCandidates(
  students: AnnualStudentInput[],
  rolls: AnnualExamRollInput[]
): Array<Omit<AnnualTopperResult, "rank">> {
  if (rolls.length === 0 || students.length === 0) return [];
  const candidates: Array<Omit<AnnualTopperResult, "rank">> = [];

  for (const stu of students) {
    let combinedObtained = 0;
    let combinedMax = 0;
    let passedAll = true;

    for (const roll of rolls) {
      const maxPerSub = roll.maxMarksPerSubject || 50;
      const passThreshold = Math.ceil(maxPerSub * 0.33);
      const stuMarks = roll.marksByStudentId[stu.studentId] || {};
      const keys = Object.keys(stuMarks);

      for (const sub of roll.subjects) {
        const subKey =
          keys.find(
            (k) => k.trim().toLowerCase() === sub.trim().toLowerCase()
          ) ?? sub;
        const raw = String(stuMarks[subKey] ?? "").trim().toUpperCase();
        if (!raw || raw === "AB" || raw === "A") {
          passedAll = false;
          break;
        }
        const num = Number(raw);
        if (Number.isNaN(num) || num < passThreshold || num > maxPerSub) {
          passedAll = false;
          break;
        }
        combinedObtained += num;
        combinedMax += maxPerSub;
      }
      if (!passedAll) break;
    }

    if (passedAll && combinedMax > 0) {
      const roundedObtained = Math.round(combinedObtained);
      const pct = Number(((roundedObtained / combinedMax) * 100).toFixed(2));
      candidates.push({
        studentId: stu.studentId,
        referenceId: stu.referenceId,
        rollNumber: stu.rollNumber,
        studentName: stu.studentName,
        fatherName: stu.fatherName,
        currentClass: stu.currentClass,
        photoData: stu.photoData ?? null,
        totalObtained: roundedObtained,
        totalMax: combinedMax,
        percentage: pct,
        division: computeJkboseDivision(pct, "PASS", "10th"),
      });
    }
  }

  return candidates;
}

export function assignAnnualTopThree(
  candidates: Array<Omit<AnnualTopperResult, "rank">>
): AnnualTopperResult[] {
  const sorted = [...candidates].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    if (b.totalObtained !== a.totalObtained)
      return b.totalObtained - a.totalObtained;
    return a.studentName.localeCompare(b.studentName);
  });

  const out: AnnualTopperResult[] = [];
  let currentRank = 0;
  let lastPct: number | null = null;
  let lastObt: number | null = null;

  for (const stu of sorted) {
    const isTie =
      lastPct !== null &&
      lastObt !== null &&
      Math.abs(stu.percentage - lastPct) <= 0.001 &&
      stu.totalObtained === lastObt;
    if (!isTie) {
      currentRank += 1;
      lastPct = stu.percentage;
      lastObt = stu.totalObtained;
    }
    if (currentRank > 3) break;
    out.push({ ...stu, rank: currentRank as 1 | 2 | 3 });
  }
  return out;
}
