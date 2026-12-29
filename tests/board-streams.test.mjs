import test from "node:test";
import assert from "node:assert/strict";
import {
  CLASS_ORDER,
  HIGHER_SECONDARY_STREAMS,
  STREAM_SUBJECT_CATALOG,
  getExamOptionsForSession,
  getNextClass,
  getSubjectsForClass,
  isBoardClass,
  PASSED_OUT_STATUS,
} from "../src/lib/constants.ts";

test("Higher Secondary streams include Arts, Medical, Non-Medical, and Combined", () => {
  assert.deepEqual([...HIGHER_SECONDARY_STREAMS], [
    "Arts",
    "Medical",
    "Non-Medical",
    "Combined",
  ]);
  for (const s of HIGHER_SECONDARY_STREAMS) {
    assert.ok(CLASS_ORDER.includes(`11th (${s})`));
    assert.ok(CLASS_ORDER.includes(`12th (${s})`));
  }
});

test("Medical excludes Math by default; Non-Medical & Combined include exact EMPHSS subjects", () => {
  const med = getSubjectsForClass("11th (Medical)");
  assert.ok(!med.includes("Math"));
  assert.deepEqual(med, [
    "English",
    "Physics",
    "Chemistry",
    "Botany",
    "Zoology",
    "Physical Education",
  ]);

  const nonMed = getSubjectsForClass("11th (Non-Medical)");
  assert.deepEqual(nonMed, [
    "English",
    "Math",
    "Physics",
    "Chemistry",
    "Physical Education",
  ]);

  const combined = getSubjectsForClass("11th (Combined)");
  assert.deepEqual(combined, [
    "English",
    "Physics",
    "Chemistry",
    "Math",
    "Botany",
    "Zoology",
    "Physical Education",
  ]);
  assert.ok(STREAM_SUBJECT_CATALOG.Combined.electives.includes("Physical Education"));
});

test("Board classes (10th, 11th, 12th) omit T2; Higher Secondary (11th-12th) uses Pre-Board only (never U3)", () => {
  assert.equal(isBoardClass("9th"), false);
  assert.equal(isBoardClass("10th"), true);
  assert.equal(isBoardClass("11th (Combined)"), true);
  assert.equal(isBoardClass("12th (Non-Medical)"), true);

  assert.deepEqual(getExamOptionsForSession("2026-27", "9th"), ["U3", "T2"]);
  assert.deepEqual(getExamOptionsForSession("2026-27", "10th"), ["U3"]);
  assert.deepEqual(getExamOptionsForSession("2026-27", "11th (Arts)"), ["Pre-Board"]);
  assert.deepEqual(getExamOptionsForSession("2026-27", "12th (Arts)"), ["Pre-Board"]);
  assert.deepEqual(getExamOptionsForSession("2027-28", "9th"), [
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
});

test("11th -> 12th promotes within exact stream and all 12th streams promote to Passed Out", () => {
  assert.equal(getNextClass("11th (Arts)"), "12th (Arts)");
  assert.equal(getNextClass("11th (Medical)"), "12th (Medical)");
  assert.equal(getNextClass("11th (Non-Medical)"), "12th (Non-Medical)");
  assert.equal(getNextClass("11th (Combined)"), "12th (Combined)");
  assert.equal(getNextClass("12th (Non-Medical)"), PASSED_OUT_STATUS);
  assert.equal(getNextClass("12th (Combined)"), PASSED_OUT_STATUS);
});
