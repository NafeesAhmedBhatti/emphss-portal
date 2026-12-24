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

export function computeJkboseDivision(
  pct: number,
  resultStatus: string,
  boardClass?: string
): string {
  if (resultStatus === "ABSENT") return "Absent";
  const passMin = getJkbosePassThreshold(boardClass);
  if (resultStatus === "REAPPEAR" || pct < passMin) return "Reappear";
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
