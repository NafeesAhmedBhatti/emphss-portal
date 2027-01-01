import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { defaultFeeSession, feeSessionForWrite } from "@/lib/fee-session";
import {
  billKind,
  buildLinkedBudgetPaymentKeys,
  buildPreviousBalanceBreakdown,
  isValidPastBalanceSession,
  parseNonNegativeRupees,
  previousBalanceBillKey,
} from "@/lib/fee-setup";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  writeSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

function cleanName(raw: unknown): string {
  return typeof raw === "string"
    ? raw.trim().replace(/\s+/g, " ").toUpperCase().slice(0, 90)
    : "";
}

export interface UnregisteredStudentRecord {
  studentId: string;
  studentName: string;
  fatherName: string;
  openingTotal: number;
  paidTotal: number;
  concessionTotal: number;
  remainingTotal: number;
  breakdown: ReturnType<typeof buildPreviousBalanceBreakdown>["items"];
  createdAt: string;
}

function groupManualRecords(
  sessionYear: string,
  bills: ReadonlyArray<{
    id: string;
    studentId: string;
    billingMonth: string;
    totalAmount: number;
    concessionAmount?: number | null;
    studentNameSnapshot: string;
    fatherNameSnapshot?: string | null;
    createdAt: Date | string;
  }>,
  payments: ReadonlyArray<{
    billId: string;
    studentId: string;
    amount: number;
    status: string;
  }>
): UnregisteredStudentRecord[] {
  const billsByStu = new Map<string, Array<(typeof bills)[number]>>();
  for (const b of bills) {
    const list = billsByStu.get(b.studentId) || [];
    list.push(b);
    billsByStu.set(b.studentId, list);
  }
  const paysByStu = new Map<string, Array<(typeof payments)[number]>>();
  for (const p of payments) {
    const list = paysByStu.get(p.studentId) || [];
    list.push(p);
    paysByStu.set(p.studentId, list);
  }

  const records: UnregisteredStudentRecord[] = [];
  for (const [stuId, stuBills] of billsByStu.entries()) {
    const summary = buildPreviousBalanceBreakdown(
      sessionYear,
      stuBills,
      paysByStu.get(stuId) || []
    );
    const newest = [...stuBills].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    )[0];
    const createdAtIso =
      newest.createdAt instanceof Date
        ? newest.createdAt.toISOString()
        : String(newest.createdAt);
    records.push({
      studentId: stuId,
      studentName: newest.studentNameSnapshot || "Unregistered Student",
      fatherName: newest.fatherNameSnapshot || "",
      openingTotal: summary.openingTotal,
      paidTotal: summary.paidTotal,
      concessionTotal: summary.concessionTotal,
      remainingTotal: summary.remainingTotal,
      breakdown: summary.items,
      createdAt: createdAtIso,
    });
  }

  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function GET(request: Request) {
  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const requestedSession = (searchParams.get("session") || "").trim();

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const sessionYear = requestedSession || "2026-27";
    const manualBills = sb.bills.filter(
      (b) =>
        b.sessionYear === sessionYear &&
        b.studentId.startsWith("manual_") &&
        billKind(b.billingMonth) === "PREVIOUS-BALANCE"
    );
    const manualIds = new Set(manualBills.map((b) => b.studentId));
    const manualPayments = sb.payments.filter(
      (p) => p.sessionYear === sessionYear && manualIds.has(p.studentId)
    );
    const records = groupManualRecords(sessionYear, manualBills, manualPayments);
    return privateJson({
      self: access.actor,
      sessionYear,
      records,
    });
  }

  const sessionYear = requestedSession || (await defaultFeeSession());
  const [manualBills, manualPayments] = await Promise.all([
    prisma.feeBill.findMany({
      where: {
        sessionYear,
        studentId: { startsWith: "manual_" },
        billingMonth: { startsWith: "PREVIOUS-BALANCE" },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        studentId: true,
        billingMonth: true,
        totalAmount: true,
        concessionAmount: true,
        studentNameSnapshot: true,
        fatherNameSnapshot: true,
        createdAt: true,
      },
    }),
    prisma.feePayment.findMany({
      where: {
        sessionYear,
        studentId: { startsWith: "manual_" },
        billingMonth: "PREVIOUS-BALANCE",
      },
      select: {
        billId: true,
        studentId: true,
        amount: true,
        status: true,
      },
    }),
  ]);

  const records = groupManualRecords(sessionYear, manualBills, manualPayments);
  return privateJson({
    self: access.actor,
    sessionYear,
    records,
  });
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
      {
        error:
          "Read-only access. Only Admin or Fee Record staff can add unregistered student balances.",
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const existingStudentId =
    typeof body?.studentId === "string" ? body.studentId.trim() : "";
  const studentName = cleanName(body?.studentName);
  const fatherName = cleanName(body?.fatherName);
  const requestedSession =
    typeof body?.sessionYear === "string" ? body.sessionYear.trim() : "";
  const sourceSession =
    typeof body?.sourceSession === "string" ? body.sourceSession.trim() : "";
  const amount = parseNonNegativeRupees(body?.amount);

  if (existingStudentId && !existingStudentId.startsWith("manual_")) {
    return privateJson(
      { error: "Invalid unregistered student identifier." },
      { status: 400 }
    );
  }
  if (!existingStudentId) {
    if (studentName.length < 2) {
      return privateJson(
        { error: "Please enter Student Name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (fatherName.length < 2) {
      return privateJson(
        { error: "Please enter Parentage / Father's Name (at least 2 characters)." },
        { status: 400 }
      );
    }
  }
  if (amount === null) {
    return privateJson(
      { error: "Enter a valid amount in whole rupees." },
      { status: 400 }
    );
  }
  if (!existingStudentId && amount <= 0) {
    return privateJson(
      { error: "Enter an opening balance greater than ₹0." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const sessionYear = requestedSession || "2026-27";
    if (!sourceSession || !isValidPastBalanceSession(sessionYear, sourceSession)) {
      return privateJson(
        { error: "Select one of the 3 past sessions." },
        { status: 400 }
      );
    }
    const targetKey = previousBalanceBillKey(sessionYear, sourceSession);
    let targetStuId = existingStudentId;
    let finalName = studentName;
    let finalFather = fatherName;

    if (!targetStuId) {
      const samePerson = sb.bills.find(
        (b) =>
          b.sessionYear === sessionYear &&
          b.studentId.startsWith("manual_") &&
          b.studentNameSnapshot.toUpperCase() === studentName
      );
      targetStuId = samePerson
        ? samePerson.studentId
        : `manual_${crypto.randomUUID().slice(0, 12)}`;
    } else {
      const prior = sb.bills.find((b) => b.studentId === targetStuId);
      if (prior) {
        finalName = finalName || prior.studentNameSnapshot;
      }
    }

    const existingBill = sb.bills.find(
      (b) =>
        b.studentId === targetStuId &&
        b.sessionYear === sessionYear &&
        b.billingMonth === targetKey
    );

    if (amount === 0 && existingBill) {
      const removedPayIds = sb.payments
        .filter((p) => p.billId === existingBill.id)
        .map((p) => p.id);
      const budgetKeys = new Set(buildLinkedBudgetPaymentKeys(removedPayIds));
      sb.bills = sb.bills.filter((b) => b.id !== existingBill.id);
      sb.payments = sb.payments.filter((p) => p.billId !== existingBill.id);
      sb.budgetEntries = sb.budgetEntries.filter(
        (e) => !(e.feePaymentId && budgetKeys.has(e.feePaymentId))
      );
      writeSandbox(sb);
      return privateJson({ ok: true, action: "cleared", studentId: targetStuId });
    }

    if (existingBill) {
      existingBill.tuitionAmount = amount;
      existingBill.totalAmount = amount;
      writeSandbox(sb);
      return privateJson({ ok: true, action: "updated", studentId: targetStuId });
    }

    sb.bills.push({
      id: `bill_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentId: targetStuId,
      billingMonth: targetKey,
      sessionYear,
      tuitionAmount: amount,
      transportAmount: null,
      totalAmount: amount,
      status: "UNPAID",
      studentNameSnapshot: finalName,
      referenceIdSnapshot: "UNREGISTERED",
      classSnapshot: "Unregistered",
      createdBy: access.actor.actorName,
      createdAt: new Date().toISOString(),
    });
    writeSandbox(sb);
    return privateJson(
      { ok: true, action: "created", studentId: targetStuId, fatherName: finalFather },
      { status: 201 }
    );
  }

  const sessionYear = await feeSessionForWrite(requestedSession || undefined);
  if (!sessionYear) {
    return privateJson({ error: "Select a valid fee session." }, { status: 400 });
  }
  if (!sourceSession || !isValidPastBalanceSession(sessionYear, sourceSession)) {
    return privateJson(
      { error: "Select one of the 3 past sessions for Previous Balance." },
      { status: 400 }
    );
  }

  const targetKey = previousBalanceBillKey(sessionYear, sourceSession);

  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        let targetStuId = existingStudentId;
        let finalName = studentName;
        let finalFather = fatherName;

        if (targetStuId) {
          const existingForStu = await tx.feeBill.findFirst({
            where: {
              studentId: targetStuId,
              sessionYear,
              billingMonth: { startsWith: "PREVIOUS-BALANCE" },
            },
            select: {
              studentNameSnapshot: true,
              fatherNameSnapshot: true,
            },
          });
          if (!existingForStu) {
            return {
              status: 404 as const,
              error: "Unregistered student record not found.",
            };
          }
          finalName = finalName || existingForStu.studentNameSnapshot;
          finalFather = finalFather || existingForStu.fatherNameSnapshot;
        } else {
          // If same unregistered student (same Name + Parentage) already exists in this session,
          // merge this past session onto the SAME manual student card so there are zero duplicates!
          const existingManuals = await tx.feeBill.findMany({
            where: {
              sessionYear,
              studentId: { startsWith: "manual_" },
              billingMonth: { startsWith: "PREVIOUS-BALANCE" },
            },
            select: {
              studentId: true,
              studentNameSnapshot: true,
              fatherNameSnapshot: true,
            },
          });
          const match = existingManuals.find(
            (row) =>
              row.studentNameSnapshot.trim().toUpperCase() === studentName &&
              row.fatherNameSnapshot.trim().toUpperCase() === fatherName
          );
          targetStuId = match
            ? match.studentId
            : `manual_${crypto.randomUUID().slice(0, 12)}`;
        }

        const existingBill = await tx.feeBill.findFirst({
          where: {
            studentId: targetStuId,
            sessionYear,
            billingMonth: targetKey,
          },
        });

        if (amount === 0) {
          if (existingBill) {
            const pays = await tx.feePayment.findMany({
              where: { billId: existingBill.id },
              select: { id: true },
            });
            const payIds = pays.map((p) => p.id);
            const budgetKeys = buildLinkedBudgetPaymentKeys(payIds);
            if (budgetKeys.length > 0) {
              await tx.financeEntry.deleteMany({
                where: { feePaymentId: { in: budgetKeys } },
              });
            }
            if (payIds.length > 0) {
              await tx.feePayment.deleteMany({
                where: { id: { in: payIds } },
              });
            }
            await tx.feeBill.delete({ where: { id: existingBill.id } });
          }
          return {
            status: 200 as const,
            action: "cleared" as const,
            studentId: targetStuId,
          };
        }

        if (existingBill) {
          const confirmedPaid =
            (
              await tx.feePayment.aggregate({
                where: { billId: existingBill.id, status: "CONFIRMED" },
                _sum: { amount: true },
              })
            )._sum.amount || 0;
          const concession = existingBill.concessionAmount || 0;
          const settled = confirmedPaid + concession;
          if (amount < settled) {
            return {
              status: 409 as const,
              error: `₹${settled.toLocaleString("en-IN")} is already paid/waived for this session. Enter ₹${settled} or higher, or click Clear ₹0.`,
            };
          }
          const net = Math.max(0, amount - concession);
          const nextStatus =
            confirmedPaid >= net && (net > 0 || concession > 0)
              ? "PAID"
              : confirmedPaid > 0
                ? "PARTIAL"
                : "UNPAID";
          await tx.feeBill.update({
            where: { id: existingBill.id },
            data: {
              tuitionAmount: amount,
              totalAmount: amount,
              status: nextStatus,
              studentNameSnapshot: finalName,
              fatherNameSnapshot: finalFather,
            },
          });
          return {
            status: 200 as const,
            action: "updated" as const,
            studentId: targetStuId,
          };
        }

        await tx.feeBill.create({
          data: {
            studentId: targetStuId,
            sessionYear,
            billingMonth: targetKey,
            tuitionAmount: amount,
            totalAmount: amount,
            status: "UNPAID",
            studentNameSnapshot: finalName,
            fatherNameSnapshot: finalFather,
            referenceIdSnapshot: "UNREGISTERED",
            classSnapshot: "Unregistered",
            createdBy: access.actor.actorName,
          },
        });

        return {
          status: 201 as const,
          action: "created" as const,
          studentId: targetStuId,
        };
      },
      { isolationLevel: "Serializable" }
    );

    if ("error" in outcome) {
      return privateJson({ error: outcome.error }, { status: outcome.status });
    }

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/fees/setup");

    return privateJson(
      {
        ok: true,
        sessionYear,
        sourceSession,
        action: outcome.action,
        studentId: outcome.studentId,
      },
      { status: outcome.status }
    );
  } catch (error) {
    if (
      ["P2034", "P2002", "P2025"].includes(
        (error as { code?: string })?.code || ""
      )
    ) {
      return privateJson(
        { error: "Record changed while saving. Please refresh and try again." },
        { status: 409 }
      );
    }
    throw error;
  }
}

export async function DELETE(request: Request) {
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
      {
        error:
          "Read-only access. Only Admin or Fee Record staff can delete unregistered student balances.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const studentId = String(searchParams.get("studentId") || "").trim();
  const requestedSession = String(searchParams.get("session") || "").trim();
  const sourceSession = String(searchParams.get("sourceSession") || "").trim();

  if (!studentId || !studentId.startsWith("manual_")) {
    return privateJson(
      { error: "Valid unregistered studentId is required." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const sessionYear = requestedSession || "2026-27";
    const targetKey = sourceSession
      ? previousBalanceBillKey(sessionYear, sourceSession)
      : "";
    const matchedBills = sb.bills.filter(
      (b) =>
        b.studentId === studentId &&
        b.sessionYear === sessionYear &&
        (targetKey
          ? b.billingMonth === targetKey
          : billKind(b.billingMonth) === "PREVIOUS-BALANCE")
    );
    const billIds = new Set(matchedBills.map((b) => b.id));
    const removedPayIds = sb.payments
      .filter((p) => billIds.has(p.billId))
      .map((p) => p.id);
    const budgetKeys = new Set(buildLinkedBudgetPaymentKeys(removedPayIds));
    sb.bills = sb.bills.filter((b) => !billIds.has(b.id));
    sb.payments = sb.payments.filter((p) => !billIds.has(p.billId));
    sb.budgetEntries = sb.budgetEntries.filter(
      (e) => !(e.feePaymentId && budgetKeys.has(e.feePaymentId))
    );
    writeSandbox(sb);
    return privateJson({
      ok: true,
      deletedBills: matchedBills.length,
      deletedPayments: removedPayIds.length,
    });
  }

  const sessionYear = await feeSessionForWrite(requestedSession || undefined);
  if (!sessionYear) {
    return privateJson({ error: "Select a valid fee session." }, { status: 400 });
  }
  if (sourceSession && !isValidPastBalanceSession(sessionYear, sourceSession)) {
    return privateJson(
      { error: "Invalid past session specified." },
      { status: 400 }
    );
  }

  const targetKey = sourceSession
    ? previousBalanceBillKey(sessionYear, sourceSession)
    : "";

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const bills = await tx.feeBill.findMany({
          where: {
            studentId,
            sessionYear,
            billingMonth: targetKey
              ? targetKey
              : { startsWith: "PREVIOUS-BALANCE" },
          },
          select: { id: true },
        });
        const billIds = bills.map((b) => b.id);
        const payments =
          billIds.length > 0
            ? await tx.feePayment.findMany({
                where: { billId: { in: billIds } },
                select: { id: true },
              })
            : [];
        const paymentIds = payments.map((p) => p.id);
        const budgetKeys = buildLinkedBudgetPaymentKeys(paymentIds);

        const deletedBudget =
          budgetKeys.length > 0
            ? await tx.financeEntry.deleteMany({
                where: { feePaymentId: { in: budgetKeys } },
              })
            : { count: 0 };
        const deletedPayments =
          paymentIds.length > 0
            ? await tx.feePayment.deleteMany({
                where: { id: { in: paymentIds } },
              })
            : { count: 0 };
        const deletedBills =
          billIds.length > 0
            ? await tx.feeBill.deleteMany({
                where: { id: { in: billIds } },
              })
            : { count: 0 };

        return {
          deletedBills: deletedBills.count,
          deletedPayments: deletedPayments.count,
          deletedBudgetEntries: deletedBudget.count,
        };
      },
      { isolationLevel: "Serializable" }
    );

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/fees/setup");

    return privateJson({
      ok: true,
      sessionYear,
      ...result,
    });
  } catch (error) {
    if (
      ["P2034", "P2002", "P2025"].includes(
        (error as { code?: string })?.code || ""
      )
    ) {
      return privateJson(
        { error: "Record changed while deleting. Refresh and retry." },
        { status: 409 }
      );
    }
    throw error;
  }
}
