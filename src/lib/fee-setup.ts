export interface StudentFeeRateRecord {
  id: string;
  studentId: string;
  effectiveMonth: string; // "YYYY-MM"
  tuitionFee: number; // integer >= 0
  transportFee: number | null; // null = no transport, integer >= 0 = explicit amount
  note: string;
  createdBy: string;
  createdByRole: string;
  createdAt: string;
}

export interface EffectiveFeeSummary {
  status: "SET" | "NOT_SET";
  effectiveMonth: string | null;
  tuitionFee: number | null;
  transportFee: number | null;
  totalFee: number | null;
  rateId: string | null;
}

export const EFFECTIVE_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidEffectiveMonth(month: unknown): month is string {
  return typeof month === "string" && EFFECTIVE_MONTH_REGEX.test(month.trim());
}

export function computeMonthlyTotal(
  tuitionFee: number,
  transportFee: number | null
): number {
  return tuitionFee + (transportFee ?? 0);
}

/**
 * Resolves the active fee rate for a student as of `targetMonth` ("YYYY-MM").
 * Preserves history: only considers rates in this academic session with effectiveMonth <= targetMonth,
 * picking the latest effectiveMonth. Returns status "NOT_SET" if none exists,
 * keeping "Not set" strictly distinct from ₹0.
 */
export function resolveEffectiveFeeRate(
  rates: readonly Pick<
    StudentFeeRateRecord,
    "id" | "effectiveMonth" | "tuitionFee" | "transportFee"
  >[],
  targetMonth: string
): EffectiveFeeSummary {
  const startYear = Number(targetMonth.slice(0,4)) - (Number(targetMonth.slice(5)) < 3 ? 1 : 0);
  const eligible = rates
    .filter((r) => r.effectiveMonth >= `${startYear}-03` && r.effectiveMonth <= targetMonth)
    .sort((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth));

  if (eligible.length === 0) {
    return {
      status: "NOT_SET",
      effectiveMonth: null,
      tuitionFee: null,
      transportFee: null,
      totalFee: null,
      rateId: null,
    };
  }

  const active = eligible[0];
  return {
    status: "SET",
    effectiveMonth: active.effectiveMonth,
    tuitionFee: active.tuitionFee,
    transportFee: active.transportFee,
    totalFee: computeMonthlyTotal(active.tuitionFee, active.transportFee),
    rateId: active.id,
  };
}

export function parseNonNegativeRupees(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw < 0 || raw > 1_000_000) return null;
    return raw;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 1_000_000) {
      return null;
    }
    return parsed;
  }
  return null;
}

// A missing rate must never appear as a zero charge or a payable bill.
export function cardRate(rates: Parameters<typeof resolveEffectiveFeeRate>[0], month: string) {
  const r = resolveEffectiveFeeRate(rates, month);
  if (r.status !== "SET" || r.tuitionFee === null || r.totalFee === null || !r.effectiveMonth) return null;
  return { tuitionAmount: r.tuitionFee, transportAmount: r.transportFee,
    totalAmount: r.totalFee, effectiveFromMonth: r.effectiveMonth };
}

// FeeBill has a unique student/month key. Non-monthly items need a year as well.
// Session-wise previous balances use `PREVIOUS-BALANCE@2027-28#2025-26`.
// FeePayment keeps the readable kind ("PREVIOUS-BALANCE"), plus sessionYear and billId.
export function billKey(month:string, session:string) {
  return month==="ADMISSION-FEE" || month==="PREVIOUS-BALANCE" ? month+"@"+session : month;
}
export function billKind(key:string) {
  return key.split("@")[0];
}

export interface PastBalanceSessionOption {
  key: string;
  shortLabel: string;
  label: string;
  isDefault?: boolean;
}

/**
 * Returns 3 clean past-session buckets for Previous Balance relative to `feeSession`.
 * For Session 2027-28:
 *   1. `2024-25` -> "≤ 2024-25" ("2024-25 & Earlier")
 *   2. `2025-26` -> "2025-26"   ("Session 2025-26") [default]
 *   3. `2026-27` -> "2026-27"   ("Session 2026-27")
 */
export function getPastBalanceSessions(feeSession: string): PastBalanceSessionOption[] {
  const match = String(feeSession || "").match(/^(\d{4})-/);
  const startYear = match ? Number.parseInt(match[1], 10) : 2027;
  const fmtSession = (y: number) => `${y}-${String(y + 1).slice(-2)}`;
  const y3 = fmtSession(startYear - 3);
  const y2 = fmtSession(startYear - 2);
  const y1 = fmtSession(startYear - 1);
  return [
    { key: y3, shortLabel: `≤ ${y3}`, label: `${y3} & Earlier` },
    { key: y2, shortLabel: y2, label: `Session ${y2}`, isDefault: true },
    { key: y1, shortLabel: y1, label: `Session ${y1}` },
  ];
}

export function isValidPastBalanceSession(
  feeSession: string,
  sourceSession: string
): boolean {
  const clean = sourceSession.trim();
  return getPastBalanceSessions(feeSession).some((o) => o.key === clean);
}

export function previousBalanceBillKey(
  feeSession: string,
  sourceSession?: string | null
): string {
  const clean = (sourceSession || "").trim();
  if (!clean) return billKey("PREVIOUS-BALANCE", feeSession);
  return `PREVIOUS-BALANCE@${feeSession}#${clean}`;
}

export function previousBalanceSourceSession(billingMonthKey: string): string {
  if (billKind(billingMonthKey) !== "PREVIOUS-BALANCE") return "";
  const hashIdx = billingMonthKey.indexOf("#");
  return hashIdx >= 0 ? billingMonthKey.slice(hashIdx + 1).trim() : "";
}

export function formatPreviousBalanceSessionLabel(
  feeSession: string,
  sourceSession: string
): { label: string; shortLabel: string } {
  const clean = sourceSession.trim();
  if (!clean) return { label: "Previous Balance", shortLabel: "Old Balance" };
  const found = getPastBalanceSessions(feeSession).find((o) => o.key === clean);
  if (found) return { label: found.label, shortLabel: found.shortLabel };
  return { label: `Session ${clean}`, shortLabel: clean };
}

export interface PreviousBalanceBreakdownItem {
  billId: string;
  sourceSession: string;
  label: string;
  shortLabel: string;
  opening: number;
  paid: number;
  concession: number;
  remaining: number;
  status: "PAID" | "PARTIAL" | "UNPAID";
}

export function buildPreviousBalanceBreakdown(
  feeSession: string,
  bills: ReadonlyArray<{
    id: string;
    billingMonth: string;
    totalAmount: number;
    concessionAmount?: number | null;
  }>,
  payments: ReadonlyArray<{
    billId: string;
    amount: number;
    status: string;
  }>
): {
  openingTotal: number;
  paidTotal: number;
  concessionTotal: number;
  remainingTotal: number;
  items: PreviousBalanceBreakdownItem[];
} {
  const paidByBill = new Map<string, number>();
  for (const p of payments) {
    if (p.status === "CONFIRMED") {
      paidByBill.set(p.billId, (paidByBill.get(p.billId) ?? 0) + (p.amount || 0));
    }
  }

  const prevBills = bills
    .filter((b) => billKind(b.billingMonth) === "PREVIOUS-BALANCE")
    .sort((a, b) => {
      const sa = previousBalanceSourceSession(a.billingMonth);
      const sb = previousBalanceSourceSession(b.billingMonth);
      if (sa && sb) return sa.localeCompare(sb);
      if (!sa && sb) return -1;
      if (sa && !sb) return 1;
      return a.billingMonth.localeCompare(b.billingMonth);
    });

  let openingTotal = 0;
  let paidTotal = 0;
  let concessionTotal = 0;
  let remainingTotal = 0;

  const items: PreviousBalanceBreakdownItem[] = prevBills.map((b) => {
    const sourceSession = previousBalanceSourceSession(b.billingMonth);
    const { label, shortLabel } = formatPreviousBalanceSessionLabel(
      feeSession,
      sourceSession
    );
    const opening = b.totalAmount || 0;
    const paid = paidByBill.get(b.id) ?? 0;
    const concession = b.concessionAmount ?? 0;
    const net = Math.max(0, opening - concession);
    const remaining = Math.max(0, net - paid);
    const status: "PAID" | "PARTIAL" | "UNPAID" =
      remaining === 0 && (net > 0 || concession > 0)
        ? "PAID"
        : paid > 0
          ? "PARTIAL"
          : "UNPAID";
    openingTotal += opening;
    paidTotal += paid;
    concessionTotal += concession;
    remainingTotal += remaining;
    return {
      billId: b.id,
      sourceSession,
      label,
      shortLabel,
      opening,
      paid,
      concession,
      remaining,
      status,
    };
  });

  return { openingTotal, paidTotal, concessionTotal, remainingTotal, items };
}

// Use the same due-now calculation for the student card and parent updates.
// Callers supply bills and payments for one session and one student.
type Charge = { id: string; billingMonth: string; totalAmount: number; concessionAmount?: number | null };
type Payment = { billId: string; amount: number; status: string };
export function currentFeeBalance<T extends Charge>(
  bills: T[], payments: Payment[], months: string[], asOfMonth: string
) {
  const paid = new Map<string, number>();
  for (const p of payments) {
    if (p.status === "CONFIRMED") paid.set(p.billId, (paid.get(p.billId) ?? 0) + p.amount);
  }
  const charges = bills.map(b => {
    const billingMonth = billKind(b.billingMonth);
    const paidAmount = paid.get(b.id) ?? 0;
    const concession = b.concessionAmount ?? 0;
    const net = Math.max(0, b.totalAmount - concession);
    const dueAmount = Math.max(0, net - paidAmount);
    const status = dueAmount === 0 && (net > 0 || concession > 0)
      ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";
    return { ...b, billingMonth, paidAmount, dueAmount, status, isFuture: billingMonth > asOfMonth };
  });
  const special = (kind: string) => {
    const entries = charges.filter(b => b.billingMonth === kind);
    const amount = entries.reduce((sum,b) => sum + b.totalAmount, 0);
    const paidAmount = entries.reduce((sum,b) => sum + b.paidAmount, 0);
    const concession = entries.reduce((sum,b) => sum + (b.concessionAmount ?? 0), 0);
    return { amount, paidAmount, concession, remaining: Math.max(0, amount - concession - paidAmount) };
  };
  const previous = special("PREVIOUS-BALANCE");
  const admission = special("ADMISSION-FEE");
  const monthly = charges.filter(b => months.includes(b.billingMonth));
  const current = monthly.filter(b => !b.isFuture);
  const dueNow = current.reduce((sum,b) => sum + b.dueAmount, 0) + previous.remaining + admission.remaining;
  const hasCharges = previous.amount > 0 || admission.amount > 0 || current.some(b => b.totalAmount > 0);
  return { previous, admission, monthly, dueNow, hasCharges };
}

// A concession without a payment has no receipt key. Compare the displayed
// balance inside the serializable transaction before applying any increment.
type ConcessionBill = { studentId: string; billingMonth: string; concessionAmount?: number | null };
export function concessionSnapshot(bills: ConcessionBill[], studentId: string, months: string[]) {
  return Object.fromEntries(months.map(month => [
    month, bills
      .filter(b => b.studentId === studentId && b.billingMonth === month)
      .reduce((sum, b) => sum + (b.concessionAmount ?? 0), 0),
  ]));
}

export class ConcessionConflict extends Error {}
export function checkConcession(expected: unknown, month: string, current: number) {
  if (!expected || typeof expected !== "object" ||
      !Object.prototype.hasOwnProperty.call(expected, month) ||
      (expected as Record<string, unknown>)[month] !== current) {
    throw new ConcessionConflict("Concession changed or already saved. Refresh and review the bill before trying again.");
  }
}

/**
 * Builds the exact list of FinanceEntry.feePaymentId keys linked to a set of
 * FeePayment IDs, covering both normal collection entries (`id`) and reversal
 * adjustment entries (`rev:${id}`) so clearing a student's session fees leaves
 * zero orphaned rows in the school's Daily Budget.
 */
export function buildLinkedBudgetPaymentKeys(paymentIds: readonly string[]): string[] {
  const keys: string[] = [];
  for (const id of paymentIds) {
    const clean = id.trim();
    if (!clean) continue;
    keys.push(clean, `rev:${clean}`);
  }
  return keys;
}

/**
 * Determines whether a FeeBill should be removed after a receipt is deleted.
 * Monthly bills (YYYY-MM) are created on collection while the monthly rate lives
 * in StudentFeeRate; if zero payments remain on that monthly bill, deleting it
 * ensures School Fee Summary (Billed/Pending) and the Student Fee Card return
 * cleanly to unbilled. Opening charges (ADMISSION-FEE, PREVIOUS-BALANCE) stay
 * UNPAID so their due balance is preserved until explicitly cleared.
 */
export function shouldRemoveBillAfterPaymentDelete(
  billingMonth: string,
  remainingPaymentCount: number
): boolean {
  if (remainingPaymentCount > 0) return false;
  return isValidEffectiveMonth(billKind(billingMonth));
}
