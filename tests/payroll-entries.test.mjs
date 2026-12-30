import test from "node:test";
import assert from "node:assert/strict";
import {
  getApprovedLeaveDatesInMonth,
  getApprovedLeaveEntriesInMonth,
  countUniqueManualFullDaysInMonth,
  computeMonthlySalaryBreakdown,
  punctualityInSaveOrder,
  buildTeacherSalaryLedger,
} from "../src/lib/salary.ts";

const month = { billingMonth: "2026-12", baseSalary: 31000 };

test("approved leave and a manual absence on the same day count once on the sheet", () => {
  const day = "2026-12-16";
  const approved = getApprovedLeaveDatesInMonth(
    [{ fromDate: day, toDate: day, status: "Approved" }], month.billingMonth
  );
  const manualFullDays = countUniqueManualFullDaysInMonth(
    [{ kind: "FULL_DAY", entryDate: day }], approved, month.billingMonth
  );
  const total = computeMonthlySalaryBreakdown({
    ...month, approvedLeaveDays: approved.size, manualFullDays, halfDayDeductions: [],
  });
  assert.equal(total.totalFullDays, 1);
  assert.equal(total.fullDayDeduction, 0);
});

test("monthly preview and invoices excuse the same warning irrespective of display order", () => {
  const warning = { id: "1", kind: "LATE_ENTRY", createdAt: "2026-12-21T09:00Z", amount: 0 };
  const early = { id: "2", kind: "HALF_DAY", createdAt: "2026-12-21T12:00Z", amount: 120 };
  const late = { id: "3", kind: "LATE_ENTRY", createdAt: "2026-12-22T09:00Z", amount: 50 };
  for (const records of [[late,early,warning], [warning,early,late], [early,warning,late]]) {
    const sorted = punctualityInSaveOrder([...records, { ...early, kind: "ADVANCE" }]);
    assert.equal(sorted[0].id, warning.id);
    const total = computeMonthlySalaryBreakdown({
      ...month, approvedLeaveDays: 0, manualFullDays: 0, halfDayDeductions: sorted.map(x => x.amount),
    });
    assert.equal(total.halfDayCount, 3);
    assert.equal(total.halfDayDeduction, 170);
  }
});

test("date-wise salary ledger includes approved leaves, deduplicates same-day manual absent, and sums to exact rupee with zero rounding drift", () => {
  // Base ₹13,000 across 31 days => ₹419.3548/day (classic rounding drift case!)
  const billingMonth = "2026-12";
  const baseSalary = 13000;
  const approvedLeaves = getApprovedLeaveEntriesInMonth(
    [
      {
        fromDate: "2026-12-05",
        toDate: "2026-12-05",
        status: "Approved",
        leaveType: "Casual Leave",
        reason: "Family work",
      },
    ],
    billingMonth
  );
  const adjustments = [
    // Duplicate manual FULL_DAY on same day as Approved Leave -> must be ignored!
    {
      id: "dup-1",
      entryDate: "2026-12-05",
      kind: "FULL_DAY",
      departureTime: "",
      missedMinutes: 0,
      deductionAmount: 0,
      note: "",
      recordedBy: "Admin",
      createdAt: "2026-12-05T10:00Z",
    },
    {
      id: "abs-1",
      entryDate: "2026-12-12",
      kind: "FULL_DAY",
      departureTime: "",
      missedMinutes: 0,
      deductionAmount: 0,
      note: "Uninformed",
      recordedBy: "Principal",
      createdAt: "2026-12-12T10:00Z",
    },
    {
      id: "abs-2",
      entryDate: "2026-12-19",
      kind: "FULL_DAY",
      departureTime: "",
      missedMinutes: 0,
      deductionAmount: 0,
      note: "",
      recordedBy: "Principal",
      createdAt: "2026-12-19T10:00Z",
    },
    {
      id: "late-1",
      entryDate: "2026-12-08",
      kind: "LATE_ENTRY",
      departureTime: "08:55",
      missedMinutes: 25,
      deductionAmount: 0,
      note: "",
      recordedBy: "Principal",
      createdAt: "2026-12-08T09:00Z",
    },
    {
      id: "early-2",
      entryDate: "2026-12-15",
      kind: "HALF_DAY",
      departureTime: "12:30",
      missedMinutes: 90,
      deductionAmount: 114,
      note: "Doctor visit",
      recordedBy: "Principal",
      createdAt: "2026-12-15T12:30Z",
    },
    {
      id: "adv-1",
      entryDate: "2026-12-20",
      kind: "ADVANCE",
      departureTime: "",
      missedMinutes: 0,
      deductionAmount: 1000,
      note: "Cash",
      recordedBy: "Aaqib Sir",
      createdAt: "2026-12-20T11:00Z",
    },
    {
      id: "bon-1",
      entryDate: "2026-12-22",
      kind: "BONUS",
      departureTime: "",
      missedMinutes: 0,
      deductionAmount: 500,
      note: "Exam duty",
      recordedBy: "Aaqib Sir",
      createdAt: "2026-12-22T14:00Z",
    },
  ];

  const ledger = buildTeacherSalaryLedger({
    billingMonth,
    baseSalary,
    approvedLeaveEntries: approvedLeaves,
    adjustments,
  });

  // Duplicate 2026-12-05 manual FULL_DAY must NOT create a duplicate row (7 unique items total)
  assert.equal(ledger.length, 7);
  // Chronological order
  assert.deepEqual(
    ledger.map((r) => r.date),
    [
      "2026-12-05",
      "2026-12-08",
      "2026-12-12",
      "2026-12-15",
      "2026-12-19",
      "2026-12-20",
      "2026-12-22",
    ]
  );

  // 1st leave (05 Dec Approved) is Free; 2nd (12 Dec) = 419; 3rd (19 Dec) = 420 => exact 839!
  assert.equal(ledger[0].impact, "free");
  assert.equal(ledger[0].amount, 0);
  assert.equal(ledger[1].impact, "free"); // 1st punctuality warning (08 Dec)
  assert.equal(ledger[1].amount, 0);
  assert.equal(ledger[2].amount, 419);
  assert.equal(ledger[3].amount, 114);
  assert.equal(ledger[4].amount, 420);
  assert.equal(ledger[5].impact, "advance");
  assert.equal(ledger[5].amount, 1000);
  assert.equal(ledger[6].impact, "bonus");
  assert.equal(ledger[6].amount, 500);

  // Verify rupee-for-rupee match against computeMonthlySalaryBreakdown()
  const approvedDateSet = new Set(approvedLeaves.map((e) => e.date));
  const manualFullDays = countUniqueManualFullDaysInMonth(
    adjustments,
    approvedDateSet,
    billingMonth
  );
  const sortedPunct = punctualityInSaveOrder(adjustments);
  const breakdown = computeMonthlySalaryBreakdown({
    billingMonth,
    baseSalary,
    approvedLeaveDays: approvedDateSet.size,
    manualFullDays,
    halfDayDeductions: sortedPunct.map((p) => p.deductionAmount),
    advanceDeductions: [1000],
    bonusAdditions: [500],
  });

  const ledgerCutSum = ledger
    .filter((r) => r.impact === "deduction" || r.impact === "advance")
    .reduce((acc, r) => acc + r.amount, 0);
  const ledgerBonusSum = ledger
    .filter((r) => r.impact === "bonus")
    .reduce((acc, r) => acc + r.amount, 0);

  assert.equal(ledgerCutSum, breakdown.totalDeduction);
  assert.equal(ledgerBonusSum, breakdown.bonusAmount);
  assert.equal(baseSalary - ledgerCutSum + ledgerBonusSum, breakdown.netPayable);
});
