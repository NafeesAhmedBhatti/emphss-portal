import test from "node:test";
import assert from "node:assert/strict";
import {
  compareStudentsAlphabetically,
  findUnpromotedTenthStudents,
  isClassTenth,
  planClassRollNumbers,
} from "../src/lib/roll-number-plan.ts";

test("sorts students A -> Z case-insensitively and ignores leading/trailing spaces", () => {
  const plan = planClassRollNumbers([
    { id: "s3", currentClass: "5th", studentName: "  Zaid Ahmed ", fatherName: "Tariq", rollNumber: 1 },
    { id: "s1", currentClass: "5th", studentName: "aisha bano", fatherName: "Farooq", rollNumber: 9 },
    { id: "s2", currentClass: "5th", studentName: "Bilal Khan", fatherName: "Shabir", rollNumber: 2 },
  ]);

  assert.equal(plan.rollByStudentId["s1"], 1);
  assert.equal(plan.rollByStudentId["s2"], 2);
  assert.equal(plan.rollByStudentId["s3"], 3);
  assert.equal(plan.classesUpdated, 1);
  // s2 already had rollNumber 2, so only s1 and s3 should be updated!
  assert.deepEqual(
    plan.updates.map((u) => ({ id: u.id, rollNumber: u.rollNumber })),
    [
      { id: "s1", rollNumber: 1 },
      { id: "s3", rollNumber: 3 },
    ]
  );
});

test("resolves duplicate student names deterministically by fatherName then id", () => {
  const list = [
    { id: "s-b", currentClass: "8th", studentName: "Mohd Umar", fatherName: "Zakir", rollNumber: 1 },
    { id: "s-a", currentClass: "8th", studentName: "Mohd Umar", fatherName: "Aftab", rollNumber: 2 },
    { id: "s-c", currentClass: "8th", studentName: "Mohd Umar", fatherName: "Aftab", rollNumber: 3 },
  ];
  const sorted = [...list].sort(compareStudentsAlphabetically);
  assert.deepEqual(
    sorted.map((s) => s.id),
    ["s-a", "s-c", "s-b"]
  );
});

test("eliminates duplicate roll numbers when promoted students merge with held-back repeaters", () => {
  // Held-back student in 6th had roll #1; promoted 5th students also had roll #1 and #2
  const plan = planClassRollNumbers([
    { id: "held-1", currentClass: "6th", studentName: "Sana Mir", fatherName: "Imran", rollNumber: 1 },
    { id: "promo-1", currentClass: "6th", studentName: "Aamir Shah", fatherName: "Rashid", rollNumber: 1 },
    { id: "promo-2", currentClass: "6th", studentName: "Nadia Begum", fatherName: "Nazir", rollNumber: 2 },
  ]);

  assert.equal(plan.rollByStudentId["promo-1"], 1);
  assert.equal(plan.rollByStudentId["promo-2"], 2);
  assert.equal(plan.rollByStudentId["held-1"], 3);

  const uniqueRolls = new Set(Object.values(plan.rollByStudentId));
  assert.equal(uniqueRolls.size, 3);
});

test("numbers each class independently from #1 during full-school Auto All promotion", () => {
  const plan = planClassRollNumbers([
    { id: "c1-b", currentClass: "1st", studentName: "Zoya", fatherName: "F1", rollNumber: 5 },
    { id: "c1-a", currentClass: "1st", studentName: "Adil", fatherName: "F2", rollNumber: 8 },
    { id: "c2-b", currentClass: "2nd", studentName: "Usman", fatherName: "F3", rollNumber: 1 },
    { id: "c2-a", currentClass: "2nd", studentName: "Farhan", fatherName: "F4", rollNumber: 2 },
    { id: "c12-a", currentClass: "12th (Medical)", studentName: "Hina", fatherName: "F5", rollNumber: 1 },
  ]);

  assert.equal(plan.rollByStudentId["c1-a"], 1);
  assert.equal(plan.rollByStudentId["c1-b"], 2);
  assert.equal(plan.rollByStudentId["c2-a"], 1);
  assert.equal(plan.rollByStudentId["c2-b"], 2);
  assert.equal(plan.rollByStudentId["c12-a"], 1);
  // 12th (Medical) was already Roll #1, so only 1st and 2nd needed DB updates
  assert.equal(plan.classesUpdated, 2);
});

test("produces zero updates when class is already perfectly numbered A -> Z", () => {
  const plan = planClassRollNumbers([
    { id: "a", currentClass: "3rd", studentName: "Aaliya", fatherName: "X", rollNumber: 1 },
    { id: "b", currentClass: "3rd", studentName: "Danish", fatherName: "Y", rollNumber: 2 },
    { id: "c", currentClass: "3rd", studentName: "Tahir", fatherName: "Z", rollNumber: 3 },
  ]);

  assert.equal(plan.updates.length, 0);
  assert.equal(plan.classesUpdated, 0);
});

test("detects unpromoted Class 10th students (including sections) while allowing held-back repeaters", () => {
  assert.equal(isClassTenth("10th"), true);
  assert.equal(isClassTenth("10th (Section A)"), true);
  assert.equal(isClassTenth("11th (Medical)"), false);
  assert.equal(isClassTenth("9th"), false);

  const roster = [
    { id: "t1", currentClass: "10th" },
    { id: "t2", currentClass: "10th (Section A)" },
    { id: "n1", currentClass: "9th" },
    { id: "e1", currentClass: "11th (Medical)" },
  ];

  // Blocks Auto-All while t1 & t2 are unpromoted
  assert.deepEqual(findUnpromotedTenthStudents(roster, []), ["t1", "t2"]);

  // If t1 is held back to repeat 10th, only t2 blocks Auto-All
  assert.deepEqual(findUnpromotedTenthStudents(roster, ["t1"]), ["t2"]);

  // Once all remaining 10th students are either promoted to 11th or held back, Auto-All is safe!
  assert.deepEqual(findUnpromotedTenthStudents(roster, ["t1", "t2"]), []);
});
