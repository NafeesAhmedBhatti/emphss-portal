import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextClass,
  getSubjectsForClass,
  getVisibleClassOptions,
  hasSectionSplitForClass,
  isBoardClass,
} from "../src/lib/constants.ts";

test("Current session (real 2026-27 roster): shows Section A/B ONLY for UKG, 2nd, 3rd; hides ALL unpromoted Section A/B splits", () => {
  const active2026 = [
    "LKG",
    "UKG (Section A)",
    "UKG (Section B)",
    "1st",
    "2nd (Section A)",
    "2nd (Section B)",
    "3rd (Section A)",
    "3rd (Section B)",
    "4th",
    "5th",
    "6th",
    "7th",
    "8th",
    "9th",
    "10th",
  ];
  const visible = getVisibleClassOptions(active2026);
  // Active split classes show ONLY Section A/B (not empty bare class)
  for (const splitBase of ["UKG", "2nd", "3rd"]) {
    assert.equal(visible.includes(`${splitBase} (Section A)`), true);
    assert.equal(visible.includes(`${splitBase} (Section B)`), true);
    assert.equal(visible.includes(splitBase), false);
    assert.equal(hasSectionSplitForClass(splitBase, active2026), true);
  }
  // Single-section classes show ONLY bare class (ZERO fake Section A/B)
  for (const base of ["Nursery", "LKG", "1st", "4th", "5th", "6th", "7th", "8th", "9th", "10th"]) {
    assert.equal(visible.includes(base), true, `${base} should be visible`);
    assert.equal(visible.includes(`${base} (Section A)`), false, `${base} Sec A should stay hidden`);
    assert.equal(visible.includes(`${base} (Section B)`), false, `${base} Sec B should stay hidden`);
    assert.equal(hasSectionSplitForClass(base, active2026), false);
  }
});

test("Universal promotion rule: Section A/B stays split forward; single class stays single forward", () => {
  // Single-section classes NEVER invent sections automatically
  assert.equal(getNextClass("Nursery"), "LKG");
  assert.equal(getNextClass("LKG"), "UKG");
  assert.equal(getNextClass("UKG"), "1st");
  assert.equal(getNextClass("1st"), "2nd");
  assert.equal(getNextClass("2nd"), "3rd");
  assert.equal(getNextClass("3rd"), "4th");
  assert.equal(getNextClass("4th"), "5th");

  // Sectioned classes AUTOMATICALLY preserve Section A/B forward all the way Nursery -> 10th
  const chainA = [
    ["Nursery (Section A)", "LKG (Section A)"],
    ["LKG (Section A)", "UKG (Section A)"],
    ["UKG (Section A)", "1st (Section A)"],
    ["1st (Section A)", "2nd (Section A)"],
    ["2nd (Section A)", "3rd (Section A)"],
    ["3rd (Section A)", "4th (Section A)"],
    ["4th (Section A)", "5th (Section A)"],
    ["5th (Section A)", "6th (Section A)"],
    ["6th (Section A)", "7th (Section A)"],
    ["7th (Section A)", "8th (Section A)"],
    ["8th (Section A)", "9th (Section A)"],
    ["9th (Section A)", "10th (Section A)"],
    ["10th (Section A)", "11th (Medical)"],
  ];
  for (const [from, expected] of chainA) {
    assert.equal(getNextClass(from), expected);
  }
  assert.equal(getNextClass("UKG (Section B)"), "1st (Section B)");
  assert.equal(getNextClass("3rd (Section B)"), "4th (Section B)");
  assert.equal(getNextClass("9th (Section B)"), "10th (Section B)");
  assert.equal(isBoardClass("10th (Section A)"), true);
  assert.deepEqual(getSubjectsForClass("1st (Section B)"), getSubjectsForClass("1st"));
  assert.deepEqual(getSubjectsForClass("5th (Section B)"), getSubjectsForClass("5th"));

  // Next session after LKG -> bare UKG, UKG A/B -> 1st A/B, 1st -> bare 2nd, 2nd A/B -> 3rd A/B, 3rd A/B -> 4th A/B
  const active2027 = [
    "LKG",
    "UKG",
    "1st (Section A)",
    "1st (Section B)",
    "2nd",
    "3rd (Section A)",
    "3rd (Section B)",
    "4th (Section A)",
    "4th (Section B)",
    "5th",
  ];
  const visible2027 = getVisibleClassOptions(active2027);
  assert.equal(visible2027.includes("UKG"), true);
  assert.equal(visible2027.includes("UKG (Section A)"), false);
  assert.equal(visible2027.includes("1st (Section A)"), true);
  assert.equal(visible2027.includes("1st (Section B)"), true);
  assert.equal(visible2027.includes("1st"), false);
  assert.equal(visible2027.includes("2nd"), true);
  assert.equal(visible2027.includes("2nd (Section A)"), false);
  assert.equal(visible2027.includes("4th (Section A)"), true);
  assert.equal(visible2027.includes("4th"), false);
});

test("Mid-transition keeps bare class alongside Section A/B if a held-back student remains", () => {
  const mixed = ["3rd (Section A)", "4th", "4th (Section A)", "5th"];
  const visible = getVisibleClassOptions(mixed);
  assert.equal(visible.includes("4th"), true);
  assert.equal(visible.includes("4th (Section A)"), true);
  assert.equal(visible.includes("4th (Section B)"), true);
});
