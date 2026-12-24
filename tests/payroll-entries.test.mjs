import test from "node:test";
import assert from "node:assert/strict";
import {
  getApprovedLeaveDatesInMonth, countUniqueManualFullDaysInMonth,
  computeMonthlySalaryBreakdown, punctualityInSaveOrder,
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
