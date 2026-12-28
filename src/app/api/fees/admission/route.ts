import { checkConcession, ConcessionConflict } from "@/lib/fee-setup";
import {billKey} from "@/lib/fee-setup";
import {feeSessionForWrite,defaultFeeSession} from "@/lib/fee-session";
import {sessionOfMonth} from "@/lib/constants";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import {
  isValidEffectiveMonth,
  parseNonNegativeRupees,
} from "@/lib/fee-setup";
import {
  CLASS_ORDER,
  GENDER_OPTIONS,
  TRANSPORT_ROUTES,
  getSubjectsForClass,
} from "@/lib/constants";
import { revalidatePath } from "next/cache";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { createFeePaymentWithUniqueReceipt } from "@/lib/fee-receipt-seq";

export const dynamic = "force-dynamic";

function cleanText(val: unknown): string {
  return typeof val === "string" ? val.trim().replace(/\s+/g, " ") : "";
}

async function allocateNextReferenceId(prisma:Prisma.TransactionClient): Promise<string> {
  const allIds = await prisma.student.findMany({
    where: { referenceId: { startsWith: "EMPHSS-" } },
    select: { referenceId: true },
  });
  const usedNumbers = new Set<number>();
  for (const row of allIds) {
    const match = row.referenceId.match(/^EMPHSS-(\d+)$/);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > 0) usedNumbers.add(num);
    }
  }
  let nextNumber = 1;
  while (usedNumbers.has(nextNumber)) {
    nextNumber += 1;
  }
  return `EMPHSS-${String(nextNumber).padStart(3, "0")}`;
}

export async function GET(request:Request) {
  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const sessionYear=new URL(request.url).searchParams.get("session") || await defaultFeeSession();
  const [admissionBills, admissionPayments] = await Promise.all([
    prisma.feeBill.findMany({
      where: {sessionYear, billingMonth:{in:["ADMISSION-FEE",billKey("ADMISSION-FEE",sessionYear)]} },
      orderBy: { createdAt: "desc" },

    }),
    prisma.feePayment.findMany({
      where: {sessionYear, billingMonth: "ADMISSION-FEE", status: "CONFIRMED" },
      orderBy: { createdAt: "desc" },

    }),
  ]);

  const paidByBill = new Map<string, { paid: number; receiptNo: string; paymentDate: string; paymentMode: string }>();
  for (const p of admissionPayments) {
    const cur = paidByBill.get(p.billId);
    if (!cur) {
      paidByBill.set(p.billId, {
        paid: p.amount,
        receiptNo: p.receiptNo,
        paymentDate: p.paymentDate,
        paymentMode: p.paymentMode,
      });
    } else {
      cur.paid += p.amount;
    }
  }

  const studentIds = Array.from(
    new Set(
      admissionBills
        .map((b) => b.studentId)
        .filter((id) => !id.startsWith("manual_"))
    )
  );
  const [students, rates] = await Promise.all([
    studentIds.length > 0
      ? prisma.student.findMany({
          where: { id: { in: studentIds } },
          select: { id: true, fatherName: true, photoData: true, isNewAdmission: true },
        })
      : Promise.resolve([]),
    studentIds.length > 0
      ? prisma.studentFeeRate.findMany({
          where: { studentId: { in: studentIds } },
          orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
  ]);

  const stuMap = new Map(students.map((s) => [s.id, s]));
  const latestRateMap = new Map<string, { tuitionFee: number; transportFee: number | null; effectiveMonth: string }>();
  for (const r of rates) {
    if (sessionOfMonth(r.effectiveMonth)===sessionYear && !latestRateMap.has(r.studentId)) {
      latestRateMap.set(r.studentId, {
        tuitionFee: r.tuitionFee,
        transportFee: r.transportFee,
        effectiveMonth: r.effectiveMonth,
      });
    }
  }

  const records = admissionBills.map((b) => {
    const payInfo = paidByBill.get(b.id);
    const stu = stuMap.get(b.studentId);
    const rate = latestRateMap.get(b.studentId);
    const netTotal = Math.max(0, b.totalAmount - (b.concessionAmount || 0));
    const paidAmount = payInfo?.paid || 0;
    return {
      id: b.id,
      studentId: b.studentId,
      referenceId: b.referenceIdSnapshot,
      studentName: b.studentNameSnapshot,
      fatherName: b.fatherNameSnapshot || stu?.fatherName || "",
      currentClass: b.classSnapshot,
      sessionYear: b.sessionYear,
      isNewAdmission: Boolean(b.isNewAdmission),
      photoPending: stu ? !stu.photoData : true,
      admissionTotal: b.totalAmount,
      concessionAmount: b.concessionAmount || 0,
      paidAmount,
      dueAmount: Math.max(0, netTotal - paidAmount),
      status: b.status,
      receiptNo: payInfo?.receiptNo || "",
      paymentDate: payInfo?.paymentDate || b.createdAt.toISOString().slice(0, 10),
      paymentMode: payInfo?.paymentMode || "",
      monthlyTuition: rate?.tuitionFee ?? null,
      monthlyTransport: rate?.transportFee ?? null,
      effectiveMonth: rate?.effectiveMonth || "",
      createdBy: b.createdBy,
      createdAt: b.createdAt.toISOString(),
    };
  });

  return privateJson({ self: access.actor, records });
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
      { error: "Read-only access. Only Admin or Accountant (Fee Section) can record admissions." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const mode = body?.mode === "readmission" ? "readmission" : "new";

  const sessionYear=await feeSessionForWrite(body?.sessionYear);
  if(!sessionYear) return privateJson({error:"Choose an available fee session."},{status:409});
  const effectiveMonth =
    typeof body?.effectiveMonth === "string" ? body.effectiveMonth.trim() : "";
  const paymentDate =
    typeof body?.paymentDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.paymentDate.trim())
      ? body.paymentDate.trim()
      : new Date().toISOString().slice(0, 10);
  const paymentMode =
    typeof body?.paymentMode === "string" && body.paymentMode.trim()
      ? body.paymentMode.trim()
      : "Offline (Cash)";
  const idempotencyKey =
    typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim().slice(0, 120)
      : `adm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const admissionTotal = parseNonNegativeRupees(body?.admissionTotal) ?? 0;
  const admissionPaid = parseNonNegativeRupees(body?.admissionPaid) ?? 0;
  const admissionConcession = parseNonNegativeRupees(body?.admissionConcession) ?? 0;
  const concessionNote = cleanText(body?.concessionNote).slice(0, 140);

  const monthlyTuition = parseNonNegativeRupees(body?.monthlyTuition);
  const hasTransportFee =
    body?.monthlyTransport !== null &&
    body?.monthlyTransport !== undefined &&
    body?.monthlyTransport !== "";
  const monthlyTransport = hasTransportFee
    ? parseNonNegativeRupees(body?.monthlyTransport)
    : null;
  const feeNote = cleanText(body?.feeNote).slice(0, 180);
  const collectFirstMonth = body?.collectFirstMonth === true;

  if (monthlyTuition === null) {
    return privateJson(
      { error: "Please enter the Monthly Tuition Fee (whole rupees, e.g. 1200)." },
      { status: 400 }
    );
  }
  if (hasTransportFee && monthlyTransport === null) {
    return privateJson(
      { error: "Monthly Transport Fee must be a whole number >= 0, or left empty." },
      { status: 400 }
    );
  }
  if (!isValidEffectiveMonth(effectiveMonth) || sessionOfMonth(effectiveMonth)!==sessionYear) {
    return privateJson(
      { error: "Please select a valid Monthly Fee Effective From month." },
      { status: 400 }
    );
  }
  if (admissionPaid + admissionConcession > admissionTotal && admissionTotal > 0) {
    return privateJson(
      {
        error: `Collected (₹${admissionPaid}) + Concession (₹${admissionConcession}) cannot exceed Total Admission Fee (₹${admissionTotal}).`,
      },
      { status: 400 }
    );
  }

  const actor=access.actor;
  try {
  const result=await prisma.$transaction(async tx=>{
    const prisma=tx;
  // Idempotent replay check
  const priorPayments = await prisma.feePayment.findMany({
    where: { idempotencyKey:{in:[idempotencyKey,idempotencyKey+"_m1"]} },
  });
  const existingPay=priorPayments[0];
  if (existingPay) {
    if(priorPayments.some(p=>p.status!=="CONFIRMED"||p.studentId!==existingPay.studentId)||existingPay.sessionYear!==sessionYear || (mode!=="new" && body.studentId!==existingPay.studentId))
      return privateJson({error:"Payment key already used."},{status:409});
    const student=await tx.student.findUnique({where:{id:existingPay.studentId},select:{studentName:true,referenceId:true,currentClass:true}});
    if(!student)return privateJson({error:"Student unavailable."},{status:409});
    return privateJson({deduplicated:true,student,
      payment:priorPayments.find(p=>p.idempotencyKey===idempotencyKey)??null,
      firstMonthPayment:priorPayments.find(p=>p.idempotencyKey===idempotencyKey+"_m1")??null,
    });
  }

  let targetStudent: {
    id: string;
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    isNewAdmission: boolean;
  };

  if (mode === "new") {
    const studentName = cleanText(body?.studentName).toUpperCase();
    const fatherName = cleanText(body?.fatherName).toUpperCase();
    const motherName = cleanText(body?.motherName).toUpperCase();
    const gender = cleanText(body?.gender);
    const dateOfBirth = cleanText(body?.dateOfBirth);
    const mobileNumber = cleanText(body?.mobileNumber).replace(/\D/g, "");
    const currentClass = cleanText(body?.currentClass);
    const address = cleanText(body?.address).toUpperCase();
    const transportMode =
      body?.transportMode === "School Transport" ? "School Transport" : "Local";
    const vehicleRoute =
      transportMode === "School Transport"
        ? cleanText(body?.vehicleRoute).toUpperCase()
        : "";
    const manualRollRaw = cleanText(body?.rollNumber);

    if (!studentName || studentName.length < 2) {
      return privateJson({ error: "Please enter Student's Full Name." }, { status: 400 });
    }
    if (!fatherName || fatherName.length < 2) {
      return privateJson({ error: "Please enter Father's Name." }, { status: 400 });
    }
    if (!motherName || motherName.length < 2) {
      return privateJson({ error: "Please enter Mother's Name." }, { status: 400 });
    }
    if (!GENDER_OPTIONS.includes(gender as (typeof GENDER_OPTIONS)[number])) {
      return privateJson({ error: "Please select Gender." }, { status: 400 });
    }
    if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return privateJson({ error: "Please enter Date of Birth (DOB)." }, { status: 400 });
    }
    if (!/^\d{10}$/.test(mobileNumber)) {
      return privateJson({ error: "Please enter a valid 10-digit Mobile Number." }, { status: 400 });
    }
    if (!CLASS_ORDER.includes(currentClass as (typeof CLASS_ORDER)[number])) {
      return privateJson({ error: "Please select a valid Class." }, { status: 400 });
    }
    if (!address || address.length < 2) {
      return privateJson({ error: "Please enter Village / Address." }, { status: 400 });
    }
    if (
      transportMode === "School Transport" &&
      !TRANSPORT_ROUTES.includes(vehicleRoute as (typeof TRANSPORT_ROUTES)[number])
    ) {
      return privateJson({ error: "Please select a valid School Transport Route." }, { status: 400 });
    }

    // Prevent accidental duplicate student creation
    const possibleDupes = await prisma.student.findMany({
      where: { dateOfBirth, mobileNumber, status: { in: ["Active", "Pending"] } },
      select: { id: true, studentName: true, referenceId: true },
    });
    const exactDupe = possibleDupes.find(
      (d) => d.studentName.toLowerCase() === studentName.toLowerCase()
    );
    if (exactDupe) {
      return privateJson(
        {
          error: `${studentName} is already registered (${exactDupe.referenceId}). Please use "Existing Student Re-Admission" instead.`,
        },
        { status: 409 }
      );
    }

    // Auto-allocate next available roll number in class if left blank
    let rollNumber = Number.parseInt(manualRollRaw, 10);
    if (Number.isNaN(rollNumber) || rollNumber < 1 || rollNumber > 200) {
      const maxRollRow = await prisma.student.findFirst({
        where: { currentClass, status: { in: ["Active", "Pending"] } },
        orderBy: { rollNumber: "desc" },
        select: { rollNumber: true },
      });
      rollNumber = (maxRollRow?.rollNumber || 0) + 1;
    }

    const subjects = getSubjectsForClass(currentClass).join(", ");

    let createdStudent = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const referenceId = await allocateNextReferenceId(tx);
      try {
        createdStudent = await prisma.student.create({
          data: {
            referenceId,
            studentName,
            fatherName,
            motherName,
            gender,
            dateOfBirth,
            mobileNumber,
            currentClass,
            rollNumber,
            academicYear: sessionYear,
            address,
            transportMode,
            vehicleRoute: transportMode === "School Transport" ? vehicleRoute : null,
            subjects,
            photoData: null, // Student uploads their ID photo later at /register and auto-links!

            isNewAdmission: true,
            status: "Active",
          },
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
            isNewAdmission: true,
          },
        });
        break;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === "P2002" && attempt < 4) continue;
        throw err;
      }
    }

    if (!createdStudent) {
      return privateJson({ error: "Could not allocate Student ID. Please retry." }, { status: 500 });
    }
    targetStudent = createdStudent;
  } else {
    // Existing Student Re-Admission
    const studentId = cleanText(body?.studentId);
    if (!studentId) {
      return privateJson({ error: "Please select an existing student." }, { status: 400 });
    }
    const existingStu = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        fatherName: true,
        currentClass: true,
        isNewAdmission: true,
      },
    });
    if (!existingStu) {
      return privateJson({ error: "Student not found." }, { status: 404 });
    }

    targetStudent = existingStu;
  }

  // 1. Upsert Monthly Fee Rate (automatically settled in Set Fee & Collect Fee!)
  const savedRate = await prisma.studentFeeRate.upsert({
    where: {
      studentId_effectiveMonth: {
        studentId: targetStudent.id,
        effectiveMonth,
      },
    },
    update: {
      tuitionFee: monthlyTuition,
      transportFee: monthlyTransport,
      note: feeNote || (mode === "new" ? "Set at New Admission" : "Updated at Re-Admission"),
      createdBy: actor.actorName,
      createdByRole: actor.actorRole,
    },
    create: {
      studentId: targetStudent.id,
      effectiveMonth,
      tuitionFee: monthlyTuition,
      transportFee: monthlyTransport,
      note: feeNote || (mode === "new" ? "Set at New Admission" : "Updated at Re-Admission"),
      createdBy: actor.actorName,
      createdByRole: actor.actorRole,
    },
  });

  // 2. Always Create/Update Admission Fee Bill (even if ₹0 scholarship/waived so Re-Admissions & New Admissions ALWAYS count in Student Strength!)
  let paymentRecord = null;
  let billRecord = null;
  const effectiveAdmTotal =
    admissionTotal > 0 ? admissionTotal : admissionPaid + admissionConcession;

  {
    let bill = await prisma.feeBill.findUnique({
      where: {
        studentId_billingMonth: {
          studentId: targetStudent.id,
          billingMonth: billKey("ADMISSION-FEE",sessionYear),
        },
      },
    });

    if (mode === "readmission" && admissionConcession > 0 && admissionPaid === 0) {
      checkConcession(body.expectedConcessions, "ADMISSION-FEE", bill?.concessionAmount ?? 0);
    }
    if (!bill) {
      bill = await prisma.feeBill.create({
        data: {
          studentId: targetStudent.id,
          billingMonth: billKey("ADMISSION-FEE",sessionYear),
          sessionYear,
          tuitionAmount: effectiveAdmTotal,
          transportAmount: null,
          totalAmount: effectiveAdmTotal,
          concessionAmount: admissionConcession,
          concessionNote:
            admissionConcession > 0
              ? concessionNote || "Admission Concession"
              : null,
          status: effectiveAdmTotal === 0 ? "PAID" : "UNPAID",
          studentNameSnapshot: targetStudent.studentName,
          fatherNameSnapshot: targetStudent.fatherName,
          referenceIdSnapshot: targetStudent.referenceId,
          classSnapshot: targetStudent.currentClass,
          isNewAdmission: mode === "new",
          createdBy: actor.actorName,
        },
      });
    } else {
      const sameSession=bill.sessionYear===sessionYear;
      if(!sameSession)throw new RangeError("Admission session mismatch.");
      const paid=(await tx.feePayment.aggregate({where:{billId:bill.id,status:"CONFIRMED"},_sum:{amount:true}}))._sum.amount||0;
      if(paid+bill.concessionAmount+admissionPaid+admissionConcession>Math.max(bill.totalAmount,effectiveAdmTotal))
        throw new RangeError("Payment exceeds the outstanding admission charge.");
      const nextConc = (bill.concessionAmount || 0) + admissionConcession;
      bill = await prisma.feeBill.update({
        where: { id: bill.id },
        data: {
          sessionYear,
          totalAmount: sameSession
            ? Math.max(bill.totalAmount, effectiveAdmTotal)
            : effectiveAdmTotal,
          tuitionAmount: sameSession
            ? Math.max(bill.tuitionAmount, effectiveAdmTotal)
            : effectiveAdmTotal,
          concessionAmount: nextConc,
          ...(admissionConcession > 0
            ? { concessionNote: concessionNote || bill.concessionNote || "Admission Concession" }
            : {}),
          isNewAdmission: mode === "new",
          classSnapshot: targetStudent.currentClass,
          studentNameSnapshot: targetStudent.studentName,
          fatherNameSnapshot: targetStudent.fatherName,
          referenceIdSnapshot: targetStudent.referenceId,
        },
      });
    }

    if (admissionPaid > 0) {
      const allocatedAdm = await createFeePaymentWithUniqueReceipt(
        prisma,
        paymentDate.slice(0, 4),
        (receiptNo) =>
          prisma.feePayment.create({
            data: {
              billId: bill.id,
              studentId: targetStudent.id,
              billingMonth: "ADMISSION-FEE",
              sessionYear,
              amount: admissionPaid,
              paymentMode,
              paymentDate,
              receiptNo,
              idempotencyKey,
              status: "CONFIRMED",
              recordedBy: actor.actorName,
              recordedByRole: actor.actorRole,
            },
          })
      );
      paymentRecord = allocatedAdm.result;
      const receiptNo = allocatedAdm.receiptNo;

      await prisma.financeEntry.create({
        data: {
          entryType: "INCOME",
          category: mode === "new" ? "New Student Admission" : "Student Re-Admission",
          billingMonth: paymentDate.slice(0, 7),
          amount: admissionPaid,
          entryDate: paymentDate,
          paymentMode,
          description: `${mode === "new" ? "New Admission" : "Re-Admission"} Receipt ${receiptNo} — ${targetStudent.studentName} (${targetStudent.currentClass}, ${sessionYear}) [${targetStudent.referenceId}]`,
          recordedBy: actor.actorName,
          recordedByRole: actor.actorRole,
          source: "FEE_REGISTER",
          feePaymentId: paymentRecord.id,
          studentId: targetStudent.id,
          studentRefId: targetStudent.referenceId,
          studentName: targetStudent.studentName,
          studentClass: targetStudent.currentClass,
          sessionYear,
        },
      });
    }

    const totalConfirmed =
      (
        await prisma.feePayment.aggregate({
          where: { billId: bill.id, sessionYear, status: "CONFIRMED" },
          _sum: { amount: true },
        })
      )._sum.amount || 0;
    const netTarget = Math.max(0, bill.totalAmount - (bill.concessionAmount || 0));
    const finalStatus =
      effectiveAdmTotal === 0 ||
      (totalConfirmed >= netTarget && (netTarget > 0 || (bill.concessionAmount || 0) > 0))
        ? "PAID"
        : totalConfirmed > 0
          ? "PARTIAL"
          : "UNPAID";

    billRecord = await prisma.feeBill.update({
      where: { id: bill.id },
      data: { status: finalStatus },
    });
  }

  // 3. Optional: Also collect 1st Month Fee (Start Month, e.g. March) today in one go!
  let firstMonthPayment = null;
  const firstMonthTotal = savedRate.tuitionFee + (savedRate.transportFee ?? 0);
  if (collectFirstMonth && firstMonthTotal > 0) {
    let mBill = await prisma.feeBill.findUnique({
      where: {
        studentId_billingMonth: {
          studentId: targetStudent.id,
          billingMonth: effectiveMonth,
        },
      },
    });
    if (!mBill) {
      mBill = await prisma.feeBill.create({
        data: {
          studentId: targetStudent.id,
          billingMonth: effectiveMonth,
          sessionYear,
          tuitionAmount: savedRate.tuitionFee,
          transportAmount: savedRate.transportFee,
          totalAmount: firstMonthTotal,
          status: "UNPAID",
          studentNameSnapshot: targetStudent.studentName,
          fatherNameSnapshot: targetStudent.fatherName,
          referenceIdSnapshot: targetStudent.referenceId,
          classSnapshot: targetStudent.currentClass,
          createdBy: actor.actorName,
        },
      });
    }

    const mAlreadyPaid =
      (
        await prisma.feePayment.aggregate({
          where: { billId: mBill.id, status: "CONFIRMED" },
          _sum: { amount: true },
        })
      )._sum.amount || 0;
    const mRemaining = Math.max(
      0,
      mBill.totalAmount - (mBill.concessionAmount || 0) - mAlreadyPaid
    );

    if (mRemaining > 0) {
      const allocatedFirst = await createFeePaymentWithUniqueReceipt(
        prisma,
        paymentDate.slice(0, 4),
        (mReceiptNo) =>
          prisma.feePayment.create({
            data: {
              billId: mBill.id,
              studentId: targetStudent.id,
              billingMonth: effectiveMonth,
              sessionYear,
              amount: mRemaining,
              paymentMode,
              paymentDate,
              receiptNo: mReceiptNo,
              idempotencyKey: `${idempotencyKey}_m1`,
              status: "CONFIRMED",
              recordedBy: actor.actorName,
              recordedByRole: actor.actorRole,
            },
          })
      );
      firstMonthPayment = allocatedFirst.result;
      const mReceiptNo = allocatedFirst.receiptNo;

      await prisma.financeEntry.create({
        data: {
          entryType: "INCOME",
          category: "Student Fee",
          billingMonth: paymentDate.slice(0, 7),
          amount: mRemaining,
          entryDate: paymentDate,
          paymentMode,
          description: `Fee Receipt ${mReceiptNo} — ${targetStudent.studentName} (${targetStudent.currentClass}, ${effectiveMonth}, ${sessionYear}) [${targetStudent.referenceId}]`,
          recordedBy: actor.actorName,
          recordedByRole: actor.actorRole,
          source: "FEE_REGISTER",
          feePaymentId: firstMonthPayment.id,
          studentId: targetStudent.id,
          studentRefId: targetStudent.referenceId,
          studentName: targetStudent.studentName,
          studentClass: targetStudent.currentClass,
          sessionYear,
        },
      });

      await prisma.feeBill.update({
        where: { id: mBill.id },
        data: { status: "PAID" },
      });
    }
  }



  return privateJson(
    {
      ok: true,
      mode,
      student: targetStudent,
      rate: {
        ...savedRate,
        totalFee: savedRate.tuitionFee + (savedRate.transportFee ?? 0),
      },
      bill: billRecord,
      payment: paymentRecord
        ? {
            ...paymentRecord,
            createdAt: paymentRecord.createdAt.toISOString(),
            reversedAt: null,
          }
        : null,
      firstMonthPayment: firstMonthPayment
        ? {
            ...firstMonthPayment,
            createdAt: firstMonthPayment.createdAt.toISOString(),
            reversedAt: null,
          }
        : null,
    },
    { status: 201 }
  );
  },{isolationLevel:"Serializable",timeout:20000});
    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/strength");
    revalidatePath("/admin/admissions");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/certificates");
    revalidatePath("/student");
    return result;
  } catch(e){
    if (e instanceof ConcessionConflict) return privateJson({ error: e.message }, { status: 409 });
    if(e instanceof RangeError)return privateJson({error:e.message},{status:400});
    if(["P2034","P2002"].includes((e as {code?:string}).code||""))return privateJson({error:"Another entry was saved. Refresh and verify before retrying."},{status:409});
    throw e;
  }
}
