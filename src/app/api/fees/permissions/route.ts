import {feeManagerId} from "@/lib/fee-register-authz";
import {operationalSession} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  FEE_REGISTER_PERMISSIONS,
  getFeeRegisterAccess,
  isValidFeeRegisterPermission,
} from "@/lib/fee-register-authz";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  writeSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function GET(request:Request) {
  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const requestMode = new URL(request.url).searchParams.get("mode");
  const {currentSession, feeCardOpen, feeAlertsOpen} = isLocalFeeSandboxEnabled() ? {currentSession:"2026-27", feeCardOpen:false, feeAlertsOpen:false} :
    await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true,feeCardOpen:true,feeAlertsOpen:true}});
  const feeSession = operationalSession(currentSession);
  if (!access.actor.canManageGrants || requestMode === "self") {
    return privateJson({
      self: access.actor, feeSession, feeCardOpen: feeCardOpen && currentSession === feeSession,
      feeAlertsOpen: feeAlertsOpen && currentSession === feeSession,
      permissions: FEE_REGISTER_PERMISSIONS,
    });
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const grantByTeacherId = new Map(sb.grants.map((g) => [g.teacherId, g]));
    return privateJson({
      self: access.actor, feeSession, feeCardOpen: feeCardOpen && currentSession === feeSession,
      feeAlertsOpen: feeAlertsOpen && currentSession === feeSession,
      permissions: FEE_REGISTER_PERMISSIONS,
      staff: sb.teachers
        .filter((t) => t.isActive)
        .map((s) => {
          const g = grantByTeacherId.get(s.id) || null;
          return {
            id: s.id,
            teacherCode: s.teacherCode,
            fullName: s.fullName,
            roleSummary: s.roleSummary,
            feePermission: g?.permission ?? null,
            grantedBy: g?.grantedBy ?? null,
            grantedByRole: g?.grantedByRole ?? null,
            grantedAt: g?.updatedAt ?? null,
          };
        }),
    });
  }

  const [grants, activeStaff] = await Promise.all([
    prisma.feeRegisterGrant.findMany({
      orderBy: [{ permission: "asc" }, { createdAt: "desc" }],
    }),
    prisma.teacher.findMany({
      where: { isActive: true },
      orderBy: [{ fullName: "asc" }],
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        roleSummary: true,
      },
    }),
  ]);

  const grantByTeacherId = new Map(grants.map((g) => [g.teacherId, g]));

  return privateJson({
    self: access.actor, feeSession, feeCardOpen: feeCardOpen && currentSession === feeSession,
    feeAlertsOpen: feeAlertsOpen && currentSession === feeSession,
    permissions: FEE_REGISTER_PERMISSIONS,
    staff: activeStaff.map((s) => {
      const g = grantByTeacherId.get(s.id) || null;
      return {
        ...s,
        feePermission: g?.permission ?? null,
        grantedBy: g?.grantedBy ?? null,
        grantedByRole: g?.grantedByRole ?? null,
        grantedAt: g?.updatedAt ?? null,
      };
    }),
  });
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  const access = await getFeeRegisterAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  if (!access.actor.canManageGrants) {
    return privateJson(
      { error: "Only the designated fee manager can assign Fee Register permissions." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const teacherId =
    typeof body?.teacherId === "string" ? body.teacherId.trim() : "";
  const permission = body?.permission;

  if (teacherId === feeManagerId()) return privateJson({error:"The fee manager cannot change their own access."},{status:403});
  if (!teacherId) {
    return privateJson({ error: "teacherId is required." }, { status: 400 });
  }

  if (!isValidFeeRegisterPermission(permission)) {
    return privateJson(
      {
        error: `Invalid permission. Must be one of: ${FEE_REGISTER_PERMISSIONS.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const target = sb.teachers.find((t) => t.id === teacherId && t.isActive);
    if (!target) {
      return privateJson({ error: "Active staff account not found." }, { status: 404 });
    }
    const now = new Date().toISOString();
    const existing = sb.grants.find((g) => g.teacherId === target.id);
    if (existing) {
      existing.permission = permission;
      existing.grantedBy = access.actor.actorName;
      existing.grantedByRole = access.actor.actorRole;
      existing.updatedAt = now;
      writeSandbox(sb);
      return privateJson({ grant: existing, teacher: target });
    }
    const grant = {
      id: `g_${Date.now()}`,
      teacherId: target.id,
      permission,
      grantedBy: access.actor.actorName,
      grantedByRole: access.actor.actorRole,
      updatedAt: now,
    };
    sb.grants.push(grant);
    writeSandbox(sb);
    return privateJson({ grant, teacher: target });
  }

  const targetTeacher = await prisma.teacher.findFirst({
    where: { id: teacherId, isActive: true },
    select: { id: true, fullName: true, teacherCode: true, roleSummary:true },
  });

  if (!targetTeacher) {
    return privateJson(
      { error: "Active staff account not found." },
      { status: 404 }
    );
  }


  const grant = await prisma.feeRegisterGrant.upsert({
    where: { teacherId: targetTeacher.id },
    update: {
      permission,
      grantedBy: access.actor.actorName,
      grantedByRole: access.actor.actorRole,
    },
    create: {
      teacherId: targetTeacher.id,
      permission,
      grantedBy: access.actor.actorName,
      grantedByRole: access.actor.actorRole,
    },
  });

  return privateJson({ grant, teacher: targetTeacher });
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

  if (!access.actor.canManageGrants) {
    return privateJson(
      { error: "Only the designated fee manager can revoke Fee Register permissions." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  let teacherId = (searchParams.get("teacherId") || "").trim();
  if (!teacherId) {
    const body = await request.json().catch(() => null);
    if (typeof body?.teacherId === "string") {
      teacherId = body.teacherId.trim();
    }
  }

  if (teacherId === feeManagerId()) return privateJson({error:"The fee manager cannot change their own access."},{status:403});
  if (!teacherId) {
    return privateJson({ error: "teacherId is required." }, { status: 400 });
  }

  if (isLocalFeeSandboxEnabled()) {
    const sb = readSandbox();
    const before = sb.grants.length;
    sb.grants = sb.grants.filter((g) => g.teacherId !== teacherId);
    writeSandbox(sb);
    return privateJson({ revoked: sb.grants.length < before, teacherId });
  }

  const result = await prisma.feeRegisterGrant.deleteMany({
    where: { teacherId },
  });

  return privateJson({
    revoked: result.count > 0,
    teacherId,
  });
}
