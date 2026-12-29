import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextClass,
  getVisibleClassOptions,
  hasSectionSplitForClass,
} from "../src/lib/constants.ts";

test("Current session (only bare 4th active): hides unpromoted 4th (Section A) and 4th (Section B)", () => {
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
    "10th",
  ];
  const visible = getVisibleClassOptions(active2026);
  assert.equal(visible.includes("4th"), true);
  assert.equal(visible.includes("4th (Section A)"), false);
  assert.equal(visible.includes("4th (Section B)"), false);
  assert.equal(hasSectionSplitForClass("4th", active2026), false);
  assert.equal(hasSectionSplitForClass("3rd", active2026), true);
});

test("Promotion maps 3rd (Section A/B) -> 4th (Section A/B) and auto-unlocks sections in dropdowns", () => {
  assert.equal(getNextClass("3rd (Section A)"), "4th (Section A)");
  assert.equal(getNextClass("3rd (Section B)"), "4th (Section B)");

  const activeAfterPromotion = [
    "LKG",
    "UKG (Section A)",
    "UKG (Section B)",
    "1st",
    "2nd (Section A)",
    "2nd (Section B)",
    "3rd (Section A)",
    "3rd (Section B)",
    "4th (Section A)",
    "4th (Section B)",
    "5th",
  ];
  const visible = getVisibleClassOptions(activeAfterPromotion);
  assert.equal(visible.includes("4th (Section A)"), true);
  assert.equal(visible.includes("4th (Section B)"), true);
  assert.equal(visible.includes("4th"), false);
  assert.equal(hasSectionSplitForClass("4th", activeAfterPromotion), true);
});

test("Mid-transition keeps bare 4th alongside 4th (Section A/B) if held-back student remains in 4th", () => {
  const mixed = ["3rd (Section A)", "4th", "4th (Section A)", "5th"];
  const visible = getVisibleClassOptions(mixed);
  assert.equal(visible.includes("4th"), true);
  assert.equal(visible.includes("4th (Section A)"), true);
  assert.equal(visible.includes("4th (Section B)"), true);
});
