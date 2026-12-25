import { prisma } from "@/lib/prisma";
import {
  getNextClass,
  getSubjectsForClass,
  PASSED_OUT_STATUS,
} from "@/lib/constants";
import {
  findUnpromotedTenthStudents,
  isClassTenth,
  planClassRollNumbers,
} from "@/lib/roll-number-plan";

export interface AutoPromotionSummary {
  fromSession: string;
  toSession: string;
  promotedCount: number;
  heldBackCount: number;
  passedOutCount: number;
  skippedTenthCount?: number;
  renumberedStudents?: number;
  renumberedClasses?: number;
}

/**
 * Re-numbers all Active students in the given class(es) alphabetically (A -> Z)
 * starting from Roll #1. Uses PgBouncer-safe chunked transactions (25 rows/chunk)
 * and only updates students whose roll number actually changed.
 */
export async function renumberClassesAlphabetically(
  classNames: string[]
): Promise<{
  updatedStudents: number;
  classesUpdated: number;
  rollByStudentId: Record<string, number>;
}> {
  const uniqueClasses = Array.from(
    new Set(
      classNames
        .map((c) => c.trim())
        .filter((c) => c.length > 0 && c !== PASSED_OUT_STATUS)
    )
  );
  if (uniqueClasses.length === 0) {
    return { updatedStudents: 0, classesUpdated: 0, rollByStudentId: {} };
  }

  const activeStudents = await prisma.student.findMany({
    where: {
      status: "Active",
      currentClass: { in: uniqueClasses },
    },
    select: {
      id: true,
      currentClass: true,
      studentName: true,
      fatherName: true,
      rollNumber: true,
    },
  });

  const plan = planClassRollNumbers(activeStudents);

  for (let i = 0; i < plan.updates.length; i += 25) {
    const chunk = plan.updates.slice(i, i + 25);
    await prisma.$transaction(
      chunk.map((u) =>
        prisma.student.update({
          where: { id: u.id },
          data: { rollNumber: u.rollNumber },
        })
      )
    );
  }

  return {
    updatedStudents: plan.updates.length,
    classesUpdated: plan.classesUpdated,
    rollByStudentId: plan.rollByStudentId,
  };
}

/** Returns the academic session that starts in the given calendar year, e.g. 2027 -> "2027-28". */
export function sessionForStartYear(year: number): string {
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}

/** Current calendar year in IST. */
export function getIstYear(): number {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.getUTCFullYear();
}

function getIstDateStr(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

let lastAutoCheckAt = 0;

/**
 * Automatically opens Admissions and promotes all active students on or after
 * 1st February of the current academic session's ending year (e.g., 2027-02-01 for 2026-27 -> 2027-28).
 * Idempotent: runs only once per academic year once currentSession updates.
 */
export async function ensureFeb1AnnualRollover(): Promise<boolean> {
  const now = Date.now();
  if (now - lastAutoCheckAt < 60 * 60_000) return false;
  lastAutoCheckAt = now;

  try {
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true },
    });
    const currentSession = settings?.currentSession ?? "2026-27";
    const match = currentSession.match(/^(\d{4})-(\d{2})$/);
    if (!match) return false;

    const startYear = Number.parseInt(match[1], 10);
    const feb1Threshold = `${startYear + 1}-02-01`;
    const todayIst = getIstDateStr();

    if (todayIst >= feb1Threshold) {
      const nextSession = sessionForStartYear(startYear + 1);
      await runAutoPromotion(nextSession);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function ensureMarch15AnnualPromotion(): Promise<void> {
  await ensureFeb1AnnualRollover();
}

/**
 * Promotes every Active student to the next class (12th -> Passed Out),
 * updates subjects for the new class, and switches the school session.
 * Uses batched updateMany queries (safe on the Neon PgBouncer pooler).
 */
export async function runAutoPromotion(
  toSessionInput: string | null,
  heldBackIds: string[] = [],
  options: { autoRenumber?: boolean } = {}
): Promise<{ summary: AutoPromotionSummary; logId: string; createdAt: Date }> {
  const shouldAutoRenumber = options.autoRenumber !== false;
  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true },
  });
  const fromSession = settings?.currentSession ?? "2026-27";
  const toSession =
    toSessionInput && toSessionInput.trim().length >= 4
      ? toSessionInput.trim()
      : fromSession;

  const heldBackSet = new Set(heldBackIds);
  const activeStudents = await prisma.student.findMany({
    where: { status: "Active" },
    select: { id: true, currentClass: true },
  });

  const unpromotedTenthIds = findUnpromotedTenthStudents(
    activeStudents,
    heldBackSet
  );
  const hasUnpromotedTenth = unpromotedTenthIds.length > 0;

  let promotedCount = 0;
  let heldBackCount = 0;
  let passedOutCount = 0;
  let skippedTenthCount = 0;
  const idsByTargetClass = new Map<string, string[]>();
  const eleventhToTwelfthByTarget = new Map<string, string[]>();
  const passedOutByStream = new Map<string, string[]>();
  const heldBackList: string[] = [];

  for (const s of activeStudents) {
    if (heldBackSet.has(s.id)) {
      heldBackCount += 1;
      heldBackList.push(s.id);
      continue;
    }
    // SAFETY GUARD: Never blindly push Class 10th students into 11th (Medical)!
    // Class 10th must be promoted through the 10th -> 11th Stream Selection Desk.
    if (isClassTenth(s.currentClass)) {
      skippedTenthCount += 1;
      continue;
    }
    const nextClass = getNextClass(s.currentClass);
    // COLLISION GUARD: Never move Class 9th into Class 10th while unpromoted
    // Class 10th students are still sitting in Class 10th!
    if (hasUnpromotedTenth && isClassTenth(nextClass)) {
      continue;
    }
    if (nextClass === PASSED_OUT_STATUS) {
      passedOutCount += 1;
      const streamList = passedOutByStream.get(s.currentClass) ?? [];
      streamList.push(s.id);
      passedOutByStream.set(s.currentClass, streamList);
      continue;
    }
    promotedCount += 1;
    // Preserve exact chosen subjects when moving 11th -> 12th!
    if (s.currentClass.startsWith("11th") && nextClass.startsWith("12th")) {
      const list = eleventhToTwelfthByTarget.get(nextClass) ?? [];
      list.push(s.id);
      eleventhToTwelfthByTarget.set(nextClass, list);
    } else {
      const list = idsByTargetClass.get(nextClass) ?? [];
      list.push(s.id);
      idsByTargetClass.set(nextClass, list);
    }
  }

  const ops: Promise<unknown>[] = [];

  if (heldBackList.length > 0 && toSession !== fromSession) {
    ops.push(
      prisma.student.updateMany({
        where: { id: { in: heldBackList } },
        data: { academicYear: toSession },
      })
    );
  }

  // 12th Passed Out: preserve passing batch (fromSession) & graduated stream!
  for (const [origStream, ids] of passedOutByStream.entries()) {
    if (ids.length === 0) continue;
    ops.push(
      prisma.student.updateMany({
        where: { id: { in: ids } },
        data: {
          currentClass: PASSED_OUT_STATUS,
          status: "Passed Out",
          academicYear: fromSession,
          graduatedBatch: fromSession,
          graduatedStream: origStream,
        },
      })
    );
  }

  // 11th -> 12th: preserve student's exact 11th subjects untouched!
  for (const [targetCls, ids] of eleventhToTwelfthByTarget.entries()) {
    if (ids.length === 0) continue;
    ops.push(
      prisma.student.updateMany({
        where: { id: { in: ids } },
        data: {
          currentClass: targetCls,
          academicYear: toSession,
        },
      })
    );
  }

  // Nursery -> 9th: update class + standard wing subjects
  for (const [targetCls, ids] of idsByTargetClass.entries()) {
    if (ids.length === 0) continue;
    ops.push(
      prisma.student.updateMany({
        where: { id: { in: ids } },
        data: {
          currentClass: targetCls,
          academicYear: toSession,
          subjects: getSubjectsForClass(targetCls).join(", "),
        },
      })
    );
  }

  if (toSession !== fromSession) {
    ops.push(
      prisma.schoolSettings.update({
        where: { id: "main" },
        data: {
          currentSession: toSession,
          admissionsOpen: true,
        },
      })
    );
  }

  await Promise.all(ops);

  // Automatically re-number Roll Nos (A -> Z) across all affected active classes!
  let renumberedStudents = 0;
  let renumberedClasses = 0;
  if (shouldAutoRenumber) {
    const affectedClasses = new Set<string>([
      ...idsByTargetClass.keys(),
      ...eleventhToTwelfthByTarget.keys(),
    ]);
    for (const s of activeStudents) {
      if (heldBackSet.has(s.id) && s.currentClass !== PASSED_OUT_STATUS) {
        affectedClasses.add(s.currentClass);
      }
    }
    const renum = await renumberClassesAlphabetically(Array.from(affectedClasses));
    renumberedStudents = renum.updatedStudents;
    renumberedClasses = renum.classesUpdated;
  }

  const log = await prisma.promotionLog.create({
    data: {
      fromSession,
      toSession,
      promotedCount,
      heldBackCount,
      passedOutCount,
    },
  });

  return {
    summary: {
      fromSession,
      toSession,
      promotedCount,
      heldBackCount,
      passedOutCount,
      skippedTenthCount,
      renumberedStudents,
      renumberedClasses,
    },
    logId: log.id,
    createdAt: log.createdAt,
  };
}
