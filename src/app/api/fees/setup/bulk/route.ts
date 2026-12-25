import {sessionOfMonth} from "@/lib/constants";
import {feeSessionForWrite} from "@/lib/fee-session";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import {
  computeMonthlyTotal,
  isValidEffectiveMonth,
  parseNonNegativeRupees,
} from "@/lib/fee-setup";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  writeSandbox,
} from "@/lib/local-fee-sandbox";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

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
      { error: "Read-only access. Only Admin or Fee Record staff can bulk-set fees." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const className = typeof body?.className === "string" ? body.className.trim() : "";
  const effectiveMonth =
    typeof body?.effectiveMonth === "string" ? body.effectiveMonth.trim() : "";
  const tuitionFee = parseNonNegativeRupees(body?.tuitionFee);
  const includeTransport =
    body?.transportFee !== null &&
    body?.transportFee !== undefined &&
    body?.transportFee !== "";
  const transportFee = includeTransport
    ? parseNonNegativeRupees(body?.transportFee)
    : null;
  const applyTransportOnlyToBusStudents = Boolean(
    body?.applyTransportOnlyToBusStudents ?? true
  );
  const dryRun = Boolean(body?.dryRun);

  if (!className || !isValidEffectiveMonth(effectiveMonth) || tuitionFee === null) {
    return privateJson(
      { error: "className, valid effectiveMonth (YYYY-MM), and tuitionFee (>= 0) are required." },
      { status: 400 }
    );
  }
  if (includeTransport && transportFee === null) {
    return privateJson({ error: "Invalid transportFee." }, { status: 400 });
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const classStudents = sb.students.filter(
      (s) => s.status === "Active" && s.currentClass === className
    );
    const preview = classStudents.map((s) => {
      const existing = sb.rates.find(
        (r) => r.studentId === s.id && r.effectiveMonth === effectiveMonth
      );
      const assignedTransport = includeTransport
        ? applyTransportOnlyToBusStudents && s.transportMode !== "School Transport"
          ? null
          : transportFee
        : null;
      return {
        studentId: s.id,
        referenceId: s.referenceId,
        studentName: s.studentName,
        currentClass: s.currentClass,
        tuitionFee,
        transportFee: assignedTransport,
        totalFee: computeMonthlyTotal(tuitionFee, assignedTransport),
        willSkip: Boolean(existing),
        skipReason: existing ? `Rate already exists for ${effectiveMonth}` : null,
      };
    });

    if (dryRun) {
      return privateJson({ dryRun: true, className, effectiveMonth, preview });
    }

    let createdCount = 0;
    const now = new Date().toISOString();
    for (const row of preview) {
      if (row.willSkip) continue;
      sb.rates.push({
        id: `rate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        studentId: row.studentId,
        effectiveMonth,
        tuitionFee: row.tuitionFee,
        transportFee: row.transportFee,
        note: `Class ${className} bulk setup`,
        createdBy: access.actor.actorName,
        createdByRole: access.actor.actorRole,
        createdAt: now,
      });
      createdCount += 1;
    }
    writeSandbox(sb);
    return privateJson({
      dryRun: false,
      className,
      effectiveMonth,
      createdCount,
      skippedCount: preview.length - createdCount,
      preview,
    });
  }

  if(!await feeSessionForWrite(sessionOfMonth(effectiveMonth)))
    return privateJson({error:"Choose an available fee session."},{status:409});
  const classStudents = await prisma.student.findMany({
    where: { status: "Active", currentClass: className },
    orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      currentClass: true,
      transportMode: true,
    },
  });

  const existingRates = await prisma.studentFeeRate.findMany({
    where: {
      studentId: { in: classStudents.map((s) => s.id) },
      effectiveMonth,
    },
    select: { studentId: true },
  });
  const existingSet = new Set(existingRates.map((r) => r.studentId));

  const preview = classStudents.map((s) => {
    const assignedTransport = includeTransport
      ? applyTransportOnlyToBusStudents && s.transportMode !== "School Transport"
        ? null
        : transportFee
      : null;
    const willSkip = existingSet.has(s.id);
    return {
      studentId: s.id,
      referenceId: s.referenceId,
      studentName: s.studentName,
      currentClass: s.currentClass,
      tuitionFee,
      transportFee: assignedTransport,
      totalFee: computeMonthlyTotal(tuitionFee, assignedTransport),
      willSkip,
      skipReason: willSkip ? `Rate already exists for ${effectiveMonth}` : null,
    };
  });

  if (dryRun) {
    return privateJson({ dryRun: true, className, effectiveMonth, preview });
  }

  const toCreate = preview.filter((p) => !p.willSkip);
  if (toCreate.length > 0) {
    await prisma.studentFeeRate.createMany({
      data: toCreate.map((row) => ({
        studentId: row.studentId,
        effectiveMonth,
        tuitionFee: row.tuitionFee,
        transportFee: row.transportFee,
        note: `Class ${className} bulk setup`,
        createdBy: access.actor.actorName,
        createdByRole: access.actor.actorRole,
      })),
      skipDuplicates: true,
    });
  }

  return privateJson({
    dryRun: false,
    className,
    effectiveMonth,
    createdCount: toCreate.length,
    skippedCount: preview.length - toCreate.length,
    preview,
  });
}
