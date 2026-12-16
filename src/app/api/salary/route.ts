import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import {
  calculateHalfDayMetrics,
  computeMonthlySalaryBreakdown,
  countApprovedLeaveDaysInMonth,
  formatTime12h,
  getDaysInMonth,
  getSalaryCapabilities,
  hasSalaryManagementAccess,
  parseTimeToMinutes,
} from "@/lib/salary";
import { createNotificationAndDispatchPush } from "@/lib/web-push";

function normalizeMonth(raw: string | null | undefined): string {
  if (raw && /^\d{4}-\d{2}$/.test(raw.trim())) return raw.trim();
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const billingMonth = normalizeMonth(searchParams.get("month"));
  const caps = getSalaryCapabilities(authz);
  const canManage = caps.canViewPayroll;

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: {
      currentSession: true,
      salarySchoolStart: true,
      salarySchoolEnd: true,
    },
  });

  const schoolStart = settings?.salarySchoolStart || "08:20";
  const schoolEnd = settings?.salarySchoolEnd || "14:00";

  const teacherWhere = canManage
    ? { isActive: true }
    : { id: authz.teacher?.id || "__none__", isActive: true };

  const [teachers, leaves, adjustments, invoices] = await Promise.all([
    prisma.teacher.findMany({
      where: teacherWhere,
      orderBy: [{ fullName: "asc" }],
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        roleSummary: true,
        monthlySalary: true,
      },
    }),
    prisma.teacherLeave.findMany({
      where: canManage
        ? { status: "Approved" }
        : { teacherId: authz.teacher?.id || "__none__", status: "Approved" },
      select: {
        teacherId: true,
        fromDate: true,
        toDate: true,
        status: true,
      },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      where: canManage
        ? { billingMonth }
        : { teacherId: authz.teacher?.id || "__none__", billingMonth },
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.teacherSalaryInvoice.findMany({
      where: canManage
        ? { billingMonth }
        : { teacherId: authz.teacher?.id || "__none__", billingMonth },
      orderBy: [{ teacherName: "asc" }],
    }),
  ]);

  const invoiceMap = new Map(invoices.map((inv) => [inv.teacherId, inv]));

  const staffRows = teachers.map((t) => {
    const tLeaves = leaves.filter((l) => l.teacherId === t.id);
    const tAdj = adjustments.filter((a) => a.teacherId === t.id);
    const approvedLeaveDays = countApprovedLeaveDaysInMonth(
      tLeaves,
      billingMonth
    );
    const manualFullDays = tAdj.filter((a) => a.kind === "FULL_DAY").length;
    const halfDayAdjs = tAdj.filter((a) => a.kind === "HALF_DAY");

    const breakdown = computeMonthlySalaryBreakdown({
      billingMonth,
      baseSalary: t.monthlySalary || 0,
      approvedLeaveDays,
      manualFullDays,
      halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
    });

    const inv = invoiceMap.get(t.id) || null;

    return {
      teacher: t,
      breakdown,
      adjustments: tAdj.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      })),
      invoice: inv
        ? {
            ...inv,
            paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
            createdAt: inv.createdAt.toISOString(),
            updatedAt: inv.updatedAt.toISOString(),
          }
        : null,
    };
  });

  return privateJson({
    billingMonth,
    canManage,
    capabilities: caps,
    timing: {
      schoolStart,
      schoolEnd,
    },
    currentSession: settings?.currentSession || "2026-27",
    staff: staffRows,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  const caps = getSalaryCapabilities(authz);
  if (!caps.canViewPayroll) {
    return privateJson(
      {
        error:
          "Only Admin, Fee Section (Mr. Aaqib), Principal (Mr. Kafayat), and Record Section (Mr. Khalid) can access payroll.",
      },
      { status: 403 }
    );
  }

  const actorName = authz?.isAdmin
    ? "School Administration"
    : authz?.teacher?.fullName || "Management";
  const actorRole = authz?.isAdmin
    ? "Admin"
    : authz?.teacher?.roleSummary || "Management";

  try {
    const body = await request.json();
    const action = typeof body.action === "string" ? body.action.trim() : "";

    // 1. Set Teacher Monthly Base Salary (ONLY Aaqib Sir / Fee Section & Admin)
    if (action === "set_salary") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can set teacher salaries." },
          { status: 403 }
        );
      }
      const teacherId = String(body.teacherId || "").trim();
      const monthlySalary = Math.max(
        0,
        Math.min(500_000, Math.round(Number(body.monthlySalary) || 0))
      );
      if (!teacherId) {
        return privateJson({ error: "Teacher ID required." }, { status: 400 });
      }
      const updated = await prisma.teacher.update({
        where: { id: teacherId },
        data: { monthlySalary },
        select: { id: true, fullName: true, monthlySalary: true },
      });
      return privateJson({ teacher: updated });
    }

    // 2. Update School Timing (ONLY Aaqib Sir / Fee Section & Admin)
    if (action === "set_timing") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can change school timing." },
          { status: 403 }
        );
      }
      const schoolStart = String(body.schoolStart || "08:20").trim();
      const schoolEnd = String(body.schoolEnd || "14:00").trim();
      const sM = parseTimeToMinutes(schoolStart);
      const eM = parseTimeToMinutes(schoolEnd);
      if (sM === null || eM === null || eM - sM < 60) {
        return privateJson(
          { error: "Please provide valid school start & end times." },
          { status: 400 }
        );
      }
      await prisma.schoolSettings.update({
        where: { id: "main" },
        data: { salarySchoolStart: schoolStart, salarySchoolEnd: schoolEnd },
      });
      return privateJson({ schoolStart, schoolEnd });
    }

    // 3. Add Half-Day (Exact Departure Time) or Manual Extra Leave
    if (action === "add_adjustment") {
      const teacherId = String(body.teacherId || "").trim();
      const entryDate = String(body.entryDate || "").trim();
      const kind = body.kind === "FULL_DAY" ? "FULL_DAY" : "HALF_DAY";
      const departureTime = String(body.departureTime || "").trim();
      const note = String(body.note || "").trim().slice(0, 200);

      if (!teacherId || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
        return privateJson(
          { error: "Valid teacher and date (YYYY-MM-DD) are required." },
          { status: 400 }
        );
      }

      const billingMonth = entryDate.slice(0, 7);
      const [teacher, settings, existingPaid] = await Promise.all([
        prisma.teacher.findUnique({
          where: { id: teacherId },
          select: { id: true, monthlySalary: true },
        }),
        prisma.schoolSettings.findUnique({
          where: { id: "main" },
          select: { salarySchoolStart: true, salarySchoolEnd: true },
        }),
        prisma.teacherSalaryInvoice.findUnique({
          where: { teacherId_billingMonth: { teacherId, billingMonth } },
          select: { status: true },
        }),
      ]);

      if (!teacher) {
        return privateJson({ error: "Teacher not found." }, { status: 404 });
      }
      if (existingPaid?.status === "PAID") {
        return privateJson(
          { error: "Cannot add deductions because this teacher's salary for this month is already Paid." },
          { status: 409 }
        );
      }

      const schoolStart = settings?.salarySchoolStart || "08:20";
      const schoolEnd = settings?.salarySchoolEnd || "14:00";
      const daysInMonth = getDaysInMonth(billingMonth);

      let missedMinutes = 0;
      let totalMinutes = 340;
      let deductionAmount = 0;

      if (kind === "HALF_DAY") {
        if (parseTimeToMinutes(departureTime) === null) {
          return privateJson(
            { error: "Please enter the departure time for half-day." },
            { status: 400 }
          );
        }
        const metrics = calculateHalfDayMetrics({
          baseSalary: teacher.monthlySalary || 0,
          daysInMonth,
          departureTime,
          schoolStartTime: schoolStart,
          schoolEndTime: schoolEnd,
        });
        missedMinutes = metrics.missedMinutes;
        totalMinutes = metrics.totalMinutes;
        deductionAmount = metrics.deductionAmount;
      }

      const created = await prisma.teacherSalaryAdjustment.create({
        data: {
          teacherId,
          billingMonth,
          entryDate,
          kind,
          departureTime: kind === "HALF_DAY" ? departureTime : "",
          schoolStartTime: schoolStart,
          schoolEndTime: schoolEnd,
          missedMinutes,
          totalMinutes,
          deductionAmount,
          note,
          recordedBy: actorName,
        },
      });

      // Immediately notify the teacher so their My Salary & notifications update right away
      try {
        await createNotificationAndDispatchPush({
          targetType: "TEACHER",
          targetValue: teacherId,
          title:
            kind === "HALF_DAY"
              ? `Half-Day Recorded (${entryDate})`
              : `Extra Leave Recorded (${entryDate})`,
          message:
            kind === "HALF_DAY"
              ? `Left early at ${formatTime12h(departureTime)} (${missedMinutes} mins missed). ₹${deductionAmount.toLocaleString("en-IN")} updated in My Salary.`
              : `Full-day absence recorded for ${entryDate}. Updated in My Salary.`,
          category: "GENERAL",
          senderName: actorName,
          linkUrl: "/teacher/dashboard",
        });
      } catch {
        // ignore push errors
      }

      return privateJson(
        { adjustment: { ...created, createdAt: created.createdAt.toISOString() } },
        { status: 201 }
      );
    }

    // 4. Delete an Adjustment (blocked if month's salary is already Paid)
    if (action === "delete_adjustment") {
      const id = String(body.id || "").trim();
      if (!id) {
        return privateJson({ error: "Adjustment ID required." }, { status: 400 });
      }
      const existingAdj = await prisma.teacherSalaryAdjustment.findUnique({
        where: { id },
        select: { teacherId: true, billingMonth: true },
      });
      if (!existingAdj) {
        return privateJson({ error: "Adjustment not found." }, { status: 404 });
      }
      const paidInv = await prisma.teacherSalaryInvoice.findUnique({
        where: {
          teacherId_billingMonth: {
            teacherId: existingAdj.teacherId,
            billingMonth: existingAdj.billingMonth,
          },
        },
        select: { status: true },
      });
      if (paidInv?.status === "PAID") {
        return privateJson(
          { error: "Cannot delete deduction after this month's salary is already Paid." },
          { status: 409 }
        );
      }
      await prisma.teacherSalaryAdjustment.delete({ where: { id } });
      return privateJson({ deleted: true });
    }

    // 5. Generate Monthly Salary Invoices (ONLY Aaqib Sir / Fee Section & Admin)
    if (action === "generate_invoices") {
      if (!caps.canPayPayroll) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can generate or pay invoices." },
          { status: 403 }
        );
      }
      const billingMonth = normalizeMonth(body.billingMonth);
      const [teachers, leaves, adjustments, settings] = await Promise.all([
        prisma.teacher.findMany({
          where: { isActive: true, monthlySalary: { gt: 0 } },
          select: {
            id: true,
            teacherCode: true,
            fullName: true,
            roleSummary: true,
            monthlySalary: true,
          },
        }),
        prisma.teacherLeave.findMany({
          where: { status: "Approved" },
          select: { teacherId: true, fromDate: true, toDate: true, status: true },
        }),
        prisma.teacherSalaryAdjustment.findMany({
          where: { billingMonth },
          orderBy: { entryDate: "asc" },
        }),
        prisma.schoolSettings.findUnique({
          where: { id: "main" },
          select: { salarySchoolStart: true, salarySchoolEnd: true },
        }),
      ]);

      const schoolStart = settings?.salarySchoolStart || "08:20";
      const schoolEnd = settings?.salarySchoolEnd || "14:00";
      let generatedCount = 0;

      for (const t of teachers) {
        const existingInv = await prisma.teacherSalaryInvoice.findUnique({
          where: { teacherId_billingMonth: { teacherId: t.id, billingMonth } },
        });
        // Do not overwrite an already PAID invoice
        if (existingInv && existingInv.status === "PAID") {
          continue;
        }

        const tLeaves = leaves.filter((l) => l.teacherId === t.id);
        const tAdj = adjustments.filter((a) => a.teacherId === t.id);
        const approvedLeaveDays = countApprovedLeaveDaysInMonth(
          tLeaves,
          billingMonth
        );
        const manualFullDays = tAdj.filter((a) => a.kind === "FULL_DAY").length;
        const halfDayAdjs = tAdj.filter((a) => a.kind === "HALF_DAY");

        const bd = computeMonthlySalaryBreakdown({
          billingMonth,
          baseSalary: t.monthlySalary,
          approvedLeaveDays,
          manualFullDays,
          halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
        });

        const invoiceNo = `SAL-${billingMonth.replace("-", "")}-${t.teacherCode}`;
        const breakdownSnapshot = tAdj.map((a) => ({
          entryDate: a.entryDate,
          kind: a.kind,
          departureTime: a.departureTime,
          missedMinutes: a.missedMinutes,
          deductionAmount: a.deductionAmount,
          note: a.note,
        }));

        await prisma.teacherSalaryInvoice.upsert({
          where: { teacherId_billingMonth: { teacherId: t.id, billingMonth } },
          update: {
            teacherCode: t.teacherCode,
            teacherName: t.fullName,
            roleSummary: t.roleSummary,
            baseSalary: bd.baseSalary,
            daysInMonth: bd.daysInMonth,
            perDayRate: bd.perDayRate,
            approvedLeaveDays: bd.approvedLeaveDays,
            manualFullDays: bd.manualFullDays,
            totalFullDays: bd.totalFullDays,
            freeLeaveDays: bd.freeLeaveDays,
            chargeableFullDays: bd.chargeableFullDays,
            fullDayDeduction: bd.fullDayDeduction,
            halfDayCount: bd.halfDayCount,
            halfDayDeduction: bd.halfDayDeduction,
            totalDeduction: bd.totalDeduction,
            netPayable: bd.netPayable,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            breakdownJson: JSON.stringify(breakdownSnapshot),
          },
          create: {
            invoiceNo,
            teacherId: t.id,
            teacherCode: t.teacherCode,
            teacherName: t.fullName,
            roleSummary: t.roleSummary,
            billingMonth,
            baseSalary: bd.baseSalary,
            daysInMonth: bd.daysInMonth,
            perDayRate: bd.perDayRate,
            approvedLeaveDays: bd.approvedLeaveDays,
            manualFullDays: bd.manualFullDays,
            totalFullDays: bd.totalFullDays,
            freeLeaveDays: bd.freeLeaveDays,
            chargeableFullDays: bd.chargeableFullDays,
            fullDayDeduction: bd.fullDayDeduction,
            halfDayCount: bd.halfDayCount,
            halfDayDeduction: bd.halfDayDeduction,
            totalDeduction: bd.totalDeduction,
            netPayable: bd.netPayable,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            status: "GENERATED",
            breakdownJson: JSON.stringify(breakdownSnapshot),
          },
        });

        try {
          await createNotificationAndDispatchPush({
            targetType: "TEACHER",
            targetValue: t.id,
            title: `Salary Invoice Ready (${billingMonth})`,
            message: `Net Payable: ₹${bd.netPayable.toLocaleString("en-IN")} (Base ₹${bd.baseSalary.toLocaleString("en-IN")} − Deductions ₹${bd.totalDeduction.toLocaleString("en-IN")}). Open My Salary to view.`,
            category: "GENERAL",
            senderName: actorName,
            linkUrl: "/teacher/dashboard",
          });
        } catch {
          // ignore notification error
        }
        generatedCount += 1;
      }

      return privateJson({ generatedCount, billingMonth });
    }

    // 6. Mark Invoice Paid (ONLY Aaqib Sir / Fee Section & Admin)
    if (action === "mark_paid") {
      if (!caps.canPayPayroll) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can mark salaries Paid." },
          { status: 403 }
        );
      }
      const invoiceId = String(body.invoiceId || "").trim();
      const paymentMode =
        body.paymentMode === "Online (UPI / Bank)"
          ? "Online (UPI / Bank)"
          : "Offline (Cash)";

      if (!invoiceId) {
        return privateJson({ error: "Invoice ID required." }, { status: 400 });
      }

      const inv = await prisma.teacherSalaryInvoice.findUnique({
        where: { id: invoiceId },
      });
      if (!inv) {
        return privateJson({ error: "Invoice not found." }, { status: 404 });
      }
      if (inv.status === "PAID") {
        return privateJson({ error: "Invoice is already marked Paid." }, { status: 409 });
      }

      const today = new Date().toISOString().slice(0, 10);
      const settings = await prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true },
      });

      const financeEntry = await prisma.financeEntry.create({
        data: {
          entryType: "EXPENSE",
          category: "Staff Salary",
          amount: inv.netPayable,
          paymentMode,
          entryDate: today,
          billingMonth: inv.billingMonth,
          sessionYear: settings?.currentSession || "2026-27",
          description: `Salary Paid: ${inv.teacherName} (${inv.invoiceNo}) • ${inv.billingMonth}`,
          source: "MANUAL",
          recordedBy: actorName,
          recordedByRole: actorRole,
        },
      });

      const updatedInv = await prisma.teacherSalaryInvoice.update({
        where: { id: inv.id },
        data: {
          status: "PAID",
          paymentMode,
          paidBy: actorName,
          paidAt: new Date(),
          financeEntryId: financeEntry.id,
        },
      });

      try {
        await createNotificationAndDispatchPush({
          targetType: "TEACHER",
          targetValue: inv.teacherId,
          title: `Salary Paid (${inv.billingMonth})`,
          message: `₹${inv.netPayable.toLocaleString("en-IN")} paid via ${paymentMode} (Invoice ${inv.invoiceNo}).`,
          category: "GENERAL",
          senderName: actorName,
          linkUrl: "/teacher/dashboard",
        });
      } catch {
        // ignore push errors
      }

      return privateJson({
        invoice: {
          ...updatedInv,
          paidAt: updatedInv.paidAt ? updatedInv.paidAt.toISOString() : null,
          createdAt: updatedInv.createdAt.toISOString(),
          updatedAt: updatedInv.updatedAt.toISOString(),
        },
      });
    }

    // 7. 1-Click Pay ALL Staff Salaries (ONLY Aaqib Sir / Fee Section & Admin)
    if (action === "pay_all") {
      if (!caps.canPayPayroll) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can pay staff salaries." },
          { status: 403 }
        );
      }
      const billingMonth = normalizeMonth(body.billingMonth);
      const paymentMode =
        body.paymentMode === "Online (UPI / Bank)"
          ? "Online (UPI / Bank)"
          : "Offline (Cash)";

      const [teachers, leaves, adjustments, settings] = await Promise.all([
        prisma.teacher.findMany({
          where: { isActive: true, monthlySalary: { gt: 0 } },
          select: {
            id: true,
            teacherCode: true,
            fullName: true,
            roleSummary: true,
            monthlySalary: true,
          },
        }),
        prisma.teacherLeave.findMany({
          where: { status: "Approved" },
          select: { teacherId: true, fromDate: true, toDate: true, status: true },
        }),
        prisma.teacherSalaryAdjustment.findMany({
          where: { billingMonth },
          orderBy: { entryDate: "asc" },
        }),
        prisma.schoolSettings.findUnique({
          where: { id: "main" },
          select: {
            currentSession: true,
            salarySchoolStart: true,
            salarySchoolEnd: true,
          },
        }),
      ]);

      const schoolStart = settings?.salarySchoolStart || "08:20";
      const schoolEnd = settings?.salarySchoolEnd || "14:00";
      const today = new Date().toISOString().slice(0, 10);

      const toPay: Array<{ id: string; teacherId: string; teacherName: string; invoiceNo: string; netPayable: number }> = [];

      for (const t of teachers) {
        const existingInv = await prisma.teacherSalaryInvoice.findUnique({
          where: { teacherId_billingMonth: { teacherId: t.id, billingMonth } },
        });
        if (existingInv && existingInv.status === "PAID") {
          continue;
        }

        const tLeaves = leaves.filter((l) => l.teacherId === t.id);
        const tAdj = adjustments.filter((a) => a.teacherId === t.id);
        const approvedLeaveDays = countApprovedLeaveDaysInMonth(
          tLeaves,
          billingMonth
        );
        const manualFullDays = tAdj.filter((a) => a.kind === "FULL_DAY").length;
        const halfDayAdjs = tAdj.filter((a) => a.kind === "HALF_DAY");

        const bd = computeMonthlySalaryBreakdown({
          billingMonth,
          baseSalary: t.monthlySalary,
          approvedLeaveDays,
          manualFullDays,
          halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
        });

        const invoiceNo = `SAL-${billingMonth.replace("-", "")}-${t.teacherCode}`;
        const breakdownSnapshot = tAdj.map((a) => ({
          entryDate: a.entryDate,
          kind: a.kind,
          departureTime: a.departureTime,
          missedMinutes: a.missedMinutes,
          deductionAmount: a.deductionAmount,
          note: a.note,
        }));

        const savedInv = await prisma.teacherSalaryInvoice.upsert({
          where: { teacherId_billingMonth: { teacherId: t.id, billingMonth } },
          update: {
            teacherCode: t.teacherCode,
            teacherName: t.fullName,
            roleSummary: t.roleSummary,
            baseSalary: bd.baseSalary,
            daysInMonth: bd.daysInMonth,
            perDayRate: bd.perDayRate,
            approvedLeaveDays: bd.approvedLeaveDays,
            manualFullDays: bd.manualFullDays,
            totalFullDays: bd.totalFullDays,
            freeLeaveDays: bd.freeLeaveDays,
            chargeableFullDays: bd.chargeableFullDays,
            fullDayDeduction: bd.fullDayDeduction,
            halfDayCount: bd.halfDayCount,
            halfDayDeduction: bd.halfDayDeduction,
            totalDeduction: bd.totalDeduction,
            netPayable: bd.netPayable,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            breakdownJson: JSON.stringify(breakdownSnapshot),
          },
          create: {
            invoiceNo,
            teacherId: t.id,
            teacherCode: t.teacherCode,
            teacherName: t.fullName,
            roleSummary: t.roleSummary,
            billingMonth,
            baseSalary: bd.baseSalary,
            daysInMonth: bd.daysInMonth,
            perDayRate: bd.perDayRate,
            approvedLeaveDays: bd.approvedLeaveDays,
            manualFullDays: bd.manualFullDays,
            totalFullDays: bd.totalFullDays,
            freeLeaveDays: bd.freeLeaveDays,
            chargeableFullDays: bd.chargeableFullDays,
            fullDayDeduction: bd.fullDayDeduction,
            halfDayCount: bd.halfDayCount,
            halfDayDeduction: bd.halfDayDeduction,
            totalDeduction: bd.totalDeduction,
            netPayable: bd.netPayable,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            status: "GENERATED",
            breakdownJson: JSON.stringify(breakdownSnapshot),
          },
        });

        toPay.push({
          id: savedInv.id,
          teacherId: t.id,
          teacherName: t.fullName,
          invoiceNo: savedInv.invoiceNo,
          netPayable: savedInv.netPayable,
        });
      }

      if (toPay.length === 0) {
        return privateJson(
          { error: "All teachers with configured salary are already paid for this month." },
          { status: 400 }
        );
      }

      const totalPaid = toPay.reduce((acc, x) => acc + x.netPayable, 0);
      const financeEntry = await prisma.financeEntry.create({
        data: {
          entryType: "EXPENSE",
          category: "Staff Salary",
          amount: totalPaid,
          paymentMode,
          entryDate: today,
          billingMonth,
          sessionYear: settings?.currentSession || "2026-27",
          description: `Monthly Staff Payroll (${billingMonth}) — ${toPay.length} Teacher(s)`,
          source: "MANUAL",
          recordedBy: actorName,
          recordedByRole: actorRole,
        },
      });

      const paidAt = new Date();
      await prisma.teacherSalaryInvoice.updateMany({
        where: { id: { in: toPay.map((x) => x.id) } },
        data: {
          status: "PAID",
          paymentMode,
          paidBy: actorName,
          paidAt,
          financeEntryId: financeEntry.id,
        },
      });

      for (const item of toPay) {
        try {
          await createNotificationAndDispatchPush({
            targetType: "TEACHER",
            targetValue: item.teacherId,
            title: `Salary Slip Ready (${billingMonth})`,
            message: `Your salary of ₹${item.netPayable.toLocaleString("en-IN")} has been paid (${paymentMode}). Open My Salary to download your Salary Slip.`,
            category: "GENERAL",
            senderName: actorName,
            linkUrl: "/teacher/dashboard",
          });
        } catch {
          // ignore push errors
        }
      }

      return privateJson({
        paidCount: toPay.length,
        totalPaid,
        billingMonth,
      });
    }

    return privateJson({ error: "Unknown salary action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/salary error:", err);
    return privateJson(
      { error: "Failed to process salary action." },
      { status: 500 }
    );
  }
}
