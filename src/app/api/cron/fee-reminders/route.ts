import {getCurrentIstMonth,firstFullSession} from "@/lib/constants";
import {billKind} from "@/lib/fee-setup";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { createNotificationAndDispatchPush, portalNotificationData, pushStoredNotification, type CreateAndPushAlertInput } from "@/lib/web-push";

export const dynamic = "force-dynamic";

async function dispatchPendingFeeReminders(options?: {
  studentIds?: string[];
  sessionYear?: string;
  scheduled?: boolean;
  senderName?: string;
}) {
  const currentYm=getCurrentIstMonth();
  const {currentSession:sessionYear,feeCardOpen}=await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true,feeCardOpen:true}});
  if (options?.sessionYear && options.sessionYear !== sessionYear) return { stale: true, sentCount: 0 };
  if(!feeCardOpen || sessionYear<firstFullSession) return {sentCount:0, pendingCount:0};

  const [students, bills, payments] = await Promise.all([
    prisma.student.findMany({
      where: {
        status: "Active", portalAccessRevoked: false,
        ...(options?.studentIds ? { id: { in: options.studentIds } } : {}),
      },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
      },
    }),
    prisma.feeBill.findMany({
      where: {
        sessionYear,
        ...(options?.studentIds ? { studentId: { in: options.studentIds } } : {}),
      },
      select: {
        id: true,
        studentId: true,
        billingMonth: true,
        totalAmount: true,
        concessionAmount: true,
      },
    }),
    prisma.feePayment.findMany({
      where: {
        status: "CONFIRMED",
        sessionYear,
        ...(options?.studentIds ? { studentId: { in: options.studentIds } } : {}),
      },
      select: { billId: true, studentId: true, billingMonth: true, amount: true },
    }),
  ]);

  const paidByBill = new Map<string, number>();
  for (const p of payments) {
    paidByBill.set(p.billId, (paidByBill.get(p.billId) || 0) + p.amount);
  }

  const dueByStudent = new Map<string, { dueAmount: number; dueMonths: number }>();
  for (const b of bills) {
    if (
      billKind(b.billingMonth) !== "PREVIOUS-BALANCE" &&
      billKind(b.billingMonth) !== "ADMISSION-FEE" &&
      b.billingMonth > currentYm
    ) {
      continue;
    }
    const net = Math.max(0, b.totalAmount - (b.concessionAmount || 0));
    const paid = paidByBill.get(b.id) || 0;
    const due = Math.max(0, net - paid);
    if (due > 0) {
      const prev = dueByStudent.get(b.studentId) || { dueAmount: 0, dueMonths: 0 };
      dueByStudent.set(b.studentId, {
        dueAmount: prev.dueAmount + due,
        dueMonths: prev.dueMonths + 1,
      });
    }
  }

  let sentCount = 0;
  for (const stu of students) {
    const info = dueByStudent.get(stu.id);
    if (!info || info.dueAmount <= 0) continue;

    const input: CreateAndPushAlertInput = {
      targetType: "STUDENT",
      targetValue: stu.referenceId,
      title: `Polite Fee Reminder — ₹${info.dueAmount.toLocaleString("en-IN")}`,
      message: `Respected Parent, this is a polite reminder that ₹${info.dueAmount.toLocaleString("en-IN")} (${info.dueMonths} pending bill/month) is currently due for ${stu.studentName} (${stu.currentClass}). We kindly request you to visit the EMPHSS Fee Office at your convenience to clear the pending dues. If already paid, kindly ignore this message. Thank you sincerely for your continued cooperation.`,
      category: "FEE_REMINDER",
      senderName: options?.senderName || "EMPHSS Fee Office",
      linkUrl: "/student",
    };
    if (options?.scheduled) {
      // Overlapping cron retries share one portal alert per pupil and month.
      const id = "fee-auto-" + sessionYear + "-" + currentYm + "-" + stu.id;
      const [created] = await prisma.portalNotification.createManyAndReturn({
        data: [{ ...portalNotificationData(input), id }], skipDuplicates: true,
      });
      if (!created) continue;
      await pushStoredNotification(created);
    } else {
      await createNotificationAndDispatchPush(input);
    }
    sentCount += 1;
  }

  return { sentCount };
}

/**
 * Vercel Cron: runs on the 25th of every month at 09:00 UTC (14:30 IST)
 * to automatically remind parents with pending school fees.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await dispatchPendingFeeReminders({
    scheduled: true,
    senderName: "EMPHSS Fee Office (Auto Reminder)",
  });
  return Response.json({ ok: true, ...result });
}

/**
 * Manual trigger by Aaqib Sir or Admin from the Fee Desk (single student or all pending).
 */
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
      { error: "Only Admin or Fee Section (Mr. Aaqib Sir) can send fee reminders." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const ids: unknown = body?.studentIds;
  if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== "string" || !id.trim()) ||
      typeof body?.sessionYear !== "string" || !body.sessionYear) {
    return privateJson({ error: "Refresh the fee report and select the recipients again." }, { status: 400 });
  }
  const result = await dispatchPendingFeeReminders({
    studentIds: [...new Set(ids.map(id => id.trim()))],
    sessionYear: body.sessionYear,
    senderName: access.actor.actorName,
  });
  if (result.stale) return privateJson({ error: "Select the active fee session." }, { status: 409 });
  return privateJson({ ok: true, ...result });
}
