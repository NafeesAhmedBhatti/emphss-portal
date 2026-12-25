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

function currentMonthIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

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
    : currentMonthIso();

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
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
        return {
          ...s,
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
      currentClass: true,
      rollNumber: true,
      transportMode: true,
      vehicleRoute: true,
      previousBalance: true,
      admissionFee: true,
    },
  });

  const studentIds = students.map((s) => s.id);
  const [rates, prevBills, prevPayments] =
    studentIds.length > 0
      ? await Promise.all([
          prisma.studentFeeRate.findMany({
            where: { studentId: { in: studentIds } },
            orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
          }),
          prisma.feeBill.findMany({
            where: {
              studentId: { in: studentIds },
              billingMonth: "PREVIOUS-BALANCE",
            },
            select: { studentId: true, concessionAmount: true },
          }),
          prisma.feePayment.findMany({
            where: {
              studentId: { in: studentIds },
              billingMonth: "PREVIOUS-BALANCE",
              status: "CONFIRMED",
            },
            select: { studentId: true, amount: true },
          }),
        ])
      : [[], [], []];

  const prevConcByStu = new Map<string, number>();
  for (const pb of prevBills) {
    prevConcByStu.set(
      pb.studentId,
      (prevConcByStu.get(pb.studentId) || 0) + (pb.concessionAmount || 0)
    );
  }
  const prevPaidByStu = new Map<string, number>();
  for (const pp of prevPayments) {
    prevPaidByStu.set(
      pp.studentId,
      (prevPaidByStu.get(pp.studentId) || 0) + (pp.amount || 0)
    );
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
      const openingPrev = s.previousBalance || 0;
      const remainingPrev = Math.max(
        0,
        openingPrev - (prevConcByStu.get(s.id) || 0) - (prevPaidByStu.get(s.id) || 0)
      );
      return {
        ...s,
        openingPreviousBalance: openingPrev,
        previousBalance: remainingPrev,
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

  if (prevBalInput !== null || admFeeInput !== null) {
    await prisma.student.update({
      where: { id: student.id },
      data: {
        ...(prevBalInput !== null ? { previousBalance: prevBalInput } : {}),
        ...(admFeeInput !== null ? { admissionFee: admFeeInput } : {}),
      },
    });
  }

  const created = await prisma.studentFeeRate.create({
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

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const before = sb.rates.length;
    sb.rates = sb.rates.filter((r) => r.studentId !== studentId);
    writeSandbox(sb);
    return privateJson({ ok: true, deletedCount: before - sb.rates.length });
  }

  const deleted = await prisma.studentFeeRate.deleteMany({
    where: { studentId },
  });

  return privateJson({ ok: true, deletedCount: deleted.count });
}
