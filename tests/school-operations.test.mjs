import test from "node:test";
import assert from "node:assert/strict";
import {generate,checkWeek,enabled,substitutes} from "../src/lib/timetable.ts";
import {cardRate} from "../src/lib/fee-setup.ts";
import {allowedFeeGrant} from "../src/lib/fee-roles.ts";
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
test("only the exact approved role can be offered a matching explicit grant",()=>{
 assert.equal(allowedFeeGrant("Assistant to Principal"),null);
 assert.equal(allowedFeeGrant("Teaching Faculty"),null);
 assert.equal(allowedFeeGrant("Office & Administrative Staff"),"RECORD_SECTION_READ");
 assert.equal(allowedFeeGrant("Principal"),"PRINCIPAL_READ");
 assert.equal(allowedFeeGrant("Accountant (Fee Section)"),"FEE_RECORD");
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