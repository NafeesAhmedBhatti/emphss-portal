import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.FEE_TEST_BASE_URL || "http://127.0.0.1:3201";

async function loginAs(persona) {
  const res = await fetch(`${BASE}/api/fees/demo-auth`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE,
    },
    body: JSON.stringify({ persona }),
  });
  assert.equal(res.status, 200, `demo-auth failed for ${persona}`);
  const setCookie = res.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0];
  assert.ok(cookiePair, `Expected cookie for ${persona}`);
  return cookiePair;
}

function api(path, { method = "GET", cookie, body } = {}) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      Origin: BASE,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

test("Full E2E: reset -> permissions -> fee setup + bulk -> bill -> partial payment + idempotent retry -> parent card -> budget -> reversal", async () => {
  // 0. Reset local sandbox
  const resetRes = await api("/api/fees/demo-auth", {
    method: "POST",
    body: { action: "reset" },
  });
  assert.equal(resetRes.status, 200);

  // 1. Login all personas
  const adminCookie = await loginAs("admin");
  const aqibCookie = await loginAs("demo_t_aqib");
  const principalCookie = await loginAs("demo_t_principal");
  const recordCookie = await loginAs("demo_t_record");
  const ordinaryCookie = await loginAs("demo_t_teacher");
  const parent1Cookie = await loginAs("demo_stu_1");
  const parent2Cookie = await loginAs("demo_stu_2");

  // 2. Permission enforcement checks
  assert.equal((await api("/api/fees/setup", { cookie: ordinaryCookie })).status, 403);
  assert.equal((await api("/api/fees/setup", { cookie: principalCookie })).status, 200);
  assert.equal((await api("/api/fees/setup", { cookie: recordCookie })).status, 200);
  // Principal cannot write
  assert.equal(
    (
      await api("/api/fees/setup", {
        method: "POST",
        cookie: principalCookie,
        body: { studentId: "demo_stu_1", effectiveMonth: "2026-12", tuitionFee: 1000 },
      })
    ).status,
    403
  );
  // Only the designated fee manager may delegate fee access
  assert.equal(
    (
      await api("/api/fees/permissions", {
        method: "PUT",
        cookie: aqibCookie,
        body: { teacherId: "demo_t_teacher", permission: "FEE_READ" },
      })
    ).status,
    200
  );
  // Admin is not the designated manager
  assert.equal(
    (
      await api("/api/fees/permissions", {
        method: "PUT",
        cookie: adminCookie,
        body: { teacherId: "demo_t_aqib", permission: "FEE_RECORD" },
      })
    ).status,
    403
  );
  assert.equal((await api("/api/fees/permissions",{method:"PUT",cookie:ordinaryCookie,body:{teacherId:"demo_t_teacher",permission:"FEE_RECORD"}})).status,403);
  assert.equal((await api("/api/fees/permissions",{method:"DELETE",cookie:aqibCookie,body:{teacherId:"demo_t_aqib"}})).status,403);
  assert.equal((await api("/api/fees/permissions?teacherId=demo_t_teacher",{method:"DELETE",cookie:aqibCookie})).status,200);
  assert.equal((await api("/api/fees/setup",{cookie:ordinaryCookie})).status,403);

  // 3. Fee Setup: Aqib sets individual fee for Aarav (₹1,200 + ₹600 = ₹1,800) & Zoya (₹900 + no transport)
  const setA = await api("/api/fees/setup", {
    method: "POST",
    cookie: aqibCookie,
    body: {
      studentId: "demo_stu_1",
      effectiveMonth: "2026-12",
      tuitionFee: 1200,
      transportFee: 600,
    },
  });
  assert.equal(setA.status, 201, `setA failed: ${await setA.clone().text()}`);
  assert.equal((await setA.json()).rate.totalFee, 1800);

  const setB = await api("/api/fees/setup", {
    method: "POST",
    cookie: aqibCookie,
    body: {
      studentId: "demo_stu_2",
      effectiveMonth: "2026-12",
      tuitionFee: 900,
      transportFee: null,
    },
  });
  assert.equal(setB.status, 201);

  // Class-wise bulk preview (dryRun) for Class 9th (Kabir Singh = ₹0 scholarship test!)
  const bulkPreview = await api("/api/fees/setup/bulk", {
    method: "POST",
    cookie: adminCookie,
    body: {
      className: "9th",
      effectiveMonth: "2026-12",
      tuitionFee: 0,
      transportFee: null,
      dryRun: true,
    },
  });
  assert.equal(bulkPreview.status, 200);
  const previewJson = await bulkPreview.json();
  assert.equal(previewJson.preview.length, 1);
  assert.equal(previewJson.preview[0].totalFee, 0);

  const notStarted = await api("/api/fees/bills", {
    method: "POST", cookie: aqibCookie,
    body: {billingMonth:"2026-11",studentId:"demo_stu_1"}
  });
  const untouched = await notStarted.json();
  assert.equal(untouched.generatedCount,0);
  assert.equal(untouched.skippedNotSet,1);
  // 4. Generate December bills (1 per student per month)
  const genDec = await api("/api/fees/bills", {
    method: "POST",
    cookie: aqibCookie,
    body: { billingMonth: "2026-12", className: "8th" },
  });
  assert.equal(genDec.status, 200);
  const decJson = await genDec.json();
  assert.equal(decJson.generatedCount, 2);
  const decRegister = await api("/api/fees/bills?billingMonth=2026-12", { cookie: aqibCookie });
  assert.equal(decRegister.status, 200);
  const aaravDecBill = (await decRegister.json()).bills.find((b) => b.studentId === "demo_stu_1");
  assert.equal(aaravDecBill.totalAmount, 1800);

  // Rate change from next month (2027-01 = ₹2,050) + generate Jan bill -> Dec bill MUST stay ₹1,800!
  assert.equal(
    (
      await api("/api/fees/setup", {
        method: "POST",
        cookie: aqibCookie,
        body: {
          studentId: "demo_stu_1",
          effectiveMonth: "2027-01",
          tuitionFee: 1400,
          transportFee: 650,
        },
      })
    ).status,
    201
  );
  assert.equal(
    (
      await api("/api/fees/bills", {
        method: "POST",
        cookie: aqibCookie,
        body: { billingMonth: "2027-01", studentId: "demo_stu_1" },
      })
    ).status,
    200
  );

  // Budget before any payment: confirmedFeeCollections MUST be ₹0 (bills do not count as income!)
  const budBefore = await (await api("/api/fees/budget", { cookie: principalCookie })).json();
  assert.equal(budBefore.totals.confirmedFeeCollections, 0);
  assert.equal(budBefore.totals.manualHistoricalIncome, 25000);
  assert.equal(budBefore.totals.totalExpenses, 4500);

  // 5. Record partial payment (₹1,000 of ₹1,800) + idempotent retry
  const pay1 = await api("/api/fees/payments", {
    method: "POST",
    cookie: aqibCookie,
    body: {
      billId: aaravDecBill.id,
      amount: 1000,
      paymentMode: "Offline (Cash)",
      paymentDate: "2026-12-06",
      idempotencyKey: "e2e_key_001",
    },
  });
  assert.equal(pay1.status, 201);
  const pay1Json = await pay1.json();
  assert.equal(pay1Json.bill.status, "PARTIAL");
  assert.equal(pay1Json.bill.dueAmount, 800);
  assert.match(pay1Json.payment.receiptNo, /^EMPHSS-RCP-2026-/);

  // Retry with exact same idempotencyKey -> MUST NOT duplicate!
  const retry = await api("/api/fees/payments", {
    method: "POST",
    cookie: aqibCookie,
    body: {
      billId: aaravDecBill.id,
      amount: 1000,
      paymentMode: "Offline (Cash)",
      paymentDate: "2026-12-06",
      idempotencyKey: "e2e_key_001",
    },
  });
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).idempotentReplay, true);

  // 6. Parent Digital Fee Card (own child only; Due Now vs Future Charges separate!)
  const p1Card = await (
    await api("/api/fees/student-card?asOfMonth=2026-12", { cookie: parent1Cookie })
  ).json();
  assert.equal(p1Card.student.referenceId, "EMPHSS-DEMO-1");
  assert.equal(p1Card.summary.paidTotal, 1000);
  assert.equal(p1Card.summary.dueNow, 800); // Dec remaining only
  assert.equal(p1Card.summary.futureCharges, 2050); // Jan 2027 separate!
  assert.equal(p1Card.summary.sessionBalance, 2850);
  assert.equal(p1Card.receipts.length, 1);

  const p2Card = await (
    await api("/api/fees/student-card?asOfMonth=2026-12", { cookie: parent2Cookie })
  ).json();
  assert.equal(p2Card.student.referenceId, "EMPHSS-DEMO-2");
  assert.equal(p2Card.summary.paidTotal, 0);
  assert.equal(p2Card.summary.dueNow, 900);

  // 7. Budget after partial payment: counts ₹1,000 ONCE by paymentDate
  const budAfterPay = await (await api("/api/fees/budget", { cookie: recordCookie })).json();
  assert.equal(budAfterPay.totals.confirmedFeeCollections, 1000);
  assert.equal(budAfterPay.totals.totalIncome, 26000);

  // 8. Reverse payment with reason -> bill returns to UNPAID (due ₹1,800), Budget reflects reversal!
  const rev = await api(`/api/fees/payments/${pay1Json.payment.id}/reverse`, {
    method: "POST",
    cookie: aqibCookie,
    body: { reason: "Wrong amount entered by mistake" },
  });
  assert.equal(rev.status, 200);
  const revJson = await rev.json();
  assert.equal(revJson.payment.status, "REVERSED");
  assert.equal(revJson.bill.status, "UNPAID");
  assert.equal(revJson.bill.dueAmount, 1800);

  const budAfterRev = await (await api("/api/fees/budget", { cookie: adminCookie })).json();
  assert.equal(budAfterRev.totals.confirmedFeeCollections, 1000);
  assert.equal(budAfterRev.totals.feeReversals, 1000); // Positive magnitude deducted once in net collections.
  assert.equal(budAfterRev.totals.netFeeCollections, 0);
  assert.equal(budAfterRev.totals.totalIncome, 25000);
  assert.equal(budAfterRev.totals.netBalance, 20500);
});
