import { checkConcession, ConcessionConflict } from "@/lib/fee-setup";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { feeSessionForWrite } from "@/lib/fee-session";
import {
  allocateNextReceiptSeq,
  formatMasterReceiptNo,
  formatReceiptPartNo,
} from "@/lib/fee-receipt-seq";
import {
  billKey,
  parseNonNegativeRupees,
  resolveEffectiveFeeRate,
} from "@/lib/fee-setup";
import { getSessionMonths } from "@/lib/constants";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  recomputeBillStatus,
  writeSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

interface FamilyPaymentItemInput {
  studentId: string;
  billingMonths: string[];
  amount: number;
  concessionAmount: number;
  concessionNote: string;
  expectedConcessions: unknown;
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
          "Read-only access. Only Admin or Fee Record staff can record family payments.",
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const idempotencyKey =
    typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim().slice(0, 120)
      : "";
  if (!idempotencyKey) {
    return privateJson(
      { error: "idempotencyKey is required to prevent duplicate payments." },
      { status: 400 }
    );
  }

  const paymentMode =
    typeof body?.paymentMode === "string" && body.paymentMode.trim()
      ? body.paymentMode.trim()
      : "Offline (Cash)";
  const paymentDate =
    typeof body?.paymentDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate.trim())
      ? body.paymentDate.trim()
      : new Date().toISOString().slice(0, 10);

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  if (rawItems.length < 2 || rawItems.length > 6) {
    return privateJson(
      { error: "Select between 2 and 6 siblings for combined family payment." },
      { status: 400 }
    );
  }

  const items: FamilyPaymentItemInput[] = [];
  const seenStudents = new Set<string>();
  for (const raw of rawItems) {
    const sid = typeof raw?.studentId === "string" ? raw.studentId.trim() : "";
    if (!sid || seenStudents.has(sid)) {
      return privateJson(
        { error: "Each sibling must appear once in a combined family payment." },
        { status: 400 }
      );
    }
    seenStudents.add(sid);

    const bMonths: string[] = Array.isArray(raw?.billingMonths)
      ? raw.billingMonths
          .map((m: unknown) => String(m || "").trim())
          .filter(Boolean)
      : [];
    const amt = parseNonNegativeRupees(raw?.amount) ?? 0;
    const conc = parseNonNegativeRupees(raw?.concessionAmount) ?? 0;
    const note =
      typeof raw?.concessionNote === "string"
        ? raw.concessionNote.trim().slice(0, 140)
        : "";

    if (bMonths.length === 0 || (amt <= 0 && conc <= 0)) {
      return privateJson(
        {
          error:
            "Every selected sibling must have at least one month and a positive amount or concession.",
        },
        { status: 400 }
      );
    }

    items.push({
      studentId: sid,
      billingMonths: Array.from(new Set(bMonths)).sort(),
      amount: amt,
      concessionAmount: conc,
      concessionNote: note,
      expectedConcessions: raw.expectedConcessions,
    });
  }

  const sumAmount = items.reduce((s, it) => s + it.amount, 0);
  const sumConcession = items.reduce((s, it) => s + it.concessionAmount, 0);
  const declaredTotal =
    body?.totalAmount !== undefined && body?.totalAmount !== null
      ? parseNonNegativeRupees(body.totalAmount)
      : sumAmount;

  if (declaredTotal !== sumAmount) {
    return privateJson(
      {
        error: `Split total (₹${sumAmount}) must exactly match Total Received (₹${declaredTotal ?? 0}).`,
      },
      { status: 400 }
    );
  }
  if (sumAmount <= 0 && sumConcession <= 0) {
    return privateJson(
      { error: "Enter a positive payment or concession amount." },
      { status: 400 }
    );
  }

  // Local sandbox support (used only in local dev sandbox)
  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const year = paymentDate.slice(0, 4);
    const master = `EMPHSS-RCP-${year}-${String(sb.receiptSeq).padStart(4, "0")}`;
    sb.receiptSeq += 1;
    const now = new Date().toISOString();
    let part = 0;
    const childrenSummary: Array<{
      studentId: string;
      studentName: string;
      referenceId: string;
      currentClass: string;
      amount: number;
      concessionAmount: number;
      monthBreakdown: Array<{ billingMonth: string; amount: number }>;
    }> = [];

    for (const item of items) {
      const stu = sb.students.find((s) => s.id === item.studentId);
      if (!stu) {
        return privateJson({ error: "Selected sibling not found." }, { status: 404 });
      }
      let rem = item.amount;
      const mb: Array<{ billingMonth: string; amount: number }> = [];
      for (const month of item.billingMonths) {
        if (rem <= 0) break;
        const bill = sb.bills.find(
          (b) => b.studentId === stu.id && b.billingMonth === month
        );
        if (!bill) continue;
        const calc = recomputeBillStatus(bill, sb.payments);
        const paidNow = Math.min(rem, calc.dueAmount);
        if (paidNow <= 0) continue;
        rem -= paidNow;
        part += 1;
        const receiptNo = formatReceiptPartNo(master, part);
        const payment = {
          id: `pay_${Date.now()}_${part}_${Math.random().toString(36).slice(2, 6)}`,
          billId: bill.id,
          studentId: stu.id,
          billingMonth: month,
          sessionYear: bill.sessionYear,
          amount: paidNow,
          paymentMode,
          paymentDate,
          receiptNo,
          idempotencyKey: `${idempotencyKey}_${stu.id}_${month}`,
          status: "CONFIRMED" as const,
          reversalReason: null,
          reversedBy: null,
          reversedAt: null,
          recordedBy: access.actor.actorName,
          recordedByRole: access.actor.actorRole,
          createdAt: now,
        };
        sb.payments.push(payment);
        bill.status = recomputeBillStatus(bill, sb.payments).status;
        sb.budgetEntries.push({
          id: `fin_${payment.id}`,
          entryType: "INCOME",
          source: "FEE_PAYMENT",
          feePaymentId: payment.id,
          category: "Student Fee Collection",
          amount: payment.amount,
          paymentMode,
          entryDate: paymentDate,
          billingMonth: paymentDate.slice(0, 7),
          sessionYear: bill.sessionYear,
          studentRefId: stu.referenceId,
          studentName: stu.studentName,
          studentClass: stu.currentClass,
          description: `Family Receipt ${receiptNo} (${month})`,
          recordedBy: access.actor.actorName,
          createdAt: now,
        });
        mb.push({ billingMonth: month, amount: paidNow });
      }
      childrenSummary.push({
        studentId: stu.id,
        studentName: stu.studentName,
        referenceId: stu.referenceId,
        currentClass: stu.currentClass,
        amount: mb.reduce((s, r) => s + r.amount, 0),
        concessionAmount: item.concessionAmount,
        monthBreakdown: mb,
      });
    }
    writeSandbox(sb);
    return privateJson(
      {
        familyReceipt: {
          receiptNo: master,
          parentName: sb.students.find((s) => s.id === items[0].studentId)?.fatherName || "Parent",
          totalAmount: sumAmount,
          totalConcession: sumConcession,
          paymentDate,
          paymentMode,
          recordedBy: access.actor.actorName,
          children: childrenSummary,
        },
      },
      { status: 201 }
    );
  }

  // Production PostgreSQL atomic Serializable transaction
  const sessionYear = await feeSessionForWrite(body?.sessionYear);
  if (!sessionYear) {
    return privateJson(
      { error: "Choose an available fee session." },
      { status: 409 }
    );
  }
  const validMonths = getSessionMonths(sessionYear).map((m) => m.ym);
  const isValidMonth = (m: string) =>
    validMonths.includes(m) ||
    m === "ADMISSION-FEE" ||
    m === "PREVIOUS-BALANCE";

  for (const item of items) {
    if (
      item.billingMonths.length > 12 ||
      item.billingMonths.some((m) => !isValidMonth(m)) ||
      (item.billingMonths.length > 1 &&
        item.billingMonths.some((m) => !validMonths.includes(m)))
    ) {
      return privateJson(
        { error: "Choose valid distinct months from the selected session." },
        { status: 400 }
      );
    }
  }

  const actor = access.actor;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        // Idempotent replay check
        const existingFirst = await tx.feePayment.findUnique({
          where: { idempotencyKey },
        });
        if (existingFirst) {
          const masterPrefix = existingFirst.receiptNo.split("/")[0];
          const existingPayments = await tx.feePayment.findMany({
            where: {
              sessionYear,
              OR: [
                { receiptNo: masterPrefix },
                { receiptNo: { startsWith: `${masterPrefix}/` } },
              ],
            },
            orderBy: { receiptNo: "asc" },
          });
          const existingTotal = existingPayments.reduce(
            (s, p) => s + p.amount,
            0
          );
          if (
            existingPayments.some((p) => p.status !== "CONFIRMED") ||
            existingTotal !== sumAmount
          ) {
            throw new RangeError(
              "Payment key already used with different details. Refresh receipts before retrying."
            );
          }
          return {
            deduplicated: true,
            receiptNo: masterPrefix,
            payments: existingPayments,
            children: [],
            parentName: "",
          };
        }

        const studentIds = items.map((i) => i.studentId);
        const students = await tx.student.findMany({
          where: { id: { in: studentIds }, status: "Active" },
          select: {
            id: true,
            studentName: true,
            fatherName: true,
            referenceId: true,
            currentClass: true,
          },
        });
        const stuMap = new Map(students.map((s) => [s.id, s]));
        if (students.length !== items.length) {
          throw new RangeError(
            "One or more selected siblings are not active students."
          );
        }

        const allRates = await tx.studentFeeRate.findMany({
          where: { studentId: { in: studentIds } },
        });
        const ratesByStu = new Map<string, typeof allRates>();
        for (const r of allRates) {
          const list = ratesByStu.get(r.studentId) || [];
          list.push(r);
          ratesByStu.set(r.studentId, list);
        }

        const year = paymentDate.slice(0, 4);
        const master =
          sumAmount > 0
            ? formatMasterReceiptNo(year, await allocateNextReceiptSeq(tx, year))
            : "";

        let paymentPartIndex = 0;
        const createdPayments: import("@prisma/client").FeePayment[] = [];
        const childrenSummary: Array<{
          studentId: string;
          studentName: string;
          referenceId: string;
          currentClass: string;
          amount: number;
          concessionAmount: number;
          monthBreakdown: Array<{ billingMonth: string; amount: number }>;
        }> = [];

        for (const item of items) {
          const student = stuMap.get(item.studentId)!;
          const rates = ratesByStu.get(student.id) || [];
          let remaining = item.amount;
          let waiver = item.concessionAmount;
          const childMonths: Array<{ billingMonth: string; amount: number }> =
            [];

          for (const month of item.billingMonths) {
            if (!remaining && !waiver) break;
            const key = billKey(month, sessionYear);
            let targetBills =
              month === "PREVIOUS-BALANCE"
                ? await tx.feeBill.findMany({
                    where: {
                      studentId: student.id,
                      sessionYear,
                      billingMonth: { startsWith: "PREVIOUS-BALANCE" },
                    },
                    orderBy: { billingMonth: "asc" },
                  })
                : await tx.feeBill.findMany({
                    where: {
                      studentId: student.id,
                      sessionYear,
                      billingMonth: { in: [month, key] },
                    },
                    take: 1,
                  });

            if (sumAmount === 0) {
              const currentConc = targetBills.reduce(
                (s, b) => s + (b.concessionAmount ?? 0),
                0
              );
              checkConcession(item.expectedConcessions, month, currentConc);
            }
            if (!targetBills.length) {
              const rate = resolveEffectiveFeeRate(rates, month);
              if (!validMonths.includes(month) || rate.status !== "SET") {
                throw new RangeError(
                  `Set the monthly fee for ${student.studentName} (${month}) before collecting.`
                );
              }
              const total = rate.totalFee!;
              if (!total) continue;
              const createdBill = await tx.feeBill.create({
                data: {
                  studentId: student.id,
                  sessionYear,
                  billingMonth: key,
                  tuitionAmount: rate.tuitionFee!,
                  transportAmount: rate.transportFee,
                  totalAmount: total,
                  studentNameSnapshot: student.studentName,
                  fatherNameSnapshot: student.fatherName || "",
                  referenceIdSnapshot: student.referenceId,
                  classSnapshot: student.currentClass,
                  createdBy: actor.actorName,
                },
              });
              targetBills = [createdBill];
            }

            for (const bill of targetBills) {
              if (!remaining && !waiver) break;
              const alreadyPaid =
                (
                  await tx.feePayment.aggregate({
                    where: { billId: bill.id, status: "CONFIRMED" },
                    _sum: { amount: true },
                  })
                )._sum.amount || 0;
              const due = Math.max(
                0,
                bill.totalAmount - (bill.concessionAmount || 0) - alreadyPaid
              );
              const collected = Math.min(remaining, due);
              const discount = Math.min(waiver, Math.max(0, due - collected));
              if (!collected && !discount) continue;

              remaining -= collected;
              waiver -= discount;

              await tx.feeBill.update({
                where: { id: bill.id },
                data: {
                  status:
                    due === collected + discount
                      ? "PAID"
                      : alreadyPaid + collected > 0
                        ? "PARTIAL"
                        : "UNPAID",
                  ...(discount
                    ? {
                        concessionAmount: { increment: discount },
                        concessionNote:
                          item.concessionNote || "Sibling / Family Concession",
                      }
                    : {}),
                },
              });

              if (!collected) continue;

              paymentPartIndex += 1;
              const receiptNo = formatReceiptPartNo(master, paymentPartIndex);
              const rowIdemKey =
                paymentPartIndex === 1
                  ? idempotencyKey
                  : `${idempotencyKey}_${student.id}_${month}_${paymentPartIndex}`;

              const payment = await tx.feePayment.create({
                data: {
                  billId: bill.id,
                  studentId: student.id,
                  billingMonth: month,
                  sessionYear,
                  amount: collected,
                  paymentMode,
                  paymentDate,
                  receiptNo,
                  idempotencyKey: rowIdemKey,
                  status: "CONFIRMED",
                  recordedBy: actor.actorName,
                  recordedByRole: actor.actorRole,
                },
              });

              await tx.financeEntry.create({
                data: {
                  entryType: "INCOME",
                  category: "Student Fee",
                  billingMonth: paymentDate.slice(0, 7),
                  sessionYear,
                  amount: collected,
                  entryDate: paymentDate,
                  paymentMode,
                  description: `Family Fee Receipt ${receiptNo} — ${student.studentName} (${student.currentClass}, ${month}, ${sessionYear}) [${student.referenceId}]`,
                  recordedBy: actor.actorName,
                  recordedByRole: actor.actorRole,
                  source: "FEE_REGISTER",
                  feePaymentId: payment.id,
                  studentId: student.id,
                  studentRefId: student.referenceId,
                  studentName: student.studentName,
                  studentClass: student.currentClass,
                },
              });

              createdPayments.push(payment);
              childMonths.push({ billingMonth: month, amount: collected });
            }
          }

          if (remaining > 0 || waiver > 0) {
            throw new RangeError(
              `Amount or concession for ${student.studentName} exceeds remaining balance on selected months. Reload and verify dues.`
            );
          }

          childrenSummary.push({
            studentId: student.id,
            studentName: student.studentName,
            referenceId: student.referenceId,
            currentClass: student.currentClass,
            amount: childMonths.reduce((s, r) => s + r.amount, 0),
            concessionAmount: item.concessionAmount,
            monthBreakdown: childMonths,
          });
        }

        const primaryStu = stuMap.get(items[0].studentId)!;
        return {
          deduplicated: false,
          receiptNo: master,
          payments: createdPayments,
          children: childrenSummary,
          parentName: primaryStu.fatherName || "Parent",
        };
      },
      { isolationLevel: "Serializable", timeout: 25000 }
    );

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/certificates");
    revalidatePath("/admin/strength");
    revalidatePath("/student");

    return privateJson(
      {
        deduplicated: result.deduplicated,
        count: result.payments.length,
        familyReceipt: result.receiptNo
          ? {
              receiptNo: result.receiptNo,
              parentName: result.parentName,
              totalAmount: sumAmount,
              totalConcession: sumConcession,
              paymentDate,
              paymentMode,
              recordedBy: actor.actorName,
              children: result.children,
            }
          : null,
      },
      { status: result.deduplicated ? 200 : 201 }
    );
  } catch (error) {
    if (error instanceof ConcessionConflict) return privateJson({ error: error.message }, { status: 409 });
    if (error instanceof RangeError) {
      return privateJson({ error: error.message }, { status: 400 });
    }
    if (["P2034", "P2002"].includes((error as { code?: string }).code || "")) {
      return privateJson(
        {
          error:
            "Another entry was saved simultaneously. Refresh and check receipts before retrying.",
        },
        { status: 409 }
      );
    }
    throw error;
  }
}
