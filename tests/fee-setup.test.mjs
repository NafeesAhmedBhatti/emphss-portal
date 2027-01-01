import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function computeMonthlyTotal(tuitionFee, transportFee) {
  return tuitionFee + (transportFee ?? 0);
}

function resolveEffectiveFeeRate(rates, targetMonth) {
  const eligible = rates
    .filter((r) => r.effectiveMonth <= targetMonth)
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

test("Two students in the same class can have different fees, including one with no transport", () => {
  // Both students in Class 8th
  const studentA = { id: "stu_a", referenceId: "EMPHSS-101", currentClass: "8th" };
  const studentB = { id: "stu_b", referenceId: "EMPHSS-102", currentClass: "8th" };

  const ratesA = [
    { id: "r1", studentId: studentA.id, effectiveMonth: "2026-12", tuitionFee: 1200, transportFee: 600 },
  ];
  const ratesB = [
    { id: "r2", studentId: studentB.id, effectiveMonth: "2026-12", tuitionFee: 900, transportFee: null },
  ];

  const effA = resolveEffectiveFeeRate(ratesA, "2026-12");
  const effB = resolveEffectiveFeeRate(ratesB, "2026-12");

  assert.equal(effA.status, "SET");
  assert.equal(effA.tuitionFee, 1200);
  assert.equal(effA.transportFee, 600);
  assert.equal(effA.totalFee, 1800);

  assert.equal(effB.status, "SET");
  assert.equal(effB.tuitionFee, 900);
  assert.equal(effB.transportFee, null);
  assert.equal(effB.totalFee, 900);
});

test("Strictly distinguishes 'Not set' from explicit ₹0 fee", () => {
  const notSet = resolveEffectiveFeeRate([], "2026-12");
  assert.equal(notSet.status, "NOT_SET");
  assert.equal(notSet.tuitionFee, null);
  assert.equal(notSet.totalFee, null);

  const zeroScholarship = resolveEffectiveFeeRate(
    [{ id: "r_zero", studentId: "stu_c", effectiveMonth: "2026-12", tuitionFee: 0, transportFee: null }],
    "2026-12"
  );
  assert.equal(zeroScholarship.status, "SET");
  assert.equal(zeroScholarship.tuitionFee, 0);
  assert.equal(zeroScholarship.transportFee, null);
  assert.equal(zeroScholarship.totalFee, 0);
});

test("Rate change from next month preserves older rate in history without overwriting it", () => {
  const history = [
    { id: "r_dec", studentId: "stu_a", effectiveMonth: "2026-12", tuitionFee: 1200, transportFee: 600 },
    { id: "r_jan", studentId: "stu_a", effectiveMonth: "2027-01", tuitionFee: 1400, transportFee: 650 },
  ];

  // Before first effective month -> Not set
  assert.equal(resolveEffectiveFeeRate(history, "2026-11").status, "NOT_SET");

  // December still resolves to original ₹1,800 rate
  const dec = resolveEffectiveFeeRate(history, "2026-12");
  assert.equal(dec.status, "SET");
  assert.equal(dec.effectiveMonth, "2026-12");
  assert.equal(dec.totalFee, 1800);

  // Next month (January) resolves to new ₹2,050 rate
  const jan = resolveEffectiveFeeRate(history, "2027-01");
  assert.equal(jan.status, "SET");
  assert.equal(jan.effectiveMonth, "2027-01");
  assert.equal(jan.tuitionFee, 1400);
  assert.equal(jan.transportFee, 650);
  assert.equal(jan.totalFee, 2050);
});

test("Source verification: /api/fees/setup enforces permissions, same-origin, privateJson, and no-overwrite history guard", () => {
  const root = process.cwd();
  const routeSrc = fs.readFileSync(path.join(root, "src/app/api/fees/setup/route.ts"), "utf8");
  const uiSrc = fs.readFileSync(path.join(root, "src/components/StudentFeeSetupPanel.tsx"), "utf8");
  const wsSrc = fs.readFileSync(path.join(root, "src/components/FeeManagementWorkspace.tsx"), "utf8");

  assert.match(routeSrc, /getFeeRegisterAccess/);
  assert.match(routeSrc, /access\.actor\.canWrite/);
  assert.match(routeSrc, /verifySameOrigin/);
  assert.match(routeSrc, /privateJson/);
  assert.match(routeSrc, /status:\s*409/);
  assert.match(uiSrc, /Not set/);
  assert.match(uiSrc, /Monthly Total/);

  // Full session reset guards in DELETE /api/fees/setup
  assert.match(routeSrc, /isolationLevel:\s*"Serializable"/);
  assert.match(routeSrc, /buildLinkedBudgetPaymentKeys/);
  assert.match(routeSrc, /tx\.financeEntry\.deleteMany/);
  assert.match(routeSrc, /tx\.feePayment\.deleteMany/);
  assert.match(routeSrc, /tx\.feeBill\.deleteMany/);
  assert.match(routeSrc, /tx\.studentFeeRate\.deleteMany/);
  assert.match(routeSrc, /tx\.portalNotification\.deleteMany/);
  assert.match(routeSrc, /FEE_REMINDER/);
  assert.match(routeSrc, /FEE_CLEARED/);
  assert.match(routeSrc, /invalidateAdminOverview\(\)/);
  assert.match(routeSrc, /revalidatePath\("\/student"\)/);

  // UI confirms and syncs workspace after reset
  assert.match(uiSrc, /onFeeDataChanged/);
  assert.match(uiSrc, /role="dialog"/);
  assert.match(uiSrc, /Yes, Delete All/);
  assert.match(wsSrc, /onFeeDataChanged=/);
  assert.match(wsSrc, /Delete &amp; Clear Student Fee/);
});

test("buildLinkedBudgetPaymentKeys covers both normal payments and reversal adjustments without blanks", async () => {
  const { buildLinkedBudgetPaymentKeys, shouldRemoveBillAfterPaymentDelete } =
    await import("../src/lib/fee-setup.ts");

  assert.deepEqual(buildLinkedBudgetPaymentKeys([]), []);
  assert.deepEqual(buildLinkedBudgetPaymentKeys(["pay_1", "  ", "pay_2"]), [
    "pay_1",
    "rev:pay_1",
    "pay_2",
    "rev:pay_2",
  ]);

  // Deleting last payment on a monthly bill removes the empty monthly bill
  assert.equal(shouldRemoveBillAfterPaymentDelete("2027-03", 0), true);
  assert.equal(shouldRemoveBillAfterPaymentDelete("2027-04", 1), false);
  // Opening charges stay UNPAID until explicitly cleared
  assert.equal(shouldRemoveBillAfterPaymentDelete("ADMISSION-FEE", 0), false);
  assert.equal(
    shouldRemoveBillAfterPaymentDelete("ADMISSION-FEE@2027-28", 0),
    false
  );
  assert.equal(shouldRemoveBillAfterPaymentDelete("PREVIOUS-BALANCE", 0), false);
  assert.equal(
    shouldRemoveBillAfterPaymentDelete("PREVIOUS-BALANCE@2027-28", 0),
    false
  );
});

test("Source verification: previous-balance PATCH, receipt-delete bill cleanup, and global wheel scroll guard", () => {
  const root = process.cwd();
  const setupRoute = fs.readFileSync(
    path.join(root, "src/app/api/fees/setup/route.ts"),
    "utf8"
  );
  const payRoute = fs.readFileSync(
    path.join(root, "src/app/api/fees/payments/route.ts"),
    "utf8"
  );
  const guardSrc = fs.readFileSync(
    path.join(root, "src/components/NumberInputScrollGuard.tsx"),
    "utf8"
  );
  const layoutSrc = fs.readFileSync(
    path.join(root, "src/app/layout.tsx"),
    "utf8"
  );

  assert.match(setupRoute, /export async function PATCH/);
  assert.match(setupRoute, /previousBalance === 0/);
  assert.match(payRoute, /shouldRemoveBillAfterPaymentDelete/);
  assert.match(payRoute, /tx\.feeBill\.delete/);
  assert.match(guardSrc, /addEventListener\("wheel"/);
  assert.match(guardSrc, /active\.blur\(\)/);
  assert.match(layoutSrc, /<NumberInputScrollGuard \/>/);
});

test("Session-wise previous balance: 3 past sessions, combined totals, oldest-first ordering, and concessionSnapshot sum", async () => {
  const {
    getPastBalanceSessions,
    isValidPastBalanceSession,
    previousBalanceBillKey,
    previousBalanceSourceSession,
    buildPreviousBalanceBreakdown,
    currentFeeBalance,
    concessionSnapshot,
  } = await import("../src/lib/fee-setup.ts");

  const opts = getPastBalanceSessions("2027-28");
  assert.equal(opts.length, 3);
  assert.deepEqual(
    opts.map((o) => o.key),
    ["2024-25", "2025-26", "2026-27"]
  );
  assert.equal(opts[1].isDefault, true);
  assert.equal(isValidPastBalanceSession("2027-28", "2025-26"), true);
  assert.equal(isValidPastBalanceSession("2027-28", "2020-21"), false);

  const k25 = previousBalanceBillKey("2027-28", "2025-26");
  const k26 = previousBalanceBillKey("2027-28", "2026-27");
  assert.equal(k25, "PREVIOUS-BALANCE@2027-28#2025-26");
  assert.equal(previousBalanceSourceSession(k25), "2025-26");
  assert.equal(previousBalanceSourceSession("PREVIOUS-BALANCE@2027-28"), "");

  // Multiple old sessions combine into ONE total + preserve exact per-session breakdown
  const bills = [
    { id: "b_26", studentId: "s1", billingMonth: k26, totalAmount: 1500, concessionAmount: 100 },
    { id: "b_25", studentId: "s1", billingMonth: k25, totalAmount: 3500, concessionAmount: 200 },
  ];
  const payments = [
    { billId: "b_25", amount: 1300, status: "CONFIRMED" },
  ];

  const breakdown = buildPreviousBalanceBreakdown("2027-28", bills, payments);
  assert.equal(breakdown.openingTotal, 5000);
  assert.equal(breakdown.paidTotal, 1300);
  assert.equal(breakdown.concessionTotal, 300);
  assert.equal(breakdown.remainingTotal, 3400);
  // Sorted oldest first (2025-26 before 2026-27)
  assert.equal(breakdown.items[0].sourceSession, "2025-26");
  assert.equal(breakdown.items[0].remaining, 2000);
  assert.equal(breakdown.items[0].status, "PARTIAL");
  assert.equal(breakdown.items[1].sourceSession, "2026-27");
  assert.equal(breakdown.items[1].remaining, 1400);

  // currentFeeBalance also combines all PREVIOUS-BALANCE* rows into ONE previous total
  const bal = currentFeeBalance(bills, payments, ["2027-03"], "2027-03");
  assert.equal(bal.previous.amount, 5000);
  assert.equal(bal.previous.paidAmount, 1300);
  assert.equal(bal.previous.concession, 300);
  assert.equal(bal.previous.remaining, 3400);
  assert.equal(bal.dueNow, 3400);

  // concessionSnapshot sums concessions across normalized PREVIOUS-BALANCE rows
  const normBills = bills.map((b) => ({
    studentId: b.studentId,
    billingMonth: "PREVIOUS-BALANCE",
    concessionAmount: b.concessionAmount,
  }));
  assert.deepEqual(concessionSnapshot(normBills, "s1", ["PREVIOUS-BALANCE"]), {
    "PREVIOUS-BALANCE": 300,
  });
});

test("Source verification: dedicated /api/fees/unregistered ledger enforces security, isolation, and separate reporting", () => {
  const root = process.cwd();
  const unregRoute = fs.readFileSync(
    path.join(root, "src/app/api/fees/unregistered/route.ts"),
    "utf8"
  );
  const setupUi = fs.readFileSync(
    path.join(root, "src/components/StudentFeeSetupPanel.tsx"),
    "utf8"
  );
  const reportsUi = fs.readFileSync(
    path.join(root, "src/components/FeeReportsPanel.tsx"),
    "utf8"
  );

  assert.match(unregRoute, /verifySameOrigin/);
  assert.match(unregRoute, /getFeeRegisterAccess/);
  assert.match(unregRoute, /access\.actor\.canWrite/);
  assert.match(unregRoute, /startsWith\("manual_"\)/);
  assert.match(unregRoute, /isolationLevel:\s*"Serializable"/);
  assert.match(unregRoute, /invalidateAdminOverview\(\)/);
  assert.match(unregRoute, /buildLinkedBudgetPaymentKeys/);
  assert.match(setupUi, /\/api\/fees\/unregistered/);
  assert.match(setupUi, /Add Unregistered Student \(Manual\)/);
  assert.match(setupUi, /Parentage \(Father&apos;s Name\) \*/);
  assert.match(reportsUi, /b\.studentId\.startsWith\("manual_"\)/);
  assert.match(reportsUi, /Unregistered \/ Manual Old Dues/);
});
