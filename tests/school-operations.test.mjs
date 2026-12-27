import test from "node:test";
import assert from "node:assert/strict";
import {generate,checkWeek,enabled,substitutes} from "../src/lib/timetable.ts";
import {cardRate} from "../src/lib/fee-setup.ts";
import {managesFeeGrants} from "../src/lib/fee-roles.ts";
const duty=(teacher,group,subject,periods=6,room="")=>({teacher,group,subject,periods,room});
const plan={start:"08:30",end:"14:00",count:7,length:40,breakAfter:4,breakMinutes:20,
duties:[duty("Smith","4A","Math"),duty("Jones","4B","Math"),duty("Lu","4A","Science",6,"Lab"),duty("Green","4B","Science",6,"lab")]};
test("fee plan starts in March, missing is different from zero",()=>{
 const rates=[{id:"1",effectiveMonth:"2027-03",tuitionFee:550,transportFee:100},{id:"2",effectiveMonth:"2027-09",tuitionFee:0,transportFee:null}];
 assert.equal(cardRate([], "2027-03"),null);
 assert.equal(cardRate(rates,"2026-12"),null);
 assert.equal(cardRate(rates,"2027-03").totalAmount,650);
 assert.equal(cardRate(rates,"2027-09").totalAmount,0);
});
test("only the designated fee writer may delegate",()=>{
 assert.equal(managesFeeGrants("manager","FEE_RECORD","manager"),true);
 assert.equal(managesFeeGrants("manager","FEE_READ","manager"),false);
 assert.equal(managesFeeGrants("other","FEE_RECORD","manager"),false);
});
test("school year, capacity, break limits and impossible lessons",()=>{
 assert.equal(enabled("2026-27"),false);assert.ok(enabled("2027-28"));
 assert.throws(()=>generate({...plan,end:"12:00"}));
 assert.throws(()=>generate({...plan,duties:[duty("A","1","Art",42),duty("A","2","Art")]}));
 assert.throws(()=>generate({...plan,duties:[...plan.duties,plan.duties[0]]}));
});
test("shared lab, class and teacher conflicts block draft changes",()=>{
 const w=generate(plan);checkWeek(w);
 assert.equal(w.lessons.length,24);
 for(const pair of [[0,2],[2,3]]){
 const x=structuredClone(w);x.lessons.find(l=>l.duty===pair[0]).slot=x.lessons.find(l=>l.duty===pair[1]).slot;
 assert.throws(()=>checkWeek(x),/Clash/);
 }
 assert.throws(()=>checkWeek({...w,lessons:w.lessons.slice(1)}));
});
test("a full six-day week of 18 classes and 18 teachers has no clashes",()=>{
 const duties=Array.from({length:18*7},(_,i)=>duty("T"+((Math.floor(i/7)+i%7)%18),"C"+Math.floor(i/7),"Subject"+(i%7)));
 const week=generate({...plan,duties});checkWeek(week);
 assert.equal(week.lessons.length,756);
});
test("cover excludes absent, occupied and already suggested teachers",()=>{
 const p={...plan,duties:["x","y","z","occupied"].map(t=>duty(t,t,"Math",1))};
 const l=p.duties.map((_,i)=>({slot:i===2?1:0,duty:i}));
 assert.deepEqual(substitutes({plan:p,lessons:l},["x","y"]).map(x=>x.cover),["z",null]);
});
test("fee rates stop at session boundaries, opening charges have stable per-year keys",async()=>{
 const {billKey,billKind}=await import("../src/lib/fee-setup.ts");
 const {feeChoices,feeMonths,operationalSession,sessionOfMonth,validSession}=await import("../src/lib/constants.ts");
 assert.equal(operationalSession("2026-27"),"2027-28");
 assert.equal(validSession("2028-30"),false);
 for(const year of ["2027-28","2028-29","2029-30","2035-36","2099-00"]){
  const months=feeMonths(year);
  assert.equal(months.length,12);
  assert.equal(months.every(m=>sessionOfMonth(m.value)===year),true);
  assert.ok(feeChoices(year).some(s=>s.value===year));
  for(const kind of ["ADMISSION-FEE","PREVIOUS-BALANCE"]){
    assert.equal(billKind(billKey(kind,year)),kind);
    assert.notEqual(billKey(kind,year),billKey(kind,"2026-27"));
  }
 }
 const rates=[{id:"a",effectiveMonth:"2027-03",tuitionFee:100,transportFee:null}];
 assert.equal(cardRate(rates,"2028-02").totalAmount,100);
 assert.equal(cardRate(rates,"2028-03"),null);
});

import {allocate,verifyCourses} from "../src/lib/timetable.ts";
import {getNextClass,getSubjectsForClass} from "../src/lib/constants.ts";
test("section promotion, shared teachers, exclusions and lunch",()=>{
 const groups=["A","B"].map(x=>getNextClass("2nd (Section "+x+")"));
 assert.deepEqual(groups,["3rd (Section A)","3rd (Section B)"]);
 assert.equal(getNextClass("3rd (Section A)"),"4th (Section A)");
 assert.equal(getNextClass("3rd (Section B)"),"4th (Section B)");
 const courses=groups.flatMap(group=>getSubjectsForClass(group).map(subject=>({group,subject,eligible:[subject]})));
 assert.equal(courses.length,16);
 const p={...plan,count:8,length:38,duties:allocate(courses,8),breakMinutes:15};
 checkWeek(generate(p));
 assert.ok(verifyCourses(courses,p,[]));
 assert.ok(!verifyCourses(courses,{...p,breakMinutes:0},[]));
 const reduced={...p,duties:allocate(courses.slice(1),7,p.duties)};
 checkWeek(generate(reduced));
 assert.ok(!verifyCourses(courses,reduced,[]));
 assert.ok(verifyCourses(courses,reduced,[groups[0]+"|English"]));
 assert.equal(allocate([{...courses[0],eligible:[]}],7)[0].teacher,"");
});

import {dailyCount,fitHours,swapDaily,repeatsDaily,time,timetableSubjects} from "../src/lib/timetable.ts";
test("identical Mon–Sat even after manual swap and seasonal changes",()=>{
 const week=generate(fitHours({...plan,breakMinutes:15}));
 assert.ok(repeatsDaily(week));
 const single=generate(fitHours({...plan,duties:[duty("A","4A","Science"), duty("B","4A","Art")]}));
 const moved=swapDaily(single,single.lessons[0],single.lessons[1].slot);
 assert.ok(repeatsDaily(moved));checkWeek(moved);
 const bad=structuredClone(single);
 [bad.lessons[0].slot,bad.lessons[1].slot]=[bad.lessons[1].slot,bad.lessons[0].slot];
 checkWeek(bad);assert.equal(repeatsDaily(bad),false);
 for(const start of ["08:00","08:30","09:05"]){
  const updated={...week,plan:fitHours({...week.plan,start})};
  checkWeek(updated);
  assert.deepEqual(updated.lessons,week.lessons);
  assert.deepEqual(updated.plan.duties,week.plan.duties);
  assert.equal(time(updated.plan,0).slice(0,5),start);
  assert.equal(time(updated.plan,6).slice(-5),"14:00");
 }
 assert.throws(()=>fitHours({...plan,end:"08:35"}));
});
test("no silent subject loss when a fixed day needs eight periods",()=>{
 const courses=getSubjectsForClass("4th").map((subject,i)=>({group:"4th",subject,eligible:["t"+i]}));
 assert.equal(dailyCount(courses),8);
 assert.throws(()=>generate({...plan,duties:allocate(courses,7)}),/4th needs/);
 const w=generate(fitHours({...plan,count:8,duties:allocate(courses,8)}));
 checkWeek(w);assert.equal(w.lessons.length,48);assert.ok(repeatsDaily(w));
});
test("only one senior computing elective per stream, including IP-only medical",()=>{
 for(const g of ["11th (Arts)","12th (Medical)","12th (Non-Medical)"]){
  const subjects=(...selected)=>timetableSubjects(g,getSubjectsForClass(g),new Set(selected));
  assert.deepEqual(subjects("COMPUTER"),["Computer"]);
  assert.deepEqual(subjects("COMPUTER","IP"),["IP (Information Practice)"]);
  assert.deepEqual(subjects("IP"),["IP (Information Practice)"]);
  assert.deepEqual(subjects("ENGLISH"),["English"]);
 }
});
test("cover respects late arrival, early exit, full absence, current day and eligibility",()=>{
 const p={...plan,duties:[duty("x","1","Art"),duty("y","2","Art"),duty("z","3","Art")]};
 const w={plan:p,lessons:[{slot:0,duty:0},{slot:0,duty:1},{slot:0,duty:2},{slot:1,duty:0},{slot:7,duty:0}]};
 const c=p.duties.map(d=>({...d,eligible:d.teacher==="x"?["z","a","b"]:["a"]}));
 const e=[{teacherId:"x",kind:"LATE_ENTRY",departureTime:"9:10"},{teacherId:"y",kind:"FULL_DAY",departureTime:""}];
 assert.deepEqual(substitutes(w,[],c,e,0).map(x=>x.cover),["b","a"]);
 assert.deepEqual(substitutes(w,["a"],c,e,0).map(x=>x.cover),["b",null]);
 assert.deepEqual(substitutes(w,[],c,[{teacherId:"x",kind:"HALF_DAY",departureTime:"09:10"}],0).map(x=>x.slot),[1]);
 assert.deepEqual(substitutes(w,["x"],c,[],-1),[]);
});
