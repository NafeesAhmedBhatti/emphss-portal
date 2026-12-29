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

const { computeTeachersPerformance, summarizePrincipalRating } = await import(
  "../src/lib/teacher-performance.ts"
);

test("summarizePrincipalRating computes exact stars, pct, award points, and reviewer metadata", () => {
  const single = summarizePrincipalRating(
    {
      p1: { values: [5, 5, 5, 5], at: "2026-12-29T05:27:19.534Z" },
    },
    { p1: "KAFAYAT HUSSAIN" },
    "p1"
  );
  assert.ok(single);
  assert.equal(single.averageStars, 5);
  assert.equal(single.scorePct, 100);
  assert.equal(single.awardPoints, 15);
  assert.deepEqual(single.criteria, [5, 5, 5, 5]);
  assert.deepEqual(single.myValues, [5, 5, 5, 5]);
  assert.deepEqual(single.ratedByNames, ["KAFAYAT HUSSAIN"]);

  const mixed = summarizePrincipalRating(
    {
      p1: { values: [3, 4, 3, 2], at: "2026-12-29T05:26:29.650Z" },
    },
    { p1: "KAFAYAT HUSSAIN" },
    "other"
  );
  assert.ok(mixed);
  assert.equal(mixed.averageStars, 3);
  assert.equal(mixed.scorePct, 60);
  assert.equal(mixed.awardPoints, 9);
  assert.equal(mixed.myValues, null);

  // Invalid values are ignored safely
  const invalid = summarizePrincipalRating({
    p1: { values: [0, 5, 5, 5] },
  });
  assert.equal(invalid, null);
});

test("Principal Rating reflects in overallScore, evaluationBasis, overview counts, and Teacher ID view", () => {
  const result = computeTeachersPerformance({
    teachers: [
      {
        id: "t-nafees",
        teacherCode: "EMPHSS-T01",
        fullName: "NAFEES AHMED BHATTI",
        roleSummary: "Computer Science Teacher",
        classesTaught: "5th, 6th, 7th",
        formTeacherClass: "4th",
        subjects: "COMPUTER",
        isActive: true,
      },
      {
        id: "t-asif",
        teacherCode: "EMPHSS-T25",
        fullName: "ASIF JAVED",
        roleSummary: "Teaching Faculty",
        classesTaught: "8th",
        formTeacherClass: null,
        subjects: "SCIENCE",
        isActive: true,
      },
      {
        id: "t-prin",
        teacherCode: "EMPHSS-T04",
        fullName: "KAFAYAT HUSSAIN",
        roleSummary: "Principal",
        classesTaught: "All Wings",
        formTeacherClass: null,
        subjects: "",
        isActive: true,
      },
      {
        id: "t-excl",
        teacherCode: "EMPHSS-T23",
        fullName: "AHTASHAM BHATTI",
        roleSummary: "Principal",
        classesTaught: "All Wings",
        formTeacherClass: null,
        subjects: "",
        isActive: true,
      },
    ],
    leaves: [],
    adjustments: [],
    awardRolls: [
      {
        id: "pub-roll-1",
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
    principalReviews: {
      "t-nafees": {
        "t-prin": { values: [5, 5, 5, 5], at: "2026-12-29T05:27:19.534Z" },
      },
      "t-asif": {
        "t-prin": { values: [3, 4, 3, 2], at: "2026-12-29T05:26:29.650Z" },
      },
    },
    reviewerNames: { "t-prin": "KAFAYAT HUSSAIN" },
    viewerTeacherId: "t-prin",
  });

  const nafees = result.teachers.find((t) => t.teacherId === "t-nafees");
  const asif = result.teachers.find((t) => t.teacherId === "t-asif");
  const prin = result.teachers.find((t) => t.teacherId === "t-prin");
  const excl = result.teachers.find((t) => t.teacherId === "t-excl");

  // Nafees: Exam (100% pass * 0.55 + 80% avg * 0.45 = 91), Punctuality 100, Principal 100
  // Combined: 91*0.55 + 100*0.25 + 100*0.20 = 50.05 + 25 + 20 = 95
  assert.equal(nafees?.evaluationBasis, "COMBINED_WITH_PRINCIPAL");
  assert.equal(nafees?.principalRating?.scorePct, 100);
  assert.equal(nafees?.principalRating?.averageStars, 5);
  assert.equal(nafees?.overallScore, 95);
  assert.equal(nafees?.canBeRatedByPrincipal, true);

  // Asif: No exams yet, Punctuality 100, Principal 60% (3.0★)
  // Combined: 100*0.65 + 60*0.35 = 65 + 21 = 86 (Strong)
  assert.equal(asif?.evaluationBasis, "PUNCTUALITY_AND_PRINCIPAL");
  assert.equal(asif?.principalRating?.scorePct, 60);
  assert.equal(asif?.overallScore, 86);
  assert.equal(asif?.tier, "Strong");
  assert.equal(asif?.canBeRatedByPrincipal, true);

  // Self (viewer) and excluded principal cannot be rated
  assert.equal(prin?.canBeRatedByPrincipal, false);
  assert.equal(excl?.canBeRatedByPrincipal, false);

  // Overview aggregates
  assert.equal(result.overview.rateableStaffCount, 2);
  assert.equal(result.overview.ratedByPrincipalCount, 2);
  assert.equal(result.overview.avgPrincipalRatingPct, 80);
  assert.equal(result.overview.avgPrincipalStars, 4);
});
