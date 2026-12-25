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
// FeePayment keeps the readable kind, plus its existing sessionYear and billId.
export function billKey(month:string, session:string) {
  return month==="ADMISSION-FEE" || month==="PREVIOUS-BALANCE" ? month+"@"+session : month;
}
export function billKind(key:string) {
  return key.split("@")[0];
}
export function receiptNumber(date:string) {
  return "RCPT-"+date.slice(0,4)+"-"+crypto.randomUUID().replaceAll("-","").slice(0,14).toUpperCase();
}
