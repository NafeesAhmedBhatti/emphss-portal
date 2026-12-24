import type { AuthorizedTeacherContext } from "@/lib/teacher-authz";

export interface SalaryCapabilities {
  canViewPayroll: boolean;
  canSetSalary: boolean;
  canRecordHalfDay: boolean;
  canPayPayroll: boolean;
}

export function getSalaryCapabilities(
  authz: AuthorizedTeacherContext | null
): SalaryCapabilities {
  if (!authz) {
    return {
      canViewPayroll: false,
      canSetSalary: false,
      canRecordHalfDay: false,
      canPayPayroll: false,
    };
  }
  if (authz.isAdmin) {
    return {
      canViewPayroll: true,
      canSetSalary: true,
      canRecordHalfDay: true,
      canPayPayroll: true,
    };
  }
  if (!authz.teacher) {
    return {
      canViewPayroll: false,
      canSetSalary: false,
      canRecordHalfDay: false,
      canPayPayroll: false,
    };
  }
  const role = (authz.teacher.roleSummary || "").trim().toLowerCase();
  const isFeeAccountant = role.includes("fee") || role.includes("accountant");
  const isPrincipalOrRecord =
    role.includes("principal") ||
    role.includes("record") ||
    role.includes("office") ||
    role.includes("administrative");

  if (isFeeAccountant) {
    return {
      canViewPayroll: true,
      canSetSalary: true,
      canRecordHalfDay: true,
      canPayPayroll: true,
    };
  }
  if (isPrincipalOrRecord) {
    return {
      canViewPayroll: true,
      canSetSalary: false,
      canRecordHalfDay: true,
      canPayPayroll: false,
    };
  }
  return {
    canViewPayroll: false,
    canSetSalary: false,
    canRecordHalfDay: false,
    canPayPayroll: false,
  };
}

export function hasSalaryManagementAccess(
  authz: AuthorizedTeacherContext | null
): boolean {
  return getSalaryCapabilities(authz).canViewPayroll;
}

export function getDaysInMonth(billingMonth: string): number {
  const m = billingMonth.match(/^(\d{4})-(\d{2})$/);
  if (!m) return 30;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return 30;
  return new Date(year, month, 0).getDate();
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const m = (hhmm || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function formatTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function calculateHalfDayMetrics(params: {
  baseSalary: number;
  daysInMonth: number;
  departureTime: string;
  schoolStartTime: string;
  schoolEndTime: string;
}): {
  missedMinutes: number;
  totalMinutes: number;
  deductionAmount: number;
} {
  const startM = parseTimeToMinutes(params.schoolStartTime) ?? 8 * 60 + 20;
  const endM = parseTimeToMinutes(params.schoolEndTime) ?? 14 * 60;
  const totalMinutes = Math.max(60, endM - startM);
  const depM = parseTimeToMinutes(params.departureTime);
  if (depM === null) {
    return { missedMinutes: 0, totalMinutes, deductionAmount: 0 };
  }
  const clampedDep = Math.max(startM, Math.min(endM, depM));
  const missedMinutes = Math.max(0, endM - clampedDep);
  const perDay = params.baseSalary > 0 ? params.baseSalary / params.daysInMonth : 0;
  const deductionAmount = Math.round(perDay * (missedMinutes / totalMinutes));
  return { missedMinutes, totalMinutes, deductionAmount };
}

export function calculateLateEntryMetrics(params: {
  baseSalary: number;
  daysInMonth: number;
  arrivalTime: string;
  schoolStartTime: string;
  schoolEndTime: string;
}): {
  missedMinutes: number;
  totalMinutes: number;
  deductionAmount: number;
} {
  const startM = parseTimeToMinutes(params.schoolStartTime) ?? 8 * 60 + 20;
  const endM = parseTimeToMinutes(params.schoolEndTime) ?? 14 * 60;
  const totalMinutes = Math.max(60, endM - startM);
  const arrM = parseTimeToMinutes(params.arrivalTime);
  if (arrM === null) {
    return { missedMinutes: 0, totalMinutes, deductionAmount: 0 };
  }
  const clampedArr = Math.max(startM, Math.min(endM, arrM));
  const missedMinutes = Math.max(0, clampedArr - startM);
  const perDay = params.baseSalary > 0 ? params.baseSalary / params.daysInMonth : 0;
  const deductionAmount = Math.round(perDay * (missedMinutes / totalMinutes));
  return { missedMinutes, totalMinutes, deductionAmount };
}

export function getApprovedLeaveDatesInMonth(
  leaves: Array<{ fromDate: string; toDate: string; status: string }>,
  billingMonth: string
): Set<string> {
  const uniqueDates = new Set<string>();
  const m = billingMonth.match(/^(\d{4})-(\d{2})$/);
  if (!m) return uniqueDates;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = getDaysInMonth(billingMonth);
  const monthEnd = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  for (const lv of leaves) {
    if (lv.status !== "Approved") continue;
    const s = (lv.fromDate || "").slice(0, 10);
    const e = (lv.toDate || lv.fromDate || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) {
      continue;
    }
    const startCur = s < monthStart ? monthStart : s;
    const endCur = e > monthEnd ? monthEnd : e;
    if (startCur > endCur) continue;

    const cur = new Date(`${startCur}T00:00:00Z`);
    const endDt = new Date(`${endCur}T00:00:00Z`);
    let guard = 0;
    while (cur <= endDt && guard < 35) {
      uniqueDates.add(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard += 1;
    }
  }
  return uniqueDates;
}

export function countApprovedLeaveDaysInMonth(
  leaves: Array<{ fromDate: string; toDate: string; status: string }>,
  billingMonth: string
): number {
  return getApprovedLeaveDatesInMonth(leaves, billingMonth).size;
}

/**
 * Counts unique manual FULL_DAY absence dates in `billingMonth` that are NOT
 * already covered by an Approved TeacherLeave date, preventing double-deduction
 * when both a leave request and a manual absence exist for the same date.
 */
export function countUniqueManualFullDaysInMonth(
  adjustments: Array<{ kind: string; entryDate: string }>,
  approvedLeaveDates: Set<string>,
  billingMonth: string
): number {
  const uniqueManualDates = new Set<string>();
  for (const adj of adjustments) {
    if (adj.kind !== "FULL_DAY") continue;
    const d = (adj.entryDate || "").slice(0, 10);
    if (!d.startsWith(billingMonth)) continue;
    if (approvedLeaveDates.has(d)) continue;
    uniqueManualDates.add(d);
  }
  return uniqueManualDates.size;
}

export interface SalaryBreakdownResult {
  billingMonth: string;
  baseSalary: number;
  daysInMonth: number;
  perDayRate: number;
  approvedLeaveDays: number;
  manualFullDays: number;
  totalFullDays: number;
  freeLeaveDays: number;
  chargeableFullDays: number;
  fullDayDeduction: number;
  halfDayCount: number;
  halfDayDeduction: number;
  advanceDeduction: number;
  bonusAmount: number;
  totalDeduction: number;
  netPayable: number;
}

// The first recorded occurrence receives the warning at save time. Display
// order (newest first), backdated entries and invoice queries must agree.
export function punctualityInSaveOrder<T extends { createdAt: Date | string; kind: string; id: string }>(
  adjustments: T[]
): T[] {
  return adjustments
    .filter(a => a.kind === "HALF_DAY" || a.kind === "LATE_ENTRY")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
      a.id.localeCompare(b.id));
}

export function computeMonthlySalaryBreakdown(params: {
  billingMonth: string;
  baseSalary: number;
  approvedLeaveDays: number;
  manualFullDays: number;
  halfDayDeductions: number[];
  advanceDeductions?: number[];
  bonusAdditions?: number[];
}): SalaryBreakdownResult {
  const daysInMonth = getDaysInMonth(params.billingMonth);
  const baseSalary = Math.max(0, Math.round(params.baseSalary || 0));
  const perDayRate = baseSalary > 0 ? Math.round((baseSalary / daysInMonth) * 100) / 100 : 0;

  const totalFullDays = Math.max(0, params.approvedLeaveDays + params.manualFullDays);
  // Rule: 1 paid leave per month is ALWAYS forgiven (free)!
  const freeLeaveDays = Math.min(1, totalFullDays);
  const chargeableFullDays = Math.max(0, totalFullDays - 1);
  const fullDayDeduction = Math.round(chargeableFullDays * (baseSalary / daysInMonth));

  const halfDayCount = params.halfDayDeductions.length;
  // Rule: 1st Late Arrival / Early Leave per month is a FREE Warning (₹0 cut)!
  // Deductions start from the 2nd Late Arrival / Early Leave onwards.
  const chargeableHalfDays = params.halfDayDeductions.slice(1);
  const halfDayDeduction = Math.round(
    chargeableHalfDays.reduce((acc, v) => acc + Math.max(0, v), 0)
  );

  const advanceDeduction = Math.round(
    (params.advanceDeductions || []).reduce((acc, v) => acc + Math.max(0, v), 0)
  );
  const bonusAmount = Math.round(
    (params.bonusAdditions || []).reduce((acc, v) => acc + Math.max(0, v), 0)
  );

  const totalDeduction = Math.min(
    baseSalary,
    fullDayDeduction + halfDayDeduction + advanceDeduction
  );
  const netPayable = Math.max(0, baseSalary - totalDeduction + bonusAmount);

  return {
    billingMonth: params.billingMonth,
    baseSalary,
    daysInMonth,
    perDayRate,
    approvedLeaveDays: params.approvedLeaveDays,
    manualFullDays: params.manualFullDays,
    totalFullDays,
    freeLeaveDays,
    chargeableFullDays,
    fullDayDeduction,
    halfDayCount,
    halfDayDeduction,
    advanceDeduction,
    bonusAmount,
    totalDeduction,
    netPayable,
  };
}
