import { invalidateAdminOverview } from "@/lib/admin-cache";
import {validSession} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";

export const dynamic = "force-dynamic";

async function verifyCanManageFinance() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }

  const access = await getFeeRegisterAccess(session);
  if (!access.ok) return access;
  if (!access.actor.canWrite) return { ok: false as const, status: 403, error: "Read-only access." };
  return { ok: true as const };
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = await verifyCanManageFinance();
  if (!auth.ok) {
    return privateJson({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const existing=await prisma.financeEntry.findUnique({where:{id},select:{source:true,feePaymentId:true}});
  if(!existing)return privateJson({error:"Entry not found."},{status:404});
  if(existing.source==="FEE_REGISTER"||existing.feePaymentId)
    return privateJson({error:"Use the fee register to reverse this receipt."},{status:409});
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return privateJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const amount = Number(body.amount);
  const category = String(body.category || "").trim();
  const paymentMode = String(body.paymentMode || "Offline (Cash)").trim();
  const entryDate = String(body.entryDate || "").trim();
  const billingMonth = String(body.billingMonth || entryDate.slice(0, 7)).trim();
  const sessionYear = body.sessionYear===undefined ? undefined : String(body.sessionYear).trim();
  if(sessionYear!==undefined&&!validSession(sessionYear))return privateJson({error:"Invalid session."},{status:400});
  const description = String(body.description || "").trim().slice(0, 500);

  if (!category) {
    return privateJson({ error: "Category is required." }, { status: 400 });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return privateJson(
      { error: "Amount must be greater than 0." },
      { status: 400 }
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
    return privateJson({ error: "Valid date is required." }, { status: 400 });
  }

  const updated = await prisma.financeEntry.update({
    where: { id },
    data: {
      category,
      amount: Math.round(amount * 100) / 100,
      paymentMode,
      entryDate,
      billingMonth: /^\d{4}-\d{2}$/.test(billingMonth)
        ? billingMonth
        : entryDate.slice(0, 7),
      sessionYear,
      description,
      ...(typeof body.studentName === "string" && body.studentName.trim()
        ? { studentName: body.studentName.trim() }
        : {}),
    },
  });

  invalidateAdminOverview();
  return privateJson({ entry: updated });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = await verifyCanManageFinance();
  if (!auth.ok) {
    return privateJson({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const existing=await prisma.financeEntry.findUnique({where:{id},select:{source:true,feePaymentId:true}});
  if(!existing)return privateJson({error:"Entry not found."},{status:404});
  if(existing.source==="FEE_REGISTER"||existing.feePaymentId)
    return privateJson({error:"Use the fee register to reverse this receipt."},{status:409});
  await prisma.financeEntry.delete({ where: { id } });
  invalidateAdminOverview();
  return privateJson({ success: true });
}
