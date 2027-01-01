import { revalidatePath } from "next/cache";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import {
  billKey,
  billKind,
  buildLinkedBudgetPaymentKeys,
  buildPreviousBalanceBreakdown,
  isValidPastBalanceSession,
  previousBalanceBillKey,
} from "@/lib/fee-setup";
import { getSessionMonths, sessionOfMonth } from "@/lib/constants";
import { defaultFeeSession, feeSessionForWrite } from "@/lib/fee-session";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import {
  computeMonthlyTotal,
  isValidEffectiveMonth,
  parseNonNegativeRupees,
  resolveEffectiveFeeRate,
} from "@/lib/fee-setup";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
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
  const classFilter = (searchParams.get("className") || "").trim();
  const requestedMonth = (searchParams.get("month") || "").trim();
  const targetMonth = isValidEffectiveMonth(requestedMonth)
    ? requestedMonth
    : isLocalFeeSandboxEnabled()? "2026-12" : (await defaultFeeSession()).slice(0,4)+"-03";

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const feeYear = sessionOfMonth(targetMonth);
    const sessionMonthSet = new Set(getSessionMonths(feeYear).map((m) => m.ym));
    const students = sb.students.filter((s) => {
      if (s.status !== "Active") return false;
      if (classFilter && classFilter !== "ALL" && s.currentClass !== classFilter) {
        return false;
      }
      return true;
    });
    return privateJson({
      self: access.actor,
      targetMonth,
      students: students.map((s) => {
        const history = sb.rates
          .filter((r) => r.studentId === s.id)
          .sort((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth));
        const sessionRateCount = history.filter((r) =>
          sessionMonthSet.has(r.effectiveMonth)
        ).length;
        const stuBills = sb.bills.filter(
          (b) => b.studentId === s.id && b.sessionYear === feeYear
        );
        const stuPayments = sb.payments.filter(
          (p) => p.studentId === s.id && p.sessionYear === feeYear
        );
        const prevSummary = buildPreviousBalanceBreakdown(
          feeYear,
          stuBills,
          stuPayments
        );
        const sessionBillCount = stuBills.length;
        const sessionPaymentCount = stuPayments.length;
        return {
          ...s,
          openingPreviousBalance: prevSummary.openingTotal,
          previousBalance: prevSummary.remainingTotal,
          previousBalanceBreakdown: prevSummary.items,
          sessionRateCount,
          sessionBillCount,
          sessionPaymentCount,
          hasSessionFeeData:
            sessionRateCount > 0 ||
            sessionBillCount > 0 ||
            sessionPaymentCount > 0,
          effectiveRate: resolveEffectiveFeeRate(history, targetMonth),
          history: history.map((h) => ({
            ...h,
            totalFee: computeMonthlyTotal(h.tuitionFee, h.transportFee),
          })),
        };
      }),
    });
  }

  const students = await prisma.student.findMany({
    where: {
      status: "Active",
      ...(classFilter && classFilter !== "ALL"
        ? { currentClass: classFilter }
        : {}),
    },
    orderBy: [
      { currentClass: "asc" },
      { rollNumber: "asc" },
      { studentName: "asc" },
    ],
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      fatherName: true,
      gender: true,
      mobileNumber: true,
      currentClass: true,
      rollNumber: true,
      transportMode: true,
      vehicleRoute: true,
    },
  });

  const studentIds = students.map((s) => s.id);
  const feeYear = sessionOfMonth(targetMonth);
  const sessionMonthSet = new Set(getSessionMonths(feeYear).map((m) => m.ym));
  const [rates, sessionBills, sessionPayments] =
    studentIds.length > 0
      ? await Promise.all([
          prisma.studentFeeRate.findMany({
            where: { studentId: { in: studentIds } },
            orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
          }),
          prisma.feeBill.findMany({
            where: {
              studentId: { in: studentIds },
              sessionYear: feeYear,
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
              studentId: { in: studentIds },
              sessionYear: feeYear,
            },
            select: {
              billId: true,
              studentId: true,
              billingMonth: true,
              amount: true,
              status: true,
            },
          }),
        ])
      : [[], [], []];

  const admAmountByStu = new Map<string, number>();
  const billCountByStu = new Map<string, number>();
  const prevBillsByStu = new Map<string, typeof sessionBills>();
  for (const b of sessionBills) {
    billCountByStu.set(b.studentId, (billCountByStu.get(b.studentId) || 0) + 1);
    const kind = billKind(b.billingMonth);
    if (kind === "PREVIOUS-BALANCE") {
      const list = prevBillsByStu.get(b.studentId) || [];
      list.push(b);
      prevBillsByStu.set(b.studentId, list);
    } else if (kind === "ADMISSION-FEE") {
      admAmountByStu.set(b.studentId, b.totalAmount);
    }
  }

  const paymentCountByStu = new Map<string, number>();
  const prevPaymentsByStu = new Map<string, typeof sessionPayments>();
  for (const p of sessionPayments) {
    paymentCountByStu.set(
      p.studentId,
      (paymentCountByStu.get(p.studentId) || 0) + 1
    );
    if (p.billingMonth === "PREVIOUS-BALANCE") {
      const list = prevPaymentsByStu.get(p.studentId) || [];
      list.push(p);
      prevPaymentsByStu.set(p.studentId, list);
    }
  }

  const ratesByStudent = new Map<string, typeof rates>();
  for (const r of rates) {
    const list = ratesByStudent.get(r.studentId) || [];
    list.push(r);
    ratesByStudent.set(r.studentId, list);
  }

  const classes = Array.from(
    new Set(students.map((s) => s.currentClass).filter(Boolean))
  );

  return privateJson({
    self: access.actor,
    targetMonth,
    classes,
    students: students.map((s) => {
      const history = ratesByStudent.get(s.id) || [];
      const prevSummary = buildPreviousBalanceBreakdown(
        feeYear,
        prevBillsByStu.get(s.id) || [],
        prevPaymentsByStu.get(s.id) || []
      );
      const sessionRateCount = history.filter((h) =>
        sessionMonthSet.has(h.effectiveMonth)
      ).length;
      const sessionBillCount = billCountByStu.get(s.id) || 0;
      const sessionPaymentCount = paymentCountByStu.get(s.id) || 0;
      return {
        ...s,
        openingPreviousBalance: prevSummary.openingTotal,
        admissionFee: admAmountByStu.get(s.id) ?? 0,
        previousBalance: prevSummary.remainingTotal,
        previousBalanceBreakdown: prevSummary.items,
        sessionRateCount,
        sessionBillCount,
        sessionPaymentCount,
        hasSessionFeeData:
          sessionRateCount > 0 ||
          sessionBillCount > 0 ||
          sessionPaymentCount > 0,
        effectiveRate: resolveEffectiveFeeRate(history, targetMonth),
        history: history.map((h) => ({
          id: h.id,
          studentId: h.studentId,
          effectiveMonth: h.effectiveMonth,
          tuitionFee: h.tuitionFee,
          transportFee: h.transportFee,
          totalFee: computeMonthlyTotal(h.tuitionFee, h.transportFee),
          note: h.note,
          createdBy: h.createdBy,
          createdByRole: h.createdByRole,
          createdAt: h.createdAt.toISOString(),
        })),
      };
    }),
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
      { error: "Read-only access. Only Admin or Fee Record staff can set student fees." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const studentId =
    typeof body?.studentId === "string" ? body.studentId.trim() : "";
  const effectiveMonth =
    typeof body?.effectiveMonth === "string" ? body.effectiveMonth.trim() : "";
  const tuitionFee = parseNonNegativeRupees(body?.tuitionFee);
  const includeTransport = body?.transportFee !== null && body?.transportFee !== undefined && body?.transportFee !== "";
  const transportFee = includeTransport
    ? parseNonNegativeRupees(body?.transportFee)
    : null;
  const note =
    typeof body?.note === "string" ? body.note.trim().slice(0, 200) : "";

  if (!studentId) {
    return privateJson({ error: "studentId is required." }, { status: 400 });
  }
  if (!isValidEffectiveMonth(effectiveMonth)) {
    return privateJson(
      { error: "Valid effectiveMonth (YYYY-MM) is required." },
      { status: 400 }
    );
  }
  if (tuitionFee === null) {
    return privateJson(
      { error: "Monthly tuition fee must be a whole number >= 0." },
      { status: 400 }
    );
  }
  if (includeTransport && transportFee === null) {
    return privateJson(
      { error: "Transport fee must be a whole number >= 0, or left empty if no transport." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const student = sb.students.find((s) => s.id === studentId);
    if (!student) {
      return privateJson({ error: "Student record not found." }, { status: 404 });
    }
    const existingSame = sb.rates.find(
      (r) => r.studentId === student.id && r.effectiveMonth === effectiveMonth
    );
    if (existingSame) {
      return privateJson(
        {
          error: `A fee rate for ${effectiveMonth} already exists for ${student.studentName}. Choose a newer effective month to preserve fee history.`,
        },
        { status: 409 }
      );
    }
    const now = new Date().toISOString();
    const created = {
      id: `rate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      studentId: student.id,
      effectiveMonth,
      tuitionFee,
      transportFee,
      note,
      createdBy: access.actor.actorName,
      createdByRole: access.actor.actorRole,
      createdAt: now,
    };
    sb.rates.push(created);
    writeSandbox(sb);
    return privateJson(
      {
        student: {
          id: student.id,
          referenceId: student.referenceId,
          studentName: student.studentName,
          currentClass: student.currentClass,
        },
        rate: {
          ...created,
          totalFee: computeMonthlyTotal(created.tuitionFee, created.transportFee),
        },
      },
      { status: 201 }
    );
  }

  const sessionYear=await feeSessionForWrite(sessionOfMonth(effectiveMonth));
  if(!sessionYear) return privateJson({error:"Choose an available fee session."},{status:409});
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      currentClass: true,
      status: true,
    },
  });

  if (!student) {
    return privateJson({ error: "Student record not found." }, { status: 404 });
  }

  // Preserve history: never overwrite an existing effectiveMonth row
  const existingSameMonth = await prisma.studentFeeRate.findUnique({
    where: {
      studentId_effectiveMonth: {
        studentId: student.id,
        effectiveMonth,
      },
    },
    select: { id: true },
  });

  if (existingSameMonth) {
    return privateJson(
      {
        error: `A fee rate for ${effectiveMonth} already exists for ${student.studentName}. Choose a newer effective month to preserve fee history.`,
      },
      { status: 409 }
    );
  }

  const prevBalInput =
    body?.previousBalance !== undefined && body?.previousBalance !== null && body?.previousBalance !== ""
      ? parseNonNegativeRupees(body.previousBalance)
      : null;

  const admFeeInput =
    body?.admissionFee !== undefined && body?.admissionFee !== null && body?.admissionFee !== ""
      ? parseNonNegativeRupees(body.admissionFee)
      : null;

  const created=await prisma.$transaction(async tx=>{
    for (const [kind,total] of [["PREVIOUS-BALANCE",prevBalInput],["ADMISSION-FEE",admFeeInput]] as const) {
      if (!total) continue;
      const billingMonth=billKey(kind,sessionYear);
      const prior=await tx.feeBill.findFirst({where:{studentId,sessionYear,billingMonth:{in:[kind,billingMonth]}}});
      if(prior && prior.totalAmount!==total) throw Error("Existing opening charge");
      if(!prior) await tx.feeBill.create({data:{studentId,sessionYear,billingMonth,tuitionAmount:total,totalAmount:total,
        studentNameSnapshot:student.studentName,classSnapshot:student.currentClass,referenceIdSnapshot:student.referenceId,
        createdBy:access.actor.actorName}});
    }
    return tx.studentFeeRate.create({
    data: {
      studentId: student.id,
      effectiveMonth,
      tuitionFee,
      transportFee,
      note,
      createdBy: access.actor.actorName,
      createdByRole: access.actor.actorRole,
    },
  });
  }).catch((error)=>{
    if(error.message==="Existing opening charge"||error.code==="P2002") return null;
    throw error;
  });
  if(!created) return privateJson({error:"A charge already exists. Reload the fee setup."},{status:409});

  return privateJson(
    {
      student: {
        id: student.id,
        referenceId: student.referenceId,
        studentName: student.studentName,
        currentClass: student.currentClass,
      },
      rate: {
        ...created,
        totalFee: computeMonthlyTotal(created.tuitionFee, created.transportFee),
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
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
          "Read-only access. Only Admin or Fee Record staff can update previous balance.",
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const studentId =
    typeof body?.studentId === "string" ? body.studentId.trim() : "";
  const requestedSession =
    typeof body?.sessionYear === "string" ? body.sessionYear.trim() : "";
  const effectiveMonth =
    typeof body?.effectiveMonth === "string" ? body.effectiveMonth.trim() : "";
  const sourceSession =
    typeof body?.sourceSession === "string" ? body.sourceSession.trim() : "";
  const clearAllPrevious = body?.clearAllPrevious === true;
  const previousBalance = clearAllPrevious
    ? 0
    : parseNonNegativeRupees(body?.previousBalance);

  if (!studentId) {
    return privateJson({ error: "studentId is required." }, { status: 400 });
  }
  if (previousBalance === null) {
    return privateJson(
      { error: "Previous balance must be a whole number >= 0." },
      { status: 400 }
    );
  }

  const derivedSession = requestedSession
    ? requestedSession
    : isValidEffectiveMonth(effectiveMonth)
      ? sessionOfMonth(effectiveMonth)
      : "";

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const student = sb.students.find((s) => s.id === studentId);
    if (!student) {
      return privateJson({ error: "Student record not found." }, { status: 404 });
    }
    const sessionYear = derivedSession || "2026-27";
    if (
      !clearAllPrevious &&
      sourceSession &&
      !isValidPastBalanceSession(sessionYear, sourceSession)
    ) {
      return privateJson(
        { error: "Choose one of the 3 past sessions for Previous Balance." },
        { status: 400 }
      );
    }
    const targetKey = previousBalanceBillKey(sessionYear, sourceSession);
    const matchTarget = (b: {
      studentId: string;
      sessionYear: string;
      billingMonth: string;
    }) => {
      if (b.studentId !== studentId || b.sessionYear !== sessionYear) return false;
      if (clearAllPrevious || (!sourceSession && previousBalance === 0)) {
        return billKind(b.billingMonth) === "PREVIOUS-BALANCE";
      }
      if (!sourceSession) {
        return (
          b.billingMonth === "PREVIOUS-BALANCE" ||
          b.billingMonth === billKey("PREVIOUS-BALANCE", sessionYear)
        );
      }
      return b.billingMonth === targetKey;
    };
    const existingBills = sb.bills.filter(matchTarget);
    const existingBillIds = new Set(existingBills.map((b) => b.id));

    if (previousBalance === 0) {
      const removedPayIds = sb.payments
        .filter((p) => existingBillIds.has(p.billId))
        .map((p) => p.id);
      const budgetKeys = new Set(buildLinkedBudgetPaymentKeys(removedPayIds));
      sb.bills = sb.bills.filter((b) => !existingBillIds.has(b.id));
      sb.payments = sb.payments.filter((p) => !existingBillIds.has(p.billId));
      sb.budgetEntries = sb.budgetEntries.filter(
        (e) => !(e.feePaymentId && budgetKeys.has(e.feePaymentId))
      );
      writeSandbox(sb);
      return privateJson({
        ok: true,
        action: "cleared",
        sessionYear,
        sourceSession,
        previousBalance: 0,
        remainingPreviousBalance: 0,
      });
    }

    if (existingBills.length > 0) {
      const target = existingBills[0];
      const confirmedPaid = sb.payments
        .filter((p) => p.billId === target.id && p.status === "CONFIRMED")
        .reduce((s, p) => s + p.amount, 0);
      if (previousBalance < confirmedPaid) {
        return privateJson(
          {
            error: `₹${confirmedPaid.toLocaleString("en-IN")} is already paid on this session's Previous Balance. Enter ₹${confirmedPaid} or higher, or click Clear ₹0.`,
          },
          { status: 409 }
        );
      }
      target.tuitionAmount = previousBalance;
      target.totalAmount = previousBalance;
      target.status =
        confirmedPaid >= previousBalance
          ? "PAID"
          : confirmedPaid > 0
            ? "PARTIAL"
            : "UNPAID";
      writeSandbox(sb);
      return privateJson({
        ok: true,
        action: "updated",
        sessionYear,
        sourceSession,
        previousBalance,
        remainingPreviousBalance: Math.max(0, previousBalance - confirmedPaid),
      });
    }

    sb.bills.push({
      id: `bill_prev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentId: student.id,
      billingMonth: targetKey,
      sessionYear,
      tuitionAmount: previousBalance,
      transportAmount: null,
      totalAmount: previousBalance,
      status: "UNPAID",
      studentNameSnapshot: student.studentName,
      referenceIdSnapshot: student.referenceId,
      classSnapshot: student.currentClass,
      createdBy: access.actor.actorName,
      createdAt: new Date().toISOString(),
    });
    writeSandbox(sb);
    return privateJson({
      ok: true,
      action: "created",
      sessionYear,
      sourceSession,
      previousBalance,
      remainingPreviousBalance: previousBalance,
    });
  }

  const sessionYear = derivedSession
    ? await feeSessionForWrite(derivedSession)
    : null;
  if (!sessionYear) {
    return privateJson(
      { error: "Select a valid fee session." },
      { status: 400 }
    );
  }
  if (
    !clearAllPrevious &&
    sourceSession &&
    !isValidPastBalanceSession(sessionYear, sourceSession)
  ) {
    return privateJson(
      { error: "Choose one of the 3 past sessions for Previous Balance." },
      { status: 400 }
    );
  }

  const targetKey = previousBalanceBillKey(sessionYear, sourceSession);
  const legacyKeys = ["PREVIOUS-BALANCE", billKey("PREVIOUS-BALANCE", sessionYear)];

  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        const student = await tx.student.findUnique({
          where: { id: studentId },
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
          },
        });
        if (!student) {
          return { status: 404 as const, error: "Student record not found." };
        }

        const existingBills = await tx.feeBill.findMany({
          where:
            clearAllPrevious || (!sourceSession && previousBalance === 0)
              ? {
                  studentId,
                  sessionYear,
                  billingMonth: { startsWith: "PREVIOUS-BALANCE" },
                }
              : sourceSession
                ? {
                    studentId,
                    sessionYear,
                    billingMonth: targetKey,
                  }
                : {
                    studentId,
                    sessionYear,
                    billingMonth: { in: legacyKeys },
                  },
          orderBy: { createdAt: "asc" },
        });
        const existingBillIds = existingBills.map((b) => b.id);

        if (previousBalance === 0) {
          const prevPayments =
            existingBillIds.length > 0
              ? await tx.feePayment.findMany({
                  where: { billId: { in: existingBillIds } },
                  select: { id: true },
                })
              : [];
          const payIds = prevPayments.map((p) => p.id);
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
          if (existingBillIds.length > 0) {
            await tx.feeBill.deleteMany({
              where: { id: { in: existingBillIds } },
            });
          }
          return {
            status: 200 as const,
            action: "cleared" as const,
            previousBalance: 0,
            remainingPreviousBalance: 0,
            clearedPayments: payIds.length,
          };
        }

        if (existingBills.length > 0) {
          const primary = existingBills[0];
          const confirmedPaid =
            (
              await tx.feePayment.aggregate({
                where: { billId: primary.id, status: "CONFIRMED" },
                _sum: { amount: true },
              })
            )._sum.amount || 0;
          const concession = primary.concessionAmount || 0;
          const alreadySettled = confirmedPaid + concession;

          if (previousBalance < alreadySettled) {
            return {
              status: 409 as const,
              error: `₹${alreadySettled.toLocaleString("en-IN")} is already paid/waived on this session's Previous Balance. Enter ₹${alreadySettled} or higher, or click Clear ₹0 to reset it.`,
            };
          }

          const netTotal = Math.max(0, previousBalance - concession);
          const nextStatus =
            confirmedPaid >= netTotal && (netTotal > 0 || concession > 0)
              ? "PAID"
              : confirmedPaid > 0
                ? "PARTIAL"
                : "UNPAID";

          await tx.feeBill.update({
            where: { id: primary.id },
            data: {
              tuitionAmount: previousBalance,
              totalAmount: previousBalance,
              status: nextStatus,
            },
          });

          return {
            status: 200 as const,
            action: "updated" as const,
            previousBalance,
            remainingPreviousBalance: Math.max(0, netTotal - confirmedPaid),
          };
        }

        await tx.feeBill.create({
          data: {
            studentId: student.id,
            sessionYear,
            billingMonth: targetKey,
            tuitionAmount: previousBalance,
            totalAmount: previousBalance,
            status: "UNPAID",
            studentNameSnapshot: student.studentName,
            fatherNameSnapshot: student.fatherName || "",
            classSnapshot: student.currentClass,
            referenceIdSnapshot: student.referenceId,
            createdBy: access.actor.actorName,
          },
        });

        return {
          status: 201 as const,
          action: "created" as const,
          previousBalance,
          remainingPreviousBalance: previousBalance,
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
    revalidatePath("/student");

    return privateJson(
      {
        ok: true,
        sessionYear,
        sourceSession,
        action: outcome.action,
        previousBalance: outcome.previousBalance,
        remainingPreviousBalance: outcome.remainingPreviousBalance,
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
        {
          error:
            "Previous balance changed while saving. Please refresh and try again.",
        },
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
      { error: "Read-only access. Only Admin or Fee Record staff can delete fee setup." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const studentId = String(searchParams.get("studentId") || "").trim();
  if (!studentId) {
    return privateJson({ error: "studentId is required." }, { status: 400 });
  }

  const requestedSession = String(searchParams.get("session") || "").trim();
  const effectiveMonth = String(searchParams.get("month") || "").trim();
  const derivedSession = requestedSession
    ? requestedSession
    : isValidEffectiveMonth(effectiveMonth)
      ? sessionOfMonth(effectiveMonth)
      : "";

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const sessionYear = derivedSession || "2026-27";
    const sessionMonthSet = new Set(getSessionMonths(sessionYear).map((m) => m.ym));
    const removedRates = sb.rates.filter(
      (r) => r.studentId === studentId && sessionMonthSet.has(r.effectiveMonth)
    );
    const removedBills = sb.bills.filter(
      (b) => b.studentId === studentId && b.sessionYear === sessionYear
    );
    const removedBillIds = new Set(removedBills.map((b) => b.id));
    const removedPayments = sb.payments.filter(
      (p) =>
        (p.studentId === studentId && p.sessionYear === sessionYear) ||
        removedBillIds.has(p.billId)
    );
    const budgetKeySet = new Set(
      buildLinkedBudgetPaymentKeys(removedPayments.map((p) => p.id))
    );
    const beforeBudget = sb.budgetEntries.length;

    sb.rates = sb.rates.filter(
      (r) => !(r.studentId === studentId && sessionMonthSet.has(r.effectiveMonth))
    );
    sb.bills = sb.bills.filter(
      (b) => !(b.studentId === studentId && b.sessionYear === sessionYear)
    );
    sb.payments = sb.payments.filter(
      (p) =>
        !(
          (p.studentId === studentId && p.sessionYear === sessionYear) ||
          removedBillIds.has(p.billId)
        )
    );
    sb.budgetEntries = sb.budgetEntries.filter(
      (e) => !(e.feePaymentId && budgetKeySet.has(e.feePaymentId))
    );
    writeSandbox(sb);
    return privateJson({
      ok: true,
      sessionYear,
      deletedCount: removedRates.length,
      deletedRates: removedRates.length,
      deletedBills: removedBills.length,
      deletedPayments: removedPayments.length,
      deletedBudgetEntries: beforeBudget - sb.budgetEntries.length,
    });
  }

  const sessionYear = derivedSession
    ? await feeSessionForWrite(derivedSession)
    : null;
  if (!sessionYear) {
    return privateJson(
      { error: "Select a valid fee session or month to clear." },
      { status: 400 }
    );
  }

  const sessionMonthKeys = getSessionMonths(sessionYear).map((m) => m.ym);

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const student = await tx.student.findUnique({
          where: { id: studentId },
          select: { id: true, referenceId: true, studentName: true },
        });
        if (!student) {
          return { notFound: true as const };
        }

        const bills = await tx.feeBill.findMany({
          where: { studentId, sessionYear },
          select: { id: true },
        });
        const billIds = bills.map((b) => b.id);

        const payments = await tx.feePayment.findMany({
          where: {
            OR: [
              { studentId, sessionYear },
              ...(billIds.length > 0 ? [{ billId: { in: billIds } }] : []),
            ],
          },
          select: { id: true },
        });
        const paymentIds = payments.map((p) => p.id);
        const linkedBudgetKeys = buildLinkedBudgetPaymentKeys(paymentIds);

        const deletedBudget =
          linkedBudgetKeys.length > 0
            ? await tx.financeEntry.deleteMany({
                where: { feePaymentId: { in: linkedBudgetKeys } },
              })
            : { count: 0 };

        const deletedPayments =
          paymentIds.length > 0
            ? await tx.feePayment.deleteMany({
                where: { id: { in: paymentIds } },
              })
            : { count: 0 };

        const deletedBills = await tx.feeBill.deleteMany({
          where: { studentId, sessionYear },
        });

        const deletedRates = await tx.studentFeeRate.deleteMany({
          where: {
            studentId,
            effectiveMonth: { in: sessionMonthKeys },
          },
        });

        // Clear any stale fee reminder / fee cleared bell alerts for this student
        if (student.referenceId) {
          await tx.portalNotification.deleteMany({
            where: {
              targetType: "STUDENT",
              targetValue: student.referenceId,
              category: { in: ["FEE_REMINDER", "FEE_CLEARED"] },
            },
          });
        }

        return {
          notFound: false as const,
          studentName: student.studentName,
          referenceId: student.referenceId,
          deletedRates: deletedRates.count,
          deletedBills: deletedBills.count,
          deletedPayments: deletedPayments.count,
          deletedBudgetEntries: deletedBudget.count,
        };
      },
      { isolationLevel: "Serializable" }
    );

    if (result.notFound) {
      return privateJson({ error: "Student not found." }, { status: 404 });
    }

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/fees/setup");
    revalidatePath("/student");

    return privateJson({
      ok: true,
      sessionYear,
      deletedCount: result.deletedRates,
      deletedRates: result.deletedRates,
      deletedBills: result.deletedBills,
      deletedPayments: result.deletedPayments,
      deletedBudgetEntries: result.deletedBudgetEntries,
    });
  } catch (error) {
    if (
      ["P2034", "P2002", "P2025"].includes(
        (error as { code?: string })?.code || ""
      )
    ) {
      return privateJson(
        {
          error:
            "Fee records changed while clearing. Please refresh and try again.",
        },
        { status: 409 }
      );
    }
    throw error;
  }
}
