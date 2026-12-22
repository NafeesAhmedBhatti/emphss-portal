import test from "node:test";
import assert from "node:assert/strict";
import {
  attendancePctToRegularity,
  canFormTeacherEditAttendanceDate,
  computeStudentAttendanceSummary,
  isSundayIso,
} from "../src/lib/attendance.ts";

test("maps attendance percentage deterministically to 1..5 locked Regularity score", () => {
  assert.equal(attendancePctToRegularity(100), 5);
  assert.equal(attendancePctToRegularity(90), 5);
  assert.equal(attendancePctToRegularity(89.9), 4);
  assert.equal(attendancePctToRegularity(80), 4);
  assert.equal(attendancePctToRegularity(75), 3);
  assert.equal(attendancePctToRegularity(70), 3);
  assert.equal(attendancePctToRegularity(60), 2);
  assert.equal(attendancePctToRegularity(55), 2);
  assert.equal(attendancePctToRegularity(54.9), 1);
  assert.equal(attendancePctToRegularity(0), 1);
});

test("enforces Form Teacher 1-day edit window and blocks future dates", () => {
  assert.equal(canFormTeacherEditAttendanceDate("2026-12-22", "2026-12-22").allowed, true);
  assert.equal(canFormTeacherEditAttendanceDate("2026-12-21", "2026-12-22").allowed, true);
  assert.equal(canFormTeacherEditAttendanceDate("2026-12-20", "2026-12-22").allowed, false);
  assert.equal(canFormTeacherEditAttendanceDate("2026-12-23", "2026-12-22").allowed, false);
});

test("respects mid-session admission date, holidays, and detects 3-day consecutive absentees", () => {
  const summary = computeStudentAttendanceSummary(
    [
      { date: "2026-12-01", status: "A" }, // before admission -> excluded!
      { date: "2026-12-10", status: "P" },
      { date: "2026-12-11", status: "P" },
      { date: "2026-12-12", status: "A" }, // marked holiday -> excluded!
      { date: "2026-12-14", status: "A" },
      { date: "2026-12-15", status: "A" },
      { date: "2026-12-16", status: "A" },
    ],
    {
      admittedDateIso: "2026-12-05",
      holidaysSet: new Set(["2026-12-12"]),
    }
  );

  assert.equal(summary.workingDays, 5);
  assert.equal(summary.present, 2);
  assert.equal(summary.absent, 3);
  assert.equal(summary.pct, 40);
  assert.equal(summary.autoRegularity, 1);
  assert.equal(summary.consecutiveAbsent, 3);
});

test("identifies Sundays cleanly in ISO format", () => {
  assert.equal(isSundayIso("2026-12-20"), true);
  assert.equal(isSundayIso("2026-12-21"), false);
  assert.equal(isSundayIso("2026-12-22"), false);
});
