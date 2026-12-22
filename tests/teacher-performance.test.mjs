import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const srcRoot = path.resolve(process.cwd(), "src");
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(srcRoot, specifier.slice(2) + ".ts");
      return { shortCircuit: true, url: pathToFileURL(target).href };
    }
    return nextResolve(specifier, context);
  },
});

const { computeTeachersPerformance } = await import(
  "../src/lib/teacher-performance.ts"
);

test("excludes Draft Award Rolls and counts Published Award Rolls only", () => {
  const result = computeTeachersPerformance({
    teachers: [
      {
        id: "t1",
        teacherCode: "EMPHSS-T13",
        fullName: "MAROOF HUSSAIN",
        roleSummary: "Teaching Faculty",
        classesTaught: "8th",
        formTeacherClass: "7th",
        subjects: "MATH",
        isActive: true,
      },
    ],
    leaves: [],
    adjustments: [],
    awardRolls: [
      {
        id: "draft-roll",
        className: "8th",
        examName: "U3",
        session: "2026-27",
        maxMarksPerSubject: 20,
        passMarksPerSubject: 7,
        subjectsJson: JSON.stringify(["Math"]),
        marksJson: JSON.stringify({ s1: { Math: "20" } }),
        isPublished: false,
        updatedAt: "2026-12-20T00:00:00Z",
      },
    ],
    billingMonth: "2026-12",
    currentSession: "2026-27",
  });

  const teacher = result.teachers[0];
  assert.equal(teacher.hasExamData, false);
  assert.equal(teacher.resultPassPct, null);
  assert.equal(teacher.evaluationBasis, "PUNCTUALITY_AWAITING_EXAMS");
  assert.equal(result.overview.evaluatedWithResultsCount, 0);
});

test("computes combined score for Published rolls, Admin basis for Office, and Support basis for Drivers/Peons", () => {
  const result = computeTeachersPerformance({
    teachers: [
      {
        id: "t-teach",
        teacherCode: "EMPHSS-T01",
        fullName: "NAFEES AHMED BHATTI",
        roleSummary: "Computer Science Teacher",
        classesTaught: "5th",
        formTeacherClass: "4th",
        subjects: "COMPUTER",
        isActive: true,
      },
      {
        id: "t-office",
        teacherCode: "EMPHSS-T10",
        fullName: "KHALID LATIEF",
        roleSummary: "Office & Administrative Staff",
        classesTaught: "School Office & Administration",
        formTeacherClass: null,
        subjects: "GEOGRAPHY",
        isActive: true,
      },
    ],
    supportStaff: [
      {
        id: "s-drv",
        staffCode: "EMP-D01",
        fullName: "MOHD SHAKOOR",
        staffType: "Driver",
        isActive: true,
      },
      {
        id: "s-peon",
        staffCode: "EMP-P01",
        fullName: "TAZEEM AKHTER",
        staffType: "Peon",
        isActive: true,
      },
    ],
    leaves: [],
    adjustments: [
      {
        id: "adj-1",
        teacherId: "s-drv",
        billingMonth: "2026-12",
        entryDate: "2026-12-10",
        kind: "LATE_ENTRY",
        departureTime: "09:00",
        missedMinutes: 30,
        note: "Bus traffic delay",
      },
    ],
    awardRolls: [
      {
        id: "pub-roll",
        className: "5th",
        examName: "T1",
        session: "2026-27",
        maxMarksPerSubject: 50,
        passMarksPerSubject: 17,
        subjectsJson: JSON.stringify(["Computer"]),
        marksJson: JSON.stringify({
          s1: { Computer: "45" },
          s2: { Computer: "35" },
        }),
        isPublished: true,
        updatedAt: "2026-12-20T00:00:00Z",
      },
    ],
    billingMonth: "2026-12",
    currentSession: "2026-27",
  });

  const teacher = result.teachers.find((r) => r.teacherId === "t-teach");
  const office = result.teachers.find((r) => r.teacherId === "t-office");
  const driver = result.teachers.find((r) => r.teacherId === "s-drv");
  const peon = result.teachers.find((r) => r.teacherId === "s-peon");

  assert.equal(teacher?.staffCategory, "Teaching");
  assert.equal(teacher?.evaluationBasis, "COMBINED");
  assert.equal(teacher?.resultPassPct, 100);
  assert.equal(teacher?.resultAvgPct, 80);

  assert.equal(office?.staffCategory, "Admin");
  assert.equal(office?.evaluationBasis, "PUNCTUALITY_ADMIN");

  assert.equal(driver?.staffCategory, "Support");
  assert.equal(driver?.evaluationBasis, "PUNCTUALITY_SUPPORT");
  assert.equal(driver?.lateCount, 1);
  assert.equal(driver?.punctualityScore, 98);

  assert.equal(peon?.staffCategory, "Support");
  assert.equal(peon?.punctualityScore, 100);

  assert.equal(result.overview.totalTeachers, 4);
  assert.equal(result.overview.teachingStaffCount, 1);
  assert.equal(result.overview.adminStaffCount, 1);
  assert.equal(result.overview.supportStaffCount, 2);
  assert.equal(result.overview.totalLateEarlyCount, 1);
});
