import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ALL_AWARD_TRACKS,
  canStudentVoteInTrack,
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  computeRound1TieSlotsNeeded,
  evaluateParticipation,
  getWingForClass,
  hasDisciplineRedFlag,
  isClassInTrack,
  MAX_NOMINEES_PER_CLASS,
  MAX_PERFECT_20_PER_CLASS,
  MAX_SCORE_19_PER_CLASS,
  MIN_NOMINEE_DISCIPLINE_PCT,
  resolveRound1CutoffTie,
  scoreAndRankRound,
  validateClassRatingCaps,
  validateDisciplineEntry,
} from "../src/lib/discipline-awards.ts";
import { buildStudentAttendancePctMap } from "../src/lib/attendance.ts";

test("separates all 3 independent wings cleanly (Junior N–3rd, Middle 4th–10th, Senior 11th–12th)", () => {
  assert.deepEqual(ALL_AWARD_TRACKS, [
    "JUNIOR_N_3",
    "MIDDLE_4_10",
    "SENIOR_11_12",
  ]);
  assert.equal(getWingForClass("Nursery"), "JUNIOR_N_3");
  assert.equal(getWingForClass("LKG"), "JUNIOR_N_3");
  assert.equal(getWingForClass("UKG (Section A)"), "JUNIOR_N_3");
  assert.equal(getWingForClass("UKG (Section B)"), "JUNIOR_N_3");
  assert.equal(getWingForClass("1st"), "JUNIOR_N_3");
  assert.equal(getWingForClass("2nd (Section A)"), "JUNIOR_N_3");
  assert.equal(getWingForClass("3rd (Section B)"), "JUNIOR_N_3");

  assert.equal(getWingForClass("4th"), "MIDDLE_4_10");
  assert.equal(getWingForClass("8th"), "MIDDLE_4_10");
  assert.equal(getWingForClass("10th"), "MIDDLE_4_10");

  assert.equal(getWingForClass("11th (Arts)"), "SENIOR_11_12");
  assert.equal(getWingForClass("11th (Medical)"), "SENIOR_11_12");
  assert.equal(getWingForClass("12th (Medical)"), "SENIOR_11_12");

  assert.equal(isClassInTrack("3rd (Section A)", "JUNIOR_N_3"), true);
  assert.equal(isClassInTrack("3rd (Section A)", "MIDDLE_4_10"), false);
  assert.equal(isClassInTrack("4th", "MIDDLE_4_10"), true);
  assert.equal(isClassInTrack("12th (Arts)", "SENIOR_11_12"), true);
});

test("isolates Junior Wing (Nursery-3rd) voting strictly to Nursery-3rd students (blocks 4th-12th)", () => {
  assert.equal(canStudentVoteInTrack("Nursery", "JUNIOR_N_3"), true);
  assert.equal(canStudentVoteInTrack("LKG", "JUNIOR_N_3"), true);
  assert.equal(canStudentVoteInTrack("UKG (Section A)", "JUNIOR_N_3"), true);
  assert.equal(canStudentVoteInTrack("1st", "JUNIOR_N_3"), true);
  assert.equal(canStudentVoteInTrack("2nd (Section B)", "JUNIOR_N_3"), true);
  assert.equal(canStudentVoteInTrack("3rd (Section A)", "JUNIOR_N_3"), true);

  assert.equal(canStudentVoteInTrack("4th", "JUNIOR_N_3"), false);
  assert.equal(canStudentVoteInTrack("8th", "JUNIOR_N_3"), false);
  assert.equal(canStudentVoteInTrack("10th", "JUNIOR_N_3"), false);
  assert.equal(canStudentVoteInTrack("11th (Arts)", "JUNIOR_N_3"), false);
  assert.equal(canStudentVoteInTrack("12th (Medical)", "JUNIOR_N_3"), false);

  // Middle & Senior wings remain open to all school classes
  assert.equal(canStudentVoteInTrack("3rd (Section A)", "MIDDLE_4_10"), true);
  assert.equal(canStudentVoteInTrack("4th", "SENIOR_11_12"), true);
  assert.equal(canStudentVoteInTrack("12th (Medical)", "MIDDLE_4_10"), true);
});

test("enforces explicit 4-criteria discipline validation and mandatory remarks for low ratings (1 or 2)", () => {
  // Partial rating must be rejected (no auto-defaults!)
  const partial = validateDisciplineEntry({
    studentId: "s1",
    uniform: 4,
    behavior: null,
    discipline: 4,
    regularity: 4,
    note: "",
  });
  assert.equal(partial.valid, false);

  // Out-of-range rating rejected
  const invalidNum = validateDisciplineEntry({
    studentId: "s1",
    uniform: 6,
    behavior: 4,
    discipline: 4,
    regularity: 4,
  });
  assert.equal(invalidNum.valid, false);

  // Rating 1 or 2 WITHOUT explanatory remark rejected
  const lowNoNote = validateDisciplineEntry({
    studentId: "s1",
    uniform: 2,
    behavior: 4,
    discipline: 4,
    regularity: 4,
    note: "short",
  });
  assert.equal(lowNoNote.valid, false);

  // Rating 1 or 2 WITH proper remark accepted
  const lowWithNote = validateDisciplineEntry({
    studentId: "s1",
    uniform: 2,
    behavior: 4,
    discipline: 4,
    regularity: 4,
    note: "Repeatedly came without school tie despite 3 reminders.",
  });
  assert.equal(lowWithNote.valid, true);
  assert.equal(lowWithNote.normalized?.totalScore, 14);

  // Normal explicit ratings 3–5 accepted without remark
  const good = validateDisciplineEntry({
    studentId: "s1",
    uniform: 5,
    behavior: 4,
    discipline: 5,
    regularity: 4,
  });
  assert.equal(good.valid, true);
  assert.equal(good.normalized?.totalScore, 18);
});

test("computes mathematically normalized fair scoring (2 parts conduct, 1 part voting points) and prevents popularity alone from winning", () => {
  // Merit Student: 95% Discipline, 92% Academic, 10 Student Votes (50% of max), 4 Teacher Votes (100% of max)
  // Popular Student: 60% Discipline, 65% Academic, 20 Student Votes (100% of max), 0 Teacher Votes (0% of max)
  const metrics = new Map([
    ["merit", { disciplinePct: 95, academicPct: 92 }],
    ["popular", { disciplinePct: 60, academicPct: 65 }],
  ]);

  const votes = [
    ...Array.from({ length: 10 }, () => ({
      nomineeStudentId: "merit",
      voterType: "STUDENT",
    })),
    ...Array.from({ length: 4 }, () => ({
      nomineeStudentId: "merit",
      voterType: "TEACHER",
    })),
    ...Array.from({ length: 20 }, () => ({
      nomineeStudentId: "popular",
      voterType: "STUDENT",
    })),
  ];

  const res = scoreAndRankRound(["popular", "merit"], votes, metrics);
  assert.equal(res.ranked[0].studentId, "merit");
  assert.equal(res.unresolvedTieAtTop, false);

  assert.equal(res.ranked[0].votePoints, 22);
  assert.equal(res.totalUniqueVotes, 34);
  assert.ok(Math.abs(res.ranked[0].compositeScore - 290/3) < 1e-6);
  assert.ok(Math.abs(res.ranked[1].compositeScore - (120 + 2000/22)/3) < 1e-6);
});

test("never treats missing published academic results as zero — scales active weights fairly to 100%", () => {
  const metrics = new Map([
    ["s1", { disciplinePct: 90, academicPct: null }],
    ["s2", { disciplinePct: 80, academicPct: null }],
  ]);
  const votes = [
    { nomineeStudentId: "s1", voterType: "STUDENT" },
    { nomineeStudentId: "s1", voterType: "TEACHER" },
    { nomineeStudentId: "s2", voterType: "STUDENT" },
  ];

  const res = scoreAndRankRound(["s1", "s2"], votes, metrics);
  // s1 has 90% disc, 100% stu, 100% tch over activeWeight 75 -> (90*50 + 100*15 + 100*10)/75 = 7000/75 = 93.3333...
  assert.equal(res.ranked[0].academicMissingNotPenalized, true);
  assert.ok(Math.abs(res.ranked[0].compositeScore - 7000 / 75) < 1e-6);
});

test("enforces exact tie-breaking hierarchy (Combined -> Discipline) and flags unresolved ties instead of using roll/ID/alphabet", () => {
  // Case A: Academics do not affect rankings
  const metricsA = new Map([
    ["a_first_alpha", { disciplinePct: 80, academicPct: 100 }], // 40 + 25 = 65
    ["z_last_alpha", { disciplinePct: 90, academicPct: 80 }], // 45 + 20 = 65
  ]);
  const resA = scoreAndRankRound(["a_first_alpha", "z_last_alpha"], [], metricsA);
  assert.equal(resA.ranked[0].studentId, "z_last_alpha");
  assert.equal(resA.unresolvedTieAtTop, false);

  // Case B: Identical composite, discipline, academic, AND teacher votes -> MUST flag unresolvedTieAtTop!
  const metricsB = new Map([
    ["stu_1", { disciplinePct: 90, academicPct: 85 }],
    ["stu_2", { disciplinePct: 90, academicPct: 85 }],
  ]);
  const votesB = [
    { nomineeStudentId: "stu_1", voterType: "STUDENT" },
    { nomineeStudentId: "stu_2", voterType: "STUDENT" },
    { nomineeStudentId: "stu_1", voterType: "TEACHER" },
    { nomineeStudentId: "stu_2", voterType: "TEACHER" },
  ];
  const resB = scoreAndRankRound(["stu_1", "stu_2"], votesB, metricsB);
  assert.equal(resB.unresolvedTieAtTop, true);
  assert.equal(resB.tiedTopIds.length, 2);
  assert.equal(resB.ranked[0].rank, 1);
  assert.equal(resB.ranked[1].rank, 1);
});

test("enforces minimum voting participation — blocks 0 votes or under-turnout closures", () => {
  const zero = evaluateParticipation({
    eligibleVoters: 400,
    actualUniqueVoters: 0,
    minParticipationPct: 25,
    minTotalVotes: 15,
  });
  assert.equal(zero.meetsParticipation, false);

  const lowVotes = evaluateParticipation({
    eligibleVoters: 40,
    actualUniqueVoters: 10,
    minParticipationPct: 25,
    minTotalVotes: 15,
  });
  assert.equal(lowVotes.meetsParticipation, false);

  const lowPct = evaluateParticipation({
    eligibleVoters: 400,
    actualUniqueVoters: 50,
    minParticipationPct: 25,
    minTotalVotes: 15,
  });
  assert.equal(lowPct.meetsParticipation, false);

  const valid = evaluateParticipation({
    eligibleVoters: 400,
    actualUniqueVoters: 105,
    minParticipationPct: 25,
    minTotalVotes: 15,
  });
  assert.equal(valid.meetsParticipation, true);
  assert.ok(valid.participationPct > 26);
});

test("applies fair 60% eligibility accounting for mid-session admissions, approved exceptions, and incomplete drafts", () => {
  const students = [
    {
      id: "full_year",
      referenceId: "EMPHSS-101",
      studentName: "Full Year Student",
      fatherName: "Father A",
      currentClass: "3rd (Section A)",
      rollNumber: 1,
      photoData: null,
      admittedAt: "2026-04-01T00:00:00Z",
    },
    {
      id: "mid_session",
      referenceId: "EMPHSS-102",
      studentName: "Mid Session Student",
      fatherName: "Father B",
      currentClass: "3rd (Section A)",
      rollNumber: 2,
      photoData: null,
      admittedAt: "2026-12-01T00:00:00Z", // Joined in December!
    },
    {
      id: "medical_excused",
      referenceId: "EMPHSS-103",
      studentName: "Medical Excused Student",
      fatherName: "Father C",
      currentClass: "3rd (Section A)",
      rollNumber: 3,
      photoData: null,
      admittedAt: "2026-04-01T00:00:00Z",
    },
    {
      id: "one_month_fluke",
      referenceId: "EMPHSS-104",
      studentName: "One Month Fluke",
      fatherName: "Father D",
      currentClass: "3rd (Section A)",
      rollNumber: 4,
      photoData: null,
      admittedAt: "2026-04-01T00:00:00Z",
    },
  ];

  // Official finalized calendar has 3 months: Oct, Nov, Dec 2026
  const officialMonthsByClass = new Map([
    ["3rd (Section A)", ["2026-10", "2026-11", "2026-12"]],
  ]);
  // Medical student excused for 2 months -> only needs 1 month!
  const excusedMonthsByStudent = new Map([["medical_excused", 2]]);

  const ratings = [
    // full_year rated 3/3 months (85%)
    { studentId: "full_year", className: "3rd (Section A)", monthKey: "2026-10", uniform: 4, behavior: 4, discipline: 4, regularity: 5, totalScore: 17 },
    { studentId: "full_year", className: "3rd (Section A)", monthKey: "2026-11", uniform: 4, behavior: 4, discipline: 4, regularity: 5, totalScore: 17 },
    { studentId: "full_year", className: "3rd (Section A)", monthKey: "2026-12", uniform: 4, behavior: 4, discipline: 4, regularity: 5, totalScore: 17 },
    // mid_session joined in Dec -> rated 1/1 applicable months (95%) -> MUST QUALIFY!
    { studentId: "mid_session", className: "3rd (Section A)", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 4, totalScore: 19 },
    // medical_excused rated 1 month with 2 excused -> MUST QUALIFY!
    { studentId: "medical_excused", className: "3rd (Section A)", monthKey: "2026-12", uniform: 4, behavior: 5, discipline: 4, regularity: 5, totalScore: 18 },
    // one_month_fluke joined in April, no exception, rated only 1/3 months (100%) -> MUST NOT QUALIFY!
    { studentId: "one_month_fluke", className: "3rd (Section A)", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  ];

  const groups = computeClassTop3ByTrack(students, ratings, "JUNIOR_N_3", {
    officialMonthsByClass,
    excusedMonthsByStudent,
  });

  assert.equal(groups.length, 1);
  const ids = groups[0].top3.map((x) => x.studentId);
  assert.deepEqual(ids, ["mid_session", "medical_excused", "full_year"]);
  assert.equal(ids.includes("one_month_fluke"), false);
});

test("computeDisciplineSummary preserves full floating-point precision", () => {
  const sum = computeDisciplineSummary([
    { studentId: "s1", className: "10th", monthKey: "2026-10", uniform: 5, behavior: 4, discipline: 4, regularity: 4, totalScore: 17 },
    { studentId: "s1", className: "10th", monthKey: "2026-11", uniform: 5, behavior: 5, discipline: 4, regularity: 4, totalScore: 18 },
    { studentId: "s1", className: "10th", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 4, totalScore: 19 },
  ]);
  // 54 / 60 = 90%
  assert.equal(sum.hasRatings, true);
  assert.equal(sum.precisePct, 90);
  assert.equal(sum.badge.label, "Exemplary");
});


test("one teacher equals three students even when exam scores differ",()=>{
 const votes=["TEACHER","STUDENT","STUDENT","STUDENT"].map((v,i)=>({voterType:v,nomineeStudentId:i?"b":"a"}));
 const result=scoreAndRankRound(["a","b"],votes,new Map([["a",{disciplinePct:90,academicPct:0}],["b",{disciplinePct:90,academicPct:100}]]));
 assert.equal(result.unresolvedTieAtTop,true);
 assert.equal(result.totalUniqueVotes,4);
 assert.deepEqual(result.ranked.map(r=>r.votePoints),[3,3])
});
test("dynamic session shortlist includes ALL rated months (including February 2027) and ignores skipped/unrated months",()=>{
 const students=[{id:"s",studentName:"A",currentClass:"5th"}];
 const ratings=["2026-12","2027-01","2027-02"].map((monthKey)=>({studentId:"s",className:"5th",monthKey,uniform:5,behavior:5,discipline:5,regularity:5,totalScore:20}));
 const group=computeClassTop3ByTrack(students,ratings,"MIDDLE_4_10",{session:"2026-27"}).find(g=>g.className==="5th");
 assert.equal(group.top3[0].monthsRated,3);
 assert.equal(group.top3[0].preciseDisciplinePct,100);
});

test("December-only ratings in 2026-27 immediately qualify for Principal Class Progress without waiting for future January 2027 (enforcing >=85% floor)", () => {
 const students = [
  { id: "s1", referenceId: "EMPHSS-001", studentName: "Amina", fatherName: "F1", currentClass: "4th", rollNumber: 1, photoData: null },
  { id: "s2", referenceId: "EMPHSS-002", studentName: "Bilal", fatherName: "F2", currentClass: "4th", rollNumber: 2, photoData: null },
  { id: "s3", referenceId: "EMPHSS-003", studentName: "Zara", fatherName: "F3", currentClass: "4th", rollNumber: 3, photoData: null },
 ];
 const decRatings = [
  { studentId: "s1", className: "4th", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  { studentId: "s2", className: "4th", monthKey: "2026-12", uniform: 4, behavior: 4, discipline: 4, regularity: 4, totalScore: 16 }, // 80% < 85% -> excluded!
  { studentId: "s3", className: "4th", monthKey: "2026-12", uniform: 5, behavior: 4, discipline: 4, regularity: 4, totalScore: 17 }, // 85% exact -> qualifies!
 ];
 const group = computeClassTop3ByTrack(students, decRatings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["4th", ["2026-12"]]]),
 }).find((g) => g.className === "4th");
 assert.ok(group);
 assert.equal(group.ratedStudents, 3);
 assert.equal(group.top3.length, 2);
 assert.equal(group.top3[0].studentId, "s1");
 assert.equal(group.top3[0].disciplinePct, 100);
 assert.equal(group.top3[1].studentId, "s3");
 assert.equal(group.top3[1].disciplinePct, 85);
});

test("partial January draft (1 of 6 students) in 2026-27 NEVER disqualifies December-rated students or grants extra-month tie-break advantage", () => {
 const students = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i + 1}`,
  referenceId: `EMPHSS-${i + 1}`,
  studentName: `Student ${i + 1}`,
  fatherName: "Father",
  currentClass: "4th",
  rollNumber: i + 1,
  photoData: null,
  admittedAt: "2026-04-01T00:00:00Z",
 }));
 const ratings = [
  // All 6 students rated in December 2026 (s1..s3 = 20/20, s4..s6 = 16/20)
  ...students.map((s, idx) => ({
   studentId: s.id,
   className: "4th",
   monthKey: "2026-12",
   uniform: idx < 3 ? 5 : 4,
   behavior: idx < 3 ? 5 : 4,
   discipline: idx < 3 ? 5 : 4,
   regularity: idx < 3 ? 5 : 4,
   totalScore: idx < 3 ? 20 : 16,
  })),
  // Teacher starts an incomplete January draft for ONLY s1 (1/6 < 50%, unlocked!)
  {
   studentId: "s1",
   className: "4th",
   monthKey: "2027-01",
   uniform: 5,
   behavior: 5,
   discipline: 5,
   regularity: 5,
   totalScore: 20,
  },
 ];
 const group = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["4th", ["2026-12"]]]),
 }).find((g) => g.className === "4th");
 assert.ok(group);
 assert.equal(group.officialMonthsCount, 1);
 assert.equal(group.top3.length, 3);
 // All 3 tied Dec toppers remain qualified with equal 1 official month (no unfair 2-month boost for s1!)
 assert.deepEqual(group.top3.map((t) => t.studentId), ["s1", "s2", "s3"]);
 assert.deepEqual(group.top3.map((t) => t.monthsRated), [1, 1, 1]);
});

test("deleted/inactive student ratings never skew class 50% official-month coverage", () => {
 const activeStudents = [
  { id: "a1", studentName: "Active 1", currentClass: "8th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "a2", studentName: "Active 2", currentClass: "8th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "a3", studentName: "Active 3", currentClass: "8th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "a4", studentName: "Active 4", currentClass: "8th", admittedAt: "2026-04-01T00:00:00Z" },
 ];
 const ratings = [
  ...activeStudents.map((s) => ({
   studentId: s.id,
   className: "8th",
   monthKey: "2026-12",
   uniform: 5,
   behavior: 5,
   discipline: 5,
   regularity: 5,
   totalScore: 20,
  })),
  // 1 active student + 3 deleted/inactive students rated in Jan -> active coverage is 1/4 (25% < 50%)!
  { studentId: "a1", className: "8th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  { studentId: "deleted_1", className: "8th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  { studentId: "deleted_2", className: "8th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  { studentId: "deleted_3", className: "8th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
 ];
 const group = computeClassTop3ByTrack(activeStudents, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["8th", ["2026-12"]]]),
 }).find((g) => g.className === "8th");
 assert.ok(group);
 assert.equal(group.officialMonthsCount, 1);
 assert.equal(group.top3.length, 4);
});

test("multi-slot Round 1 cutoff tie resolution always preserves exact 3 finalists", () => {
 // 3-way tie for #2 & #3: non-tied=[A], tied=[B, C, D] -> must pick 2 of [B, C, D]
 const info1 = computeRound1TieSlotsNeeded(["A", "B", "C"], ["B", "C", "D"], 10);
 assert.deepEqual(info1.nonTied, ["A"]);
 assert.equal(info1.slotsNeeded, 2);

 const tooFew = resolveRound1CutoffTie(["A", "B", "C"], ["B", "C", "D"], ["D"], 10);
 assert.equal(tooFew.ok, false);

 const valid2 = resolveRound1CutoffTie(["A", "B", "C"], ["B", "C", "D"], ["C", "D"], 10);
 assert.equal(valid2.ok, true);
 if (valid2.ok) assert.deepEqual(valid2.finalists, ["A", "C", "D"]);

 // 4-way tie for #1: non-tied=[], tied=[A, B, C, D] -> must pick 3 of [A, B, C, D]
 const info2 = computeRound1TieSlotsNeeded(["A", "B", "C"], ["A", "B", "C", "D"], 8);
 assert.equal(info2.slotsNeeded, 3);
 const valid3 = resolveRound1CutoffTie(["A", "B", "C"], ["A", "B", "C", "D"], ["A", "B", "D"], 8);
 assert.equal(valid3.ok, true);
 if (valid3.ok) assert.deepEqual(valid3.finalists, ["A", "B", "D"]);
});

test("open_round1 blocks launching voting when any active class in the wing has 0 ratings", () => {
 const routeSrc = fs.readFileSync(
  path.join(process.cwd(), "src/app/api/awards/campaigns/route.ts"),
  "utf8"
 );
 assert.match(routeSrc, /g\.totalStudents > 0 && g\.ratedStudents === 0/);
 assert.match(routeSrc, /resolveRound1CutoffTie\(/);
});

test("enforces strict >=85% floor and Zero Red-Flag rule across Dec 2026, Jan 2027, and future sessions", () => {
 assert.equal(MIN_NOMINEE_DISCIPLINE_PCT, 85);
 const students = [
  { id: "clean_90", studentName: "Clean 90", currentClass: "9th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "clean_85", studentName: "Clean 85", currentClass: "9th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "below_85", studentName: "Below 85", currentClass: "9th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "red_flag_85", studentName: "Red Flag 85", currentClass: "9th", admittedAt: "2026-04-01T00:00:00Z" },
  { id: "dec_red_flag_jan_100", studentName: "Dec Red Flag Jan 100", currentClass: "9th", admittedAt: "2026-04-01T00:00:00Z" },
 ];
 const ratings = [
  // Dec + Jan both locked
  { studentId: "clean_90", className: "9th", monthKey: "2026-12", uniform: 5, behavior: 4, discipline: 5, regularity: 4, totalScore: 18 },
  { studentId: "clean_90", className: "9th", monthKey: "2027-01", uniform: 5, behavior: 4, discipline: 5, regularity: 4, totalScore: 18 },
  { studentId: "clean_85", className: "9th", monthKey: "2026-12", uniform: 5, behavior: 4, discipline: 4, regularity: 4, totalScore: 17 },
  { studentId: "clean_85", className: "9th", monthKey: "2027-01", uniform: 5, behavior: 4, discipline: 4, regularity: 4, totalScore: 17 },
  // 80% clean -> must be excluded (< 85%)
  { studentId: "below_85", className: "9th", monthKey: "2026-12", uniform: 4, behavior: 4, discipline: 4, regularity: 4, totalScore: 16 },
  { studentId: "below_85", className: "9th", monthKey: "2027-01", uniform: 4, behavior: 4, discipline: 4, regularity: 4, totalScore: 16 },
  // 5+5+5+2 = 17/20 (85%) -> HAS RED FLAG (regularity=2) -> must be excluded!
  { studentId: "red_flag_85", className: "9th", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 2, totalScore: 17 },
  { studentId: "red_flag_85", className: "9th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 2, totalScore: 17 },
  // Dec had behavior=2 (17/20), Jan had 20/20 -> avg 92.5%, STILL DISQUALIFIED by Dec Red Flag!
  { studentId: "dec_red_flag_jan_100", className: "9th", monthKey: "2026-12", uniform: 5, behavior: 2, discipline: 5, regularity: 5, totalScore: 17 },
  { studentId: "dec_red_flag_jan_100", className: "9th", monthKey: "2027-01", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
 ];

 assert.equal(hasDisciplineRedFlag([ratings[6]]), true);
 assert.equal(hasDisciplineRedFlag([ratings[0]]), false);

 const group2026 = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["9th", ["2026-12", "2027-01"]]]),
 }).find((g) => g.className === "9th");
 assert.ok(group2026);
 assert.deepEqual(group2026.top3.map((t) => t.studentId), ["clean_90", "clean_85"]);
 assert.equal(group2026.excludedRedFlagCount, 2);
 assert.equal(group2026.excludedBelowFloorCount, 1);

 // Future session (2027-28) enforces the exact same >=85% + Zero Red-Flag rules!
 const futureRatings = ratings.map((r) => ({ ...r, monthKey: r.monthKey === "2026-12" ? "2027-04" : "2027-05" }));
 const group2027 = computeClassTop3ByTrack(students, futureRatings, "MIDDLE_4_10", {
  session: "2027-28",
  officialMonthsByClass: new Map([["9th", ["2027-04", "2027-05"]]]),
 }).find((g) => g.className === "9th");
 assert.ok(group2027);
 assert.deepEqual(group2027.top3.map((t) => t.studentId), ["clean_90", "clean_85"]);
});

test("automatic real Attendance % tie-breaker breaks exact conduct ties fairly (ignoring official holidays)", () => {
 const students = [
  { id: "s1", studentName: "Stu 1", currentClass: "5th", admittedAt: "2027-03-01T00:00:00Z" },
  { id: "s2", studentName: "Stu 2", currentClass: "5th", admittedAt: "2027-03-01T00:00:00Z" },
  { id: "s3", studentName: "Stu 3", currentClass: "5th", admittedAt: "2027-03-01T00:00:00Z" },
  { id: "s4", studentName: "Stu 4", currentClass: "5th", admittedAt: "2027-03-01T00:00:00Z" },
 ];
 // All 4 tied at exact 20/20 (100%) conduct!
 const ratings = students.map((s) => ({
  studentId: s.id,
  className: "5th",
  monthKey: "2027-04",
  uniform: 5,
  behavior: 5,
  discipline: 5,
  regularity: 5,
  totalScore: 20,
 }));
 // Official holiday on 2027-04-03 MUST be excluded from working days!
 const holidays = [{ date: "2027-04-03" }];
 const attRows = [
  // s1: 4/4 Present (100%) + holiday ignored
  { studentId: "s1", date: "2027-04-01", status: "P" },
  { studentId: "s1", date: "2027-04-02", status: "P" },
  { studentId: "s1", date: "2027-04-03", status: "A" }, // holiday -> ignored!
  { studentId: "s1", date: "2027-04-04", status: "P" },
  { studentId: "s1", date: "2027-04-05", status: "P" },
  // s2: 3/4 Present (75%)
  { studentId: "s2", date: "2027-04-01", status: "P" },
  { studentId: "s2", date: "2027-04-02", status: "P" },
  { studentId: "s2", date: "2027-04-04", status: "P" },
  { studentId: "s2", date: "2027-04-05", status: "A" },
  // s3: 4/4 Present (100%)
  { studentId: "s3", date: "2027-04-01", status: "P" },
  { studentId: "s3", date: "2027-04-02", status: "P" },
  { studentId: "s3", date: "2027-04-04", status: "P" },
  { studentId: "s3", date: "2027-04-05", status: "P" },
  // s4: 2/4 Present (50%) -> loses tie-break cleanly to Top 3!
  { studentId: "s4", date: "2027-04-01", status: "P" },
  { studentId: "s4", date: "2027-04-02", status: "P" },
  { studentId: "s4", date: "2027-04-04", status: "A" },
  { studentId: "s4", date: "2027-04-05", status: "A" },
 ];
 const attMap = buildStudentAttendancePctMap(students, attRows, holidays);
 assert.equal(attMap.get("s1"), 100);
 assert.equal(attMap.get("s2"), 75);
 assert.equal(attMap.get("s3"), 100);
 assert.equal(attMap.get("s4"), 50);

 const group = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2027-28",
  officialMonthsByClass: new Map([["5th", ["2027-04"]]]),
  attendancePctByStudent: attMap,
 }).find((g) => g.className === "5th");
 assert.ok(group);
 // Exact 3 nominees: s1 (100%), s3 (100%), s2 (75%) — s4 (50%) cleanly broken out!
 assert.deepEqual(group.top3.map((t) => t.studentId), ["s1", "s3", "s2"]);
});

test("enforces strict Role-Model caps (Max 3 at 20/20, Max 5 at 19/20) while remaining safe on legacy months", () => {
 assert.equal(MAX_PERFECT_20_PER_CLASS, 3);
 assert.equal(MAX_SCORE_19_PER_CLASS, 5);
 assert.equal(MAX_NOMINEES_PER_CLASS, 3);

 // Fresh month: 3 at 20/20 passes, 4th at 20/20 rejected
 const ok3 = validateClassRatingCaps(
  new Map(),
  new Map([["s1", 20], ["s2", 20], ["s3", 20], ["s4", 19]])
 );
 assert.equal(ok3.valid, true);

 const bad4 = validateClassRatingCaps(
  new Map(),
  new Map([["s1", 20], ["s2", 20], ["s3", 20], ["s4", 20]])
 );
 assert.equal(bad4.valid, false);

 // Fresh month: 6th at 19/20 rejected
 const bad6At19 = validateClassRatingCaps(
  new Map(),
  new Map([["s1", 19], ["s2", 19], ["s3", 19], ["s4", 19], ["s5", 19], ["s6", 19]])
 );
 assert.equal(bad6At19.valid, false);

 // Legacy month with 5 existing 20/20s: adding a pending student at 18/20 is allowed, but adding a 6th 20/20 is blocked!
 const legacyExisting = new Map([["a", 20], ["b", 20], ["c", 20], ["d", 20], ["e", 20]]);
 assert.equal(validateClassRatingCaps(legacyExisting, new Map([["f", 18]])).valid, true);
 assert.equal(validateClassRatingCaps(legacyExisting, new Map([["f", 20]])).valid, false);
});

test("strict Max-3 per class tie shortlist narrows >3 tied toppers to exact 3 and ignores invalid/non-tied IDs", () => {
 const students = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i + 1}`,
  studentName: `Student ${i + 1}`,
  currentClass: "4th",
  admittedAt: "2026-04-01T00:00:00Z",
 }));
 const ratings = [
  // s1 = 100% (locked in), s2..s6 = 95% (5-way tie for 2 remaining spots!)
  { studentId: "s1", className: "4th", monthKey: "2026-12", uniform: 5, behavior: 5, discipline: 5, regularity: 5, totalScore: 20 },
  ...students.slice(1).map((s) => ({
   studentId: s.id,
   className: "4th",
   monthKey: "2026-12",
   uniform: 5,
   behavior: 5,
   discipline: 5,
   regularity: 4,
   totalScore: 19,
  })),
 ];

 // Without shortlist -> flagged as needing tie shortlist (slotsNeeded = 2)
 const rawGrp = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["4th", ["2026-12"]]]),
 }).find((g) => g.className === "4th");
 assert.ok(rawGrp);
 assert.equal(rawGrp.needsTieShortlist, true);
 assert.equal(rawGrp.top3.length, 6);
 assert.deepEqual(rawGrp.tieShortlistMeta?.lockedInIds, ["s1"]);
 assert.equal(rawGrp.tieShortlistMeta?.slotsNeeded, 2);

 // Invalid shortlist (includes non-tied s1 or wrong count) -> ignored safely
 const invalidGrp = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["4th", ["2026-12"]]]),
  classShortlistByClass: new Map([["4th", ["s1", "s2"]]]),
 }).find((g) => g.className === "4th");
 assert.equal(invalidGrp?.needsTieShortlist, true);

 // Valid shortlist [s3, s5] -> narrows cleanly to exact 3 [s1, s3, s5]!
 const resolvedGrp = computeClassTop3ByTrack(students, ratings, "MIDDLE_4_10", {
  session: "2026-27",
  officialMonthsByClass: new Map([["4th", ["2026-12"]]]),
  classShortlistByClass: new Map([["4th", ["s3", "s5"]]]),
 }).find((g) => g.className === "4th");
 assert.ok(resolvedGrp);
 assert.equal(resolvedGrp.needsTieShortlist, false);
 assert.equal(resolvedGrp.tieShortlistMeta?.shortlistApplied, true);
 assert.deepEqual(resolvedGrp.top3.map((t) => t.studentId), ["s1", "s3", "s5"]);

 // Server routes enforce both cap validation and max-3 tie-shortlist gate
 const discRoute = fs.readFileSync(path.join(process.cwd(), "src/app/api/discipline/route.ts"), "utf8");
 const campRoute = fs.readFileSync(path.join(process.cwd(), "src/app/api/awards/campaigns/route.ts"), "utf8");
 assert.match(discRoute, /validateClassRatingCaps\(/);
 assert.match(campRoute, /g\.needsTieShortlist/);
 assert.match(campRoute, /save_class_shortlist/);
});
