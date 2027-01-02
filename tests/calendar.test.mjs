import assert from "node:assert/strict";
import test from "node:test";
import {
  planningCalendar,
  proposeSchedule,
  rescheduleExamFromStart,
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
  buildStudentImportantDates,
  dateWithDay,
} from "../src/lib/academic-calendar.ts";
import { initialCalendar } from "../src/lib/calendar-defaults.ts";

test("CCE 2027-28 schedule (Apr 2027 – Mar 2028): F1-F6 (30m) + March SA (70m) = 100m, locked Dec Pre-Board & Practicals", () => {
  assert.equal(calendarError(initialCalendar), null);
  assert.deepEqual(
    initialCalendar.exams.map((e) => [e.name, e.marks]),
    [
      ["F1", 5],
      ["F2", 5],
      ["F3", 5],
      ["F4", 5],
      ["F5", 5],
      ["Pre-Board", 0],
      ["F6", 5],
      ["SA", 70],
    ]
  );

  for (const exam of initialCalendar.exams) {
    assert.equal(new Set(exam.days).size, expectedPaperCount(exam.name));
    const minDelay = exam.name === "SA" ? 6 : exam.name === "Pre-Board" ? 2 : 4;
    assert.ok(exam.result >= offset(exam.days.at(-1), minDelay));
  }

  // Zero confirmed holidays inside ANY exam window (including Holi 11 Mar 2028!)
  const confirmedHolidays = initialCalendar.holidays.filter((h) => h.confirmed);
  for (const exam of initialCalendar.exams) {
    for (const day of [...exam.days, exam.result]) {
      const clash = confirmedHolidays.find((h) => day >= h.from && day <= h.to);
      assert.equal(clash, undefined, `${exam.name} on ${day} clashed with ${clash?.title}`);
    }
  }

  // Final SA runs cleanly in March 2028 (1 Mar – 13 Mar, skipping Sun 5 Mar, Holi 11 Mar, Sun 12 Mar)
  const sa = initialCalendar.exams.find((e) => e.name === "SA");
  assert.equal(sa.days[0], "2028-03-01");
  assert.equal(sa.days.at(-1), "2028-03-13");
  assert.equal(sa.days.includes("2028-03-11"), false); // Holi skipped
  assert.equal(sa.result, "2028-03-21");

  // September Picnic (Sat 18 Sep 2027)
  const picnic = initialCalendar.activities?.find((a) => /picnic/i.test(a.title));
  assert.ok(picnic, "Annual School Picnic Day must exist");
  assert.equal(picnic.from, "2027-09-18");
  assert.equal(picnic.to, "2027-09-18");
  assert.equal(picnic.kind, "Event");

  // Key school milestones
  assert.ok(initialCalendar.activities?.some((a) => /reopens.*summer/i.test(a.title) && a.from === "2027-07-23"));
  assert.ok(initialCalendar.activities?.some((a) => /teacher/i.test(a.title) && a.from === "2027-09-04"));
  assert.ok(initialCalendar.activities?.some((a) => /annual day/i.test(a.title) && a.from === "2027-10-23"));
  assert.ok(initialCalendar.activities?.some((a) => /sports/i.test(a.title) && a.from === "2027-11-06"));
  assert.ok(initialCalendar.activities?.some((a) => /children/i.test(a.title) && a.from === "2027-11-13"));
  assert.ok(initialCalendar.activities?.some((a) => /reopens.*winter/i.test(a.title) && a.from === "2028-01-10"));
  assert.ok(initialCalendar.activities?.some((a) => /admit card/i.test(a.title) && a.from === "2028-02-24"));
  assert.ok(initialCalendar.activities?.some((a) => /report card/i.test(a.title) && a.from === "2028-03-25"));

  // Class-wise staggered PTMs (2 rounds × 2 staggered wing days = 4 PTM entries)
  const ptms = initialCalendar.activities?.filter((a) => a.kind === "PTM") ?? [];
  assert.equal(ptms.length, 4);
  assert.deepEqual(
    ptms.map((p) => p.from),
    ["2027-08-27", "2027-08-28", "2027-11-19", "2027-11-20"]
  );

  // Board Practicals Window UNCHANGED: 20 Dec – 24 Dec 2027
  const practical = initialCalendar.activities?.find((a) => a.kind === "Practical");
  assert.ok(practical, "Board Practicals window must exist");
  assert.equal(practical.from, "2027-12-20");
  assert.equal(practical.to, "2027-12-24");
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
  const first = data.exams[0]; // F1 (Mon 10 May – Sat 15 May)
  first.days[0] = "2027-05-01"; // Saturday
  assert.equal(calendarError(data), null);
  first.days[0] = "2027-05-09"; // Sunday
  assert.match(calendarError(data), /Sunday/);
  first.days[0] = first.days[1];
  assert.match(calendarError(data), /sequence/);
  first.days[0] = "2027-04-32";
  assert.ok(calendarError(data));
  first.days[0] = "2027-05-10";
  first.marks = 6;
  assert.match(calendarError(data), /total 100/);
});

test("only confirmed holiday notices appear 2 days in advance (IST)", () => {
  const list = initialCalendar.holidays;
  assert.equal(holidayNotices(list, "2027-04-04").length, 0);
  for (const day of ["05", "06", "07"]) {
    const notices = holidayNotices(list, "2027-04-" + day);
    assert.equal(notices.length, 1);
    assert.match(notices[0].title, /Navratra/);
  }
  assert.equal(holidayNotices(list, "2027-04-08").length, 0);
  assert.equal(todayIST(Date.parse("2027-04-04T18:30:00Z")), "2027-04-05");
});

test("principal helper matches exact Principal designation", () => {
  assert.equal(isCalendarPrincipal(" Principal "), true);
  for (const r of ["Vice Principal", "Office", "Teaching Faculty", undefined]) {
    assert.equal(isCalendarPrincipal(r), false);
  }
});

test("exact Mon-Sat FA schedules, inter-exam gaps, unchanged Dec Pre-Board & Practicals, and flexible Feb/Mar SA", () => {
  // Every FA exam (F1–F6) runs cleanly Monday to Saturday with zero weekend split!
  const faExams = initialCalendar.exams.filter((e) => /^F[1-6]$/.test(e.name));
  assert.equal(faExams.length, 6);
  for (const fa of faExams) {
    assert.equal(new Date(fa.days[0]).getUTCDay(), 1, `${fa.name} must start on Monday`);
    assert.equal(new Date(fa.days.at(-1)).getUTCDay(), 6, `${fa.name} must finish on Saturday`);
  }
  assert.equal(dateWithDay("2027-05-10"), "Mon 10 May");

  const nonBoard = initialCalendar.exams.filter((e) => !isBoardOnlyExam(e.name));
  const gaps = nonBoard
    .slice(1)
    .map((e, i) => clearDaysBetween(nonBoard[i].days.at(-1), e.days[0]));
  // Exact verified gaps: F1->F2 (78 incl. summer), F2->F3 (29), F3->F4 (29), F4->F5 (36), F5->F6 (50 incl. winter), F6->SA (38 full Feb revision)
  assert.deepEqual(gaps, [78, 29, 29, 36, 50, 38]);

  // Board Pre-Board 100% UNCHANGED (6–16 Dec 2027, Result 18 Dec)
  const preBoard = initialCalendar.exams.find((e) => e.name === "Pre-Board");
  assert.equal(preBoard.days.length, 10);
  assert.deepEqual(preBoard.days, [
    "2027-12-06",
    "2027-12-07",
    "2027-12-08",
    "2027-12-09",
    "2027-12-10",
    "2027-12-11",
    "2027-12-13",
    "2027-12-14",
    "2027-12-15",
    "2027-12-16",
  ]);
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

  // Moving SA into January is rejected, while February & March are both supported!
  const earlySa = structuredClone(initialCalendar);
  const sa = earlySa.exams.find((e) => e.name === "SA");
  sa.days[0] = "2028-01-31";
  assert.match(calendarError(earlySa), /February or March/);

  // Compact 13-day FA gap rejected on edit, 14-day accepted (F3 -> F4)
  const tightFa = structuredClone(initialCalendar);
  tightFa.exams[3].days[0] = offset(tightFa.exams[2].days.at(-1), 14); // 13 clear days
  assert.equal(storedCalendarError(tightFa), null);
  assert.match(calendarError(tightFa), /14 full days/);
});

test("rescheduleExamFromStart moves SA to February clash-free and auto-syncs Admit Card, Report Card & F6", () => {
  const saIdx = initialCalendar.exams.findIndex((e) => e.name === "SA");
  const movedFeb = rescheduleExamFromStart(initialCalendar, saIdx, "2028-02-14", 2027);
  assert.equal(movedFeb.ok, true);
  if (!movedFeb.ok) return;

  assert.equal(calendarError(movedFeb.data, 2027), null);
  const newSa = movedFeb.data.exams[saIdx];
  assert.equal(newSa.days[0], "2028-02-14");
  assert.equal(newSa.days.length, 10);
  // Automatically skips Sunday 20 Feb, Maha Shivratri 23 Feb, Jumat-ul-Vida 25 Feb, Eid-ul-Fitr & buffers 26–28 Feb!
  for (const blocked of ["2028-02-20", "2028-02-23", "2028-02-25", "2028-02-26", "2028-02-27", "2028-02-28"]) {
    assert.equal(newSa.days.includes(blocked), false, `SA must skip ${blocked}`);
  }
  const admit = movedFeb.data.activities?.find((a) => /admit card/i.test(a.title));
  const report = movedFeb.data.activities?.find((a) => /report card/i.test(a.title));
  assert.ok(admit && admit.from < newSa.days[0], "SA Admit Card must auto-shift before new SA start");
  assert.ok(report && report.from > newSa.result, "Annual Report Card must auto-shift after new SA result");
  // Pre-Board stays 100% untouched!
  assert.deepEqual(
    movedFeb.data.exams.find((e) => e.name === "Pre-Board"),
    initialCalendar.exams.find((e) => e.name === "Pre-Board")
  );

  // Moving SA back to 1 March cleanly restores March schedule!
  const backToMar = rescheduleExamFromStart(movedFeb.data, saIdx, "2028-03-01", 2027);
  assert.equal(backToMar.ok, true);
  if (backToMar.ok) {
    assert.equal(backToMar.data.exams[saIdx].days[0], "2028-03-01");
    assert.equal(calendarError(backToMar.data, 2027), null);
  }
});

test("shifting Summer Vacation (e.g. 10 Jun) NEVER moves Pre-Board or March Final SA; only gently shifts affected FA", () => {
  // Case A: Only changing start date 1 Jun -> 10 Jun (end stays 22 Jul) causes ZERO exam changes
  const startOnly = structuredClone(initialCalendar);
  startOnly.holidays.find((h) => h.title === "Summer vacation").from = "2027-06-10";
  assert.equal(calendarError(startOnly, 2027), null);
  assert.equal(proposeSchedule(initialCalendar, startOnly, "2027-04-01", 2027), null);

  // Case B: Shifting Summer Vacation to 10 Jun – 31 Jul gently shifts F2 + Summer Reopen ONLY;
  // F1, F3, F4, F5, F6, Pre-Board AND Final March SA stay 100% LOCKED!
  const draft = structuredClone(initialCalendar);
  const summer = draft.holidays.find((h) => h.title === "Summer vacation");
  summer.from = "2027-06-10";
  summer.to = "2027-07-31";
  const proposal = proposeSchedule(initialCalendar, draft, "2027-04-01", 2027);
  assert.ok(proposal);
  assert.deepEqual(proposal.data.exams[0], initialCalendar.exams[0]); // F1 unchanged
  assert.deepEqual(proposal.data.exams[2], initialCalendar.exams[2]); // F3 unchanged
  assert.deepEqual(proposal.data.exams[3], initialCalendar.exams[3]); // F4 unchanged
  assert.deepEqual(proposal.data.exams[4], initialCalendar.exams[4]); // F5 unchanged
  assert.deepEqual(
    proposal.data.exams.find((e) => e.name === "Pre-Board"),
    initialCalendar.exams.find((e) => e.name === "Pre-Board")
  ); // Pre-Board 100% LOCKED
  assert.deepEqual(
    proposal.data.exams.find((e) => e.name === "F6"),
    initialCalendar.exams.find((e) => e.name === "F6")
  ); // F6 unchanged
  assert.deepEqual(
    proposal.data.exams.find((e) => e.name === "SA"),
    initialCalendar.exams.find((e) => e.name === "SA")
  ); // Final March SA 100% LOCKED
  assert.equal(calendarError(proposal.data, 2027), null);
});

test("class-specific Parent Important Dates cleanly separates Nursery-5th PTM, 6th-12th PTM, and Board Pre-Board groups", () => {
  const primary = buildStudentImportantDates(initialCalendar, "3rd (Section A)", 2027);
  const primaryPtms = primary.items.filter((i) => i.category === "PTM").map((i) => i.from);
  assert.deepEqual(primaryPtms, ["2027-08-27", "2027-11-19"]);
  assert.equal(primary.items.some((i) => i.category === "PreBoard" || i.category === "Practical"), false);
  assert.ok(primary.items.some((i) => i.category === "Exam" && i.from === "2028-03-01"));
  // Zero tentative holidays exposed to parents
  assert.equal(
    primary.items.some(
      (i) => i.category === "Holiday" && /summer vacation|winter vacation|eid-ul-fitr|lohri|nauroz/i.test(i.title)
    ),
    false
  );

  const class8 = buildStudentImportantDates(initialCalendar, "8th", 2027);
  const class8Ptms = class8.items.filter((i) => i.category === "PTM").map((i) => i.from);
  assert.deepEqual(class8Ptms, ["2027-08-28", "2027-11-20"]);
  assert.equal(class8.items.some((i) => i.category === "PreBoard"), false);

  const class10 = buildStudentImportantDates(initialCalendar, "10th", 2027);
  const c10Pb = class10.items.find((i) => i.category === "PreBoard");
  assert.ok(c10Pb && /\b6 Dec\b/.test(c10Pb.parentNote) && !/\b7 Dec\b/.test(c10Pb.parentNote));
  assert.ok(class10.items.some((i) => i.category === "Practical" && i.from === "2027-12-20"));

  const class11 = buildStudentImportantDates(initialCalendar, "11th (Medical)", 2027);
  const c11Pb = class11.items.find((i) => i.category === "PreBoard");
  assert.ok(c11Pb && /\b7 Dec\b/.test(c11Pb.parentNote) && !/\b6 Dec\b/.test(c11Pb.parentNote));
  assert.equal(class11.items.some((i) => i.category === "Exam"), false);
});

test("later planning drafts (2028-2050) generate valid Apr-Mar CCE + Dec Pre-Board & Practicals + March SA", () => {
  for (let year = 2028; year <= 2050; year++) {
    const draft = planningCalendar(year);
    assert.equal(calendarError(draft, year), null, `Year ${year} failed`);
    assert.ok(calendarError(draft, year - 1));
    assert.equal(draft.holidays.some((h) => h.confirmed), false);
    assert.equal(draft.activities?.length, 14);
    assert.ok(draft.activities?.some((a) => a.kind === "Practical"));
    assert.equal(draft.activities?.filter((a) => a.kind === "PTM").length, 4);
    assert.ok(draft.exams.find((e) => e.name === "SA").days[0].startsWith(`${year + 1}-03-`));
  }
});
