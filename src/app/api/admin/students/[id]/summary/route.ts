import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canReadAwardRoll, getAuthorizedTeacher, hasSchoolWideMonitoringAccess } from "@/lib/teacher-authz";
import { getSession } from "@/lib/auth";
import { computeStudentAttendanceSummary } from "@/lib/attendance";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  const authz = session && await getAuthorizedTeacher(session);
  if (!authz || !hasSchoolWideMonitoringAccess(authz)) {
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
      createdAt: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const canViewResults = canReadAwardRoll(authz, student.currentClass);
  const [bills, payments, awardRolls, attendanceRows, schoolHolidays] = await Promise.all([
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
    canViewResults ? prisma.awardRoll.findMany({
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
    }) : [],
    prisma.studentAttendance.findMany({
      where: { studentId: student.id, session: student.academicYear },
      select: { date: true, status: true },
    }),
    prisma.schoolHoliday.findMany({
      where: { session: student.academicYear },
      select: { date: true },
    }),
  ]);

  const admittedDateIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(student.createdAt);
  const attendanceSummary = computeStudentAttendanceSummary(attendanceRows, {
    holidaysSet: new Set(schoolHolidays.map((h) => h.date)),
    admittedDateIso,
  });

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
          const hasNum = !Number.isNaN(num) && raw.trim() !== "";
          if (hasNum) {
            obtained += num;
            maxTotal += roll.maxMarksPerSubject;
          }
          return {
            subject: sub,
            marks: raw || "—",
            numericMark: hasNum ? num : null,
            maxMarks: roll.maxMarksPerSubject,
          };
        });
        const pct = maxTotal > 0 ? Math.round((obtained / maxTotal) * 100) : 0;
        return {
          id: roll.id,
          examName: roll.examName,
          session: roll.session,
          isPublished: roll.isPublished,
          maxMarksPerSubject: roll.maxMarksPerSubject,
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
    canViewResults,
    exams,
    attendanceSummary,
  });
}
