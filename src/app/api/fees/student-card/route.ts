import {billKind} from "@/lib/fee-setup";
import {sessionRange,firstFullSession,operationalSession} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getStudentSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { cardRate } from "@/lib/fee-setup";
import { getSessionMonths, getCurrentIstMonth } from "@/lib/constants";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  recomputeBillStatus,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const stuSession = await getStudentSession();
    if (!stuSession) {
      return privateJson(
        { error: "Please verify your student details first." },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const asOfMonth =
      (isLocalFeeSandboxEnabled() && searchParams.get("asOfMonth")) ||
      getCurrentIstMonth();

    if (isLocalFeeSandboxEnabled()) {
      const sb = readSandbox();
      const student = sb.students.find((s) => s.id === stuSession.studentId);
      if (!student) {
        return privateJson(
          { error: "Student record not found." },
          { status: 404 },
        );
      }

      const studentRates = sb.rates.filter((r) => r.studentId === student.id);
      const currentRate = cardRate(studentRates, asOfMonth);

      const studentBills = sb.bills
        .filter((b) => b.studentId === student.id)
        .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth))
        .map((b) => {
          const calc = recomputeBillStatus(b, sb.payments);
          const isFuture = b.billingMonth > asOfMonth;
          return {
            ...b,
            paidAmount: calc.paidAmount,
            dueAmount: calc.dueAmount,
            status: calc.status,
            isFuture,
          };
        });

      const paidTotal = studentBills.reduce((s, b) => s + b.paidAmount, 0);
      const dueNow = studentBills
        .filter((b) => !b.isFuture)
        .reduce((s, b) => s + b.dueAmount, 0);
      const futureCharges = studentBills
        .filter((b) => b.isFuture)
        .reduce((s, b) => s + b.dueAmount, 0);
      const sessionBalance = dueNow + futureCharges;

      const receipts = sb.payments
        .filter((p) => p.studentId === student.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return privateJson({
        student: {
          id: student.id,
          referenceId: student.referenceId,
          studentName: student.studentName,
          fatherName: student.fatherName,
          currentClass: student.currentClass,
          rollNumber: student.rollNumber,
          academicYear: student.academicYear,
        },
        asOfMonth,
        currentRate,
        summary: {
          paidTotal,
          dueNow,
          futureCharges,
          sessionBalance,
        },
        bills: studentBills,
        receipts,
      });
    }

    // Production PostgreSQL path
    const settings = await prisma.schoolSettings.findUniqueOrThrow({
      where: { id: "main" },
      select: { currentSession: true, feeCardOpen: true },
    });
    if (!settings.feeCardOpen)
      return privateJson(
        { error: "Digital fee card is currently closed." },
        { status: 403 },
      );
    if(settings.currentSession<firstFullSession)
      return privateJson({error:"Digital fees start with the 2027–28 session."},{status:403});
    const availableSessions=sessionRange(operationalSession(settings.currentSession),2027,0).reverse();
    const sessionYear=searchParams.get("session") || settings.currentSession;
    if(!availableSessions.includes(sessionYear))return privateJson({error:"Session unavailable."},{status:400});
    const months = getSessionMonths(sessionYear).map((m) => m.ym);
    const student = await prisma.student.findFirst({
      where: {
        id: stuSession.studentId,
        referenceId: stuSession.referenceId,
        status: "Active",
        portalAccessRevoked: false,
      },
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        fatherName: true,
        currentClass: true,
        rollNumber: true,
        academicYear: true,

      },
    });

    if (!student) {
      return privateJson(
        { error: "Student record not found." },
        { status: 404 },
      );
    }

    const [rates, rawBills, payments] = await Promise.all([
      prisma.studentFeeRate.findMany({
        where: { studentId: student.id },
        orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
      }),
      prisma.feeBill.findMany({
        where: { studentId: student.id, sessionYear },
        orderBy: { billingMonth: "asc" },
      }),
      prisma.feePayment.findMany({
        where: { studentId: student.id, sessionYear },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const bills=rawBills.map(b=>({...b,billingMonth:billKind(b.billingMonth)}));
    const monthlyRates = Object.fromEntries(
      months.map((m) => [m, cardRate(rates, m)]),
    );
    const currentRate =
      monthlyRates[
        months.find((m) => m >= asOfMonth) ?? months[months.length - 1]
      ];
    const prevPaid = payments
      .filter(
        (p) =>
          p.billingMonth === "PREVIOUS-BALANCE" && p.status === "CONFIRMED",
      )
      .reduce((sum, p) => sum + p.amount, 0);
    const prevConc = bills
      .filter((b) => b.billingMonth === "PREVIOUS-BALANCE")
      .reduce((sum, b) => sum + (b.concessionAmount || 0), 0);
    const prevOpening = bills.find(b=>b.billingMonth==="PREVIOUS-BALANCE")?.totalAmount ?? 0;
    const prevRemaining = Math.max(0, prevOpening - prevConc - prevPaid);

    const admPaid = payments
      .filter(
        (p) => p.billingMonth === "ADMISSION-FEE" && p.status === "CONFIRMED",
      )
      .reduce((sum, p) => sum + p.amount, 0);
    const admConc = bills
      .filter((b) => b.billingMonth === "ADMISSION-FEE")
      .reduce((sum, b) => sum + (b.concessionAmount || 0), 0);
    const admSet = bills.find(b=>b.billingMonth==="ADMISSION-FEE")?.totalAmount ?? 0;
    const admRemaining = Math.max(0, admSet - admConc - admPaid);
    const admStatus: "CONFIRMED" | "PENDING" =
      (admPaid > 0 || admConc > 0) && admRemaining === 0
        ? "CONFIRMED"
        : "PENDING";

    const studentBills = bills
      .filter((b) => months.includes(b.billingMonth))
      .map((b) => {
        const confirmedPaid = payments
          .filter((p) => p.billId === b.id && p.status === "CONFIRMED")
          .reduce((sum, p) => sum + p.amount, 0);
        const concession = b.concessionAmount || 0;
        const netTotal = Math.max(0, b.totalAmount - concession);
        const dueAmount = Math.max(0, netTotal - confirmedPaid);
        const status: "PAID" | "PARTIAL" | "UNPAID" =
          dueAmount === 0 && (netTotal > 0 || concession > 0)
            ? "PAID"
            : confirmedPaid > 0
              ? "PARTIAL"
              : "UNPAID";
        const isFuture = b.billingMonth > asOfMonth;
        return {
          ...b,
          paidAmount: confirmedPaid,
          dueAmount,
          status,
          isFuture,
        };
      });

    const paidTotal =
      studentBills.reduce((s, b) => s + b.paidAmount, 0) + prevPaid + admPaid;
    const dueNow =
      studentBills
        .filter((b) => !b.isFuture)
        .reduce((s, b) => s + b.dueAmount, 0) +
      prevRemaining +
      admRemaining;
    const futureCharges = studentBills
      .filter((b) => b.isFuture)
      .reduce((s, b) => s + b.dueAmount, 0);
    const sessionBalance = dueNow + futureCharges;

    return privateJson({
      student: { ...student, academicYear: sessionYear, currentClass:bills[0]?.classSnapshot || student.currentClass },
      availableSessions,
      monthlyRates,
      asOfMonth,
      currentRate,
      admissionFee: {
        setAmount: admSet,
        paid: admPaid,
        remaining: admRemaining,
        status: admStatus,
      },
      previousBalance: {
        opening: prevOpening,
        paid: prevPaid,
        remaining: prevRemaining,
      },
      summary: {
        paidTotal,
        dueNow,
        futureCharges,
        sessionBalance,
      },
      bills: studentBills,
      receipts: payments
        .filter(
          (p) =>
            p.status==="CONFIRMED" && p.amount>0 && (months.includes(p.billingMonth) ||
            p.billingMonth === "ADMISSION-FEE" ||
            p.billingMonth === "PREVIOUS-BALANCE"),
        )
        .map((p) => ({
          id:p.id,billingMonth:p.billingMonth,amount:p.amount,receiptNo:p.receiptNo,paymentDate:p.paymentDate,
          paymentMode:p.paymentMode,status:p.status,recordedBy:p.recordedBy,
          createdAt: p.createdAt.toISOString(),
        })),
    });
  } catch (err) {
    console.error("student-card GET error:", err);
    return privateJson(
      { error: "Unable to load your fee card right now. Please try again." },
      { status: 500 },
    );
  }
}
