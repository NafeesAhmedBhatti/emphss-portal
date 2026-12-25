import {invalidateAdminOverview} from "@/lib/admin-cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  recomputeBillStatus,
  writeSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
      { error: "Read-only access. Only Admin or Fee Record staff can reverse payments." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (reason.length < 3) {
    return privateJson(
      { error: "A clear reversal reason (at least 3 characters) is required." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const payment = sb.payments.find((p) => p.id === id);
    if (!payment) {
      return privateJson({ error: "Payment record not found." }, { status: 404 });
    }
    if (payment.status === "REVERSED") {
      return privateJson(
        { error: "Payment is already reversed." },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    payment.status = "REVERSED";
    payment.reversalReason = reason.slice(0, 300);
    payment.reversedBy = access.actor.actorName;
    payment.reversedAt = now;

    const bill = sb.bills.find((b) => b.id === payment.billId);
    const after = bill ? recomputeBillStatus(bill, sb.payments) : null;
    if (bill && after) {
      bill.status = after.status;
    }

    // Post immutable reversing adjustment in Budget (never delete!)
    sb.budgetEntries.push({
      id: `rev_${payment.id}`,
      entryType: "INCOME",
      source: "FEE_REVERSAL",
      feePaymentId: `rev:${payment.id}`,
      category: "Fee Payment Reversal",
      amount: -payment.amount,
      paymentMode: payment.paymentMode,
      entryDate: now.slice(0, 10),
      billingMonth: now.slice(0, 7),
      sessionYear: payment.sessionYear,
      studentRefId: bill?.referenceIdSnapshot || null,
      studentName: bill?.studentNameSnapshot || null,
      studentClass: bill?.classSnapshot || null,
      description: `Reversal of ${payment.receiptNo}: ${payment.reversalReason}`,
      recordedBy: access.actor.actorName,
      createdAt: now,
    });

    writeSandbox(sb);
    return privateJson({
      payment,
      bill: bill && after ? { ...bill, ...after } : bill,
    });
  }

  // Production PostgreSQL path
  const actor=access.actor;
  try {
    const response=await prisma.$transaction(async tx=>{
      const existing = await tx.feePayment.findUnique({ where: { id } });
      if (!existing) {
        return privateJson({ error: "Payment record not found." }, { status: 404 });
      }
      if (existing.status === "REVERSED") {
        return privateJson(
          { error: "Payment is already reversed." },
          { status: 409 }
        );
      }

      const nowDate = new Date();
      const cleanReason = reason.slice(0, 300);
      const updatedPayment = await tx.feePayment.update({
        where: { id },
        data: {
          status: "REVERSED",
          reversalReason: cleanReason,
          reversedBy: actor.actorName,
          reversedAt: nowDate,
        },
      });

      let bill = await tx.feeBill.findUnique({
        where: { id: existing.billId },
      });

      await tx.financeEntry.create({
        data: {
          entryType: "INCOME",
          category: "Fee Payment Reversal",
          billingMonth: nowDate.toISOString().slice(0, 7),
          amount: -existing.amount,
          entryDate: nowDate.toISOString().slice(0, 10),
          paymentMode: existing.paymentMode,
          description: `Reversal of ${existing.receiptNo}: ${cleanReason}`,
          recordedBy: actor.actorName,
          source: "FEE_REGISTER",
          feePaymentId: `rev:${existing.id}`,
          studentId: existing.studentId.startsWith("manual_") ? null : existing.studentId,
          studentName: bill?.studentNameSnapshot || null,
          studentClass: bill?.classSnapshot || null,
          sessionYear: existing.sessionYear,
        },
      });

      if (bill) {
        const remainingPaid =
          (
            await tx.feePayment.aggregate({
              where: { billId: bill.id, status: "CONFIRMED" },
              _sum: { amount: true },
            })
          )._sum.amount || 0;
        const netTotal = Math.max(0, bill.totalAmount - (bill.concessionAmount || 0));
        const newStatus =
          remainingPaid >= netTotal && (netTotal > 0 || (bill.concessionAmount || 0) > 0)
            ? "PAID"
            : remainingPaid > 0
              ? "PARTIAL"
              : "UNPAID";
        bill = await tx.feeBill.update({
          where: { id: bill.id },
          data: { status: newStatus },
        });
      }

      return privateJson({
        payment: {
          ...updatedPayment,
          reversedAt: updatedPayment.reversedAt?.toISOString() || null,
          createdAt: updatedPayment.createdAt.toISOString(),
        },
        bill,
      });
    },{isolationLevel:"Serializable"});
    if(response.ok)invalidateAdminOverview();
    return response;
  } catch(error) {
    if(["P2034","P2002","P2025"].includes((error as {code?:string}).code||""))
      return privateJson({error:"Receipt changed. Refresh and check before retrying."},{status:409});
    throw error;
  }
}
