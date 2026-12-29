import test from "node:test";
import assert from "node:assert/strict";
import {
  getDefaultMarksForExam,
  getExamOptionsForSession,
  isCceSession,
  roundGrandTotal,
} from "../src/lib/constants.ts";
import { buildUnifiedCceMarksCard } from "../src/lib/cce-marks-card.ts";
import {
  decodeCertificateRemarks,
  encodeCertificateRemarks,
} from "../src/lib/certificate-meta.ts";

test("Session 2026-27 keeps U3/T2 (11th-12th Pre-Board only) while Session 2027-28+ switches to F1-F6 + SA / Pre-Board", () => {
  assert.equal(isCceSession("2026-27"), false);
  assert.equal(isCceSession("2027-28"), true);
  assert.deepEqual(getExamOptionsForSession("2026-27", "8th"), ["U3", "T2"]);
  assert.deepEqual(getExamOptionsForSession("2026-27", "10th"), ["U3"]);
  assert.deepEqual(getExamOptionsForSession("2026-27", "12th (Arts)"), ["Pre-Board"]);
  assert.deepEqual(getExamOptionsForSession("2027-28", "8th"), [
    "F1",
    "F2",
    "F3",
    "F4",
    "F5",
    "F6",
    "SA",
  ]);
  assert.deepEqual(getExamOptionsForSession("2027-28", "10th"), [
    "F1",
    "F2",
    "F3",
    "F4",
    "F5",
    "F6",
    "Pre-Board",
  ]);
  assert.deepEqual(getExamOptionsForSession("2027-28", "12th (Medical)"), [
    "Pre-Board",
  ]);
  assert.deepEqual(getDefaultMarksForExam("F1"), { maxMarks: 5, passMarks: 2 });
  assert.deepEqual(getDefaultMarksForExam("SA"), { maxMarks: 70, passMarks: 23 });
});

function makeExam(examName, maxMarks, subjectScores, isPublished = true) {
  const subjects = Object.entries(subjectScores).map(([subject, val]) => ({
    subject,
    rawMark: String(val),
    numericMark: Number(val),
    maxMarks,
    passed: Number(val) >= Math.ceil(maxMarks * 0.33),
    grade: "A",
  }));
  const totalObtained = subjects.reduce((s, x) => s + (x.numericMark ?? 0), 0);
  const totalMax = subjects.length * maxMarks;
  return {
    examName,
    examFullLabel: examName,
    session: "2027-28",
    isPublished,
    publishedAt: "2027-05-01T00:00:00Z",
    maxMarksPerSubject: maxMarks,
    passMarksPerSubject: Math.ceil(maxMarks * 0.33),
    subjects,
    enteredCount: subjects.length,
    totalObtained,
    totalMax,
    percentage: Number(((totalObtained / totalMax) * 100).toFixed(2)),
    overallGrade: "A",
    resultStatus: "PASSED",
    updatedAt: "2027-05-01T00:00:00Z",
  };
}

test("Unified CCE Marks Card builds progressively from F1 -> F6 -> SA and strictly rounds Grand Total (168.5 -> 169)", () => {
  // Stage 1: Only F1 published
  const stage1 = buildUnifiedCceMarksCard(
    [makeExam("F1", 5, { English: 4.5, Math: 5 })],
    ["English", "Math"],
    "2027-28",
    "8th"
  );
  assert.equal(stage1.hasAnyMarks, true);
  assert.equal(stage1.isFinalComplete, false);
  assert.equal(stage1.resultStatus, "IN PROGRESS");
  assert.equal(stage1.rows[0].faCells.F1, "4.5");
  assert.equal(stage1.rows[0].faCells.F2, "—");
  assert.equal(stage1.rows[0].saCell, "—");

  // Stage 2: Full year F1-F6 (27.5 & 28.0) + SA (53 & 60) -> Subject Totals 80.5 & 88 => Raw 168.5 => Grand Total 169!
  const allExams = [
    makeExam("F1", 5, { English: 4.5, Math: 5 }),
    makeExam("F2", 5, { English: 4.5, Math: 4.5 }),
    makeExam("F3", 5, { English: 4.5, Math: 4.5 }),
    makeExam("F4", 5, { English: 4.5, Math: 5 }),
    makeExam("F5", 5, { English: 5, Math: 4.5 }),
    makeExam("F6", 5, { English: 4.5, Math: 4.5 }),
    makeExam("SA", 70, { English: 53, Math: 60 }),
  ];
  const finalCard = buildUnifiedCceMarksCard(
    allExams,
    ["English", "Math"],
    "2027-28",
    "8th"
  );
  assert.equal(finalCard.isFinalComplete, true);
  assert.equal(finalCard.resultStatus, "PASSED");
  const eng = finalCard.rows.find((r) => r.subject === "English");
  const math = finalCard.rows.find((r) => r.subject === "Math");
  assert.equal(eng.faObtained, 27.5);
  assert.equal(eng.subjectTotal, 80.5); // decimals preserved in subject total
  assert.equal(math.faObtained, 28);
  assert.equal(math.subjectTotal, 88);
  assert.equal(finalCard.rawGrandTotal, 168.5);
  assert.equal(finalCard.grandTotal, 169); // whole integer — NO decimal in Grand Total!
  assert.equal(roundGrandTotal(168.5), 169);
});

test("Certificate Admission Number encodes & decodes cleanly without leaking metadata tags", () => {
  const encoded = encodeCertificateRemarks("Verified by Record Office", "ADM-2026-1452");
  const decoded = decodeCertificateRemarks(encoded);
  assert.equal(decoded.remarks, "Verified by Record Office");
  assert.equal(decoded.admissionNumber, "ADM-2026-1452");

  const admOnly = encodeCertificateRemarks("", "1452");
  const decodedOnly = decodeCertificateRemarks(admOnly);
  assert.equal(decodedOnly.remarks, "");
  assert.equal(decodedOnly.admissionNumber, "1452");

  const plain = decodeCertificateRemarks("Please collect after 1 PM");
  assert.equal(plain.remarks, "Please collect after 1 PM");
  assert.equal(plain.admissionNumber, "");
});
