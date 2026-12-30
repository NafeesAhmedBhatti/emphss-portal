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

export interface ApprovedLeaveDateEntry {
  date: string; // "YYYY-MM-DD"
  leaveType: string;
  reason: string;
}

export function getApprovedLeaveEntriesInMonth(
  leaves: Array<{
    fromDate: string;
    toDate: string;
    status: string;
    leaveType?: string | null;
    reason?: string | null;
  }>,
  billingMonth: string
): ApprovedLeaveDateEntry[] {
  const byDate = new Map<string, ApprovedLeaveDateEntry>();
  const m = billingMonth.match(/^(\d{4})-(\d{2})$/);
  if (!m) return [];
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
      const iso = cur.toISOString().slice(0, 10);
      if (!byDate.has(iso)) {
        byDate.set(iso, {
          date: iso,
          leaveType: (lv.leaveType || "Approved Leave").trim(),
          reason: (lv.reason || "").trim(),
        });
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard += 1;
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getApprovedLeaveDatesInMonth(
  leaves: Array<{ fromDate: string; toDate: string; status: string }>,
  billingMonth: string
): Set<string> {
  return new Set(
    getApprovedLeaveEntriesInMonth(leaves, billingMonth).map((e) => e.date)
  );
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

export type SalaryLedgerKind =
  | "APPROVED_LEAVE"
  | "FULL_DAY"
  | "LATE_ENTRY"
  | "HALF_DAY"
  | "ADVANCE"
  | "BONUS";

export interface SalaryLedgerItem {
  id: string;
  date: string; // "YYYY-MM-DD"
  kind: SalaryLedgerKind;
  title: string;
  detail: string;
  amount: number; // Always non-negative integer rupees
  impact: "free" | "deduction" | "advance" | "bonus";
  badgeLabel: string; // e.g. "Free Leave" | "1st Free" | ""
}

export interface SalaryLedgerAdjustmentInput {
  id: string;
  entryDate: string;
  kind: string;
  departureTime: string;
  missedMinutes: number;
  deductionAmount: number;
  note: string;
  recordedBy: string;
  createdAt: string | Date;
}

const LEDGER_KIND_ORDER: Record<SalaryLedgerKind, number> = {
  APPROVED_LEAVE: 0,
  FULL_DAY: 1,
  LATE_ENTRY: 2,
  HALF_DAY: 3,
  ADVANCE: 4,
  BONUS: 5,
};

/**
 * Builds a chronological, rupee-exact date-wise salary ledger for a single teacher
 * in `billingMonth`. Full-day leaves use cumulative rounding so individual row
 * amounts ALWAYS sum to `breakdown.fullDayDeduction` with zero ₹1 drift.
 */
export function buildTeacherSalaryLedger(params: {
  billingMonth: string;
  baseSalary: number;
  approvedLeaveEntries?: ApprovedLeaveDateEntry[];
  adjustments: SalaryLedgerAdjustmentInput[];
}): SalaryLedgerItem[] {
  const daysInMonth = getDaysInMonth(params.billingMonth);
  const baseSalary = Math.max(0, Math.round(params.baseSalary || 0));
  const exactPerDay = baseSalary > 0 ? baseSalary / daysInMonth : 0;

  // 1. Merge unique full-day absences (approved leaves take precedence on duplicate dates)
  const approvedEntries = (params.approvedLeaveEntries || []).filter((e) =>
    (e.date || "").startsWith(params.billingMonth)
  );
  const approvedDateSet = new Set(approvedEntries.map((e) => e.date));

  const manualFullByDate = new Map<string, SalaryLedgerAdjustmentInput>();
  for (const adj of params.adjustments) {
    if (adj.kind !== "FULL_DAY") continue;
    const d = (adj.entryDate || "").slice(0, 10);
    if (!d.startsWith(params.billingMonth)) continue;
    if (approvedDateSet.has(d) || manualFullByDate.has(d)) continue;
    manualFullByDate.set(d, adj);
  }

  type FullDayEntry =
    | { date: string; source: "APPROVED_LEAVE"; leaveType: string; reason: string }
    | { date: string; source: "FULL_DAY"; adj: SalaryLedgerAdjustmentInput };

  const allFullDays: FullDayEntry[] = [
    ...approvedEntries.map((e) => ({
      date: e.date,
      source: "APPROVED_LEAVE" as const,
      leaveType: e.leaveType,
      reason: e.reason,
    })),
    ...Array.from(manualFullByDate.entries()).map(([date, adj]) => ({
      date,
      source: "FULL_DAY" as const,
      adj,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const items: SalaryLedgerItem[] = [];

  allFullDays.forEach((entry, idx) => {
    const isFree = idx === 0;
    const chargeableIdx = idx; // 1st chargeable is idx=1
    const rowCut = isFree
      ? 0
      : Math.round(chargeableIdx * exactPerDay) -
        Math.round((chargeableIdx - 1) * exactPerDay);

    if (entry.source === "APPROVED_LEAVE") {
      const cleanType =
        entry.leaveType &&
        entry.leaveType.toLowerCase() !== "approved leave"
          ? entry.leaveType
          : "Approved leave";
      items.push({
        id: `approved-${entry.date}`,
        date: entry.date,
        kind: "APPROVED_LEAVE",
        title: "Approved Leave",
        detail: cleanType,
        amount: rowCut,
        impact: isFree ? "free" : "deduction",
        badgeLabel: isFree ? "1st Free" : baseSalary <= 0 ? "1 Day Cut" : "",
      });
    } else {
      items.push({
        id: entry.adj.id,
        date: entry.date,
        kind: "FULL_DAY",
        title: "Full-Day Absent",
        detail: entry.adj.note.trim() || "Marked absent",
        amount: rowCut,
        impact: isFree ? "free" : "deduction",
        badgeLabel: isFree ? "1st Free" : baseSalary <= 0 ? "1 Day Cut" : "",
      });
    }
  });

  // 2. Punctuality (Late Arrival & Early Leave) — 1st saved in month is free warning
  const warningId = punctualityInSaveOrder(params.adjustments)[0]?.id;
  for (const adj of params.adjustments) {
    if (adj.kind !== "LATE_ENTRY" && adj.kind !== "HALF_DAY") continue;
    const isFree = adj.id === warningId;
    const amount = isFree ? 0 : Math.max(0, Math.round(adj.deductionAmount || 0));
    const timeStr = adj.departureTime ? formatTime12h(adj.departureTime) : "";
    const minsPart = adj.missedMinutes > 0 ? `${adj.missedMinutes}m` : "";
    const detailCore =
      adj.kind === "LATE_ENTRY"
        ? [timeStr ? `Arrived ${timeStr}` : "", minsPart ? `${minsPart} late` : ""]
            .filter(Boolean)
            .join(" · ")
        : [timeStr ? `Left ${timeStr}` : "", minsPart ? `${minsPart} early` : ""]
            .filter(Boolean)
            .join(" · ");
    const detail = [detailCore, adj.note.trim()].filter(Boolean).join(" · ");

    items.push({
      id: adj.id,
      date: (adj.entryDate || "").slice(0, 10),
      kind: adj.kind,
      title: adj.kind === "LATE_ENTRY" ? "Late Arrival" : "Early Leave",
      detail: detail || (adj.kind === "LATE_ENTRY" ? "Late arrival" : "Early departure"),
      amount,
      impact: isFree ? "free" : "deduction",
      badgeLabel: isFree ? "1st Warning" : amount === 0 ? "Recorded" : "",
    });
  }

  // 3. By-Hand Cash Advances
  for (const adj of params.adjustments) {
    if (adj.kind !== "ADVANCE") continue;
    const amount = Math.max(0, Math.round(adj.deductionAmount || 0));
    const byStr = adj.recordedBy ? `By ${adj.recordedBy}` : "";
    const detail = [byStr, adj.note.trim()].filter(Boolean).join(" · ");
    items.push({
      id: adj.id,
      date: (adj.entryDate || "").slice(0, 10),
      kind: "ADVANCE",
      title: "Cash Advance",
      detail: detail || "Taken by hand",
      amount,
      impact: "advance",
      badgeLabel: "",
    });
  }

  // 4. Bonus / Extra Duty
  for (const adj of params.adjustments) {
    if (adj.kind !== "BONUS") continue;
    const amount = Math.max(0, Math.round(adj.deductionAmount || 0));
    const byStr = adj.recordedBy ? `By ${adj.recordedBy}` : "";
    const detail = [byStr, adj.note.trim()].filter(Boolean).join(" · ");
    items.push({
      id: adj.id,
      date: (adj.entryDate || "").slice(0, 10),
      kind: "BONUS",
      title: "Extra Duty / Bonus",
      detail: detail || "Added to salary",
      amount,
      impact: "bonus",
      badgeLabel: "",
    });
  }

  return items.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      LEDGER_KIND_ORDER[a.kind] - LEDGER_KIND_ORDER[b.kind] ||
      a.id.localeCompare(b.id)
  );
}
