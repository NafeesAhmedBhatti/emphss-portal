import { getTodayIstIso, isValidIsoDate } from "@/lib/attendance";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import {
  calculateHalfDayMetrics,
  calculateLateEntryMetrics,
  computeMonthlySalaryBreakdown,
  countUniqueManualFullDaysInMonth,
  formatTime12h,
  getApprovedLeaveDatesInMonth,
  getApprovedLeaveEntriesInMonth,
  getDaysInMonth,
  getSalaryCapabilities,
  punctualityInSaveOrder,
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

  const teacherWhere = canManage
    ? { isActive: true }
    : { id: authz.teacher?.id || "__none__", isActive: true };

  const [settings, teachers, initialSupportStaffList, leaves, adjustments, invoices] =
    await Promise.all([
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: {
          currentSession: true,
          salarySchoolStart: true,
          salarySchoolEnd: true,
        },
      }),
      prisma.teacher.findMany({
        where: teacherWhere,
        orderBy: [{ fullName: "asc" }],
        select: {
          id: true,
          teacherCode: true,
          fullName: true,
          roleSummary: true,
          monthlySalary: true,
          salaryExcluded: true,
        },
      }),
      canManage
        ? prisma.supportStaff.findMany({
            where: { isActive: true },
            orderBy: [{ staffType: "asc" }, { fullName: "asc" }],
            select: {
              id: true,
              staffCode: true,
              fullName: true,
              staffType: true,
              monthlySalary: true,
            },
          })
        : Promise.resolve([]),
      prisma.teacherLeave.findMany({
        where: canManage
          ? { status: "Approved" }
          : { teacherId: authz.teacher?.id || "__none__", status: "Approved" },
        select: {
          teacherId: true,
          fromDate: true,
          toDate: true,
          status: true,
          leaveType: true,
          reason: true,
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

  const supportStaffList = initialSupportStaffList;

  const schoolStart = settings?.salarySchoolStart || "08:30";
  const schoolEnd = settings?.salarySchoolEnd || "14:00";

  const invoiceMap = new Map(invoices.map((inv) => [inv.teacherId, inv]));

  const unifiedRoster = [
    ...teachers.map((t) => ({
      id: t.id,
      teacherCode: t.teacherCode,
      fullName: t.fullName,
      roleSummary: t.roleSummary,
      staffCategory: "Teaching" as const,
      monthlySalary: t.monthlySalary || 0,
      salaryExcluded: Boolean(t.salaryExcluded),
    })),
    ...supportStaffList.map((s) => ({
      id: s.id,
      teacherCode: s.staffCode,
      fullName: s.fullName,
      roleSummary: s.staffType,
      staffCategory: s.staffType as "Driver" | "Peon" | "Other",
      monthlySalary: s.monthlySalary || 0,
      salaryExcluded: false,
    })),
  ];

  const staffRows = unifiedRoster.map((person) => {
    const tLeaves =
      person.staffCategory === "Teaching"
        ? leaves.filter((l) => l.teacherId === person.id)
        : [];
    const tAdj = adjustments.filter((a) => a.teacherId === person.id);
    const approvedLeaveEntries = getApprovedLeaveEntriesInMonth(
      tLeaves,
      billingMonth
    );
    const approvedDates = new Set(approvedLeaveEntries.map((e) => e.date));
    const approvedLeaveDays = approvedDates.size;
    const manualFullDays = countUniqueManualFullDaysInMonth(
      tAdj,
      approvedDates,
      billingMonth
    );
    const halfDayAdjs = punctualityInSaveOrder(tAdj);
    const advanceAdjs = tAdj.filter((a) => a.kind === "ADVANCE");
    const bonusAdjs = tAdj.filter((a) => a.kind === "BONUS");

    const breakdown = computeMonthlySalaryBreakdown({
      billingMonth,
      baseSalary: person.monthlySalary,
      approvedLeaveDays,
      manualFullDays,
      halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
      advanceDeductions: advanceAdjs.map((a) => a.deductionAmount),
      bonusAdditions: bonusAdjs.map((b) => b.deductionAmount),
    });

    const inv = invoiceMap.get(person.id) || null;
    const effectiveBreakdown = inv
      ? {
          ...breakdown,
          totalDeduction: inv.totalDeduction,
          netPayable: inv.netPayable,
        }
      : breakdown;

    return {
      teacher: person,
      breakdown: effectiveBreakdown,
      approvedLeaveEntries,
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
    selfTeacherId: authz.teacher?.id || null,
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

    // 1. Set Monthly Base Salary (Teaching OR Support Staff) — ONLY Aaqib Sir & Admin
    if (action === "set_salary") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can set salaries." },
          { status: 403 }
        );
      }
      const teacherId = String(body.teacherId || "").trim();
      const staffCategory = String(body.staffCategory || "Teaching").trim();
      const monthlySalary = Math.max(
        0,
        Math.min(500_000, Math.round(Number(body.monthlySalary) || 0))
      );
      if (!teacherId) {
        return privateJson({ error: "Staff ID required." }, { status: 400 });
      }
      if (
        staffCategory === "Driver" ||
        staffCategory === "Peon" ||
        staffCategory === "Other"
      ) {
        const updated = await prisma.supportStaff.update({
          where: { id: teacherId },
          data: { monthlySalary },
          select: { id: true, fullName: true, monthlySalary: true },
        });
        invalidateAdminOverview();
        return privateJson({ teacher: updated });
      }
      const updated = await prisma.teacher.update({
        where: { id: teacherId },
        data: { monthlySalary },
        select: { id: true, fullName: true, monthlySalary: true },
      });
      invalidateAdminOverview();
      return privateJson({ teacher: updated });
    }

    // 2. Add New Driver, Peon, or Other Staff — ONLY Aaqib Sir & Admin
    if (action === "add_support_staff") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can add support staff." },
          { status: 403 }
        );
      }
      const fullName = String(body.fullName || "").trim().toUpperCase().slice(0, 80);
      const staffType =
        body.staffType === "Peon"
          ? "Peon"
          : body.staffType === "Other"
            ? "Other"
            : "Driver";
      const monthlySalary = Math.max(
        0,
        Math.min(500_000, Math.round(Number(body.monthlySalary) || 0))
      );
      if (fullName.length < 2) {
        return privateJson({ error: "Please enter staff full name." }, { status: 400 });
      }
      const count = await prisma.supportStaff.count({ where: { staffType } });
      const prefix =
        staffType === "Peon" ? "EMP-P" : staffType === "Other" ? "EMP-O" : "EMP-D";
      const staffCode = `${prefix}${String(count + 1).padStart(2, "0")}`;
      const created = await prisma.supportStaff.create({
        data: { staffCode, fullName, staffType, monthlySalary },
      });
      invalidateAdminOverview();
      return privateJson({ staff: created }, { status: 201 });
    }

    // 3. Update School Timing — ONLY Aaqib Sir & Admin
    if (action === "set_timing") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can change school timing." },
          { status: 403 }
        );
      }
      const schoolStart = String(body.schoolStart || "08:30").trim();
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
      invalidateAdminOverview();
      return privateJson({ schoolStart, schoolEnd });
    }

    // 3b. Skip / Restore Teacher in Pending Salary Setup — ONLY Aaqib Sir & Admin
    if (action === "toggle_salary_excluded") {
      if (!caps.canSetSalary) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can update salary setup." },
          { status: 403 }
        );
      }
      const teacherId = String(body.teacherId || "").trim();
      const excluded = Boolean(body.excluded);
      if (!teacherId) {
        return privateJson({ error: "teacherId is required." }, { status: 400 });
      }
      await prisma.teacher.update({
        where: { id: teacherId },
        data: { salaryExcluded: excluded },
      });
      invalidateAdminOverview();
      return privateJson({ ok: true, excluded });
    }

    // 4. Add Half-Day, Extra Leave, or By-Hand Cash Advance
    if (action === "add_adjustment") {
      const teacherId = String(body.teacherId || "").trim();
      const entryDate = String(body.entryDate || "").trim();
      const kind =
        body.kind === "FULL_DAY"
          ? "FULL_DAY"
          : body.kind === "ADVANCE"
            ? "ADVANCE"
            : body.kind === "BONUS"
              ? "BONUS"
              : body.kind === "LATE_ENTRY"
                ? "LATE_ENTRY"
                : "HALF_DAY";
      const departureTime = String(body.departureTime || "").trim();
      const advanceAmount = Math.max(0, Math.round(Number(body.amount) || 0));
      const paymentMode =
        body.paymentMode === "Online (UPI / Bank)"
          ? "Online (UPI / Bank)"
          : "Offline (Cash)";
      const note = String(body.note || "").trim().slice(0, 200);

      if ((kind === "ADVANCE" || kind === "BONUS") && !caps.canPayPayroll) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can record By-Hand Cash or Bonus." },
          { status: 403 }
        );
      }

      if (!teacherId || !isValidIsoDate(entryDate)) {
        return privateJson(
          { error: "Valid staff member and date (YYYY-MM-DD) are required." },
          { status: 400 }
        );
      }

      const billingMonth = entryDate.slice(0, 7);
      const [teacherRow, supportRow, settings] = await Promise.all([
        prisma.teacher.findUnique({
          where: { id: teacherId },
          select: { id: true, teacherCode: true, fullName: true, monthlySalary: true },
        }),
        prisma.supportStaff.findUnique({
          where: { id: teacherId },
          select: { id: true, fullName: true, monthlySalary: true, staffType: true },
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

      const person = teacherRow
        ? { id: teacherRow.id, code: teacherRow.teacherCode, fullName: teacherRow.fullName, monthlySalary: teacherRow.monthlySalary, isTeaching: true }
        : supportRow
          ? { id: supportRow.id, code: "", fullName: supportRow.fullName, monthlySalary: supportRow.monthlySalary, isTeaching: false }
          : null;

      if (!person) {
        return privateJson({ error: "Staff member not found." }, { status: 404 });
      }
      // Serialize the check, monthly warning and write across admin and monitor
      // requests. Transaction-scoped locks are also released on rollback.
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('school-payroll'), hashtext(${billingMonth}))`;
        const existingPaid = await tx.teacherSalaryInvoice.findUnique({
          where: { teacherId_billingMonth: { teacherId, billingMonth } },
          select: { status: true },
        });
        if (existingPaid?.status === "PAID") {
          return privateJson(
            { error: "Cannot modify entries because this month's salary is already Paid." },
            { status: 409 }
          );
        }

        if (kind !== "ADVANCE" && kind !== "BONUS") {
          const existing = await tx.teacherSalaryAdjustment.findFirst({
            where: { teacherId, entryDate, kind },
            select: { id: true },
          });
          const label = kind === "LATE_ENTRY" ? "Late arrival" : kind === "HALF_DAY" ? "Early departure" : "Full-day absence";
          if (existing) {
            return privateJson(
              { error: `${label} already recorded for ${person.fullName} on ${entryDate}. No new entry was added.` },
              { status: 409 }
            );
          }
          if (kind === "FULL_DAY" && person.isTeaching) {
            const leaves = await tx.teacherLeave.findMany({
              where: { teacherId, status: "Approved" },
              select: { fromDate: true, toDate: true, status: true },
            });
            if (getApprovedLeaveDatesInMonth(leaves, billingMonth).has(entryDate)) {
              return privateJson(
                { error: `Approved leave already covers ${entryDate}. No new entry was added.` },
                { status: 409 }
              );
            }
          }
        }

        const schoolStart = settings?.salarySchoolStart || "08:30";
        const schoolEnd = settings?.salarySchoolEnd || "14:00";
        const daysInMonth = getDaysInMonth(billingMonth);

        let missedMinutes = 0;
        let totalMinutes = 340;
        let deductionAmount = 0;
        let financeEntryId: string | null = null;

        let isFirstPunctualityWarning = false;
        if (kind === "HALF_DAY" || kind === "LATE_ENTRY") {
          const existingPunctuality = await tx.teacherSalaryAdjustment.count({
            where: {
              teacherId,
              billingMonth,
              kind: { in: ["HALF_DAY", "LATE_ENTRY"] },
            },
          });
          isFirstPunctualityWarning = existingPunctuality === 0;
        }

        if (kind === "HALF_DAY") {
          if (parseTimeToMinutes(departureTime) === null) {
            return privateJson(
              { error: "Please enter the departure time for half-day." },
              { status: 400 }
            );
          }
          const metrics = calculateHalfDayMetrics({
            baseSalary: person.monthlySalary || 0,
            daysInMonth,
            departureTime,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
          });
          missedMinutes = metrics.missedMinutes;
          totalMinutes = metrics.totalMinutes;
          deductionAmount = isFirstPunctualityWarning ? 0 : metrics.deductionAmount;
        } else if (kind === "LATE_ENTRY") {
          if (parseTimeToMinutes(departureTime) === null) {
            return privateJson(
              { error: "Please enter the arrival/entry time for late arrival." },
              { status: 400 }
            );
          }
          const metrics = calculateLateEntryMetrics({
            baseSalary: person.monthlySalary || 0,
            daysInMonth,
            arrivalTime: departureTime,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
          });
          missedMinutes = metrics.missedMinutes;
          totalMinutes = metrics.totalMinutes;
          deductionAmount = isFirstPunctualityWarning ? 0 : metrics.deductionAmount;
        } else if (kind === "ADVANCE") {
          if (advanceAmount <= 0) {
            return privateJson(
              { error: "Please enter a valid By-Hand Advance amount (> ₹0)." },
              { status: 400 }
            );
          }
          deductionAmount = advanceAmount;
          // Immediately record By-Hand Cash Advance in School Daily Budget!
          const fe = await tx.financeEntry.create({
            data: {
              entryType: "EXPENSE",
              category: "Staff Salary Advance",
              amount: advanceAmount,
              paymentMode,
              entryDate,
              billingMonth,
              sessionYear: settings?.currentSession || "2026-27",
              description: `By-Hand Salary Advance: ${person.fullName}${note ? ` (${note})` : ""}`,
              source: "MANUAL",
              recordedBy: actorName,
              recordedByRole: actorRole,
            },
          });
          financeEntryId = fe.id;
        } else if (kind === "BONUS") {
          if (advanceAmount <= 0) {
            return privateJson(
              { error: "Please enter a valid Bonus / Extra Duty amount (> ₹0)." },
              { status: 400 }
            );
          }
          deductionAmount = advanceAmount;
        }

        const created = await tx.teacherSalaryAdjustment.create({
          data: {
            teacherId,
            billingMonth,
            entryDate,
            kind,
            departureTime:
              kind === "HALF_DAY" || kind === "LATE_ENTRY" ? departureTime : "",
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            missedMinutes,
            totalMinutes,
            deductionAmount,
            financeEntryId,
            note,
            recordedBy: actorName,
          },
        });

        return { created, deductionAmount, isFirstPunctualityWarning, missedMinutes, schoolStart, schoolEnd };
      });
      if (result instanceof Response) return result;
      const { created, deductionAmount, isFirstPunctualityWarning, missedMinutes, schoolStart, schoolEnd } = result;

      // Notify teaching staff immediately when Half-Day, Leave, or Advance is recorded
      if (person.isTeaching && person.code) {
        try {
          await createNotificationAndDispatchPush({
            targetType: "TEACHER",
            targetValue: person.code,
            title:
              kind === "BONUS"
                ? `Extra Duty / Bonus Added (${entryDate})`
                : kind === "ADVANCE"
                  ? `By-Hand Advance Recorded (${entryDate})`
                  : isFirstPunctualityWarning
                    ? `Official Punctuality Notice — ${entryDate}`
                    : kind === "LATE_ENTRY"
                      ? `Late Arrival Recorded (${entryDate})`
                      : kind === "HALF_DAY"
                        ? `Half-Day Recorded (${entryDate})`
                        : `Extra Leave Recorded (${entryDate})`,
            message:
              kind === "BONUS"
                ? `+₹${deductionAmount.toLocaleString("en-IN")} Bonus / Extra Duty added by ${actorName}. Updated in My Salary.`
                : kind === "ADVANCE"
                  ? `₹${deductionAmount.toLocaleString("en-IN")} taken by hand from ${actorName}. Remaining balance updated in My Salary.`
                  : isFirstPunctualityWarning
                    ? `Dear Staff Member, you were marked ${kind === "LATE_ENTRY" ? `late at ${formatTime12h(departureTime)}` : `for early departure at ${formatTime12h(departureTime)}`}. As a one-time monthly courtesy, no salary deduction (₹0) has been applied. Kindly maintain school timings (${formatTime12h(schoolStart)} – ${formatTime12h(schoolEnd)}) to avoid deductions on future occurrences.`
                    : kind === "LATE_ENTRY"
                      ? `Arrived late at ${formatTime12h(departureTime)} (${missedMinutes} mins missed). ₹${deductionAmount.toLocaleString("en-IN")} updated in My Salary.`
                      : kind === "HALF_DAY"
                        ? `Left early at ${formatTime12h(departureTime)} (${missedMinutes} mins missed). ₹${deductionAmount.toLocaleString("en-IN")} updated in My Salary.`
                        : `Full-day absence recorded for ${entryDate}. Updated in My Salary.`,
            category: "GENERAL",
            senderName: actorName,
            linkUrl: "/teacher/dashboard?tab=salary",
          });
        } catch {
          // ignore push errors
        }
      }

      invalidateAdminOverview();
      return privateJson(
        { adjustment: { ...created, createdAt: created.createdAt.toISOString() } },
        { status: 201 }
      );
    }

    // 5. Delete an Adjustment (blocked if Paid; cleans up linked Budget entry for ADVANCE)
    if (action === "delete_adjustment") {
      const id = String(body.id || "").trim();
      if (!id) {
        return privateJson({ error: "Adjustment ID required." }, { status: 400 });
      }
      const existingAdj = await prisma.teacherSalaryAdjustment.findUnique({
        where: { id },
        select: {
          teacherId: true,
          billingMonth: true,
          kind: true,
          financeEntryId: true,
        },
      });
      if (!existingAdj) {
        return privateJson({ error: "Adjustment not found." }, { status: 404 });
      }
      if (
        (existingAdj.kind === "ADVANCE" || existingAdj.kind === "BONUS") &&
        !caps.canPayPayroll
      ) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can delete Advances or Bonuses." },
          { status: 403 }
        );
      }
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('school-payroll'), hashtext(${existingAdj.billingMonth}))`;
        const paidInv = await tx.teacherSalaryInvoice.findUnique({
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
            { error: "Cannot delete entry after this month's salary is already Paid." },
            { status: 409 }
          );
        }
        if (existingAdj.financeEntryId) {
          await tx.financeEntry.deleteMany({ where: { id: existingAdj.financeEntryId } });
        }
        await tx.teacherSalaryAdjustment.delete({ where: { id } });
        return privateJson({ deleted: true });
      }).then((res) => {
        if (res.ok) invalidateAdminOverview();
        return res;
      });
    }

    // 5b. Override / Edit Deduction at Invoice Time (Aaqib Sir & Admin only, before PAID)
    if (action === "override_invoice_deduction") {
      if (!caps.canPayPayroll) {
        return privateJson(
          { error: "Only Fee Section (Mr. Aaqib Sir) and Admin can edit invoice deductions." },
          { status: 403 }
        );
      }
      const teacherId = String(body.teacherId || "").trim();
      const billingMonth = normalizeMonth(body.billingMonth);
      const customDeduction = Math.max(0, Math.round(Number(body.totalDeduction || 0)));
      if (!teacherId || !Number.isFinite(customDeduction)) {
        return privateJson(
          { error: "Valid teacherId and deduction amount are required." },
          { status: 400 }
        );
      }

      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('school-payroll'), hashtext(${billingMonth}))`;
        const existingInv = await tx.teacherSalaryInvoice.findUnique({
          where: { teacherId_billingMonth: { teacherId, billingMonth } },
        });
        if (existingInv?.status === "PAID") {
          return privateJson(
            { error: "Cannot edit deduction because this month's salary is already Paid." },
            { status: 409 }
          );
        }

        const [tRow, sRow, settings, tLeaves, tAdj] = await Promise.all([
          tx.teacher.findUnique({
            where: { id: teacherId },
            select: { id: true, teacherCode: true, fullName: true, roleSummary: true, monthlySalary: true },
          }),
          tx.supportStaff.findUnique({
            where: { id: teacherId },
            select: { id: true, staffCode: true, fullName: true, staffType: true, monthlySalary: true },
          }),
          tx.schoolSettings.findUnique({
            where: { id: "main" },
            select: { salarySchoolStart: true, salarySchoolEnd: true },
          }),
          tx.teacherLeave.findMany({
            where: { teacherId, status: "Approved" },
            select: { fromDate: true, toDate: true, status: true },
          }),
          tx.teacherSalaryAdjustment.findMany({
            where: { teacherId, billingMonth },
          }),
        ]);

        const person = tRow
          ? {
              id: tRow.id,
              code: tRow.teacherCode,
              fullName: tRow.fullName,
              roleSummary: tRow.roleSummary,
              staffCategory: "Teaching",
              monthlySalary: tRow.monthlySalary,
              isTeaching: true,
            }
          : sRow
            ? {
                id: sRow.id,
                code: sRow.staffCode,
                fullName: sRow.fullName,
                roleSummary: sRow.staffType,
                staffCategory: sRow.staffType,
                monthlySalary: sRow.monthlySalary,
                isTeaching: false,
              }
            : null;

        if (!person) {
          return privateJson({ error: "Staff member not found." }, { status: 404 });
        }

        const approvedDates = person.isTeaching
          ? getApprovedLeaveDatesInMonth(tLeaves, billingMonth)
          : new Set<string>();
        const approvedLeaveDays = approvedDates.size;
        const manualFullDays = countUniqueManualFullDaysInMonth(
          tAdj,
          approvedDates,
          billingMonth
        );
        const halfDayAdjs = punctualityInSaveOrder(tAdj);
        const advanceAdjs = tAdj.filter((a) => a.kind === "ADVANCE");
        const bonusAdjs = tAdj.filter((a) => a.kind === "BONUS");

        const bd = computeMonthlySalaryBreakdown({
          billingMonth,
          baseSalary: person.monthlySalary,
          approvedLeaveDays,
          manualFullDays,
          halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
          advanceDeductions: advanceAdjs.map((a) => a.deductionAmount),
          bonusAdditions: bonusAdjs.map((b) => b.deductionAmount),
        });

        const maxAllowed = bd.baseSalary + bd.bonusAmount;
        if (customDeduction > maxAllowed) {
          return privateJson(
            { error: `Deduction cannot exceed ${maxAllowed.toLocaleString("en-IN")}.` },
            { status: 400 }
          );
        }

        const newNet = Math.max(0, maxAllowed - customDeduction);
        const schoolStart = settings?.salarySchoolStart || "08:30";
        const schoolEnd = settings?.salarySchoolEnd || "14:00";
        const invoiceNo = `SAL-${billingMonth.replace("-", "")}-${person.code}`;

        await tx.teacherSalaryInvoice.upsert({
          where: { teacherId_billingMonth: { teacherId: person.id, billingMonth } },
          update: {
            totalDeduction: customDeduction,
            netPayable: newNet,
          },
          create: {
            invoiceNo,
            teacherId: person.id,
            teacherCode: person.code,
            teacherName: person.fullName,
            roleSummary: person.roleSummary,
            staffCategory: person.staffCategory,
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
            advanceDeduction: bd.advanceDeduction,
            totalDeduction: customDeduction,
            netPayable: newNet,
            schoolStartTime: schoolStart,
            schoolEndTime: schoolEnd,
            status: "GENERATED",
            breakdownJson: "[]",
          },
        });

        return privateJson({ ok: true, totalDeduction: customDeduction, netPayable: newNet });
      }).then((res) => {
        if (res.ok) invalidateAdminOverview();
        return res;
      });
    }

    // 6. 1-Click Pay ALL Staff (Teachers + Drivers + Peons) -> Generates Slips & Syncs Remaining Balance to Budget!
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

      const payment = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('school-payroll'), hashtext(${billingMonth}))`;
        const [teachers, supportStaffList, leaves, adjustments, settings] =
          await Promise.all([
            tx.teacher.findMany({
              where: {
                isActive: true,
                salaryExcluded: false,
                monthlySalary: { gt: 0 },
              },
              select: {
                id: true,
                teacherCode: true,
                fullName: true,
                roleSummary: true,
                monthlySalary: true,
              },
            }),
            tx.supportStaff.findMany({
              where: { isActive: true, monthlySalary: { gt: 0 } },
              select: {
                id: true,
                staffCode: true,
                fullName: true,
                staffType: true,
                monthlySalary: true,
              },
            }),
            tx.teacherLeave.findMany({
              where: { status: "Approved" },
              select: { teacherId: true, fromDate: true, toDate: true, status: true },
            }),
            tx.teacherSalaryAdjustment.findMany({
              where: { billingMonth },
              orderBy: { entryDate: "asc" },
            }),
            tx.schoolSettings.findUnique({
              where: { id: "main" },
              select: {
                currentSession: true,
                salarySchoolStart: true,
                salarySchoolEnd: true,
              },
            }),
          ]);

        const schoolStart = settings?.salarySchoolStart || "08:30";
        const schoolEnd = settings?.salarySchoolEnd || "14:00";
        const today = getTodayIstIso();

        const allPeople = [
          ...teachers.map((t) => ({
            id: t.id,
            code: t.teacherCode,
            fullName: t.fullName,
            roleSummary: t.roleSummary,
            staffCategory: "Teaching",
            monthlySalary: t.monthlySalary,
            isTeaching: true,
          })),
          ...supportStaffList.map((s) => ({
            id: s.id,
            code: s.staffCode,
            fullName: s.fullName,
            roleSummary: s.staffType,
            staffCategory: s.staffType,
            monthlySalary: s.monthlySalary,
            isTeaching: false,
          })),
        ];

        const invoices = await tx.teacherSalaryInvoice.findMany({ where: { billingMonth } });
        const byPerson = new Map(invoices.map(inv => [inv.teacherId, inv]));
        const toPay: Array<{
          id: string;
          personId: string;
          teacherCode: string;
          isTeaching: boolean;
          netPayable: number;
        }> = [];

        for (const p of allPeople) {
          const existingInv = byPerson.get(p.id);
          if (existingInv && existingInv.status === "PAID") {
            continue;
          }

          const tLeaves = p.isTeaching
            ? leaves.filter((l) => l.teacherId === p.id)
            : [];
          const tAdj = adjustments.filter((a) => a.teacherId === p.id);
          const approvedDates = getApprovedLeaveDatesInMonth(tLeaves, billingMonth);
          const approvedLeaveDays = approvedDates.size;
          const manualFullDays = countUniqueManualFullDaysInMonth(
            tAdj,
            approvedDates,
            billingMonth
          );
          const halfDayAdjs = punctualityInSaveOrder(tAdj);
          const advanceAdjs = tAdj.filter((a) => a.kind === "ADVANCE");
          const bonusAdjs = tAdj.filter((a) => a.kind === "BONUS");

          const bd = computeMonthlySalaryBreakdown({
            billingMonth,
            baseSalary: p.monthlySalary,
            approvedLeaveDays,
            manualFullDays,
            halfDayDeductions: halfDayAdjs.map((h) => h.deductionAmount),
            advanceDeductions: advanceAdjs.map((a) => a.deductionAmount),
            bonusAdditions: bonusAdjs.map((b) => b.deductionAmount),
          });

          const invoiceNo = `SAL-${billingMonth.replace("-", "")}-${p.code}`;
          const breakdownSnapshot = tAdj.map((a) => ({
            entryDate: a.entryDate,
            kind: a.kind,
            departureTime: a.departureTime,
            missedMinutes: a.missedMinutes,
            deductionAmount: a.deductionAmount,
            note: a.note,
          }));

          const finalDeduction =
            existingInv && existingInv.status === "GENERATED"
              ? existingInv.totalDeduction
              : bd.totalDeduction;
          const finalNetPayable =
            existingInv && existingInv.status === "GENERATED"
              ? existingInv.netPayable
              : bd.netPayable;

          const savedInv = await tx.teacherSalaryInvoice.upsert({
            where: { teacherId_billingMonth: { teacherId: p.id, billingMonth } },
            update: {
              teacherCode: p.code,
              teacherName: p.fullName,
              roleSummary: p.roleSummary,
              staffCategory: p.staffCategory,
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
              advanceDeduction: bd.advanceDeduction,
              totalDeduction: finalDeduction,
              netPayable: finalNetPayable,
              schoolStartTime: schoolStart,
              schoolEndTime: schoolEnd,
              breakdownJson: JSON.stringify(breakdownSnapshot),
            },
            create: {
              invoiceNo,
              teacherId: p.id,
              teacherCode: p.code,
              teacherName: p.fullName,
              roleSummary: p.roleSummary,
              staffCategory: p.staffCategory,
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
              advanceDeduction: bd.advanceDeduction,
              totalDeduction: finalDeduction,
              netPayable: finalNetPayable,
              schoolStartTime: schoolStart,
              schoolEndTime: schoolEnd,
              status: "GENERATED",
              breakdownJson: JSON.stringify(breakdownSnapshot),
            },
          });

          toPay.push({
            id: savedInv.id,
            personId: p.id,
            teacherCode: p.code,
            isTeaching: p.isTeaching,
            netPayable: savedInv.netPayable,
          });
        }

        if (toPay.length === 0) {
          return null;
        }

        const totalPaid = toPay.reduce((acc, x) => acc + x.netPayable, 0);
        let financeEntryId: string | null = null;
        if (totalPaid > 0) {
          const financeEntry = await tx.financeEntry.create({
            data: {
              entryType: "EXPENSE",
              category: "Staff Salary",
              amount: totalPaid,
              paymentMode,
              entryDate: today,
              billingMonth,
              sessionYear: settings?.currentSession || "2026-27",
              description: `Monthly Staff Payroll (${billingMonth}) — ${toPay.length} Staff (Teachers, Drivers & Peons)`,
              source: "MANUAL",
              recordedBy: actorName,
              recordedByRole: actorRole,
            },
          });
          financeEntryId = financeEntry.id;
        }

        const paidAt = new Date();
        const settled = await tx.teacherSalaryInvoice.updateMany({
          where: { id: { in: toPay.map((x) => x.id) }, status: "GENERATED" },
          data: {
            status: "PAID",
            paymentMode,
            paidBy: actorName,
            paidAt,
            financeEntryId,
          },
        });
        if (settled.count !== toPay.length) throw new Error("Payroll changed during settlement");
        return { toPay, totalPaid };
      }, { timeout: 30000, maxWait: 10000 });
      if (!payment) {
        return privateJson(
          { error: "All staff with configured salary are already paid for this month." },
          { status: 400 }
        );
      }
      const { toPay, totalPaid } = payment;

      const teachingItems = toPay.filter(
        (item) => item.isTeaching && Boolean(item.teacherCode)
      );
      await Promise.allSettled(
        teachingItems.map((item) =>
          createNotificationAndDispatchPush({
            targetType: "TEACHER",
            targetValue: item.teacherCode,
            title: `Salary Slip Ready (${billingMonth})`,
            message: `Your salary of ₹${item.netPayable.toLocaleString("en-IN")} has been paid (${paymentMode}). Open My Salary to view & download your official Salary Slip.`,
            category: "GENERAL",
            senderName: actorName,
            linkUrl: "/teacher/dashboard?tab=salary",
          })
        )
      );

      invalidateAdminOverview();
      return privateJson({
        paidCount: toPay.length,
        slipsGenerated: toPay.length,
        teachingSlipsNotified: teachingItems.length,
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
