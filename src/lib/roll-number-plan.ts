export interface RollNumberCandidate {
  id: string;
  currentClass: string;
  studentName: string;
  fatherName?: string | null;
  rollNumber: number;
}

export interface PlannedRollUpdate {
  id: string;
  currentClass: string;
  rollNumber: number;
}

export interface ClassRollPlan {
  updates: PlannedRollUpdate[];
  classesUpdated: number;
  rollByStudentId: Record<string, number>;
}

/**
 * Deterministic A -> Z comparator matching EMPHSS Roll Number Register:
 * 1. Trimmed studentName (case-insensitive English locale)
 * 2. Tie-breaker: trimmed fatherName (case-insensitive)
 * 3. Final tie-breaker: id (guaranteed unique & stable)
 */
export function compareStudentsAlphabetically(
  a: Pick<RollNumberCandidate, "id" | "studentName" | "fatherName">,
  b: Pick<RollNumberCandidate, "id" | "studentName" | "fatherName">
): number {
  const nameA = (a.studentName || "").trim();
  const nameB = (b.studentName || "").trim();
  const byName = nameA.localeCompare(nameB, "en", { sensitivity: "base" });
  if (byName !== 0) return byName;

  const fatherA = (a.fatherName || "").trim();
  const fatherB = (b.fatherName || "").trim();
  const byFather = fatherA.localeCompare(fatherB, "en", { sensitivity: "base" });
  if (byFather !== 0) return byFather;

  return a.id.localeCompare(b.id);
}

/**
 * Computes exact A -> Z roll numbers (#1..N) independently per class,
 * returning only rows whose rollNumber actually needs to change.
 */
export function planClassRollNumbers(
  students: RollNumberCandidate[]
): ClassRollPlan {
  const byClass = new Map<string, RollNumberCandidate[]>();
  for (const s of students) {
    const list = byClass.get(s.currentClass) ?? [];
    list.push(s);
    byClass.set(s.currentClass, list);
  }

  const updates: PlannedRollUpdate[] = [];
  const rollByStudentId: Record<string, number> = {};
  let classesUpdated = 0;

  for (const [cls, list] of byClass.entries()) {
    if (list.length === 0) continue;
    const sorted = [...list].sort(compareStudentsAlphabetically);
    let classChanged = false;
    sorted.forEach((stu, idx) => {
      const nextRoll = idx + 1;
      rollByStudentId[stu.id] = nextRoll;
      if (stu.rollNumber !== nextRoll) {
        updates.push({
          id: stu.id,
          currentClass: cls,
          rollNumber: nextRoll,
        });
        classChanged = true;
      }
    });
    if (classChanged) classesUpdated += 1;
  }

  return { updates, classesUpdated, rollByStudentId };
}

export function isClassTenth(className: string): boolean {
  return className === "10th" || className.startsWith("10th (Section ");
}

/**
 * Returns active Class 10th student IDs that are NOT marked as Held Back.
 * Used as a safety guard so Auto-All promotion never merges incoming Class 9th
 * students into Class 10th while current Class 10th students are still awaiting
 * their 11th Stream Selection.
 */
export function findUnpromotedTenthStudents(
  students: Array<{ id: string; currentClass: string }>,
  heldBackIds: Iterable<string> = []
): string[] {
  const heldSet = heldBackIds instanceof Set ? heldBackIds : new Set(heldBackIds);
  return students
    .filter((s) => isClassTenth(s.currentClass) && !heldSet.has(s.id))
    .map((s) => s.id);
}

