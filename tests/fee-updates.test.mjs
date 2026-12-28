import test from "node:test";
import assert from "node:assert/strict";
import { currentFeeBalance } from "../src/lib/fee-setup.ts";
import { canSendFeeUpdates } from "../src/lib/fee-roles.ts";
import { getSessionMonths, getCurrentIstMonth, nextAcademicSession } from "../src/lib/constants.ts";

const months = getSessionMonths("2028-29").map(m=>m.ym);
const bill = (billingMonth, totalAmount, concessionAmount=0) => ({ id:billingMonth, billingMonth, totalAmount, concessionAmount });
const pay = (billId, amount, status="CONFIRMED") => ({billId, amount, status});
const balance = (bills,payments=[])=>currentFeeBalance(bills, payments, months, "2028-03");

test("Only admin and record-section grants can post clear and pending updates",()=>{
  for(const role of ["ADMIN","RECORD_SECTION_READ"]) assert.equal(canSendFeeUpdates(role),true);
  for(const role of ["FEE_RECORD","FEE_READ","PRINCIPAL_READ","teacher",""]) assert.equal(canSendFeeUpdates(role),false);
});
test("Unbilled, zero and future-only accounts are never treated as clear",()=>{
  for (const rows of [[],[bill("2028-03",0)],[bill("2028-04",500)],[bill("2027-03",1000)]])
    assert.equal(balance(rows).hasCharges,false);
});
test("Paid or fully waived bills qualify for a clear message",()=>{
  for(const result of [balance([bill("2028-03",800,800)]),balance([bill("2028-03",800)],[pay("2028-03",800)])]){
    assert.equal(result.hasCharges,true);
    assert.equal(result.dueNow,0);
  }
});
test("Only confirmed payments reduce current, previous and admission dues",()=>{
  const a="ADMISSION-FEE@2028-29",p="PREVIOUS-BALANCE@2028-29";
  const result=balance([bill(a,2000,100),bill(p,150),bill("2028-03",800,50),bill("2028-04",800)],
    [pay(a,500),pay(p,50),pay("2028-03",250),pay("2028-03",500,"REVERSED")]);
  assert.equal(result.dueNow,2000);
  assert.equal(result.monthly[0].status,"PARTIAL");
  assert.equal(result.monthly[1].isFuture,true);
});
test("Fee month changes at IST midnight, including leap day",()=>{
  assert.equal(getCurrentIstMonth(new Date("2028-02-29T18:29:59Z")),"2028-02");
  assert.equal(getCurrentIstMonth(new Date("2028-02-29T18:30:00Z")),"2028-03");
});
test("Promotion derives one valid following session",()=>{
  assert.equal(nextAcademicSession("2027-28"),"2028-29");
  assert.equal(nextAcademicSession("2099-00"),"2100-01");
  assert.throws(()=>nextAcademicSession("2027-29"));
});
