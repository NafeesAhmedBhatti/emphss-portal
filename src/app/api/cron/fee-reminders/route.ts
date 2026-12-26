import {getCurrentIstMonth,firstFullSession} from "@/lib/constants";
import {billKind} from "@/lib/fee-setup";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { createNotificationAndDispatchPush } from "@/lib/web-push";

export const dynamic = "force-dynamic";

async function dispatchPendingFeeReminders(options?: {
  studentId?: string;
  senderName?: string;
}) {
  const currentYm=getCurrentIstMonth();
  const {currentSession:sessionYear,feeCardOpen}=await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true,feeCardOpen:true}});
  if(!feeCardOpen || sessionYear<firstFullSession) return {sentCount:0, pendingCount:0};

  const [students, bills, payments] = await Promise.all([
    prisma.student.findMany({
      where: {
        status: "Active",
        ...(options?.studentId ? { id: options.studentId } : {}),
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
        ...(options?.studentId ? { studentId: options.studentId } : {}),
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
        ...(options?.studentId ? { studentId: options.studentId } : {}),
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

    await createNotificationAndDispatchPush({
      targetType: "STUDENT",
      targetValue: stu.referenceId,
      title: `Polite Fee Reminder — ₹${info.dueAmount.toLocaleString("en-IN")}`,
      message: `Respected Parent, this is a polite reminder that ₹${info.dueAmount.toLocaleString("en-IN")} (${info.dueMonths} pending bill/month) is currently due for ${stu.studentName} (${stu.currentClass}). We kindly request you to visit the EMPHSS Fee Office at your convenience to clear the pending dues. If already paid, kindly ignore this message. Thank you sincerely for your continued cooperation.`,
      category: "FEE_REMINDER",
      senderName: options?.senderName || "EMPHSS Fee Office",
      linkUrl: "/student",
    });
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

  const body = await request.json().catch(() => ({}));
  const studentId =
    typeof body?.studentId === "string" && body.studentId.trim()
      ? body.studentId.trim()
      : undefined;

  const result = await dispatchPendingFeeReminders({
    studentId,
    senderName: access.actor.actorName,
  });

  return privateJson({ ok: true, ...result });
}
