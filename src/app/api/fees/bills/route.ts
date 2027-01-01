import {feeSessionForWrite,defaultFeeSession} from "@/lib/fee-session";
import {
  billKind,
  billKey,
  previousBalanceSourceSession,
} from "@/lib/fee-setup";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import {
  isValidEffectiveMonth,
  resolveEffectiveFeeRate,
} from "@/lib/fee-setup";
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
  const billingMonth = (searchParams.get("month") || "").trim();
  const classFilter = (searchParams.get("className") || "").trim();

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const bills = sb.bills
      .filter((b) => {
        if (billingMonth && billingMonth !== "ALL" && b.billingMonth !== billingMonth) {
          return false;
        }
        if (classFilter && classFilter !== "ALL" && b.classSnapshot !== classFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth))
      .map((b) => {
        const calc = recomputeBillStatus(b, sb.payments);
        return {
          ...b,
          paidAmount: calc.paidAmount,
          dueAmount: calc.dueAmount,
          status: calc.status,
        };
      });

    return privateJson({ self: access.actor, bills });
  }

  // Production PostgreSQL path
  const sessionYear=searchParams.get("session") || await defaultFeeSession();
  const where: Record<string, unknown> = {sessionYear};
  if (billingMonth && billingMonth !== "ALL") {
    where.billingMonth =
      billingMonth === "PREVIOUS-BALANCE"
        ? { startsWith: "PREVIOUS-BALANCE" }
        : { in: [billingMonth, billKey(billingMonth, sessionYear)] };
  }
  if (classFilter && classFilter !== "ALL") where.classSnapshot = classFilter;

  const [rows, payments] = await Promise.all([
    prisma.feeBill.findMany({
      where,
      orderBy: [{ billingMonth: "desc" }, { studentNameSnapshot: "asc" }],

    }),
    prisma.feePayment.findMany({
      where: { status: "CONFIRMED",sessionYear },
      select: { billId: true, amount: true },
    }),
  ]);

  const paidByBill = new Map<string, number>();
  for (const p of payments) {
    paidByBill.set(p.billId, (paidByBill.get(p.billId) || 0) + p.amount);
  }

  const bills = rows.map((b) => {
    const paidAmount = paidByBill.get(b.id) || 0;
    const concession = b.concessionAmount || 0;
    const netTotal = Math.max(0, b.totalAmount - concession);
    const dueAmount = Math.max(0, netTotal - paidAmount);
    const status: "PAID" | "PARTIAL" | "UNPAID" =
      dueAmount === 0 && (netTotal > 0 || concession > 0)
        ? "PAID"
        : paidAmount > 0
        ? "PARTIAL"
        : "UNPAID";
    return {
      ...b,
      billingMonth: billKind(b.billingMonth),
      sourceSession: previousBalanceSourceSession(b.billingMonth),
      paidAmount,
      dueAmount,
      status,
    };
  });

  return privateJson({ self: access.actor, bills });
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
      { error: "Read-only access. Only Admin or Fee Record staff can generate bills." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const billingMonth =
    typeof body?.billingMonth === "string" ? body.billingMonth.trim() : "";
  const className =
    typeof body?.className === "string" ? body.className.trim() : "ALL";
  const studentId =
    typeof body?.studentId === "string" ? body.studentId.trim() : "";

  if (!isValidEffectiveMonth(billingMonth)) {
    return privateJson(
      { error: "Billing month must be in YYYY-MM format." },
      { status: 400 }
    );
  }

  const year = Number(billingMonth.slice(0,4)) - (Number(billingMonth.slice(5)) < 3 ? 1 : 0);
  const sessionYear = String(year) + "-" + String(year+1).slice(-2);
  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const targets = sb.students.filter((s) => {
      if (s.status !== "Active") return false;
      if (studentId) return s.id === studentId;
      if (className && className !== "ALL") return s.currentClass === className;
      return true;
    });

    let generatedCount = 0;
    let skippedAlreadyBilled = 0;
    let skippedNotSet = 0;

    for (const stu of targets) {
      const exists = sb.bills.some(
        (b) => b.studentId === stu.id && b.billingMonth === billingMonth
      );
      if (exists) {
        skippedAlreadyBilled += 1;
        continue;
      }
      const stuRates = sb.rates.filter((r) => r.studentId === stu.id);
      const effective = resolveEffectiveFeeRate(stuRates, billingMonth);
      if (effective.status !== "SET") {
        skippedNotSet += 1;
        continue;
      }

      sb.bills.push({
        id: `bill_${stu.id}_${billingMonth}`,
        studentId: stu.id,
        billingMonth,
        sessionYear,
        tuitionAmount: effective.tuitionFee ?? 0,
        transportAmount: effective.transportFee,
        totalAmount: effective.totalFee ?? 0,
        status: (effective.totalFee ?? 0) === 0 ? "PAID" : "UNPAID",
        studentNameSnapshot: stu.studentName,
        referenceIdSnapshot: stu.referenceId,
        classSnapshot: stu.currentClass,
        createdBy: access.actor.actorName,
        createdAt: new Date().toISOString(),
      });
      generatedCount += 1;
    }

    writeSandbox(sb);
    return privateJson({
      billingMonth,
      generatedCount,
      skippedAlreadyBilled,
      skippedNotSet,
    });
  }

  // Production PostgreSQL path
  if(!await feeSessionForWrite(sessionYear))
    return privateJson({error:"Choose an available fee session."},{status:409});
  const stuWhere: Record<string, unknown> = { status: "Active" };
  if (studentId) stuWhere.id = studentId;
  else if (className && className !== "ALL") stuWhere.currentClass = className;

  const [targets, existingBills, allRates] = await Promise.all([
    prisma.student.findMany({
      where: stuWhere,
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
        academicYear: true,
      },
    }),
    prisma.feeBill.findMany({
      where: { billingMonth },
      select: { studentId: true },
    }),
    prisma.studentFeeRate.findMany({
      orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const billedSet = new Set(existingBills.map((b) => b.studentId));
  let generatedCount = 0;
  let skippedAlreadyBilled = 0;
  let skippedNotSet = 0;

  for (const stu of targets) {
    if (billedSet.has(stu.id)) {
      skippedAlreadyBilled += 1;
      continue;
    }
    const stuRates = allRates.filter((r) => r.studentId === stu.id);
    const effective = resolveEffectiveFeeRate(stuRates, billingMonth);
    if (effective.status !== "SET") {
      skippedNotSet += 1;
      continue;
    }

    await prisma.feeBill.create({
      data: {
        studentId: stu.id,
        billingMonth,
        sessionYear,
        tuitionAmount: effective.tuitionFee ?? 0,
        transportAmount: effective.transportFee,
        totalAmount: effective.totalFee ?? 0,
        status: (effective.totalFee ?? 0) === 0 ? "PAID" : "UNPAID",
        studentNameSnapshot: stu.studentName,
        referenceIdSnapshot: stu.referenceId,
        classSnapshot: stu.currentClass,
        createdBy: access.actor.actorName,
      },
    });
    generatedCount += 1;
  }

  return privateJson({
    billingMonth,
    generatedCount,
    skippedAlreadyBilled,
    skippedNotSet,
  });
}
