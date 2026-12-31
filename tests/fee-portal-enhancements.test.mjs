import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateFamilyLumpSum,
  buildConcessionsSummary,
  buildMonthlyClassFeeStatus,
  computeAutoAdjustedPayAmount,
  findFamilySiblings,
  normalizeMobile10,
  resolveAdmissionFeeStatus,
} from "../src/lib/fee-helpers.ts";

test("auto-deduct concession adjusts net payable cleanly without double subtraction", () => {
  assert.equal(computeAutoAdjustedPayAmount(1000, 100), 900);
  assert.equal(computeAutoAdjustedPayAmount(1000, 200), 800);
  assert.equal(computeAutoAdjustedPayAmount(1000, 0), 1000);
  assert.equal(computeAutoAdjustedPayAmount(1000, 1000), 0);
  assert.equal(computeAutoAdjustedPayAmount(1000, 1500), 0);
});

test("sibling detection matches normalized 10-digit parent mobile numbers accurately", () => {
  assert.equal(normalizeMobile10("+91 91031-82184"), "9103182184");
  assert.equal(normalizeMobile10("12345"), "");

  const students = [
    {
      id: "s1",
      referenceId: "EMPHSS-001",
      studentName: "Bismha Bhatti",
      fatherName: "Mohd Latief",
      gender: "Female",
      mobileNumber: "+91 91031 82184",
      currentClass: "10th",
      rollNumber: 6,
    },
    {
      id: "s2",
      referenceId: "EMPHSS-042",
      studentName: "Ayaan Bhatti",
      fatherName: "Mohd Latief",
      gender: "Male",
      mobileNumber: "9103182184",
      currentClass: "6th",
      rollNumber: 12,
    },
    {
      id: "s3",
      referenceId: "EMPHSS-099",
      studentName: "Other Student",
      fatherName: "Other Parent",
      gender: "Male",
      mobileNumber: "7006278350",
      currentClass: "10th",
      rollNumber: 7,
    },
  ];

  const fam = findFamilySiblings(students, "s1");
  assert.equal(fam.length, 2);
  assert.equal(fam[0].id, "s1");
  assert.equal(fam[1].id, "s2");
  assert.equal(findFamilySiblings(students, "s3").length, 0);
});

test("family lump-sum allocation splits Rs 10,000 across siblings cleanly within due caps", () => {
  const res = allocateFamilyLumpSum(10000, [
    { studentId: "s1", maxDue: 6000 },
    { studentId: "s2", maxDue: 4500 },
  ]);
  assert.deepEqual(res.allocations, [
    { studentId: "s1", amount: 6000 },
    { studentId: "s2", amount: 4000 },
  ]);
  assert.equal(res.unallocated, 0);
});

test("monthly Class Fee List includes ALL active students (even unbilled) with S/o & D/o labels and zero truncation", () => {
  const students = [
    {
      id: "s2",
      referenceId: "EMPHSS-002",
      studentName: "Zainab Jan",
      fatherName: "Tariq Ahmed",
      gender: "Female",
      currentClass: "10th",
      rollNumber: 2,
    },
    {
      id: "s1",
      referenceId: "EMPHSS-001",
      studentName: "Aarav Sharma",
      fatherName: "Rajesh Sharma",
      gender: "Male",
      currentClass: "10th",
      rollNumber: 1,
    },
    {
      id: "s3",
      referenceId: "EMPHSS-003",
      studentName: "Unbilled Student",
      fatherName: "Imran Khan",
      gender: "Male",
      currentClass: "10th",
      rollNumber: 3,
    },
  ];

  const bills = [
    {
      id: "b1",
      studentId: "s1",
      billingMonth: "2026-12",
      totalAmount: 1000,
      concessionAmount: 200,
      paidAmount: 800,
      dueAmount: 0,
      status: "PAID",
      studentNameSnapshot: "Aarav Sharma",
      referenceIdSnapshot: "EMPHSS-001",
      classSnapshot: "10th",
    },
    {
      id: "b2",
      studentId: "s2",
      billingMonth: "2026-12",
      totalAmount: 1000,
      concessionAmount: 0,
      paidAmount: 400,
      dueAmount: 600,
      status: "PARTIAL",
      studentNameSnapshot: "Zainab Jan",
      referenceIdSnapshot: "EMPHSS-002",
      classSnapshot: "10th",
    },
  ];

  const list = buildMonthlyClassFeeStatus(students, bills, "10th", "2026-12");
  assert.equal(list.totalStudents, 3);
  assert.equal(list.cleared.length, 1);
  assert.equal(list.cleared[0].studentName, "Aarav Sharma");
  assert.equal(list.cleared[0].relationLabel, "S/o");

  assert.equal(list.pending.length, 2);
  assert.equal(list.pending[0].rollNumber, 2);
  assert.equal(list.pending[0].relationLabel, "D/o");
  assert.equal(list.pending[1].studentName, "Unbilled Student");
});

test("Concessions Register aggregates session total, monthly total, class totals, and student ledger accurately", () => {
  const bills = [
    {
      id: "b1",
      studentId: "s1",
      billingMonth: "2026-12",
      totalAmount: 1000,
      concessionAmount: 200,
      concessionNote: "Sibling Discount",
      paidAmount: 800,
      dueAmount: 0,
      status: "PAID",
      studentNameSnapshot: "Bismha Bhatti",
      referenceIdSnapshot: "EMPHSS-001",
      classSnapshot: "10th",
      createdBy: "Aqib Sir",
    },
    {
      id: "b2",
      studentId: "s2",
      billingMonth: "2026-11",
      totalAmount: 1200,
      concessionAmount: 300,
      concessionNote: "Principal Waiver",
      paidAmount: 900,
      dueAmount: 0,
      status: "PAID",
      studentNameSnapshot: "Ayaan Bhatti",
      referenceIdSnapshot: "EMPHSS-042",
      classSnapshot: "6th",
      createdBy: "Admin",
    },
    {
      id: "b3",
      studentId: "s3",
      billingMonth: "2026-12",
      totalAmount: 1000,
      concessionAmount: 0,
      paidAmount: 1000,
      dueAmount: 0,
      status: "PAID",
      studentNameSnapshot: "No Concession",
      referenceIdSnapshot: "EMPHSS-050",
      classSnapshot: "10th",
    },
  ];

  const summary = buildConcessionsSummary(bills, {
    currentYm: "2026-12",
    monthFilter: "ALL",
    classFilter: "ALL",
  });
  assert.equal(summary.sessionTotal, 500);
  assert.equal(summary.currentMonthTotal, 200);
  assert.equal(summary.uniqueStudentsSession, 2);
  assert.equal(summary.byClass.length, 2);
  assert.equal(summary.entries.length, 2);

  const decOnly = buildConcessionsSummary(bills, {
    currentYm: "2026-12",
    monthFilter: "2026-12",
    classFilter: "ALL",
  });
  assert.equal(decOnly.filteredTotal, 200);
  assert.equal(decOnly.entries.length, 1);
  assert.equal(decOnly.entries[0].note, "Sibling Discount");
});

test("resolveAdmissionFeeStatus accurately detects CLEARED (paid/waived/zero), PENDING, and NOT_RECORDED states", () => {
  const bills = [
    {
      id: "adm-paid",
      studentId: "s-paid",
      billingMonth: "ADMISSION-FEE",
      totalAmount: 2000,
      concessionAmount: 200,
      paidAmount: 1800,
      dueAmount: 0,
      status: "PAID",
    },
    {
      id: "adm-waived",
      studentId: "s-waived",
      billingMonth: "ADMISSION-FEE@2027-28",
      totalAmount: 1500,
      concessionAmount: 1500,
      paidAmount: 0,
      dueAmount: 0,
      status: "PAID",
    },
    {
      id: "adm-zero",
      studentId: "s-zero",
      billingMonth: "ADMISSION-FEE",
      totalAmount: 0,
      concessionAmount: 0,
      paidAmount: 0,
      dueAmount: 0,
      status: "UNPAID",
    },
    {
      id: "adm-part",
      studentId: "s-part",
      billingMonth: "ADMISSION-FEE",
      totalAmount: 2000,
      concessionAmount: 0,
      paidAmount: 800,
      dueAmount: 1200,
      status: "PARTIAL",
    },
  ];

  assert.equal(resolveAdmissionFeeStatus(bills, "s-paid").state, "CLEARED");
  assert.equal(resolveAdmissionFeeStatus(bills, "s-paid").paidAmount, 1800);
  assert.equal(resolveAdmissionFeeStatus(bills, "s-waived").state, "CLEARED");
  assert.equal(resolveAdmissionFeeStatus(bills, "s-zero").state, "CLEARED");
  const pending = resolveAdmissionFeeStatus(bills, "s-part");
  assert.equal(pending.state, "PENDING");
  assert.equal(pending.dueAmount, 1200);
  assert.equal(resolveAdmissionFeeStatus(bills, "s-none").state, "NOT_RECORDED");
});
