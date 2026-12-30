import { createHash } from "node:crypto";
import { after } from "next/server";
import { firstFullSession, getCurrentIstMonth, getSessionMonths } from "@/lib/constants";
import { currentFeeBalance } from "@/lib/fee-setup";
import { canSendFeeUpdates } from "@/lib/fee-roles";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { isLocalFeeSandboxEnabled } from "@/lib/local-fee-sandbox";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { portalNotificationData, pushStoredNotification } from "@/lib/web-push";

export const dynamic = "force-dynamic";

function byStudent<T extends {studentId: string}>(rows: T[]) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const list = groups.get(row.studentId) ?? [];
    list.push(row);
    groups.set(row.studentId, list);
  }
  return groups;
}

// Manual only. Never infer a school-wide audience from missing or invalid input.
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return privateJson({ error: "Invalid request origin." }, { status: 403 });
  const access = await getFeeRegisterAccess(await getSession());
  if (!access.ok) return privateJson({ error: access.error }, { status: access.status });
  const body = await request.json().catch(() => null);
  const mode: "pending" | "cleared" | "status" =
    body?.mode === "status"
      ? "status"
      : body?.mode === "cleared"
        ? "cleared"
        : "pending";
  const validMode =
    body?.mode === undefined ||
    body?.mode === "pending" ||
    body?.mode === "cleared" ||
    body?.mode === "status";
  const isClearOrStatus = mode === "status" || mode === "cleared";
  if (
    !(isClearOrStatus
      ? canSendFeeUpdates(access.actor.permission)
      : access.actor.canWrite || canSendFeeUpdates(access.actor.permission))
  ) {
    return privateJson({ error: "You do not have permission to send these updates." }, { status: 403 });
  }
  const ids: unknown = body?.studentIds;
  if (!validMode ||
      !Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== "string" || !id.trim()) ||
      typeof body?.sessionYear !== "string" || !body.sessionYear) {
    return privateJson({ error: "Refresh the fee report and select the recipients again." }, { status: 400 });
  }
  if (isLocalFeeSandboxEnabled()) return privateJson({error: "Messaging is disabled in demo mode."}, {status: 403});
  const studentIds = [...new Set<string>(ids.map(id => id.trim()))];
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
  const asOfMonth = getCurrentIstMonth(now);
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(now);
  try {
    const result = await prisma.$transaction(async tx => {
      const { currentSession: sessionYear, feeAlertsOpen } = await tx.schoolSettings.findUniqueOrThrow({
        where: { id: "main" }, select: { currentSession: true, feeAlertsOpen: true },
      });
      if (body.sessionYear !== sessionYear) return { error: "Select the active fee session." };
      if (!feeAlertsOpen) return { error: "Parent fee notifications are currently turned off in Portal Controls." };
      if (sessionYear < firstFullSession) return { error: "Parent fee notifications open from Session 2027-28 onwards." };
      const months = getSessionMonths(sessionYear).map(m => m.ym);
      const students = await tx.student.findMany({
        where: { id: { in: studentIds }, status: "Active", portalAccessRevoked: false },
        select: { id: true, referenceId: true },
      });
      const where = { sessionYear, studentId: { in: studentIds } };
      const bills = byStudent(await tx.feeBill.findMany({
        where, select: { id: true, studentId: true, billingMonth: true, totalAmount: true, concessionAmount: true },
      }));
      const payments = byStudent(await tx.feePayment.findMany({
        where: { ...where, status: "CONFIRMED" },
        select: { studentId: true, billId: true, amount: true, status: true },
      }));
      const clearIds = new Set<string>();
      const data = students.flatMap(student => {
        const { dueNow, hasCharges } = currentFeeBalance(
          bills.get(student.id) ?? [], payments.get(student.id) ?? [], months, asOfMonth
        );
        if (!hasCharges) return [];
        if (mode === "pending" && !dueNow) return [];
        if (mode === "cleared" && dueNow > 0) return [];
        // Same-day retries, double taps and overlapping class selections share a single alert.
        const id = "fee-" + createHash("sha256").update(JSON.stringify([sessionYear, day, student.id, dueNow])).digest("hex");
        if (!dueNow) clearIds.add(id);
        const message = dueNow
          ? `Dear Parent or Guardian, our records show a balance of ₹${dueNow.toLocaleString("en-IN")} as of ${date}. We kindly request payment at your convenience. If you have already paid, please disregard this reminder. Thank you for your support. — EMPHSS Fee Office`
          : `Dear Parent or Guardian, thank you for your continued support. All fees billed and due as of ${date} have been cleared. No payment is needed at this time. — EMPHSS Fee Office`;
        return [{ id, ...portalNotificationData({
          targetType: "STUDENT", targetValue: student.referenceId,
          title: dueNow ? "Fee reminder" : "Fees cleared", message,
          category: dueNow ? "FEE_REMINDER" : "FEE_CLEARED",
          senderName: access.actor.actorName, linkUrl: "/student?tab=fees",
        }) }];
      });
      const created = data.length ? await tx.portalNotification.createManyAndReturn({data, skipDuplicates: true}) : [];
      const clearCount = created.filter(n => clearIds.has(n.id)).length;
      return { created, clearCount, repeated: data.length - created.length, skipped: studentIds.length - data.length };
    }, {isolationLevel: "RepeatableRead", timeout: 15000});
    if (!result.created) return privateJson({error: result.error}, {status: 409});
    const {created, clearCount, repeated, skipped} = result;
    if (created.length) after(async () => {
      // Never put rupee amounts on a shared phone's lock screen — and reassure cleared parents so they never panic!
      for (let i = 0; i < created.length; i += 16) {
        await Promise.all(created.slice(i, i + 16).map(item => pushStoredNotification({
          ...item,
          title: "EMPHSS Fee Office",
          message: item.category === "FEE_CLEARED"
            ? "Dear Parent or Guardian, thank you! Your fee status has been updated in the student portal."
            : "Dear Parent or Guardian, please open the student portal to view your fee reminder.",
        })));
      }
    });
    return privateJson({ok: true, sentCount: created.length, clearCount, pendingCount: created.length - clearCount, repeated, skipped});
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2034") {
      return privateJson({error: "Another fee update was in progress. Refresh and retry."}, {status: 409});
    }
    return privateJson({error: "Could not post fee updates. Please refresh and retry."}, {status: 500});
  }
}
