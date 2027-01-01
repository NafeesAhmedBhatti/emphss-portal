import { checkConcession, ConcessionConflict } from "@/lib/fee-setup";
import {feeSessionForWrite,defaultFeeSession} from "@/lib/fee-session";
import {allocateNextReceiptSeq,formatMasterReceiptNo,formatReceiptPartNo} from "@/lib/fee-receipt-seq";
import {
  billKey,
  billKind,
  buildLinkedBudgetPaymentKeys,
  shouldRemoveBillAfterPaymentDelete,
} from "@/lib/fee-setup";
import {getSessionMonths} from "@/lib/constants";
import { revalidatePath } from "next/cache";
import {invalidateAdminOverview} from "@/lib/admin-cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { parseNonNegativeRupees, resolveEffectiveFeeRate } from "@/lib/fee-setup";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  recomputeBillStatus,
  writeSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const studentId = (searchParams.get("studentId") || "").trim();

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const payments = sb.payments
      .filter((p) => (!studentId ? true : p.studentId === studentId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => {
        const bill = sb.bills.find((b) => b.id === p.billId);
        return {
          ...p,
          studentName: bill?.studentNameSnapshot || "",
          referenceId: bill?.referenceIdSnapshot || "",
          currentClass: bill?.classSnapshot || "",
        };
      });
    return privateJson({ self: access.actor, payments });
  }

  // Production PostgreSQL path
  const sessionYear=searchParams.get("session") || await defaultFeeSession();
  const where={sessionYear,...(studentId?{studentId}:{})};
  const [rows, bills] = await Promise.all([
    prisma.feePayment.findMany({
      orderBy: { createdAt: "desc" },
      where,
    }),
    prisma.feeBill.findMany({
      where,
      select: {
        id: true,
        studentNameSnapshot: true,
        referenceIdSnapshot: true,
        classSnapshot: true,
      },
    }),
  ]);
  const billMap = new Map(bills.map((b) => [b.id, b]));
  const payments = rows.map((p) => {
    const b = billMap.get(p.billId);
    return {
      ...p,
      reversedAt: p.reversedAt ? p.reversedAt.toISOString() : null,
      createdAt: p.createdAt.toISOString(),
      studentName: b?.studentNameSnapshot || "Student",
      referenceId: b?.referenceIdSnapshot || p.studentId,
      currentClass: b?.classSnapshot || "",
    };
  });

  return privateJson({ self: access.actor, payments });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }
  if (!access.actor.canWrite) {
    return privateJson(
      { error: "Read-only access. Only Admin or Fee Record staff can record payments." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const billId = typeof body?.billId === "string" ? body.billId.trim() : "";
  const manualStudent =
    body?.manualStudent && typeof body.manualStudent === "object"
      ? {
          studentName: String(body.manualStudent.studentName || "").trim(),
          fatherName: String(body.manualStudent.fatherName || "").trim(),
          currentClass: String(body.manualStudent.currentClass || "").trim(),
          billingMonth: String(body.manualStudent.billingMonth || "").trim(),
        }
      : null;
  const amount = parseNonNegativeRupees(body?.amount) ?? 0;
  const concessionAmount = parseNonNegativeRupees(body?.concessionAmount) ?? 0;
  const concessionMonth =
    typeof body?.concessionMonth === "string" &&
    /^\d{4}-\d{2}$/.test(body.concessionMonth.trim())
      ? body.concessionMonth.trim()
      : "";
  const concessionNote =
    typeof body?.concessionNote === "string"
      ? body.concessionNote.trim().slice(0, 140)
      : "";
  const paymentMode =
    typeof body?.paymentMode === "string" && body.paymentMode.trim()
      ? body.paymentMode.trim()
      : "Offline (Cash)";
  const paymentDate =
    typeof body?.paymentDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate.trim())
      ? body.paymentDate.trim()
      : new Date().toISOString().slice(0, 10);
  const idempotencyKey =
    typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim().slice(0, 120)
      : "";

  const hasDirectStudent =
    typeof body?.studentId === "string" && body.studentId.trim().length > 0;
  if (
    (!billId && !hasDirectStudent && !manualStudent?.studentName) ||
    (amount <= 0 && concessionAmount <= 0)
  ) {
    return privateJson(
      { error: "Select a student and enter a positive payment or concession amount." },
      { status: 400 }
    );
  }
  if (!idempotencyKey) {
    return privateJson(
      { error: "idempotencyKey is required to prevent duplicate payments." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();

    // Idempotent retry check: return existing payment without creating a duplicate!
    const existingByKey = sb.payments.find(
      (p) => p.idempotencyKey === idempotencyKey
    );
    if (existingByKey) {
      const bill = sb.bills.find((b) => b.id === existingByKey.billId);
      const calc = bill ? recomputeBillStatus(bill, sb.payments) : null;
      return privateJson({
        idempotentReplay: true,
        payment: existingByKey,
        bill: bill && calc ? { ...bill, ...calc } : bill,
      });
    }

    // Manual unregistered student fee entry (creates a manual bill + confirmed receipt + Budget entry)
    if (!billId && manualStudent?.studentName) {
      const year = paymentDate.slice(0, 4);
      const receiptNo = `EMPHSS-RCP-${year}-${String(sb.receiptSeq).padStart(4, "0")}`;
      sb.receiptSeq += 1;
      const now = new Date().toISOString();
      const bMonth = /^\d{4}-\d{2}$/.test(manualStudent.billingMonth)
        ? manualStudent.billingMonth
        : paymentDate.slice(0, 7);
      const manualBillId = `mbill_${Date.now()}`;
      const manualBill = {
        id: manualBillId,
        studentId: `manual_${Date.now()}`,
        billingMonth: bMonth,
        sessionYear: "2026-27",
        tuitionAmount: amount,
        transportAmount: null,
        totalAmount: amount,
        status: "PAID" as const,
        studentNameSnapshot: `${manualStudent.studentName} (Unregistered)`,
        referenceIdSnapshot: "MANUAL",
        classSnapshot: manualStudent.currentClass || "Unassigned",
        createdBy: access.actor.actorName,
        createdAt: now,
      };
      sb.bills.push(manualBill);
      const payment = {
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        billId: manualBillId,
        studentId: manualBill.studentId,
        billingMonth: bMonth,
        sessionYear: "2026-27",
        amount,
        paymentMode,
        paymentDate,
        receiptNo,
        idempotencyKey,
        status: "CONFIRMED" as const,
        reversalReason: null,
        reversedBy: null,
        reversedAt: null,
        recordedBy: access.actor.actorName,
        recordedByRole: access.actor.actorRole,
        createdAt: now,
      };
      sb.payments.push(payment);
      sb.budgetEntries.push({
        id: `fin_${payment.id}`,
        entryType: "INCOME",
        source: "FEE_PAYMENT",
        feePaymentId: payment.id,
        category: "Unregistered Student Fee",
        amount: payment.amount,
        paymentMode: payment.paymentMode,
        entryDate: payment.paymentDate,
        billingMonth: payment.paymentDate.slice(0, 7),
        sessionYear: "2026-27",
        studentRefId: "MANUAL",
        studentName: manualStudent.studentName,
        studentClass: manualBill.classSnapshot,
        description: `Manual Receipt ${receiptNo} (${bMonth})`,
        recordedBy: payment.recordedBy,
        createdAt: now,
      });
      writeSandbox(sb);
      return privateJson({ idempotentReplay: false, payment, bill: manualBill }, { status: 201 });
    }

    const bill = sb.bills.find((b) => b.id === billId);
    if (!bill) {
      return privateJson({ error: "Monthly bill not found." }, { status: 404 });
    }

    const before = recomputeBillStatus(bill, sb.payments);
    if (amount > before.dueAmount) {
      return privateJson(
        {
          error: `Amount (₹${amount}) exceeds remaining due balance (₹${before.dueAmount}).`,
        },
        { status: 400 }
      );
    }

    const year = paymentDate.slice(0, 4);
    const receiptNo = `EMPHSS-RCP-${year}-${String(sb.receiptSeq).padStart(4, "0")}`;
    sb.receiptSeq += 1;

    const now = new Date().toISOString();
    const payment = {
      id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      billId: bill.id,
      studentId: bill.studentId,
      billingMonth: bill.billingMonth,
      sessionYear: bill.sessionYear,
      amount,
      paymentMode,
      paymentDate,
      receiptNo,
      idempotencyKey,
      status: "CONFIRMED" as const,
      reversalReason: null,
      reversedBy: null,
      reversedAt: null,
      recordedBy: access.actor.actorName,
      recordedByRole: access.actor.actorRole,
      createdAt: now,
    };

    sb.payments.push(payment);

    // Update bill status
    const after = recomputeBillStatus(bill, sb.payments);
    bill.status = after.status;

    // Sync confirmed collection ONCE to Budget by paymentDate (never on bill generation!)
    sb.budgetEntries.push({
      id: `fin_${payment.id}`,
      entryType: "INCOME",
      source: "FEE_PAYMENT",
      feePaymentId: payment.id,
      category: "Student Fee Collection",
      amount: payment.amount,
      paymentMode: payment.paymentMode,
      entryDate: payment.paymentDate,
      billingMonth: payment.paymentDate.slice(0, 7),
      sessionYear: payment.sessionYear,
      studentRefId: bill.referenceIdSnapshot,
      studentName: bill.studentNameSnapshot,
      studentClass: bill.classSnapshot,
      description: `Receipt ${payment.receiptNo} (${bill.billingMonth} bill)`,
      recordedBy: payment.recordedBy,
      createdAt: now,
    });

    writeSandbox(sb);
    return privateJson(
      {
        idempotentReplay: false,
        payment,
        bill: { ...bill, ...after },
      },
      { status: 201 }
    );
  }

  const sessionYear=await feeSessionForWrite(body.sessionYear);
  if(!sessionYear) return privateJson({error:"Choose an available fee session."},{status:409});
  const studentId=String(body.studentId||"").trim();
  const validMonths=getSessionMonths(sessionYear).map(m=>m.ym);
  const isValid=(m:string)=>validMonths.includes(m)||m==="ADMISSION-FEE"||m==="PREVIOUS-BALANCE";
  const actor=access.actor;
  try {
    const result=await prisma.$transaction(async tx=>{
      const existing=await tx.feePayment.findUnique({where:{idempotencyKey}});
      if(existing){
        if(existing.sessionYear!==sessionYear || (studentId && existing.studentId!==studentId))
          throw new RangeError("Payment key already used.");
        const payments=await tx.feePayment.findMany({where:{
          studentId:existing.studentId,sessionYear,
          OR:[{receiptNo:existing.receiptNo},{receiptNo:{startsWith:existing.receiptNo+"/"}}],
        },orderBy:{billingMonth:"asc"}});
        if(payments.some(p=>p.status!=="CONFIRMED") || payments.reduce((sum,p)=>sum+p.amount,0)!==amount)
          throw new RangeError("Receipt changed. Check the payment history.");
        return {payment:existing,payments,count:payments.length,deduplicated:true};
      }
      const explicit=billId ? await tx.feeBill.findUnique({where:{id:billId}}) : null;
      if(billId && (!explicit || explicit.sessionYear!==sessionYear || (studentId && explicit.studentId!==studentId)))
        throw new RangeError("Bill does not match this student and session.");
      const manual=!explicit && !studentId ? manualStudent : null;
      const isManualExisting = studentId.startsWith("manual_");
      const student=studentId && !isManualExisting ? await tx.student.findFirst({where:{id:studentId,status:"Active"},
        select:{id:true,studentName:true,fatherName:true,referenceId:true,currentClass:true}}) : null;
      if(studentId && !isManualExisting && !student) throw new RangeError("Select an active student.");
      const months:string[]=explicit ? [billKind(explicit.billingMonth)] : manual ?
        [manual.billingMonth || paymentDate.slice(0,7)] : Array.isArray(body.billingMonths) ?
        [...body.billingMonths] : [body.billingMonth];
      if(!months.length || months.length>12 || months.some(m=>!isValid(m)) ||
        new Set(months).size!==months.length || (months.length>1 && months.some(m=>!validMonths.includes(m))) ||
        (body.billingMonth && !months.includes(body.billingMonth)) ||
        (concessionAmount && concessionMonth && !months.includes(concessionMonth)))
        throw new RangeError("Choose distinct months from the selected session.");
      if(manual && (!manual.studentName || !manual.currentClass)) throw new RangeError("Enter student name and class.");
      const rates=student ? await tx.studentFeeRate.findMany({where:{studentId}}) : [];
      let remaining=amount, waiver=concessionAmount;
      const payments:import("@prisma/client").FeePayment[]=[];
      const year=paymentDate.slice(0,4);
      const master=amount?formatMasterReceiptNo(year,await allocateNextReceiptSeq(tx,year)):"";
      for(const month of months.sort()){
        if(!remaining && !waiver) break;
        const key=billKey(month,sessionYear);
        let targetBills:import("@prisma/client").FeeBill[]=[];
        if (explicit) {
          targetBills = [explicit];
        } else if ((student || isManualExisting) && month === "PREVIOUS-BALANCE") {
          targetBills = await tx.feeBill.findMany({
            where: {
              studentId,
              sessionYear,
              billingMonth: { startsWith: "PREVIOUS-BALANCE" },
            },
            orderBy: { billingMonth: "asc" },
          });
        } else if (student) {
          const found = await tx.feeBill.findFirst({
            where: { studentId, sessionYear, billingMonth: { in: [month, key] } },
          });
          if (found) targetBills = [found];
        }
        if (amount === 0) {
          if (manual) throw new RangeError("Select an existing student or bill to save a concession without payment.");
          const currentConc = targetBills.reduce((s, b) => s + (b.concessionAmount ?? 0), 0);
          checkConcession(body.expectedConcessions, month, currentConc);
        }
        if(!targetBills.length){
          const rate=resolveEffectiveFeeRate(rates,month);
          if(!manual && (!student || !validMonths.includes(month) || rate.status!=="SET"))
            throw new RangeError("Set the fee for "+month+" before collecting.");
          const total=manual?amount+concessionAmount:rate.totalFee!;
          if(!total) continue;
          const createdBill=await tx.feeBill.create({data:{
            studentId:student?.id || "manual_"+crypto.randomUUID(),sessionYear,billingMonth:key,
            tuitionAmount:manual?total:rate.tuitionFee!,transportAmount:manual?null:rate.transportFee,totalAmount:total,
            studentNameSnapshot:student?.studentName||manual!.studentName,fatherNameSnapshot:student?.fatherName??manual?.fatherName??"",
            referenceIdSnapshot:student?.referenceId||"UNREGISTERED",classSnapshot:student?.currentClass||manual!.currentClass,
            isNewAdmission:month==="ADMISSION-FEE" && !!body.isNewAdmission,createdBy:actor.actorName,
          }});
          targetBills = [createdBill];
        }
        for (const bill of targetBills) {
          if(!remaining && !waiver) break;
          const paid=(await tx.feePayment.aggregate({where:{billId:bill.id,status:"CONFIRMED"},_sum:{amount:true}}))._sum.amount||0;
          const due=Math.max(0,bill.totalAmount-bill.concessionAmount-paid);
          const reserved=concessionMonth===month?Math.min(waiver,due):0;
          const collected=Math.min(remaining,due-reserved);
          const discount=concessionMonth?reserved:Math.min(waiver,due-collected);
          if(!discount && !collected) continue;
          remaining-=collected;
          waiver-=discount;
          await tx.feeBill.update({where:{id:bill.id},data:{
            status:due===collected+discount?"PAID":paid+collected?"PARTIAL":"UNPAID",
            ...(discount?{concessionAmount:{increment:discount},concessionNote:concessionNote||"School Concession"}:{}),
            ...(month==="ADMISSION-FEE" && body.isNewAdmission ? {isNewAdmission:true}:{}),
          }});
          if(month==="ADMISSION-FEE" && body.isNewAdmission && student)
            await tx.student.update({where:{id:student.id},data:{isNewAdmission:true}});
          if(!collected) continue;
          const receiptNo=formatReceiptPartNo(master,payments.length+1);
          const partKey = payments.length
            ? `${idempotencyKey}_${month}_${payments.length}`
            : idempotencyKey;
          const payment=await tx.feePayment.create({data:{
            billId:bill.id,studentId:bill.studentId,billingMonth:month,sessionYear,amount:collected,paymentMode,paymentDate,
            receiptNo,idempotencyKey:partKey,status:"CONFIRMED",
            recordedBy:actor.actorName,recordedByRole:actor.actorRole,
          }});
          await tx.financeEntry.create({data:{
            entryType:"INCOME",category:"Student Fee",billingMonth:paymentDate.slice(0,7),sessionYear,amount:collected,
            entryDate:paymentDate,paymentMode,description:`Fee Receipt ${receiptNo} — ${bill.studentNameSnapshot} (${bill.classSnapshot}, ${month}, ${sessionYear}) [${bill.referenceIdSnapshot}]`,
            recordedBy:actor.actorName,recordedByRole:actor.actorRole,source:"FEE_REGISTER",feePaymentId:payment.id,
            studentId:bill.studentId,studentRefId:bill.referenceIdSnapshot,studentName:bill.studentNameSnapshot,studentClass:bill.classSnapshot,
          }});
          payments.push(payment);
        }
      }
      if(remaining||waiver) throw new RangeError("Payment or concession exceeds the remaining balance. Reload and check the selected months.");
      return {payment:payments[0]??null,payments,count:payments.length,concessionApplied:concessionAmount,deduplicated:false};
    },{isolationLevel:"Serializable",timeout:20000});
    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/certificates");
    revalidatePath("/admin/strength");
    revalidatePath("/student");
    const combinedReceipt=result.payment?{
      receiptNo:result.payment.receiptNo,
      totalAmount:result.payments.reduce((sum,p)=>sum+p.amount,0),
      monthBreakdown:result.payments.map(({billingMonth,amount})=>({billingMonth,amount})),
    }:null;
    return privateJson({...result,combinedReceipt},{status:result.deduplicated?200:201});
  } catch(error) {
    if (error instanceof ConcessionConflict) return privateJson({ error: error.message }, { status: 409 });
    if(error instanceof RangeError) return privateJson({error:error.message},{status:400});
    if(["P2034","P2002"].includes((error as {code?:string}).code||""))
      return privateJson({error:"Another entry was saved. Refresh and check receipts before retrying."},{status:409});
    throw error;
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson(
      { error: "Only Admin can delete fee payments." },
      { status: session ? 403 : 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") || "").trim();
  if (!id) {
    return privateJson({ error: "Missing payment id." }, { status: 400 });
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const removed = sb.payments.find((p) => p.id === id);
    const budgetKeys = new Set(buildLinkedBudgetPaymentKeys([id]));
    sb.payments = sb.payments.filter((p) => p.id !== id);
    sb.budgetEntries = sb.budgetEntries.filter(
      (e) => !(e.feePaymentId && budgetKeys.has(e.feePaymentId))
    );
    if (removed) {
      const remainingCount = sb.payments.filter(
        (p) => p.billId === removed.billId
      ).length;
      const bill = sb.bills.find((b) => b.id === removed.billId);
      if (bill) {
        if (shouldRemoveBillAfterPaymentDelete(bill.billingMonth, remainingCount)) {
          sb.bills = sb.bills.filter((b) => b.id !== bill.id);
        } else {
          bill.status = recomputeBillStatus(bill, sb.payments).status;
        }
      }
    }
    writeSandbox(sb);
    return privateJson({ ok: true });
  }

  try {
    const response=await prisma.$transaction(async tx=>{
      const existing = await tx.feePayment.findUnique({ where: { id } });
      if (!existing) {
        return privateJson({ error: "Payment not found." }, { status: 404 });
      }

      if(existing.status!=="CONFIRMED")return privateJson({error:"Reversed receipts cannot be deleted."},{status:409});
      // Delete synced FinanceEntry (normal + any reversal) & FeePayment
      await tx.financeEntry.deleteMany({
        where: { feePaymentId: { in: buildLinkedBudgetPaymentKeys([id]) } },
      });
      await tx.feePayment.delete({ where: { id } });

      // Count remaining payments for that bill
      const [remainingCount, remainingAgg, bill] = await Promise.all([
        tx.feePayment.count({ where: { billId: existing.billId } }),
        tx.feePayment.aggregate({
          where: { billId: existing.billId, status: "CONFIRMED" },
          _sum: { amount: true },
        }),
        tx.feeBill.findUnique({ where: { id: existing.billId } }),
      ]);
      const remainingSum = remainingAgg._sum.amount || 0;

      if (bill) {
        if (shouldRemoveBillAfterPaymentDelete(bill.billingMonth, remainingCount)) {
          await tx.feeBill.delete({ where: { id: bill.id } });
        } else {
          const conc = bill.concessionAmount || 0;
          const netTotal = Math.max(0, bill.totalAmount - conc);
          const nextStatus =
            remainingSum >= netTotal && (netTotal > 0 || conc > 0)
              ? "PAID"
              : remainingSum > 0
                ? "PARTIAL"
                : "UNPAID";
          await tx.feeBill.update({
            where: { id: bill.id },
            data: { status: nextStatus },
          });
        }
      }

      return privateJson({ ok: true });
    },{isolationLevel:"Serializable"});
    if (response.ok) {
      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/finance");
      revalidatePath("/student");
    }
    return response;
  } catch(error) {
    if(["P2034","P2002","P2025"].includes((error as {code?:string}).code||""))
      return privateJson({error:"Receipt changed. Refresh and check before retrying."},{status:409});
    throw error;
  }
}
