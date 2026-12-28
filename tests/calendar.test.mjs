import assert from "node:assert/strict";
import test from "node:test";
import {
  planningCalendar,
  proposeSchedule,
  calendarError,
  storedCalendarError,
  isCalendarPrincipal,
  todayIST,
  holidayNotices,
  offset,
  expectedPaperCount,
  isBoardOnlyExam,
} from "../src/lib/academic-calendar.ts";
import { initialCalendar } from "../src/lib/calendar-defaults.ts";

test("CCE 2027-28 schedule: F1-F6 (30m) + SA (70m) = 100m, Pre-Board (10th-12th), and School Picnic Day", () => {
  assert.equal(calendarError(initialCalendar), null);
  assert.deepEqual(
    initialCalendar.exams.map((e) => [e.name, e.marks]),
    [
      ["F1", 5],
      ["F2", 5],
      ["F3", 5],
      ["F4", 5],
      ["F5", 5],
      ["F6", 5],
      ["Pre-Board", 0],
      ["SA", 70],
    ]
  );
  for (const exam of initialCalendar.exams) {
    assert.equal(new Set(exam.days).size, expectedPaperCount(exam.name));
    assert.ok(
      exam.result >=
        offset(exam.days.at(-1), exam.name === "SA" ? 6 : 4)
    );
  }
  const picnic = initialCalendar.activities?.find((a) =>
    /picnic/i.test(a.title)
  );
  assert.ok(picnic, "Annual School Picnic Day must exist on the calendar");
  assert.equal(picnic.date, "2027-11-04");
});

test("closure checks work in both directions for every paper, result, and picnic day", () => {
  for (const exam of initialCalendar.exams) {
    for (const date of [...exam.days, exam.result]) {
      for (const confirmed of [true, false]) {
        const data = structuredClone(initialCalendar);
        data.holidays.push({
          from: offset(date, -1),
          to: date,
          title: "Test",
          confirmed,
        });
        assert.match(calendarError(data), /blocked by Test/);
      }
    }
  }
  const picnicClash = structuredClone(initialCalendar);
  picnicClash.holidays.push({
    from: "2027-11-04",
    to: "2027-11-04",
    title: "Local Closure",
    confirmed: true,
  });
  assert.match(calendarError(picnicClash), /Local Closure/);
});

test("Saturday is open, Sunday closed, invalid dates, repeats and annual marks total enforced", () => {
  const data = structuredClone(initialCalendar);
  const first = data.exams[0];
  first.days[0] = "2027-04-17"; // Saturday
  assert.equal(calendarError(data), null);
  first.days[0] = "2027-04-18"; // Sunday
  assert.match(calendarError(data), /Sunday/);
  first.days[0] = first.days[1];
  assert.match(calendarError(data), /sequence/);
  first.days[0] = "2027-03-32";
  assert.ok(calendarError(data));
  first.days[0] = "2027-04-19";
  first.marks = 6;
  assert.match(calendarError(data), /total 100/);
});

test("only confirmed holiday notices appear 2 days in advance (IST)", () => {
  const list = initialCalendar.holidays;
  assert.equal(holidayNotices(list, "2027-03-03").length, 0);
  for (const day of ["04", "05", "06"]) {
    const notices = holidayNotices(list, "2027-03-" + day);
    assert.equal(notices.length, 1);
    assert.match(notices[0].title, /Shivratri/);
  }
  assert.equal(holidayNotices(list, "2027-03-07").length, 0);
  assert.equal(todayIST(Date.parse("2027-03-03T18:30:00Z")), "2027-03-04");
});

test("principal helper matches exact Principal designation", () => {
  assert.equal(isCalendarPrincipal(" Principal "), true);
  for (const r of ["Vice Principal", "Office", "Teaching Faculty", undefined]) {
    assert.equal(isCalendarPrincipal(r), false);
  }
});

test("compact FA gaps (>=14d), large >=35d (51d) gap before SA, Pre-Board in Jan, SA fixed on 1 Feb", () => {
  const nonBoard = initialCalendar.exams.filter((e) => !isBoardOnlyExam(e.name));
  const gaps = nonBoard.slice(1).map(
    (e, i) =>
      (Date.parse(e.days[0]) - Date.parse(nonBoard[i].days.at(-1))) / 86400000 -
      1
  );
  // F1->F2 (26), F2->F3 (66 incl. summer), F3->F4 (29), F4->F5 (29), F5->F6 (50), F6->SA (51 = ~1.5+ months!)
  assert.ok(gaps.slice(0, 5).every((g) => g >= 14));
  assert.ok(gaps[5] >= 45, "SA should have ~1.5 months preparation gap after F6");

  // Non-board exams stay out of January; Pre-Board (10th-12th) sits in mid-January before JKBOSE boards
  const preBoard = initialCalendar.exams.find((e) => e.name === "Pre-Board");
  assert.ok(preBoard.days.every((d) => d.startsWith("2028-01-")));

  // Moving SA off 1 Feb is rejected
  const movedSa = structuredClone(initialCalendar);
  const sa = movedSa.exams.find((e) => e.name === "SA");
  sa.days = ["2028-02-02","2028-02-03","2028-02-04","2028-02-05","2028-02-07","2028-02-08","2028-02-09","2028-02-11","2028-02-12","2028-02-14"];
  sa.result = "2028-02-21";
  assert.match(calendarError(movedSa), /1 February/);

  // Compact 13-day FA gap rejected on edit, 14-day accepted
  const tightFa = structuredClone(initialCalendar);
  tightFa.exams[4].days[0] = offset(tightFa.exams[3].days.at(-1), 14); // 13 clear days
  assert.equal(storedCalendarError(tightFa), null);
  assert.match(calendarError(tightFa), /14 full days/);
});

test("extending summer vacation proposes valid shifted F3+ dates without moving F1/F2 or SA", () => {
  const draft = structuredClone(initialCalendar);
  const summer = draft.holidays.find((h) => h.title === "Summer vacation");
  summer.to = "2027-07-30";
  const proposal = proposeSchedule(initialCalendar, draft, "2027-03-01", 2027);
  assert.ok(proposal);
  assert.deepEqual(proposal.data.exams[0], initialCalendar.exams[0]);
  assert.deepEqual(proposal.data.exams[1], initialCalendar.exams[1]);
  assert.deepEqual(
    proposal.data.exams.find((e) => e.name === "SA"),
    initialCalendar.exams.find((e) => e.name === "SA")
  );
  assert.equal(calendarError(proposal.data, 2027), null);
});

test("later planning drafts (2028-2050) generate valid CCE F1-F6 + Pre-Board + SA + Picnic calendars", () => {
  for (let year = 2028; year <= 2050; year++) {
    const draft = planningCalendar(year);
    assert.equal(calendarError(draft, year), null, `Year ${year} failed`);
    assert.ok(calendarError(draft, year - 1));
    assert.equal(draft.holidays.some((h) => h.confirmed), false);
    assert.ok(draft.activities?.length === 1);
  }
});
