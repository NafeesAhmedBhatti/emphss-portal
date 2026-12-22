import assert from "node:assert/strict";
import test from "node:test";
import { calendarError, storedCalendarError, isCalendarPrincipal, todayIST, holidayNotices, offset } from "../src/lib/academic-calendar.ts";
import { initialCalendar } from "../src/lib/calendar-defaults.ts";

test("ten actual paper days, full annual marks and result gaps", () => {
  assert.equal(calendarError(initialCalendar), null);
  assert.deepEqual(initialCalendar.exams.map(e => e.marks), [10,10,30,10,40]);
  for (const exam of initialCalendar.exams) {
    assert.equal(new Set(exam.days).size, 10);
    assert.equal(exam.result, offset(exam.days.at(-1), exam.name === "T2" ? 7 : 5));
  }
});
test("closure checks work in both directions for every paper and result", () => {
  for (const exam of initialCalendar.exams) {
    for (const date of [...exam.days, exam.result]) {
      for (const confirmed of [true,false]) {
        const data = structuredClone(initialCalendar);
        data.holidays.push({from:offset(date,-1),to:date,title:"Test",confirmed});
        assert.match(calendarError(data), /blocked by Test/);
      }
    }
  }
});
test("Saturday is open, Sunday closed, invalid dates, repeats and marks rejected", () => {
  const data = structuredClone(initialCalendar);
  const first = data.exams[0];
  first.days[0] = "2027-04-24";
  assert.equal(calendarError(data),null);
  first.days[0] = "2027-04-25";
  assert.match(calendarError(data),/Sunday/);
  first.days[0] = first.days[1];
  assert.match(calendarError(data),/sequence/);
  first.days[0] = "2027-03-32";
  assert.ok(calendarError(data));
  first.days[0] = "2027-04-26";
  first.marks = 11;
  assert.match(calendarError(data),/total/);
});
test("only confirmed notices from two days before through last day IST", () => {
  const list = initialCalendar.holidays;
  assert.equal(holidayNotices(list, "2027-03-03").length,0);
  for (const day of ["04","05","06"]) {
    const notices = holidayNotices(list, "2027-03-" + day);
    assert.equal(notices.length,1);
    assert.match(notices[0].title,/Shivratri/);
  }
  assert.equal(holidayNotices(list, "2027-03-07").length,0);
  const eid = list.find(h => h.title === "Eid-ul-Azha");
  assert.equal(holidayNotices([eid],"2027-05-17").length,0);
  assert.equal(holidayNotices([{...eid,confirmed:true}],"2027-05-18").length,1);
  assert.equal(holidayNotices([{...eid,confirmed:true}],"2027-05-19").length,0);
  assert.equal(todayIST(Date.parse("2027-03-03T18:30:00Z")),"2027-03-04");
});
test("only the exact principal designation grants faculty access", () => {
  assert.equal(isCalendarPrincipal(" Principal "),true);
  for (const r of ["Vice Principal", "Office", "Teaching Faculty", "Fee Accountant", undefined])
    assert.equal(isCalendarPrincipal(r),false);
});

test("separate exam months, no January papers and a fixed final start", () => {
  const { exams } = initialCalendar;
  assert.deepEqual(exams.map(e => [e.days[0], e.days.at(-1), e.result]), [
    ["2027-04-26","2027-05-07","2027-05-12"],
    ["2027-08-03","2027-08-13","2027-08-18"],
    ["2027-10-04","2027-10-16","2027-10-21"],
    ["2027-12-02","2027-12-13","2027-12-18"],
    ["2028-02-01","2028-02-15","2028-02-22"],
  ]);
  for (const e of exams)
    assert.ok(e.days.every(d => !["09","11","01"].includes(d.slice(5,7))));
  const gaps = exams.slice(1).map((e,i) =>
    (Date.parse(e.days[0]) - Date.parse(exams[i].days.at(-1))) / 86400000 - 1);
  assert.deepEqual(gaps,[87,51,46,49]);
});

test("45 clear days are accepted, 44 block a save but do not break previous reads", () => {
  const draft = structuredClone(initialCalendar);
  draft.exams[3].days[0] = "2027-12-01";
  assert.equal(calendarError(draft),null);
  draft.exams[3].days[0] = "2027-11-30";
  assert.equal(storedCalendarError(draft),null);
  assert.match(calendarError(draft), /45 full days/);
});

test("January stays exam-free and T2 cannot be postponed", () => {
  const data = structuredClone(initialCalendar);
  data.exams[4].days[0] = "2028-01-31";
  assert.match(calendarError(data),/January/);
  data.exams[4].days.splice(0,4,"2028-02-02","2028-02-03","2028-02-04","2028-02-05");
  assert.match(calendarError(data),/1 February/);
});

test("U2 leaves the Eid window and Raksha Bandhan free for papers and results", () => {
  const draft = structuredClone(initialCalendar);
  const u2 = draft.exams[1];
  assert.deepEqual([...u2.days,u2.result].map(d => Number(d.slice(-2))),[3,4,5,6,7,9,10,11,12,13,18]);
  u2.result = "2027-08-23";
  for (const day of ["14","16","17"]) {
    u2.days[9] = "2027-08-" + day;
    assert.match(calendarError(draft),day === "17" ? /Raksha Bandhan/ : /Eid-i-Milad/);
  }
  u2.days.unshift("2027-08-02");
  u2.days.pop();
  for (const day of ["14","15","16"]) {
    const eid = draft.holidays.find(h => h.title === "Eid-i-Milad");
    eid.from = eid.to = "2027-08-" + day;
    assert.equal(calendarError(draft),null);
  }
  u2.result = "2027-08-17";
  assert.match(calendarError(draft), /Raksha Bandhan/);
  assert.equal(holidayNotices(draft.holidays, "2027-08-17").length,0);
});
