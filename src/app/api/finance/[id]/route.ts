import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";

export const dynamic = "force-dynamic";

async function verifyCanManageFinance() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return {
      ok: false as const,
      status: 401,
      error: "Session expired or staff account inactive. Please sign in again.",
    };
  }

  if (!authz.isAdmin) {
    const normalized = (authz.teacher?.roleSummary || "").trim().toLowerCase();
    const isAccountant =
      normalized.includes("accountant") || normalized.includes("fee section");
    if (!isAccountant) {
      return {
        ok: false as const,
        status: 403,
        error: "Only Fee Section Accountant or Admin can modify entries.",
      };
    }
  }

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
  const body = await request.json();

  const amount = Number(body.amount);
  const category = String(body.category || "").trim();
  const paymentMode = String(body.paymentMode || "Offline (Cash)").trim();
  const entryDate = String(body.entryDate || "").trim();
  const billingMonth = String(body.billingMonth || entryDate.slice(0, 7)).trim();
  const sessionYear = String(body.sessionYear || "2026-27").trim();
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
  await prisma.financeEntry.delete({ where: { id } });
  return privateJson({ success: true });
}
