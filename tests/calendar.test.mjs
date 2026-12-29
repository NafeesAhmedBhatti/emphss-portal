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
  clearDaysBetween,
  expectedPaperCount,
  isBoardOnlyExam,
  preBoardDayInfo,
} from "../src/lib/academic-calendar.ts";
import { initialCalendar } from "../src/lib/calendar-defaults.ts";

test("CCE 2027-28 schedule: F1-F6 (30m) + SA (70m) = 100m, Dec Pre-Board, Jan Practicals, Sep Picnic & Class-wise PTMs", () => {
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
    const minDelay = exam.name === "SA" ? 6 : exam.name === "Pre-Board" ? 2 : 4;
    assert.ok(exam.result >= offset(exam.days.at(-1), minDelay));
  }

  // Zero confirmed holidays inside ANY exam window
  const confirmedHolidays = initialCalendar.holidays.filter((h) => h.confirmed);
  for (const exam of initialCalendar.exams) {
    for (const day of [...exam.days, exam.result]) {
      const clash = confirmedHolidays.find((h) => day >= h.from && day <= h.to);
      assert.equal(clash, undefined, `${exam.name} on ${day} clashed with ${clash?.title}`);
    }
  }

  // September Picnic (Sat 18 Sep 2027)
  const picnic = initialCalendar.activities?.find((a) => /picnic/i.test(a.title));
  assert.ok(picnic, "Annual School Picnic Day must exist");
  assert.equal(picnic.from, "2027-09-18");
  assert.equal(picnic.to, "2027-09-18");
  assert.equal(picnic.kind, "Event");

  // Teachers' Day, Annual & Parents' Day, Sports Day, Children's Day, Reopenings & Report Card Day
  assert.ok(initialCalendar.activities?.some((a) => /reopens.*summer/i.test(a.title) && a.from === "2027-07-23"));
  assert.ok(initialCalendar.activities?.some((a) => /teacher/i.test(a.title) && a.from === "2027-09-04"));
  assert.ok(initialCalendar.activities?.some((a) => /annual day/i.test(a.title) && a.from === "2027-10-23"));
  assert.ok(initialCalendar.activities?.some((a) => /sports/i.test(a.title) && a.from === "2027-11-06"));
  assert.ok(initialCalendar.activities?.some((a) => /children/i.test(a.title) && a.from === "2027-11-13"));
  assert.ok(initialCalendar.activities?.some((a) => /reopens.*winter/i.test(a.title) && a.from === "2028-01-10"));
  assert.ok(initialCalendar.activities?.some((a) => /admit card/i.test(a.title) && a.from === "2028-01-29"));
  assert.ok(initialCalendar.activities?.some((a) => /report card/i.test(a.title) && a.from === "2028-02-19"));

  // Class-wise staggered PTMs (2 rounds × 2 staggered wing days = 4 PTM entries)
  const ptms = initialCalendar.activities?.filter((a) => a.kind === "PTM") ?? [];
  assert.equal(ptms.length, 4);
  assert.deepEqual(
    ptms.map((p) => p.from),
    ["2027-08-27", "2027-08-28", "2027-11-19", "2027-11-20"]
  );

  // Board Practicals Window (11 Jan – 19 Jan, must finish before 20 Jan)
  const practical = initialCalendar.activities?.find((a) => a.kind === "Practical");
  assert.ok(practical, "Board Practicals window must exist");
  assert.equal(practical.from, "2028-01-11");
  assert.equal(practical.to, "2028-01-19");
});

test("closure checks work in both directions for every paper, result, and single-day event/PTM", () => {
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
    from: "2027-09-18",
    to: "2027-09-18",
    title: "Local Closure",
    confirmed: true,
  });
  assert.match(calendarError(picnicClash), /Local Closure/);

  const ptmClash = structuredClone(initialCalendar);
  ptmClash.holidays.push({
    from: "2027-08-27",
    to: "2027-08-27",
    title: "Special Break",
    confirmed: true,
  });
  assert.match(calendarError(ptmClash), /Special Break/);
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

test("exact inter-exam gaps, Dec Pre-Board before Winter Break, Jan Practicals, SA fixed on 1 Feb", () => {
  const nonBoard = initialCalendar.exams.filter((e) => !isBoardOnlyExam(e.name));
  const gaps = nonBoard
    .slice(1)
    .map((e, i) => clearDaysBetween(nonBoard[i].days.at(-1), e.days[0]));
  // Exact verified gaps: F1->F2 (26), F2->F3 (66 incl. summer), F3->F4 (29), F4->F5 (29), F5->F6 (38), F6->SA (62)
  assert.deepEqual(gaps, [26, 66, 29, 29, 38, 62]);

  // Alternating 10-day Pre-Board (10th & 12th ↔ 11th) finishes cleanly in December BEFORE Winter Break (21 Dec)
  // AND guarantees at least 1 full preparation holiday between EVERY pair of papers for EVERY board class!
  const preBoard = initialCalendar.exams.find((e) => e.name === "Pre-Board");
  assert.equal(preBoard.days.length, 10);
  assert.ok(preBoard.days.every((d) => d.startsWith("2027-12-") && d < "2027-12-21"));
  assert.equal(preBoard.result, "2027-12-18");

  const groupADays = preBoard.days.filter((_, idx) => preBoardDayInfo(idx).group === "A");
  const groupBDays = preBoard.days.filter((_, idx) => preBoardDayInfo(idx).group === "B");
  assert.equal(groupADays.length, 5);
  assert.equal(groupBDays.length, 5);
  for (const group of [groupADays, groupBDays]) {
    for (let i = 1; i < group.length; i++) {
      assert.ok(
        clearDaysBetween(group[i - 1], group[i]) >= 1,
        `Board students must have at least 1 prep day between ${group[i - 1]} and ${group[i]}`
      );
    }
  }

  // Moving SA off 1 Feb is rejected
  const movedSa = structuredClone(initialCalendar);
  const sa = movedSa.exams.find((e) => e.name === "SA");
  sa.days = [
    "2028-02-02",
    "2028-02-03",
    "2028-02-04",
    "2028-02-05",
    "2028-02-07",
    "2028-02-08",
    "2028-02-09",
    "2028-02-11",
    "2028-02-12",
    "2028-02-14",
  ];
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

test("later planning drafts (2028-2050) generate valid CCE + Dec Pre-Board + Jan Practicals + Sep Picnic + PTMs", () => {
  for (let year = 2028; year <= 2050; year++) {
    const draft = planningCalendar(year);
    assert.equal(calendarError(draft, year), null, `Year ${year} failed`);
    assert.ok(calendarError(draft, year - 1));
    assert.equal(draft.holidays.some((h) => h.confirmed), false);
    assert.equal(draft.activities?.length, 14);
    assert.ok(draft.activities?.some((a) => a.kind === "Practical"));
    assert.equal(draft.activities?.filter((a) => a.kind === "PTM").length, 4);
  }
});
