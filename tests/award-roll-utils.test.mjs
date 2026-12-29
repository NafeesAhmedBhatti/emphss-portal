import test from "node:test";
import assert from "node:assert/strict";
import {
  isAbsentMark,
  formatDisplayMark,
  normalizeAwardMarkInput,
  getNextGridCell,
  computeAwardRollToppers,
  formatRankOrdinal,
} from "../src/lib/award-roll-utils.ts";

test("Absent marks automatically normalize to uppercase AB and clear cleanly on Backspace", () => {
  assert.equal(isAbsentMark("ab"), true);
  assert.equal(isAbsentMark("AB"), true);
  assert.equal(isAbsentMark("a"), true);
  assert.equal(isAbsentMark("absent"), true);
  assert.equal(isAbsentMark("18"), false);
  assert.equal(isAbsentMark(""), false);

  assert.equal(formatDisplayMark("a"), "AB");
  assert.equal(formatDisplayMark("ab"), "AB");
  assert.equal(formatDisplayMark("Absent"), "AB");
  assert.equal(formatDisplayMark("19.5"), "19.5");
  assert.equal(formatDisplayMark(""), "");

  // Typing 'a' in empty cell instantly expands to 'AB'
  assert.deepEqual(normalizeAwardMarkInput("a", "", 20), { ok: true, value: "AB" });
  // Instinctively typing 'b' after 'AB' stays 'AB'
  assert.deepEqual(normalizeAwardMarkInput("ABb", "AB", 20), { ok: true, value: "AB" });
  // Pasting 'absent' converts to 'AB'
  assert.deepEqual(normalizeAwardMarkInput("absent", "", 20), { ok: true, value: "AB" });
  // Hitting Backspace on 'AB' (giving 'A') clears cleanly to ''
  assert.deepEqual(normalizeAwardMarkInput("A", "AB", 20), { ok: true, value: "" });
  // Numeric validation respects maxMarks
  assert.deepEqual(normalizeAwardMarkInput("19.5", "", 20), { ok: true, value: "19.5" });
  assert.deepEqual(normalizeAwardMarkInput("21", "", 20), { ok: false });
  assert.deepEqual(normalizeAwardMarkInput("xyz", "", 20), { ok: false });
});

test("4-way arrow key and Enter grid navigation moves accurately and respects boundaries", () => {
  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "ArrowUp"), { row: 0, col: 2 });
  assert.equal(getNextGridCell(0, 2, 5, 4, "ArrowUp"), null);

  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "ArrowDown"), { row: 2, col: 2 });
  assert.equal(getNextGridCell(4, 2, 5, 4, "ArrowDown"), null);

  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "ArrowLeft"), { row: 1, col: 1 });
  assert.equal(getNextGridCell(1, 0, 5, 4, "ArrowLeft"), null);

  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "ArrowRight"), { row: 1, col: 3 });
  assert.equal(getNextGridCell(1, 3, 5, 4, "ArrowRight"), null);

  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "Enter", false), { row: 2, col: 2 });
  assert.deepEqual(getNextGridCell(1, 2, 5, 4, "Enter", true), { row: 0, col: 2 });
  assert.equal(getNextGridCell(1, 2, 5, 4, "a"), null);
});

test("Top 3 Class Toppers excludes absents and failed students and handles ties fairly", () => {
  const students = [
    { id: "s1", rollNumber: 1, studentName: "ADNAN KHAN", fatherName: "MAROOF HUSSAIN" },
    { id: "s2", rollNumber: 2, studentName: "ZAINAB BI", fatherName: "MOHD RASHID" },
    { id: "s3", rollNumber: 3, studentName: "BILAL AHMED", fatherName: "KHALID LATIEF" },
    { id: "s4", rollNumber: 4, studentName: "SANA KOUSER", fatherName: "ZAKIR HUSSAIN" },
    { id: "s5", rollNumber: 5, studentName: "AAMIR SHAH", fatherName: "TARIQ SHAH" },
    { id: "s6", rollNumber: 6, studentName: "HAMZA MIR", fatherName: "FAROOQ MIR" },
  ];
  const subjects = ["English", "Math", "Science"];
  const marks = {
    s1: { English: "20", Math: "19", Science: "20" }, // 59/60 (1st)
    s2: { English: "19", Math: "19", Science: "19" }, // 57/60 (2nd - tie)
    s3: { English: "20", Math: "18", Science: "19" }, // 57/60 (2nd - tie)
    s4: { English: "18", Math: "17", Science: "19" }, // 54/60 (3rd)
    s5: { English: "20", Math: "AB", Science: "20" }, // Absent -> excluded
    s6: { English: "20", Math: "5", Science: "20" },  // Failed Math (<10) -> excluded
  };

  const toppers = computeAwardRollToppers(students, subjects, marks, 20, 10);
  assert.equal(toppers.length, 4); // 1st, two tied 2nd, and 3rd
  assert.equal(toppers[0].studentName, "ADNAN KHAN");
  assert.equal(toppers[0].rank, 1);
  assert.equal(toppers[0].totalObtained, 59);
  assert.equal(toppers[0].totalMax, 60);

  assert.equal(toppers[1].rank, 2);
  assert.equal(toppers[1].studentName, "ZAINAB BI");
  assert.equal(toppers[2].rank, 2);
  assert.equal(toppers[2].studentName, "BILAL AHMED");

  assert.equal(toppers[3].rank, 3);
  assert.equal(toppers[3].studentName, "SANA KOUSER");
  assert.equal(formatRankOrdinal(toppers[3].rank), "3rd");
});
