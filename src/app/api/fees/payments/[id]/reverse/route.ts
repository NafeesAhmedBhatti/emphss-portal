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

  return privateJson({ error: "Local sandbox mode required." }, { status: 400 });
}
