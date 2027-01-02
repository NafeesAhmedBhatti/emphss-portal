export type AttendanceStatus = "P" | "A";

export interface AttendanceRecordLike {
  date: string; // "YYYY-MM-DD"
  status: string; // "P" | "A" (legacy "L" gracefully folded into absent)
  remark?: string;
}

export interface StudentAttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  workingDays: number;
  pct: number | null; // rounded 1 decimal, e.g. 91.7
  roundedPct: number | null;
  autoRegularity: 1 | 2 | 3 | 4 | 5 | null;
  consecutiveAbsent: number;
}

export function getTodayIstIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function getCurrentIstMonthKey(now = new Date()): string {
  return getTodayIstIso(now).slice(0, 7);
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthKey(monthKey: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return false;
  const m = Number(monthKey.slice(5, 7));
  return m >= 1 && m <= 12;
}

export function isSundayIso(dateStr: string): boolean {
  if (!isValidIsoDate(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

export function getMonthDatesIso(monthKey: string): string[] {
  if (!isValidMonthKey(monthKey)) return [];
  const [y, m] = monthKey.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out: string[] = [];
  for (let d = 1; d <= days; d++) {
    out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  return out;
}

export function formatMonthLong(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [y, m] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/**
 * Deterministic, unchangeable mapping from student attendance percentage to the
 * 1..5 Regularity score used in Student of the Year (Discipline Rating).
 */
export function attendancePctToRegularity(pct: number): 1 | 2 | 3 | 4 | 5 {
  if (pct >= 90) return 5;
  if (pct >= 80) return 4;
  if (pct >= 70) return 3;
  if (pct >= 55) return 2;
  return 1;
}

/**
 * Form Teachers can mark/edit today and yesterday only (prevents backdated tampering).
 * Future dates are blocked for everyone. Admin & Principal can edit any past/current date.
 */
export function canFormTeacherEditAttendanceDate(
  targetDateIso: string,
  todayIstIso = getTodayIstIso()
): { allowed: boolean; reason?: string } {
  if (!isValidIsoDate(targetDateIso)) {
    return { allowed: false, reason: "Invalid date format." };
  }
  if (targetDateIso > todayIstIso) {
    return { allowed: false, reason: "Cannot mark attendance for a future date." };
  }
  const [ty, tm, td] = todayIstIso.split("-").map(Number);
  const [y, m, d] = targetDateIso.split("-").map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((todayUtc - targetUtc) / 86_400_000);
  if (diffDays > 1) {
    return {
      allowed: false,
      reason:
        "Attendance older than 1 day is locked for Form Teachers. Please contact Admin or Principal for past-date corrections.",
    };
  }
  return { allowed: true };
}

/**
 * Computes fair student attendance metrics:
 * - Respects mid-session admission dates (days before admittedDateIso are excluded)
 * - Excludes official School Holidays if present in holidaysSet
 * - Computes exact consecutive absence streak from most recent marked day backwards
 * - Derives locked 1..5 Regularity rating automatically
 */
export function computeStudentAttendanceSummary(
  records: AttendanceRecordLike[],
  options?: {
    holidaysSet?: Set<string>;
    admittedDateIso?: string | null;
  }
): StudentAttendanceSummary {
  const holidaysSet = options?.holidaysSet;
  const admittedIso =
    options?.admittedDateIso && isValidIsoDate(options.admittedDateIso)
      ? options.admittedDateIso
      : null;

  let present = 0;
  let absent = 0;
  let leave = 0;

  const validRecords: AttendanceRecordLike[] = [];

  for (const r of records) {
    if (!isValidIsoDate(r.date)) continue;
    if (admittedIso && r.date < admittedIso) continue;
    if (holidaysSet?.has(r.date)) continue;

    const st = (r.status || "").toUpperCase();
    if (st === "P") {
      present += 1;
      validRecords.push({ ...r, status: "P" });
    } else if (st === "A" || st === "L") {
      absent += 1;
      validRecords.push({ ...r, status: "A" });
    }
  }

  const workingDays = present + absent + leave;
  const pct =
    workingDays > 0 ? Math.round((present / workingDays) * 1000) / 10 : null;
  const roundedPct = pct !== null ? Math.round(pct) : null;
  const autoRegularity = pct !== null ? attendancePctToRegularity(pct) : null;

  // Consecutive absences counting backwards from most recent recorded working day
  validRecords.sort((a, b) => b.date.localeCompare(a.date));
  let consecutiveAbsent = 0;
  for (const r of validRecords) {
    if (r.status === "A") {
      consecutiveAbsent += 1;
    } else {
      break;
    }
  }

  return {
    present,
    absent,
    leave,
    workingDays,
    pct,
    roundedPct,
    autoRegularity,
    consecutiveAbsent,
  };
}

/**
 * Builds a map of exact real attendance percentages (0..100) per active student,
 * excluding official school holidays and pre-admission dates.
 * Used as an automatic, unbiased merit tie-breaker for Student of the Year (2027-28+).
 */
export function buildStudentAttendancePctMap(
  students: Array<{ id: string; createdAt?: Date | string | null; admittedAt?: Date | string | null }>,
  attendanceRows: Array<{ studentId: string; date: string; status: string }>,
  holidays: Array<{ date: string }>
): Map<string, number> {
  const result = new Map<string, number>();
  if (attendanceRows.length === 0) return result;

  const holidaysSet = new Set(holidays.map((h) => h.date));
  const byStudent = new Map<string, AttendanceRecordLike[]>();
  for (const row of attendanceRows) {
    const arr = byStudent.get(row.studentId) || [];
    arr.push({ date: row.date, status: row.status });
    byStudent.set(row.studentId, arr);
  }

  const admittedMap = new Map<string, string | null>();
  for (const s of students) {
    const raw = s.admittedAt ?? s.createdAt;
    if (!raw) {
      admittedMap.set(s.id, null);
      continue;
    }
    const dt = raw instanceof Date ? raw : new Date(raw);
    admittedMap.set(s.id, Number.isNaN(dt.getTime()) ? null : getTodayIstIso(dt));
  }

  for (const [studentId, recs] of byStudent.entries()) {
    const sum = computeStudentAttendanceSummary(recs, {
      holidaysSet,
      admittedDateIso: admittedMap.get(studentId) ?? null,
    });
    if (sum.workingDays > 0 && sum.pct !== null) {
      result.set(studentId, sum.pct);
    }
  }

  return result;
}
