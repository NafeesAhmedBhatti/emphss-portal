import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function isAuthorizedMonitor(): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  if (session.role === "admin") return true;
  if (session.role === "teacher" && session.teacherId) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: session.teacherId },
      select: { isActive: true, roleSummary: true, pinVersion: true },
    });
    if (
      teacher &&
      teacher.isActive &&
      teacher.pinVersion === session.tv &&
      /principal|office|admin|record|fee/i.test(teacher.roleSummary || "")
    ) {
      return true;
    }
  }
  return false;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthorizedMonitor())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const student = await prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      referenceId: true,
      rollNumber: true,
      studentName: true,
      fatherName: true,
      motherName: true,
      gender: true,
      dateOfBirth: true,
      mobileNumber: true,
      currentClass: true,
      academicYear: true,
      subjects: true,
      address: true,
      transportMode: true,
      vehicleRoute: true,
      status: true,
      previousBalance: true,
      admissionFee: true,
      photoData: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const [bills, payments, awardRolls] = await Promise.all([
    prisma.feeBill.findMany({
      where: { studentId: student.id },
      orderBy: { billingMonth: "desc" },
      select: {
        id: true,
        billingMonth: true,
        totalAmount: true,
        concessionAmount: true,
        status: true,
      },
    }),
    prisma.feePayment.findMany({
      where: { studentId: student.id, status: "CONFIRMED" },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        receiptNo: true,
        billingMonth: true,
        amount: true,
        paymentMode: true,
        paymentDate: true,
      },
    }),
    prisma.awardRoll.findMany({
      where: { className: student.currentClass },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        examName: true,
        session: true,
        maxMarksPerSubject: true,
        subjectsJson: true,
        marksJson: true,
        isPublished: true,
      },
    }),
  ]);

  let totalBilled = 0;
  let totalConcession = 0;
  for (const b of bills) {
    totalBilled += b.totalAmount;
    totalConcession += b.concessionAmount || 0;
  }
  const [allPaymentsSum, admissionPaymentsSum] = await Promise.all([
    prisma.feePayment.aggregate({
      where: { studentId: student.id, status: "CONFIRMED" },
      _sum: { amount: true },
    }),
    prisma.feePayment.aggregate({
      where: {
        studentId: student.id,
        billingMonth: "ADMISSION-FEE",
        status: "CONFIRMED",
      },
      _sum: { amount: true },
    }),
  ]);
  const totalPaid = allPaymentsSum._sum.amount ?? 0;
  const admissionPaid = admissionPaymentsSum._sum.amount ?? 0;
  const admissionDue = Math.max(0, student.admissionFee || 0);
  const previousBalance = Math.max(0, student.previousBalance || 0);

  const admissionStatus =
    student.status !== "Active"
      ? "Pending Approval"
      : admissionDue > 0
      ? "Admission Fee Pending"
      : admissionPaid > 0
      ? "Admission Completed"
      : "Enrolled (Active)";

  const totalNetBilled = Math.max(0, totalBilled - totalConcession);
  const totalDue = Math.max(0, totalNetBilled - totalPaid);

  const exams = awardRolls
    .map((roll) => {
      try {
        const subjects = JSON.parse(roll.subjectsJson) as string[];
        const marksMap = JSON.parse(roll.marksJson) as Record<
          string,
          Record<string, string>
        >;
        const stuMarks = marksMap[student.id] || marksMap[student.referenceId];
        if (!stuMarks) return null;
        let obtained = 0;
        let maxTotal = 0;
        const subjectRows = subjects.map((sub) => {
          const raw = stuMarks[sub] ?? "";
          const num = Number(raw);
          if (!Number.isNaN(num) && raw !== "") {
            obtained += num;
            maxTotal += roll.maxMarksPerSubject;
          }
          return { subject: sub, marks: raw || "—" };
        });
        const pct = maxTotal > 0 ? Math.round((obtained / maxTotal) * 100) : 0;
        return {
          id: roll.id,
          examName: roll.examName,
          session: roll.session,
          isPublished: roll.isPublished,
          obtained,
          maxTotal,
          pct,
          subjects: subjectRows,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  return NextResponse.json({
    student,
    admission: {
      status: admissionStatus,
      admissionPaid,
      admissionDue,
      previousBalance,
    },
    feeSummary: {
      totalBilled,
      totalConcession,
      totalPaid,
      totalDue,
      bills,
      payments,
    },
    exams,
  });
}
