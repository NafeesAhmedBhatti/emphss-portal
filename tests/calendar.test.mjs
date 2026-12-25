import assert from "node:assert/strict";
import test from "node:test";
import { planningCalendar,proposeSchedule, calendarError, storedCalendarError, isCalendarPrincipal, todayIST, holidayNotices, offset } from "../src/lib/academic-calendar.ts";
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

const plan = (draft, today = "2027-03-01") => proposeSchedule(initialCalendar, draft, today);
function summer(to) {
  const draft = structuredClone(initialCalendar);
  const holiday = draft.holidays.find(h => h.title === "Summer vacation");
  Object.assign(holiday, { from: "2027-06-10", to });
  return draft;
}

test("extended summer vacation cascades only as far as December allows, without mutating dates", () => {
  const draft = summer("2027-07-30");
  const before = structuredClone(draft);
  const { data, shortened } = plan(draft);
  assert.equal(shortened, true);
  assert.deepEqual(draft, before);
  assert.deepEqual(data.holidays, before.holidays);
  assert.deepEqual(data.exams[0], before.exams[0]);
  assert.deepEqual(data.exams[4], before.exams[4]);
  assert.deepEqual(data.exams.slice(1,4).map(e => [e.days[0],e.days[9],e.result]), [
    ["2027-08-06", "2027-08-21", "2027-08-26"],
    ["2027-10-06", "2027-10-19", "2027-10-25"],
    ["2027-12-04", "2027-12-15", "2027-12-20"],
  ]);
  assert.equal(calendarError(data), null);
  assert.equal(proposeSchedule(data, structuredClone(data), "2027-03-01"), null);
});

test("earlier reopening can bring U2 forward without moving other exams", () => {
  const { data, shortened } = plan(summer("2027-07-16"));
  assert.equal(shortened, false);
  assert.equal(data.exams[1].days[0], "2027-07-28");
  assert.deepEqual(data.exams.slice(2), initialCalendar.exams.slice(2));
  assert.equal(calendarError(data), null);
});

test("no automatic replacement of manual edits, past exams or unchanged dates", () => {
  const draft = summer("2027-07-30");
  assert.equal(plan(draft, "2027-08-06"), null);
  draft.exams[1].result = "2027-08-19";
  assert.equal(plan(draft), null);
  const confirm = summer("2027-07-22");
  confirm.holidays.find(h => h.title === "Summer vacation").confirmed = true;
  assert.equal(plan(confirm), null);
});

test("a result conflict only shifts the result, a paper conflict preserves all ten papers", () => {
  for (const confirmed of [true, false]) {
    const draft = structuredClone(initialCalendar);
    const h = { title:"Local holiday", from:"2027-05-12", to:"2027-05-12", confirmed };
    draft.holidays.push(h);
    const result = plan(draft).data;
    assert.equal(result.exams[0].result, "2027-05-13");
    assert.deepEqual(result.exams[0].days, initialCalendar.exams[0].days);
    h.from = h.to = "2027-05-07";
    const papers = plan(draft).data;
    assert.equal(papers.exams[0].days[9], "2027-05-10");
    assert.equal(calendarError(papers), null);
  }
});

test("impossible changes never override the exam gap or T2 start", () => {
  const draft = structuredClone(initialCalendar);
  draft.holidays.push({ title:"Closure", from:"2028-02-01", to:"2028-02-01", confirmed:false });
  for (const invalid of [draft,summer("2027-08-30")]) {
    assert.equal(plan(invalid), null);
    assert.ok(calendarError(invalid));
  }
});

test("moving a multi-day festival without a clash does not shift an unrelated exam", () => {
  const draft = structuredClone(initialCalendar);
  draft.holidays.find(h => h.title === "Eid-ul-Azha").to = "2027-05-19";
  assert.equal(plan(draft), null);
});

test("later planning drafts use their own March to February window without publishing assumed holidays",()=>{
 for(let year=2028;year<=2050;year++){
   const draft=planningCalendar(year);
   assert.equal(calendarError(draft,year),null);
   assert.ok(calendarError(draft,year-1));
   assert.equal(draft.holidays.some(h=>h.confirmed),false);
 }
});
