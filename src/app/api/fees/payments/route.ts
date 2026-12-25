import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { parseNonNegativeRupees, resolveEffectiveFeeRate } from "@/lib/fee-setup";
import {
  allocateNextReceiptSeq,
  createFeePaymentWithUniqueReceipt,
  formatMasterReceiptNo,
  formatReceiptPartNo,
  isUniqueReceiptNoError,
} from "@/lib/fee-receipt-seq";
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
  const [rows, bills] = await Promise.all([
    prisma.feePayment.findMany({
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    prisma.feeBill.findMany({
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

  // Production PostgreSQL path — supports billId, OR direct studentId + billingMonth (auto-creates bill!), OR manualStudent
  try {
  if (idempotencyKey) {
    const existing = await prisma.feePayment.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      return privateJson({
        deduplicated: true,
        payment: {
          ...existing,
          reversedAt: existing.reversedAt ? existing.reversedAt.toISOString() : null,
          createdAt: existing.createdAt.toISOString(),
        },
      });
    }
  }

  const reqSessionYear =
    typeof body?.sessionYear === "string" && /^\d{4}-\d{2}$/.test(body.sessionYear.trim())
      ? body.sessionYear.trim()
      : "2027-28";

  const billingMonthsArr: string[] = Array.isArray(body?.billingMonths)
    ? body.billingMonths
        .map((m: unknown) => (typeof m === "string" ? m.trim() : ""))
        .filter((m: string) => m === "PREVIOUS-BALANCE" || /^\d{4}-\d{2}$/.test(m))
    : [];

  const directStudentId =
    typeof body?.studentId === "string" ? body.studentId.trim() : "";
  const directMonth =
    typeof body?.billingMonth === "string" ? body.billingMonth.trim() : "";

  // Multi-month collection path (registered student, 2+ months selected at once)
  if (!billId && directStudentId && billingMonthsArr.length > 1) {
    const stu = await prisma.student.findUnique({
      where: { id: directStudentId },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        currentClass: true,
        academicYear: true,
        previousBalance: true,
      },
    });
    if (!stu) {
      return privateJson({ error: "Student not found." }, { status: 404 });
    }
    const rates = await prisma.studentFeeRate.findMany({
      where: { studentId: stu.id },
      orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
    });

    let remaining = amount;
    // If a specific concessionMonth is chosen, apply concession to that month directly after the loop
    let remainingConcession = concessionMonth ? 0 : concessionAmount;
    const createdPayments: Array<{
      id: string;
      billId: string;
      studentId: string;
      billingMonth: string;
      sessionYear: string;
      amount: number;
      paymentMode: string;
      paymentDate: string;
      receiptNo: string;
      idempotencyKey: string;
      status: string;
      reversalReason: string | null;
      reversedBy: string | null;
      reversedAt: string | null;
      recordedBy: string;
      recordedByRole: string;
      createdAt: string;
    }> = [];
    const receiptYear = paymentDate.slice(0, 4);
    let masterSeq = await allocateNextReceiptSeq(prisma, receiptYear);
    let masterReceiptNo = formatMasterReceiptNo(receiptYear, masterSeq);

    for (let i = 0; i < billingMonthsArr.length; i++) {
      if (remaining <= 0 && remainingConcession <= 0) break;
      const m = billingMonthsArr[i];
      let bill = await prisma.feeBill.findUnique({
        where: { studentId_billingMonth: { studentId: stu.id, billingMonth: m } },
      });
      if (!bill) {
        const eff = resolveEffectiveFeeRate(rates, m);
        const perMonthFallback = Math.round(
          (amount + concessionAmount) / billingMonthsArr.length
        );
        const tuition = eff?.tuitionFee ?? perMonthFallback;
        const transport = eff?.transportFee ?? null;
        const total = eff?.totalFee ?? perMonthFallback;
        bill = await prisma.feeBill.create({
          data: {
            studentId: stu.id,
            billingMonth: m,
            sessionYear: reqSessionYear,
            tuitionAmount: tuition,
            transportAmount: transport,
            totalAmount: total,
            status: "UNPAID",
            studentNameSnapshot: stu.studentName,
            referenceIdSnapshot: stu.referenceId,
            classSnapshot: stu.currentClass,
            createdBy: access.actor.actorName,
          },
        });
      }

      const alreadyPaid =
        (
          await prisma.feePayment.aggregate({
            where: { billId: bill.id, status: "CONFIRMED" },
            _sum: { amount: true },
          })
        )._sum.amount || 0;
      const existingConc = bill.concessionAmount || 0;
      const billDueBefore = Math.max(0, bill.totalAmount - existingConc - alreadyPaid);
      const alloc = remaining > 0 ? Math.min(remaining, billDueBefore) : 0;
      remaining -= alloc;

      const dueAfterPay = Math.max(0, billDueBefore - alloc);
      const allocConc =
        remainingConcession > 0
          ? Math.min(remainingConcession, dueAfterPay)
          : 0;
      remainingConcession -= allocConc;

      if (alloc <= 0 && allocConc <= 0) continue;

      const updatedConc = existingConc + allocConc;
      const newPaid = alreadyPaid + alloc;
      const netTotal = Math.max(0, bill.totalAmount - updatedConc);
      const newStatus =
        newPaid >= netTotal && (netTotal > 0 || updatedConc > 0)
          ? "PAID"
          : newPaid > 0
            ? "PARTIAL"
            : "UNPAID";

      await prisma.feeBill.update({
        where: { id: bill.id },
        data: {
          status: newStatus,
          sessionYear: reqSessionYear,
          ...(allocConc > 0
            ? {
                concessionAmount: updatedConc,
                concessionNote: concessionNote || bill.concessionNote || "School Concession",
              }
            : {}),
        },
      });

      if (alloc > 0) {
        const partIdx = createdPayments.length + 1;
        const finalKey = idempotencyKey
          ? `${idempotencyKey.slice(0, 100)}_${m}`
          : `pay_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;

        let pay = null;
        for (let attempt = 0; attempt < 6; attempt++) {
          const receiptNo = formatReceiptPartNo(masterReceiptNo, partIdx);
          try {
            pay = await prisma.feePayment.create({
              data: {
                billId: bill.id,
                studentId: bill.studentId,
                billingMonth: bill.billingMonth,
                sessionYear: reqSessionYear,
                amount: alloc,
                paymentMode,
                paymentDate,
                receiptNo,
                idempotencyKey: finalKey,
                status: "CONFIRMED",
                recordedBy: access.actor.actorName,
                recordedByRole: access.actor.actorRole,
              },
            });
            break;
          } catch (createErr) {
            if (isUniqueReceiptNoError(createErr) && partIdx === 1 && attempt < 5) {
              masterSeq += 1;
              masterReceiptNo = formatMasterReceiptNo(receiptYear, masterSeq);
              continue;
            }
            throw createErr;
          }
        }
        if (!pay) {
          throw new Error("Could not allocate a unique receipt number. Please try again.");
        }

        await prisma.financeEntry.create({
          data: {
            entryType: "INCOME",
            category: "Student Fee",
            billingMonth: paymentDate.slice(0, 7),
            amount: alloc,
            entryDate: paymentDate,
            paymentMode,
            description: `Fee Receipt ${masterReceiptNo} — ${bill.studentNameSnapshot} (${bill.classSnapshot}, ${m}, ${reqSessionYear}) [${bill.referenceIdSnapshot}]`,
            recordedBy: access.actor.actorName,
            recordedByRole: access.actor.actorRole,
            source: "FEE_REGISTER",
            feePaymentId: pay.id,
            studentId: bill.studentId.startsWith("manual_") ? null : bill.studentId,
            studentRefId: bill.referenceIdSnapshot,
            studentName: bill.studentNameSnapshot,
            studentClass: bill.classSnapshot,
            sessionYear: reqSessionYear,
          },
        });

        createdPayments.push({
          ...pay,
          reversedAt: null,
          createdAt: pay.createdAt.toISOString(),
        });
      }
    }

    // If a specific concessionMonth was chosen, apply concession to that exact month's FeeBill
    if (concessionAmount > 0 && concessionMonth) {
      let cBill = await prisma.feeBill.findUnique({
        where: {
          studentId_billingMonth: {
            studentId: stu.id,
            billingMonth: concessionMonth,
          },
        },
      });
      if (!cBill) {
        const eff = resolveEffectiveFeeRate(rates, concessionMonth);
        const total = eff?.totalFee ?? concessionAmount;
        cBill = await prisma.feeBill.create({
          data: {
            studentId: stu.id,
            billingMonth: concessionMonth,
            sessionYear: reqSessionYear,
            tuitionAmount: eff?.tuitionFee ?? concessionAmount,
            transportAmount: eff?.transportFee ?? null,
            totalAmount: total,
            status: "UNPAID",
            studentNameSnapshot: stu.studentName,
            referenceIdSnapshot: stu.referenceId,
            classSnapshot: stu.currentClass,
            createdBy: access.actor.actorName,
          },
        });
      }
      const cAlreadyPaid =
        (
          await prisma.feePayment.aggregate({
            where: { billId: cBill.id, status: "CONFIRMED" },
            _sum: { amount: true },
          })
        )._sum.amount || 0;
      const cExistingConc = cBill.concessionAmount || 0;
      const cRemainingDue = Math.max(
        0,
        cBill.totalAmount - cExistingConc - cAlreadyPaid
      );
      if (concessionAmount > cRemainingDue) {
        return privateJson(
          {
            error: `Concession (₹${concessionAmount}) exceeds remaining due (₹${cRemainingDue}) for ${concessionMonth}.`,
          },
          { status: 400 }
        );
      }
      const newConc = cExistingConc + concessionAmount;
      const newNet = Math.max(0, cBill.totalAmount - newConc);
      const cStatus =
        cAlreadyPaid >= newNet && (newNet > 0 || newConc > 0)
          ? "PAID"
          : cAlreadyPaid > 0
            ? "PARTIAL"
            : "UNPAID";
      await prisma.feeBill.update({
        where: { id: cBill.id },
        data: {
          status: cStatus,
          concessionAmount: newConc,
          concessionNote:
            concessionNote || cBill.concessionNote || "School Concession",
        },
      });
    }

    if (createdPayments.length === 0 && concessionAmount === 0) {
      return privateJson(
        {
          error:
            "Selected month(s) are already paid (₹0 remaining). Please select unpaid month(s).",
        },
        { status: 400 }
      );
    }

    const combinedTotal = createdPayments.reduce((s, p) => s + p.amount, 0);
    return privateJson({
      payment: createdPayments[0]
        ? {
            ...createdPayments[0],
            receiptNo: masterReceiptNo,
            amount: combinedTotal,
          }
        : { receiptNo: "WAIVER", amount: 0 },
      payments: createdPayments,
      combinedReceipt:
        createdPayments.length > 0
          ? {
              receiptNo: masterReceiptNo,
              totalAmount: combinedTotal,
              monthBreakdown: createdPayments.map((p) => ({
                billingMonth: p.billingMonth,
                amount: p.amount,
              })),
            }
          : null,
      count: createdPayments.length,
      concessionApplied: concessionAmount,
    });
  }

  let targetBill = billId
    ? await prisma.feeBill.findUnique({ where: { id: billId } })
    : null;

  const effectiveDirectMonth = directMonth || billingMonthsArr[0] || "";
  const isPreviousBalance = effectiveDirectMonth === "PREVIOUS-BALANCE";
  const isAdmissionFee = effectiveDirectMonth === "ADMISSION-FEE";
  const isNewAdmission = Boolean(body?.isNewAdmission);

  if (
    !targetBill &&
    directStudentId &&
    (isPreviousBalance || isAdmissionFee || /^\d{4}-\d{2}$/.test(effectiveDirectMonth))
  ) {
    targetBill = await prisma.feeBill.findUnique({
      where: {
        studentId_billingMonth: {
          studentId: directStudentId,
          billingMonth: effectiveDirectMonth,
        },
      },
    });
    if (!targetBill) {
      const stu = await prisma.student.findUnique({
        where: { id: directStudentId },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
          academicYear: true,
          previousBalance: true,
          admissionFee: true,
        },
      });
      if (!stu) {
        return privateJson({ error: "Student not found." }, { status: 404 });
      }
      if (isPreviousBalance || isAdmissionFee) {
        const opening = isAdmissionFee ? stu.admissionFee : stu.previousBalance;
        if (!opening || opening <= 0) {
          return privateJson(
            {
              error: isAdmissionFee
                ? "Admission Fee is ₹0 (Cleared / Not Set). No payment can be collected."
                : "Previous Session Balance is ₹0 (Cleared). No payment can be collected.",
            },
            { status: 400 }
          );
        }
        targetBill = await prisma.feeBill.create({
          data: {
            studentId: stu.id,
            billingMonth: isAdmissionFee ? "ADMISSION-FEE" : "PREVIOUS-BALANCE",
            sessionYear: reqSessionYear,
            tuitionAmount: opening,
            transportAmount: null,
            totalAmount: opening,
            status: "UNPAID",
            studentNameSnapshot: stu.studentName,
            referenceIdSnapshot: stu.referenceId,
            classSnapshot: stu.currentClass,
            isNewAdmission: isAdmissionFee && isNewAdmission,
            createdBy: access.actor.actorName,
          },
        });
      } else {
        const rates = await prisma.studentFeeRate.findMany({
          where: { studentId: stu.id },
          orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
        });
        const eff = resolveEffectiveFeeRate(rates, effectiveDirectMonth);
        const tuition = eff?.tuitionFee ?? amount;
        const transport = eff?.transportFee ?? null;
        const total = eff?.totalFee ?? amount;

        targetBill = await prisma.feeBill.create({
          data: {
            studentId: stu.id,
            billingMonth: effectiveDirectMonth,
            sessionYear: reqSessionYear,
            tuitionAmount: tuition,
            transportAmount: transport,
            totalAmount: total,
            status: "UNPAID",
            studentNameSnapshot: stu.studentName,
            referenceIdSnapshot: stu.referenceId,
            classSnapshot: stu.currentClass,
            createdBy: access.actor.actorName,
          },
        });
      }
    }
  }

  if (!targetBill && manualStudent && typeof manualStudent === "object") {
    const mName = String(manualStudent.studentName || "").trim();
    const mFather = String(manualStudent.fatherName || "").trim();
    const mClass = String(manualStudent.currentClass || "").trim();
    const mMonth =
      String(manualStudent.billingMonth || "").trim() || paymentDate.slice(0, 7);
    const manualIsNewAdm = mMonth === "ADMISSION-FEE" && isNewAdmission;
    if (!mName || !mClass) {
      return privateJson(
        { error: "Please enter Student Name and Class for manual payment." },
        { status: 400 }
      );
    }
    const manualId = `manual_${Date.now()}`;
    targetBill = await prisma.feeBill.create({
      data: {
        studentId: manualId,
        billingMonth: mMonth,
        sessionYear: reqSessionYear,
        tuitionAmount: amount,
        transportAmount: null,
        totalAmount: amount,
        status: "PAID",
        studentNameSnapshot: mName,
        fatherNameSnapshot: mFather,
        referenceIdSnapshot: manualIsNewAdm ? "NEW-ADMISSION" : "UNREGISTERED",
        classSnapshot: mClass,
        isNewAdmission: manualIsNewAdm,
        createdBy: access.actor.actorName,
      },
    });
  }

  if (!targetBill) {
    return privateJson(
      { error: "Please select a student and billing month." },
      { status: 400 }
    );
  }

  const alreadyPaidOnBill =
    (
      await prisma.feePayment.aggregate({
        where: { billId: targetBill.id, status: "CONFIRMED" },
        _sum: { amount: true },
      })
    )._sum.amount || 0;
  const remainingBillDue = Math.max(
    0,
    targetBill.totalAmount - (targetBill.concessionAmount || 0) - alreadyPaidOnBill
  );
  if (remainingBillDue <= 0) {
    return privateJson(
      { error: "This fee is already ₹0 (Paid / Cleared). No extra payment allowed." },
      { status: 400 }
    );
  }
  if (amount + concessionAmount > remainingBillDue) {
    return privateJson(
      {
        error: `Entered amount + concession (₹${amount + concessionAmount}) exceeds remaining due (₹${remainingBillDue}).`,
      },
      { status: 400 }
    );
  }

  const updatedConcession = (targetBill.concessionAmount || 0) + concessionAmount;
  const netTargetTotal = Math.max(0, targetBill.totalAmount - updatedConcession);

  let payment = null;
  if (amount > 0) {
    const finalKey =
      idempotencyKey || `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const allocated = await createFeePaymentWithUniqueReceipt(
      prisma,
      paymentDate.slice(0, 4),
      (receiptNo) =>
        prisma.feePayment.create({
          data: {
            billId: targetBill.id,
            studentId: targetBill.studentId,
            billingMonth: targetBill.billingMonth,
            sessionYear: targetBill.sessionYear,
            amount,
            paymentMode,
            paymentDate,
            receiptNo,
            idempotencyKey: finalKey,
            status: "CONFIRMED",
            recordedBy: access.actor.actorName,
            recordedByRole: access.actor.actorRole,
          },
        })
    );
    payment = allocated.result;
    const receiptNo = allocated.receiptNo;

    await prisma.financeEntry.create({
      data: {
        entryType: "INCOME",
        category: "Student Fee",
        billingMonth: paymentDate.slice(0, 7),
        amount,
        entryDate: paymentDate,
        paymentMode,
        description: `Fee Receipt ${receiptNo} — ${targetBill.studentNameSnapshot} (${targetBill.classSnapshot}, ${targetBill.billingMonth}) [${targetBill.referenceIdSnapshot}]`,
        recordedBy: access.actor.actorName,
        recordedByRole: access.actor.actorRole,
        source: "FEE_REGISTER",
        feePaymentId: payment.id,
        studentId: targetBill.studentId.startsWith("manual_") ? null : targetBill.studentId,
        studentRefId: targetBill.referenceIdSnapshot,
        studentName: targetBill.studentNameSnapshot,
        studentClass: targetBill.classSnapshot,
        sessionYear: targetBill.sessionYear,
      },
    });
  }

  const confirmedTotal =
    (
      await prisma.feePayment.aggregate({
        where: { billId: targetBill.id, status: "CONFIRMED" },
        _sum: { amount: true },
      })
    )._sum.amount || 0;

  const newStatus =
    confirmedTotal >= netTargetTotal && (netTargetTotal > 0 || updatedConcession > 0)
      ? "PAID"
      : confirmedTotal > 0
      ? "PARTIAL"
      : "UNPAID";

  await prisma.feeBill.update({
    where: { id: targetBill.id },
    data: {
      status: newStatus,
      ...(targetBill.billingMonth === "ADMISSION-FEE" && isNewAdmission
        ? { isNewAdmission: true }
        : {}),
      ...(concessionAmount > 0
        ? {
            concessionAmount: updatedConcession,
            concessionNote:
              concessionNote || targetBill.concessionNote || "School Concession",
          }
        : {}),
    },
  });

  // If Aqib Sir / Admin marked a Registered Student's Admission Fee as "New Admission",
  // sync Student.isNewAdmission = true so Student Strength -> New updates automatically!
  if (
    targetBill.billingMonth === "ADMISSION-FEE" &&
    isNewAdmission &&
    !targetBill.studentId.startsWith("manual_")
  ) {
    try {
      await prisma.student.updateMany({
        where: { id: targetBill.studentId },
        data: { isNewAdmission: true },
      });
    } catch {
      // ignore if student id not found
    }
  }

  return privateJson(
    {
      deduplicated: false,
      concessionApplied: concessionAmount,
      payment: payment
        ? {
            ...payment,
            reversedAt: null,
            createdAt: payment.createdAt.toISOString(),
            studentName: targetBill.studentNameSnapshot,
            referenceId: targetBill.referenceIdSnapshot,
            currentClass: targetBill.classSnapshot,
          }
        : {
            receiptNo: "CONCESSION",
            amount: 0,
            studentName: targetBill.studentNameSnapshot,
          },
    },
    { status: 201 }
  );
  } catch (err) {
    console.error("[api/fees/payments POST]", err);
    const msg =
      err instanceof Error && err.message
        ? err.message
        : "Could not record payment due to a server error. Please try again.";
    return privateJson({ error: msg }, { status: 500 });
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
    sb.payments = sb.payments.filter((p) => p.id !== id);
    sb.budgetEntries = sb.budgetEntries.filter((e) => e.feePaymentId !== id);
    writeSandbox(sb);
    return privateJson({ ok: true });
  }

  const existing = await prisma.feePayment.findUnique({ where: { id } });
  if (!existing) {
    return privateJson({ error: "Payment not found." }, { status: 404 });
  }

  // Delete synced FinanceEntry + FeePayment
  await prisma.financeEntry.deleteMany({ where: { feePaymentId: id } });
  await prisma.feePayment.delete({ where: { id } });

  // Recompute remaining confirmed payments for that bill
  const remainingSum =
    (
      await prisma.feePayment.aggregate({
        where: { billId: existing.billId, status: "CONFIRMED" },
        _sum: { amount: true },
      })
    )._sum.amount || 0;

  const bill = await prisma.feeBill.findUnique({ where: { id: existing.billId } });
  if (bill) {
    const conc = bill.concessionAmount || 0;
    if (remainingSum === 0 && conc === 0) {
      await prisma.feeBill.delete({ where: { id: bill.id } });
    } else {
      const netTotal = Math.max(0, bill.totalAmount - conc);
      const nextStatus =
        remainingSum >= netTotal && (netTotal > 0 || conc > 0)
          ? "PAID"
          : remainingSum > 0
            ? "PARTIAL"
            : "UNPAID";
      await prisma.feeBill.update({
        where: { id: bill.id },
        data: { status: nextStatus },
      });
    }
  }

  return privateJson({ ok: true });
}
