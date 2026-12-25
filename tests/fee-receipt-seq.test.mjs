import test from "node:test";
import assert from "node:assert/strict";

// Mirror the pure receipt sequence allocator logic to verify edge cases after deletions & multi-month receipts
function parseReceiptSeqNumber(receiptNo, year) {
  const escapedYear = year.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`^RCPT-${escapedYear}-(\\d+)(?:/\\d+)?$`).exec(
    String(receiptNo || "").trim()
  );
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function computeNextReceiptSeq(existingReceiptNos, year) {
  let maxSeq = 0;
  for (const r of existingReceiptNos) {
    const n = parseReceiptSeqNumber(r, year);
    if (n > maxSeq) maxSeq = n;
  }
  return maxSeq + 1;
}

function formatMasterReceiptNo(year, seq) {
  return `RCPT-${year}-${String(seq).padStart(5, "0")}`;
}

function formatReceiptPartNo(masterReceiptNo, partIdx) {
  return partIdx <= 1 ? masterReceiptNo : `${masterReceiptNo}/${partIdx}`;
}

test("never collides after deleting earlier test receipt (the exact v140 bug)", () => {
  // User had RCPT-2026-00001 and RCPT-2026-00002, deleted 00001 -> only 00002 remains.
  // Old count()+1 gave 2 -> P2002 collision! New max+1 MUST give 3.
  const existing = ["RCPT-2026-00002"];
  const nextSeq = computeNextReceiptSeq(existing, "2026");
  assert.equal(nextSeq, 3);
  assert.equal(formatMasterReceiptNo("2026", nextSeq), "RCPT-2026-00003");
});

test("handles linked multi-month receipts with /2 /3 /4 suffixes and gaps", () => {
  const existing = [
    "RCPT-2026-00002",
    "RCPT-2026-00005",
    "RCPT-2026-00005/2",
    "RCPT-2026-00005/3",
    "RCPT-2025-00099", // different year must be ignored
  ];
  const nextSeq = computeNextReceiptSeq(existing, "2026");
  assert.equal(nextSeq, 6);
  const master = formatMasterReceiptNo("2026", nextSeq);
  assert.equal(master, "RCPT-2026-00006");
  assert.equal(formatReceiptPartNo(master, 1), "RCPT-2026-00006");
  assert.equal(formatReceiptPartNo(master, 2), "RCPT-2026-00006/2");
  assert.equal(formatReceiptPartNo(master, 4), "RCPT-2026-00006/4");
});

test("starts at 1 for a brand new year with no receipts", () => {
  assert.equal(computeNextReceiptSeq([], "2027"), 1);
  assert.equal(formatMasterReceiptNo("2027", 1), "RCPT-2027-00001");
});
