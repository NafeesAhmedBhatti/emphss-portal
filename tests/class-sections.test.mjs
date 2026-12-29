import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextClass,
  getSubjectsForClass,
  getVisibleClassOptions,
  hasSectionSplitForClass,
  isBoardClass,
} from "../src/lib/constants.ts";

test("Current session (bare 4th-10th active): hides ALL unpromoted Section A/B splits for 4th through 10th", () => {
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
  for (const base of ["4th", "5th", "6th", "7th", "8th", "9th", "10th"]) {
    assert.equal(visible.includes(base), true, `${base} should be visible`);
    assert.equal(visible.includes(`${base} (Section A)`), false, `${base} Sec A should stay hidden`);
    assert.equal(visible.includes(`${base} (Section B)`), false, `${base} Sec B should stay hidden`);
    assert.equal(hasSectionSplitForClass(base, active2026), false);
  }
  assert.equal(hasSectionSplitForClass("3rd", active2026), true);
});

test("Promotion chain preserves Section A/B automatically from 3rd through 10th and unlocks dropdowns dynamically", () => {
  const chainA = [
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
  assert.equal(getNextClass("3rd (Section B)"), "4th (Section B)");
  assert.equal(getNextClass("4th (Section B)"), "5th (Section B)");
  assert.equal(getNextClass("9th (Section B)"), "10th (Section B)");
  assert.equal(getNextClass("10th (Section B)"), "11th (Medical)");
  assert.equal(isBoardClass("10th (Section A)"), true);
  assert.equal(isBoardClass("10th (Section B)"), true);
  assert.deepEqual(getSubjectsForClass("5th (Section B)"), getSubjectsForClass("5th"));

  const active2028 = [
    "3rd (Section A)",
    "3rd (Section B)",
    "4th (Section A)",
    "4th (Section B)",
    "5th (Section A)",
    "5th (Section B)",
    "6th",
  ];
  const visible = getVisibleClassOptions(active2028);
  assert.equal(visible.includes("4th (Section A)"), true);
  assert.equal(visible.includes("4th (Section B)"), true);
  assert.equal(visible.includes("4th"), false);
  assert.equal(visible.includes("5th (Section A)"), true);
  assert.equal(visible.includes("5th (Section B)"), true);
  assert.equal(visible.includes("5th"), false);
  assert.equal(visible.includes("6th"), true);
  assert.equal(visible.includes("6th (Section A)"), false);
  assert.equal(hasSectionSplitForClass("5th", active2028), true);
  assert.equal(hasSectionSplitForClass("6th", active2028), false);
});

test("Mid-transition keeps bare class alongside Section A/B if a held-back student remains", () => {
  const mixed = ["3rd (Section A)", "4th", "4th (Section A)", "5th"];
  const visible = getVisibleClassOptions(mixed);
  assert.equal(visible.includes("4th"), true);
  assert.equal(visible.includes("4th (Section A)"), true);
  assert.equal(visible.includes("4th (Section B)"), true);
});
