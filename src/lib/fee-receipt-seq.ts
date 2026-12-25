import type { PrismaClient } from "@prisma/client";

/**
 * Extracts the numeric sequence from an EMPHSS receipt number for a given year.
 * Handles both master receipts ("RCPT-2026-00005") and linked multi-month parts ("RCPT-2026-00005/2").
 */
export function parseReceiptSeqNumber(receiptNo: string, year: string): number {
  const escapedYear = year.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`^RCPT-${escapedYear}-(\\d+)(?:/\\d+)?$`).exec(
    String(receiptNo || "").trim()
  );
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Pure helper: computes the next safe sequence number (max + 1) from all existing receipt numbers
 * for the given year. Never uses row count, so deleting earlier test receipts can NEVER cause
 * a P2002 unique-constraint collision on receiptNo.
 */
export function computeNextReceiptSeq(
  existingReceiptNos: readonly string[],
  year: string
): number {
  let maxSeq = 0;
  for (const r of existingReceiptNos) {
    const n = parseReceiptSeqNumber(r, year);
    if (n > maxSeq) maxSeq = n;
  }
  return maxSeq + 1;
}

export function formatMasterReceiptNo(year: string, seq: number): string {
  return `RCPT-${year}-${String(seq).padStart(5, "0")}`;
}

export function formatReceiptPartNo(
  masterReceiptNo: string,
  partIdx: number
): string {
  return partIdx <= 1 ? masterReceiptNo : `${masterReceiptNo}/${partIdx}`;
}

/**
 * Queries PostgreSQL for the highest existing receipt sequence in `year` and returns `max + 1`.
 */
export async function allocateNextReceiptSeq(
  prisma: Pick<PrismaClient, "feePayment">,
  year: string
): Promise<number> {
  const rows = await prisma.feePayment.findMany({
    where: { receiptNo: { startsWith: `RCPT-${year}-` } },
    select: { receiptNo: true },
  });
  return computeNextReceiptSeq(
    rows.map((r) => r.receiptNo),
    year
  );
}

/**
 * Detects Prisma unique constraint errors (P2002) specifically targeting `receiptNo`.
 */
export function isUniqueReceiptNoError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; meta?: { target?: unknown } };
  if (e.code !== "P2002") return false;
  const target = e.meta?.target;
  if (Array.isArray(target)) {
    return target.some((t) => String(t).toLowerCase().includes("receiptno"));
  }
  if (typeof target === "string") {
    return target.toLowerCase().includes("receiptno");
  }
  // If P2002 without target metadata, allow retry on receiptNo as a safe fallback
  return true;
}

/**
 * Creates a FeePayment row using a collision-proof receipt number allocator with automatic P2002 retry.
 */
export async function createFeePaymentWithUniqueReceipt<T>(
  prisma: Pick<PrismaClient, "feePayment">,
  year: string,
  createFn: (receiptNo: string) => Promise<T>,
  maxAttempts = 6
): Promise<{ result: T; receiptNo: string; seq: number }> {
  let seq = await allocateNextReceiptSeq(prisma, year);
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const receiptNo = formatMasterReceiptNo(year, seq);
    try {
      const result = await createFn(receiptNo);
      return { result, receiptNo, seq };
    } catch (err) {
      if (isUniqueReceiptNoError(err)) {
        lastErr = err;
        seq += 1;
        continue;
      }
      throw err;
    }
  }
  throw lastErr ?? new Error("Unable to allocate a unique receipt number.");
}
