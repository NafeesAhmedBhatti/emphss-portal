/**
 * Pure, deterministic helpers for the Official EMPHSS Award Roll:
 * - Absent normalization ("a" / "ab" / "absent" -> uppercase "AB")
 * - Safe numeric mark entry validation
 * - 4-way spreadsheet keyboard cell navigation (Up/Down/Left/Right/Enter)
 * - Class Top 3 Merit Toppers calculation with fair tie handling
 */

export interface AwardRollStudentLite {
  id: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
}

export interface AwardRollTopper {
  rank: 1 | 2 | 3;
  studentId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
}

const ABSENT_PATTERN = /^A(?:B+|BS(?:E(?:N(?:T)?)?)?)?$/i;

/**
 * Returns true if the mark represents an Absent entry ("A", "AB", "ABS", "ABSENT", case-insensitive).
 */
export function isAbsentMark(raw: string | null | undefined): boolean {
  const cleaned = String(raw ?? "").trim().toUpperCase();
  if (!cleaned) return false;
  return (
    cleaned === "A" ||
    cleaned === "AB" ||
    cleaned === "ABS" ||
    cleaned === "ABSENT"
  );
}

/**
 * Formats any stored or typed mark for display/printing:
 * - Absent variants ("a", "A", "ab", "AB", "absent") -> uppercase "AB"
 * - Blank -> ""
 * - Numeric -> trimmed original string
 */
export function formatDisplayMark(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "").trim();
  if (!cleaned) return "";
  if (isAbsentMark(cleaned)) return "AB";
  return cleaned;
}

/**
 * Normalizes live keyboard input inside an Award Roll mark cell:
 * - Typing "a", "A", "ab", "AB", or pasting "absent" immediately converts to uppercase "AB".
 * - Pressing Backspace when cell already contains "AB" (yielding "A") clears the cell cleanly to "".
 * - Numeric values are validated against [0, maxMarks] with up to 2 decimal places.
 */
export function normalizeAwardMarkInput(
  raw: string,
  prevValue: string | null | undefined,
  maxMarks: number
): { ok: true; value: string } | { ok: false } {
  const trimmed = raw.trim().toUpperCase();
  const prevFormatted = formatDisplayMark(prevValue);

  if (trimmed === "") {
    return { ok: true, value: "" };
  }

  // Pressing Backspace on "AB" produces "A" — clear the cell in 1 tap instead of trapping the user
  if (prevFormatted === "AB" && trimmed === "A") {
    return { ok: true, value: "" };
  }

  // Typing "a", "ab", "abb" (instinctively hitting 'b' right after auto-expanded "AB"), "abs", or pasting "absent"
  if (ABSENT_PATTERN.test(trimmed)) {
    return { ok: true, value: "AB" };
  }

  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{0,2})$/.test(trimmed)) {
    return { ok: false };
  }

  if (trimmed === ".") {
    return { ok: true, value: "." };
  }

  const num = Number(trimmed);
  if (Number.isNaN(num) || num < 0 || num > maxMarks) {
    return { ok: false };
  }

  return { ok: true, value: trimmed };
}

/**
 * Computes the next (row, col) coordinate for spreadsheet-style keyboard navigation.
 * Returns null if the key is not a navigation key or if already at the boundary.
 */
export function getNextGridCell(
  row: number,
  col: number,
  rowCount: number,
  colCount: number,
  key: string,
  shiftKey = false
): { row: number; col: number } | null {
  if (rowCount <= 0 || colCount <= 0) return null;

  switch (key) {
    case "ArrowUp":
      return row > 0 ? { row: row - 1, col } : null;
    case "ArrowDown":
      return row < rowCount - 1 ? { row: row + 1, col } : null;
    case "ArrowLeft":
      return col > 0 ? { row, col: col - 1 } : null;
    case "ArrowRight":
      return col < colCount - 1 ? { row, col: col + 1 } : null;
    case "Enter":
      if (shiftKey) {
        return row > 0 ? { row: row - 1, col } : null;
      }
      return row < rowCount - 1 ? { row: row + 1, col } : null;
    default:
      return null;
  }
}

/**
 * Computes the Top 3 Class Toppers (1st, 2nd, 3rd) for an Award Roll.
 * - Requires zero absent subjects among active entered subjects and passing marks (>= passMarks) in every active subject.
 * - Works cleanly even on partially filled drafts (evaluates against subjects that have at least one mark entered in the class).
 * - Preserves fair ties: if two students have identical total marks and percentage, they share the same rank.
 */
export function computeAwardRollToppers(
  students: AwardRollStudentLite[],
  subjects: string[],
  marks: Record<string, Record<string, string>>,
  maxMarksPerSubject: number,
  passMarksPerSubject: number
): AwardRollTopper[] {
  if (students.length === 0 || subjects.length === 0 || maxMarksPerSubject <= 0) {
    return [];
  }

  // Only require subjects that have at least one mark entered across the class
  const activeSubjects = subjects.filter((sub) =>
    students.some((stu) => String(marks[stu.id]?.[sub] ?? "").trim() !== "")
  );
  if (activeSubjects.length === 0) return [];

  const totalMax = activeSubjects.length * maxMarksPerSubject;
  const candidates: Array<Omit<AwardRollTopper, "rank">> = [];

  for (const stu of students) {
    let totalObtained = 0;
    let passedAll = true;
    let enteredCount = 0;

    for (const sub of activeSubjects) {
      const raw = formatDisplayMark(marks[stu.id]?.[sub]);
      if (!raw || raw === "AB") {
        passedAll = false;
        break;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < passMarksPerSubject || num > maxMarksPerSubject) {
        passedAll = false;
        break;
      }
      totalObtained += num;
      enteredCount += 1;
    }

    if (passedAll && enteredCount === activeSubjects.length && totalObtained > 0) {
      // Preserve clean precision (up to 2 decimals without floating point noise)
      const cleanObtained = Number(totalObtained.toFixed(2));
      const pct = Number(((cleanObtained / totalMax) * 100).toFixed(2));
      candidates.push({
        studentId: stu.id,
        rollNumber: stu.rollNumber,
        studentName: stu.studentName,
        fatherName: stu.fatherName,
        totalObtained: cleanObtained,
        totalMax,
        percentage: pct,
      });
    }
  }

  candidates.sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
    if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
    return a.studentName.localeCompare(b.studentName);
  });

  const toppers: AwardRollTopper[] = [];
  let currentRank = 0;
  let lastObtained: number | null = null;
  let lastPct: number | null = null;

  for (const stu of candidates) {
    const isTie =
      lastObtained !== null &&
      lastPct !== null &&
      Math.abs(stu.totalObtained - lastObtained) <= 0.001 &&
      Math.abs(stu.percentage - lastPct) <= 0.001;

    if (!isTie) {
      currentRank += 1;
      lastObtained = stu.totalObtained;
      lastPct = stu.percentage;
    }

    if (currentRank > 3) break;
    toppers.push({
      ...stu,
      rank: currentRank as 1 | 2 | 3,
    });
  }

  return toppers;
}

export function formatRankOrdinal(rank: 1 | 2 | 3): string {
  if (rank === 1) return "1st";
  if (rank === 2) return "2nd";
  return "3rd";
}
