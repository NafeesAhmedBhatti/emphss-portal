import test from "node:test";
import assert from "node:assert/strict";
import {
  assignAnnualTopThree,
  computeClassAnnualCombinedCandidates,
  computeJkboseDivision,
  computeJkboseGrade,
  formatBoardPercentage,
  rankBoardPassedStudents,
} from "../src/lib/jkbose-grading.ts";

test("EMPHSS / JKBOSE Class 10th, 11th & 12th Position (90%+), Distinction (75-89.9%) & Divisions", () => {
  // 500/500 (100%) -> Position + Grade A1
  assert.equal(computeJkboseDivision(100, "PASS", "12th"), "Position");
  assert.equal(computeJkboseGrade(100, "PASS", "12th"), "A1");
  assert.equal(formatBoardPercentage(100), "100%");

  // Exact 450/500 (90%) -> Position + Grade A1 (starts AT 90% inclusive!)
  assert.equal(computeJkboseDivision(90, "PASS", "12th"), "Position");
  assert.equal(computeJkboseGrade(90, "PASS", "12th"), "A1");
  assert.equal(formatBoardPercentage(90), "90%");

  // 449/500 (89.8%) -> Distinction + Grade A2
  assert.equal(computeJkboseDivision(89.8, "PASS", "12th"), "Distinction");
  assert.equal(computeJkboseGrade(89.8, "PASS", "12th"), "A2");
  assert.equal(formatBoardPercentage(89.8), "89.8%");

  // 375/500 (75%) -> Distinction + Grade B1
  assert.equal(computeJkboseDivision(75, "PASS", "12th"), "Distinction");
  assert.equal(computeJkboseGrade(75, "PASS", "12th"), "B1");
  assert.equal(formatBoardPercentage(75), "75%");

  // 340/500 (68%) -> 1st Division + Grade B2
  assert.equal(computeJkboseDivision(68, "PASS", "12th"), "1st Division");
  assert.equal(computeJkboseGrade(68, "PASS", "12th"), "B2");

  // 240/500 (48%) -> 2nd Division (official JKBOSE threshold is 48%)
  assert.equal(computeJkboseDivision(48, "PASS", "12th"), "2nd Division");
  assert.equal(computeJkboseDivision(47.8, "PASS", "12th"), "3rd Division");

  // 36% pass threshold for Class 11th/12th vs 33% for Class 10th
  assert.equal(computeJkboseDivision(36, "PASS", "12th"), "3rd Division");
  assert.equal(computeJkboseDivision(35, "PASS", "12th"), "Reappear");
  assert.equal(computeJkboseDivision(35, "PASS", "10th"), "3rd Division");
  assert.equal(computeJkboseDivision(32, "PASS", "10th"), "Reappear");
});

test("Board ranking strictly orders highest marks as 1st, 2nd, 3rd and lists remaining students", () => {
  const ranked = rankBoardPassedStudents([
    { studentName: "Student C", marksObtained: 450, percentage: 90, resultStatus: "PASS" },
    { studentName: "Student A", marksObtained: 492, percentage: 98.4, resultStatus: "PASS" },
    { studentName: "Student D", marksObtained: 412, percentage: 82.4, resultStatus: "PASS" },
    { studentName: "Student B", marksObtained: 478, percentage: 95.6, resultStatus: "PASS" },
    { studentName: "Student E", marksObtained: 340, percentage: 68, resultStatus: "PASS" },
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

test("Annual Combined School Toppers accurately sums U1+U2+T1+U3+T2, excludes absents/fails, and ranks Whole School & Class Top 3", () => {
  const class9Students = [
    { studentId: "s1", referenceId: "E-01", rollNumber: 1, studentName: "Ayaan", fatherName: "Tariq", currentClass: "9th" },
    { studentId: "s2", referenceId: "E-02", rollNumber: 2, studentName: "Noor", fatherName: "Shahid", currentClass: "9th" },
    { studentId: "s3", referenceId: "E-03", rollNumber: 3, studentName: "Hamza", fatherName: "Farooq", currentClass: "9th" },
    { studentId: "s4", referenceId: "E-04", rollNumber: 4, studentName: "AbsentStu", fatherName: "Test", currentClass: "9th" },
    { studentId: "s5", referenceId: "E-05", rollNumber: 5, studentName: "FailStu", fatherName: "Test", currentClass: "9th" },
    { studentId: "s6", referenceId: "E-06", rollNumber: 6, studentName: "FourthStu", fatherName: "Test", currentClass: "9th" },
  ];

  // Combine 2 exams: U3 (max 20 per subject) + T2 (max 80 per subject) => 100 per subject, 200 total!
  const class9Rolls = [
    {
      examName: "U3",
      subjects: ["English", "Math"],
      maxMarksPerSubject: 20,
      marksByStudentId: {
        s1: { English: "19", Math: "20" }, // 39
        s2: { English: "18", Math: "19" }, // 37
        s3: { English: "18", Math: "18" }, // 36
        s4: { English: "AB", Math: "20" }, // Absent -> excluded!
        s5: { English: "4", Math: "20" },  // Failed English (<7) -> excluded!
        s6: { English: "15", Math: "15" }, // 30
      },
    },
    {
      examName: "T2",
      subjects: ["English", "Math"],
      maxMarksPerSubject: 80,
      marksByStudentId: {
        s1: { English: "75", Math: "78" }, // 153 -> Total 192/200 = 96%
        s2: { English: "72", Math: "71" }, // 143 -> Total 180/200 = 90%
        s3: { English: "66", Math: "68" }, // 134 -> Total 170/200 = 85%
        s4: { English: "79", Math: "80" },
        s5: { English: "75", Math: "75" },
        s6: { English: "60", Math: "60" }, // 120 -> Total 150/200 = 75%
      },
    },
  ];

  const class9Candidates = computeClassAnnualCombinedCandidates(class9Students, class9Rolls);
  assert.equal(class9Candidates.length, 4); // AbsentStu & FailStu strictly excluded!

  const class9Top3 = assignAnnualTopThree(class9Candidates);
  assert.equal(class9Top3.length, 3);
  assert.equal(class9Top3[0].studentName, "Ayaan");
  assert.equal(class9Top3[0].totalObtained, 192);
  assert.equal(class9Top3[0].totalMax, 200);
  assert.equal(class9Top3[0].percentage, 96);
  assert.equal(class9Top3[0].division, "Position");
  assert.equal(class9Top3[0].rank, 1);

  assert.equal(class9Top3[1].studentName, "Noor");
  assert.equal(class9Top3[1].percentage, 90);
  assert.equal(class9Top3[1].division, "Position");
  assert.equal(class9Top3[1].rank, 2);

  assert.equal(class9Top3[2].studentName, "Hamza");
  assert.equal(class9Top3[2].percentage, 85);
  assert.equal(class9Top3[2].division, "Distinction");
  assert.equal(class9Top3[2].rank, 3);
});
