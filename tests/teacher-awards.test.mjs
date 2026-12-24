import test from "node:test";
import assert from "node:assert/strict";
import {
  excluded,
  teacherWings,
  grade,
  ownerAt,
  ballotError,
  ranking,
  nextRound,
} from "../src/lib/teacher-awards.ts";
const both = ["Junior", "Senior"];
const state = {
  round: 1,
  deadline: 10,
  slate: ["a", "b", "c", "d"].map((id) => ({
    id,
    name: id,
    eligible: true,
    wings: both,
  })),
};

test("launch roster includes peers and office roles but never the excluded principal", () => {
  assert.equal(excluded("EMPHSS-T23", "Changed name"), true);
  assert.equal(excluded("x", "Ahtasham Bhatti"), true);
  for (const code of ["EMPHSS-T04", "EMPHSS-T10", "EMPHSS-T06"])
    assert.equal(excluded(code, "Staff"), false);
  assert.deepEqual(teacherWings("EMPHSS-T08", "6th", "2026-27"), both);
  assert.deepEqual(
    teacherWings("x", "School Office & Administration", "2026-27"),
    both,
  );
  assert.deepEqual(teacherWings("x", "LKG, 3rd (Section B)", "2027-28"), [
    "Junior",
  ]);
  assert.deepEqual(teacherWings("x", "11th (Arts)", "2027-28"), ["Senior"]);
  assert.deepEqual(teacherWings("x", "LKG, 11th (Arts)", "2027-28"), both);
});
test("launch session is open entry, later years require complete scores and 70 points", () => {
  assert.ok(grade("2026-27", null, null, []).eligible);
  assert.ok(!grade("2027-28", null, 100, [[5, 5, 5, 5]]).eligible);
  assert.ok(!grade("2027-28", 100, 100, []).eligible);
  const reviews = [
    [3, 3, 3, 3],
    [5, 5, 5, 5],
  ];
  const row = grade("2027-28", 70, 60, reviews);
  assert.equal(row.rating, 12);
  assert.equal(row.score, 70);
  assert.ok(row.eligible);
  assert.ok(!grade("2028-29", 70, 59, reviews).eligible);
});
test("same subject attribution follows class, section and date, not form teacher", () => {
  const a = { className: "5th", section: "A", subject: "Science" };
  const b = { ...a, section: "B" };
  const season = {
    teaching: {
      one: [
        { from: "01", rows: [a, b] },
        { from: "03", rows: [b] },
      ],
      two: [{ from: "03", rows: [a] }],
    },
  };
  assert.equal(ownerAt(season, a, "02"), "one");
  assert.equal(ownerAt(season, a, "04"), "two");
  assert.equal(ownerAt(season, b, "04"), "one");
  assert.equal(ownerAt(season, { ...a, subject: "English" }, "04"), undefined);
  season.teaching.three = [{ from: "04", rows: [a] }];
  assert.equal(ownerAt(season, a, "05"), undefined);
});
test("cross-wing repeat blocked in both orders, self-vote, deadline, stale nominee blocked", () => {
  for (const voter of ["student:1", "teacher:d"])
    for (const wing of both) {
      const other = both.find((x) => x !== wing);
      const previous = [{ teacherId: "a", wing }];
      assert.match(
        ballotError(state, other, "a", voter, previous, 1),
        new RegExp(wing),
      );
      assert.equal(ballotError(state, other, "b", voter, previous, 1), null);
      assert.ok(ballotError(state, wing, "b", voter, previous, 1));
    }
  assert.ok(ballotError(state, "Junior", "a", "teacher:a", [], 1));
  assert.ok(ballotError(state, "Junior", "z", "student:1", [], 1));
  assert.ok(ballotError(state, "Junior", "a", "student:1", [], 10));
});
test("finalists include ties for third, fresh final has no inherited points, tied winner blocked", () => {
  const rows = ranking(
    state,
    "Junior",
    new Map([
      ["a", 4],
      ["b", 3],
      ["c", 1],
      ["d", 1],
    ]),
  );
  assert.deepEqual(nextRound(rows, false, "Junior"), ["a", "b", "c", "d"]);
  const final = {
    ...state,
    round: 2,
    finalists: { Junior: ["a", "b"], Senior: ["a", "b"] },
  };
  assert.ok(ballotError(final, "Junior", "c", "student:1", [], 1));
  assert.throws(() =>
    nextRound(ranking(final, "Junior", new Map()), true, "Junior"),
  );
  assert.throws(() =>
    nextRound(
      ranking(
        final,
        "Junior",
        new Map([
          ["a", 2],
          ["b", 2],
        ]),
      ),
      true,
      "Junior",
    ),
  );
  for (const wing of both)
    assert.deepEqual(
      nextRound(ranking(final, wing, new Map([["a", 4]])), true, wing),
      ["a"],
    );
});
