import test from "node:test";
import assert from "node:assert/strict";
import {
  computeJkboseDivision,
  computeJkboseGrade,
  rankBoardPassedStudents,
} from "../src/lib/jkbose-grading.ts";

test("JKBOSE Class 12th official divisions and 9-point grades", () => {
  // 500/500 (100%) -> Distinction + Grade A1
  assert.equal(computeJkboseDivision(100, "PASS", "12th"), "Distinction");
  assert.equal(computeJkboseGrade(100, "PASS", "12th"), "A1");

  // 425/500 (85%) -> Distinction + Grade A2
  assert.equal(computeJkboseDivision(85, "PASS", "12th"), "Distinction");
  assert.equal(computeJkboseGrade(85, "PASS", "12th"), "A2");

  // 375/500 (75%) -> Distinction + Grade B1
  assert.equal(computeJkboseDivision(75, "PASS", "12th"), "Distinction");
  assert.equal(computeJkboseGrade(75, "PASS", "12th"), "B1");

  // 340/500 (68%) -> 1st Division + Grade B2
  assert.equal(computeJkboseDivision(68, "PASS", "12th"), "1st Division");
  assert.equal(computeJkboseGrade(68, "PASS", "12th"), "B2");

  // 240/500 (48%) -> 2nd Division (official JKBOSE threshold is 48%)
  assert.equal(computeJkboseDivision(48, "PASS", "12th"), "2nd Division");
  assert.equal(computeJkboseDivision(47.8, "PASS", "12th"), "3rd Division");

  // 36% pass threshold for Class 12th vs 33% for Class 10th
  assert.equal(computeJkboseDivision(36, "PASS", "12th"), "3rd Division");
  assert.equal(computeJkboseDivision(35, "PASS", "12th"), "Reappear");
  assert.equal(computeJkboseDivision(35, "PASS", "10th"), "3rd Division");
  assert.equal(computeJkboseDivision(32, "PASS", "10th"), "Reappear");
});

test("Board ranking strictly orders highest marks as 1st, 2nd, 3rd and lists remaining students", () => {
  const ranked = rankBoardPassedStudents([
    { studentName: "Student C", marksObtained: 410, percentage: 82, resultStatus: "PASS" },
    { studentName: "Student A", marksObtained: 500, percentage: 100, resultStatus: "PASS" },
    { studentName: "Student D", marksObtained: 360, percentage: 72, resultStatus: "PASS" },
    { studentName: "Student B", marksObtained: 475, percentage: 95, resultStatus: "PASS" },
    { studentName: "Student E", marksObtained: 310, percentage: 62, resultStatus: "PASS" },
    { studentName: "Reappear X", marksObtained: 150, percentage: 30, resultStatus: "REAPPEAR" },
  ]);

  assert.equal(ranked.length, 5);
  assert.equal(ranked[0].studentName, "Student A");
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].studentName, "Student B");
  assert.equal(ranked[1].rank, 2);
  assert.equal(ranked[2].studentName, "Student C");
  assert.equal(ranked[2].rank, 3);
  assert.equal(ranked[3].studentName, "Student D");
  assert.equal(ranked[3].rank, null);
  assert.equal(ranked[3].meritRank, 4);
  assert.equal(ranked[4].meritRank, 5);
});
