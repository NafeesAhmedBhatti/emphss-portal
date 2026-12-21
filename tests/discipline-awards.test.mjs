import test from "node:test";
import assert from "node:assert/strict";
import {
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  isClassInTrack,
  isSeniorClass,
  tallyVotes,
} from "../src/lib/discipline-awards.ts";

test("separates 11th–12th Senior Farewell Track from Nursery–10th Main Track cleanly", () => {
  assert.equal(isSeniorClass("11th (Medical)"), true);
  assert.equal(isSeniorClass("12th (Arts)"), true);
  assert.equal(isSeniorClass("10th"), false);
  assert.equal(isSeniorClass("Nursery"), false);

  assert.equal(isClassInTrack("12th (Medical)", "SENIOR_11_12"), true);
  assert.equal(isClassInTrack("12th (Medical)", "MAIN_N_10"), false);
  assert.equal(isClassInTrack("8th (Section A)", "MAIN_N_10"), true);
  assert.equal(isClassInTrack("8th (Section A)", "SENIOR_11_12"), false);
});

test("computes accurate discipline summary across 4 pillars (1-5 scale)", () => {
  const summary = computeDisciplineSummary([
    {
      studentId: "s1",
      className: "10th",
      monthKey: "2026-12",
      uniform: 5,
      behavior: 5,
      discipline: 4,
      regularity: 4,
      totalScore: 18,
      note: "Always punctual",
    },
    {
      studentId: "s1",
      className: "10th",
      monthKey: "2027-01",
      uniform: 5,
      behavior: 5,
      discipline: 5,
      regularity: 5,
      totalScore: 20,
      note: "",
    },
  ]);

  assert.equal(summary.hasRatings, true);
  assert.equal(summary.pct, 95); // 38/40
  assert.equal(summary.uniformPct, 100);
  assert.equal(summary.behaviorPct, 100);
  assert.equal(summary.disciplinePct, 90);
  assert.equal(summary.regularityPct, 90);
  assert.equal(summary.badge.label, "Exemplary");
  assert.equal(summary.latestNote, "Always punctual");
});

test("applies dynamic 60% months rule so single-month 2026-27 Farewell works AND multi-month blocks 1-month flukes", () => {
  const students = [
    { id: "a", referenceId: "EMPHSS-001", studentName: "A", fatherName: "F1", currentClass: "12th (Arts)", rollNumber: 1, photoData: null },
    { id: "b", referenceId: "EMPHSS-002", studentName: "B", fatherName: "F2", currentClass: "12th (Arts)", rollNumber: 2, photoData: null },
    { id: "c", referenceId: "EMPHSS-003", studentName: "C", fatherName: "F3", currentClass: "12th (Arts)", rollNumber: 3, photoData: null },
    { id: "d", referenceId: "EMPHSS-004", studentName: "D", fatherName: "F4", currentClass: "12th (Arts)", rollNumber: 4, photoData: null },
  ];

  // Single-month scenario (Dec 2026 before Farewell)
  const singleMonthRatings = [
    { studentId: "a", className: "12th (Arts)", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
    { studentId: "b", className: "12th (Arts)", monthKey: "2026-12", uniform: 4, behavior: 5, discipline: 5, regularity: 5, totalScore: 19 },
    { studentId: "c", className: "12th (Arts)", monthKey: "2026-12", uniform: 4, behavior: 4, discipline: 5, regularity: 5, totalScore: 18 },
    { studentId: "d", className: "12th (Arts)", monthKey: "2026-12", uniform: 3, behavior: 3, discipline: 4, regularity: 4, totalScore: 14 },
  ];

  const oneMonthGroups = computeClassTop3ByTrack(students, singleMonthRatings, "SENIOR_11_12");
  assert.equal(oneMonthGroups.length, 1);
  assert.deepEqual(oneMonthGroups[0].top3.map((x) => x.studentId), ["a", "b", "c"]);

  // Multi-month scenario (3 months rated: student d only has 1 perfect month -> blocked by 60% = 2 months rule!)
  const threeMonthRatings = [
    { studentId: "a", className: "12th (Arts)", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 4, regularity: 4, totalScore: 18 },
    { studentId: "a", className: "12th (Arts)", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 4, regularity: 4, totalScore: 18 },
    { studentId: "a", className: "12th (Arts)", monthKey: "2027-02", uniform: 5, behavior: 5, discipline: 4, regularity: 4, totalScore: 18 },
    { studentId: "b", className: "12th (Arts)", monthKey: "2026-12", uniform: 4, behavior: 4, discipline: 4, regularity: 4, totalScore: 16 },
    { studentId: "b", className: "12th (Arts)", monthKey: "2027-01", uniform: 4, behavior: 4, discipline: 4, regularity: 4, totalScore: 16 },
    { studentId: "d", className: "12th (Arts)", monthKey: "2027-02", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  ];

  const multiGroups = computeClassTop3ByTrack(students, threeMonthRatings, "SENIOR_11_12");
  assert.deepEqual(multiGroups[0].top3.map((x) => x.studentId), ["a", "b"]);
});

test("weights Teacher votes as 3 pts vs Student votes as 1 pt and breaks ties by Discipline %", () => {
  const disciplineMap = new Map([
    ["s1", 92],
    ["s2", 96],
    ["s3", 88],
    ["s4", 90],
  ]);

  const votes = [
    // s1 gets 3 student votes = 3 pts
    { nomineeStudentId: "s1", voterType: "STUDENT", weight: 1 },
    { nomineeStudentId: "s1", voterType: "STUDENT", weight: 1 },
    { nomineeStudentId: "s1", voterType: "STUDENT", weight: 1 },
    // s2 gets 1 teacher vote = 3 pts (ties s1 on points, wins tie-breaker via 96% > 92% discipline!)
    { nomineeStudentId: "s2", voterType: "TEACHER", weight: 3 },
    // s3 gets 2 teacher votes + 1 student vote = 7 pts -> #1
    { nomineeStudentId: "s3", voterType: "TEACHER", weight: 3 },
    { nomineeStudentId: "s3", voterType: "TEACHER", weight: 3 },
    { nomineeStudentId: "s3", voterType: "STUDENT", weight: 1 },
    // s4 gets 1 student vote = 1 pt -> #4 (eliminated in Round 1)
    { nomineeStudentId: "s4", voterType: "STUDENT", weight: 1 },
  ];

  const ranked = tallyVotes(["s1", "s2", "s3", "s4"], votes, disciplineMap);
  assert.deepEqual(
    ranked.map((r) => r.studentId),
    ["s3", "s2", "s1", "s4"]
  );
  assert.equal(ranked[0].totalPoints, 7);
  assert.equal(ranked[1].totalPoints, 3);
  assert.equal(ranked[2].totalPoints, 3);
  assert.equal(ranked[3].totalPoints, 1);
});
