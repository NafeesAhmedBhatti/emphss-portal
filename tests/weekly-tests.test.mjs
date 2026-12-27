import assert from "node:assert/strict";
import test from "node:test";
import {
  buildMasterWeeklyAwardRoll,
  buildStudentWeeklyProgress,
  canTeacherEditWeeklyTest,
  canViewClassMasterWeeklyRoll,
  parseTeacherAllowedClasses,
  parseTeacherSubjectOptions,
  validateWeeklyTestMark,
} from "../src/lib/weekly-tests.ts";

const scienceFormTeacher = {
  isAdmin: false,
  schoolWideView: false,
  teacherId: "t-sci",
  formTeacherClass: "4th",
  classesTaught: ["4th", "5th"],
  subjects: ["Science"],
};

const englishSubjectTeacher = {
  isAdmin: false,
  schoolWideView: false,
  teacherId: "t-eng",
  formTeacherClass: "6th",
  classesTaught: ["4th", "6th"],
  subjects: ["English"],
};

const adminActor = {
  isAdmin: true,
  schoolWideView: true,
  teacherId: null,
  formTeacherClass: null,
  classesTaught: [],
  subjects: [],
};

test("subject-lock security: teacher can ONLY edit own subject & assigned class, NEVER another teacher's subject", () => {
  // English teacher can enter English for Class 4th
  assert.equal(
    canTeacherEditWeeklyTest(englishSubjectTeacher, "4th", "English").allowed,
    true
  );

  // English teacher CANNOT enter Science for Class 4th
  assert.equal(
    canTeacherEditWeeklyTest(englishSubjectTeacher, "4th", "Science").allowed,
    false
  );

  // English teacher CANNOT enter English for Class 7th (not taught)
  assert.equal(
    canTeacherEditWeeklyTest(englishSubjectTeacher, "7th", "English").allowed,
    false
  );

  // Form teacher of 4th CANNOT edit English teacher's test even inside their own Form Class!
  assert.equal(
    canTeacherEditWeeklyTest(scienceFormTeacher, "4th", "English", "t-eng").allowed,
    false
  );

  // Form teacher of 4th CAN edit their own Science test
  assert.equal(
    canTeacherEditWeeklyTest(scienceFormTeacher, "4th", "Science", "t-sci").allowed,
    true
  );

  // Admin can override any test
  assert.equal(
    canTeacherEditWeeklyTest(adminActor, "4th", "English", "t-eng").allowed,
    true
  );
});

test("master roll visibility: Form Teacher views all subjects for Form Class, Subject Teacher does not", () => {
  assert.equal(canViewClassMasterWeeklyRoll(scienceFormTeacher, "4th"), true);
  assert.equal(canViewClassMasterWeeklyRoll(scienceFormTeacher, "5th"), false);
  assert.equal(canViewClassMasterWeeklyRoll(englishSubjectTeacher, "4th"), false);
  assert.equal(canViewClassMasterWeeklyRoll(adminActor, "4th"), true);
});

test("buildMasterWeeklyAwardRoll auto-merges Science + English into Form Teacher sheet with strict per-column edit locks", () => {
  const students = [
    { id: "s1", referenceId: "EMPHSS-001", studentName: "Aaliya", rollNumber: 1 },
    { id: "s2", referenceId: "EMPHSS-002", studentName: "Bilal", rollNumber: 2 },
  ];
  const tests = [
    {
      id: "wt-sci",
      session: "2026-27",
      className: "4th",
      subject: "Science",
      topic: "Plants",
      testDate: "2026-12-20",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherId: "t-sci",
      teacherCode: "T01",
      teacherName: "Science Sir",
      marks: [
        { studentId: "s1", referenceId: "EMPHSS-001", studentName: "Aaliya", rollNumber: 1, marksObtained: 18, isAbsent: false },
        { studentId: "s2", referenceId: "EMPHSS-002", studentName: "Bilal", rollNumber: 2, marksObtained: null, isAbsent: true },
      ],
    },
    {
      id: "wt-eng",
      session: "2026-27",
      className: "4th",
      subject: "English",
      topic: "Grammar",
      testDate: "2026-12-22",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherId: "t-eng",
      teacherCode: "T02",
      teacherName: "English Ma'am",
      marks: [
        { studentId: "s1", referenceId: "EMPHSS-001", studentName: "Aaliya", rollNumber: 1, marksObtained: 16, isAbsent: false },
        { studentId: "s2", referenceId: "EMPHSS-002", studentName: "Bilal", rollNumber: 2, marksObtained: 14, isAbsent: false },
      ],
    },
  ];

  const master = buildMasterWeeklyAwardRoll(students, tests, scienceFormTeacher);
  assert.equal(master.columns.length, 2);
  // Science column is editable by Science Form Teacher; English column is strictly locked!
  assert.equal(master.columns[0].subject, "Science");
  assert.equal(master.columns[0].canEdit, true);
  assert.equal(master.columns[1].subject, "English");
  assert.equal(master.columns[1].canEdit, false);

  // Aaliya: (18+16)/(20+20) = 34/40 = 85%
  assert.equal(master.rows[0].totalObtained, 34);
  assert.equal(master.rows[0].totalMax, 40);
  assert.equal(master.rows[0].averagePct, 85);

  // Bilal: Absent in Science, 14/20 in English = 70%, testsAbsent = 1
  assert.equal(master.rows[1].testsAppeared, 1);
  assert.equal(master.rows[1].testsAbsent, 1);
  assert.equal(master.rows[1].averagePct, 70);
});

test("buildStudentWeeklyProgress calculates parent-friendly subject bars, trends, and overall average", () => {
  const progress = buildStudentWeeklyProgress([
    {
      id: "t1",
      subject: "Math",
      topic: "Fractions",
      testDate: "2026-12-10",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherName: "Mr. Riaz",
      marksObtained: 14,
      isAbsent: false,
    },
    {
      id: "t2",
      subject: "Math",
      topic: "Decimals",
      testDate: "2026-12-18",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherName: "Mr. Riaz",
      marksObtained: 18,
      isAbsent: false,
    },
    {
      id: "t3",
      subject: "Science",
      topic: "Light",
      testDate: "2026-12-20",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherName: "Ms. Sonia",
      marksObtained: 11,
      isAbsent: false,
    },
  ]);

  assert.equal(progress.totalTestsTaken, 3);
  assert.equal(progress.overallAveragePct, 72); // (14+18+11)/60 = 43/60 = 71.67 -> 72%
  assert.equal(progress.bestSubject?.subject, "Math");
  assert.equal(progress.bestSubject?.percentage, 80); // 32/40
  assert.equal(progress.subjectBars[0].trend, "up"); // 70% -> 90%
  assert.equal(progress.subjectBars[0].band, "excellent");
  assert.equal(progress.subjectBars[1].subject, "Science");
  assert.equal(progress.subjectBars[1].band, "practice"); // 55%
});

test("validateWeeklyTestMark rejects out-of-range marks and accepts half-marks & Absent", () => {
  assert.deepEqual(validateWeeklyTestMark(17.5, false, 20), {
    ok: true,
    marksObtained: 17.5,
    isAbsent: false,
  });
  assert.deepEqual(validateWeeklyTestMark("", true, 20), {
    ok: true,
    marksObtained: null,
    isAbsent: true,
  });
  assert.equal(validateWeeklyTestMark(25, false, 20).ok, false);
  assert.equal(validateWeeklyTestMark(-1, false, 20).ok, false);
  assert.deepEqual(
    parseTeacherSubjectOptions("Computer, School Office, Science, computer"),
    ["Computer", "Science"]
  );
});

test("parseTeacherAllowedClasses drops stale bare 2nd when 2nd (Section B) exists and expands standalone bare UKG", () => {
  // EMPHSS-T01 exact real profile case: has both bare "2nd" and "2nd (Section B)"
  const t01 = parseTeacherAllowedClasses(
    "4th",
    "2nd, 4th, 5th, 6th, 7th, 2nd (Section B)"
  );
  assert.equal(t01.includes("2nd"), false);
  assert.equal(t01.includes("2nd (Section B)"), true);
  assert.equal(t01.includes("4th"), true);

  // Teacher with only legacy bare "UKG" -> expanded cleanly to both active sections
  const t19 = parseTeacherAllowedClasses("LKG", "LKG, UKG");
  assert.equal(t19.includes("UKG"), false);
  assert.equal(t19.includes("UKG (Section A)"), true);
  assert.equal(t19.includes("UKG (Section B)"), true);
});

test("Form Teacher sees other subject teacher marks auto-merged even when Form Teacher entered 0 own tests", () => {
  const students = [
    { id: "s1", referenceId: "EMPHSS-001", studentName: "Aaliya", rollNumber: 1 },
  ];
  const tests = [
    {
      id: "wt-eng-only",
      session: "2026-27",
      className: "4th",
      subject: "English",
      topic: "Essay",
      testDate: "2026-12-26",
      monthKey: "2026-12",
      maxMarks: 20,
      teacherId: "t-eng",
      teacherCode: "T02",
      teacherName: "English Ma'am",
      marks: [
        { studentId: "s1", referenceId: "EMPHSS-001", studentName: "Aaliya", rollNumber: 1, marksObtained: 17, isAbsent: false },
      ],
    },
  ];
  const master = buildMasterWeeklyAwardRoll(students, tests, scienceFormTeacher);
  assert.equal(master.columns.length, 1);
  assert.equal(master.columns[0].subject, "English");
  assert.equal(master.columns[0].canEdit, false);
  assert.equal(master.rows[0].averagePct, 85);
});

test("Award sheet mark limits respect absences, decimal marks and blanks", async () => {
  const {isValidAwardMark} = await import("../src/lib/weekly-tests.ts");
  for (const mark of ["", "AB", "A", "0", "9.5", "10"]) assert.equal(isValidAwardMark(mark,10),true);
  for (const mark of ["17","10.01","-1","NaN","Infinity","0xF","1e1",{}]) assert.equal(isValidAwardMark(mark,10),false);
});
