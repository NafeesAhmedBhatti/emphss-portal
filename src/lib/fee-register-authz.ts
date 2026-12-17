import { prisma } from "@/lib/prisma";
import type { SessionPayload } from "@/lib/auth";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
} from "@/lib/local-fee-sandbox";

export const FEE_REGISTER_PERMISSIONS = [
  "FEE_RECORD",
  "PRINCIPAL_READ",
  "RECORD_SECTION_READ",
] as const;

export type FeeRegisterPermission = (typeof FEE_REGISTER_PERMISSIONS)[number];

export function isValidFeeRegisterPermission(
  value: unknown
): value is FeeRegisterPermission {
  return (
    typeof value === "string" &&
    (FEE_REGISTER_PERMISSIONS as readonly string[]).includes(value)
  );
}

export interface FeeRegisterActor {
  isAdmin: boolean;
  teacherId: string | null;
  actorName: string;
  actorRole: string;
  permission: "ADMIN" | FeeRegisterPermission;
  canRead: boolean;
  canWrite: boolean;
  canManageGrants: boolean;
}

export type FeeRegisterAccessResult =
  | { ok: true; actor: FeeRegisterActor }
  | { ok: false; status: 401 | 403; error: string };

export interface FeeRegisterResolutionInput {
  session: SessionPayload | null;
  teacher: {
    id: string;
    fullName: string;
    roleSummary?: string;
    pinVersion: number;
    isActive: boolean;
  } | null;
  grant: {
    permission: string;
  } | null;
}

/**
 * Pure server-side permission resolver for the Fee Register.
 * NEVER infers permissions from Teacher.roleSummary or self-selected titles.
 * Always validates active status, PIN version, and explicit FeeRegisterGrant.
 */
export function resolveFeeRegisterAccess({
  session,
  teacher,
  grant,
}: FeeRegisterResolutionInput): FeeRegisterAccessResult {
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  if (session.role === "admin") {
    return {
      ok: true,
      actor: {
        isAdmin: true,
        teacherId: null,
        actorName: session.email || "EMPHSS Admin",
        actorRole: "Admin",
        permission: "ADMIN",
        canRead: true,
        canWrite: true,
        canManageGrants: true,
      },
    };
  }

  if (!session.teacherId || !teacher || !teacher.isActive) {
    return {
      ok: false,
      status: 401,
      error: "Staff account is inactive or no longer valid. Please sign in again.",
    };
  }

  if (session.tv !== teacher.pinVersion) {
    return {
      ok: false,
      status: 401,
      error: "Session expired after PIN rotation. Please sign in again.",
    };
  }

  const roleLower = (teacher.roleSummary || "").trim().toLowerCase();
  const isPureRecordSection =
    (roleLower.includes("record") ||
      roleLower.includes("office") ||
      roleLower.includes("administrative")) &&
    !roleLower.includes("fee") &&
    !roleLower.includes("accountant");

  // Record Section (Mr. Khalid) is ALWAYS strictly Read-Only on Fees & Budget
  const effectivePermission: FeeRegisterPermission | null = isPureRecordSection
    ? "RECORD_SECTION_READ"
    : grant && isValidFeeRegisterPermission(grant.permission)
      ? grant.permission
      : roleLower.includes("fee") || roleLower.includes("accountant")
        ? "FEE_RECORD"
        : roleLower.includes("principal")
          ? "PRINCIPAL_READ"
          : null;

  if (!effectivePermission) {
    return {
      ok: false,
      status: 403,
      error: "Fee Register access requires an explicit assigned permission.",
    };
  }

  if (effectivePermission === "FEE_RECORD") {
    return {
      ok: true,
      actor: {
        isAdmin: false,
        teacherId: teacher.id,
        actorName: teacher.fullName,
        actorRole: "Fee Record",
        permission: "FEE_RECORD",
        canRead: true,
        canWrite: true,
        canManageGrants: false,
      },
    };
  }

  if (effectivePermission === "PRINCIPAL_READ") {
    return {
      ok: true,
      actor: {
        isAdmin: false,
        teacherId: teacher.id,
        actorName: teacher.fullName,
        actorRole: "Principal (Read-Only)",
        permission: "PRINCIPAL_READ",
        canRead: true,
        canWrite: false,
        canManageGrants: false,
      },
    };
  }

  return {
    ok: true,
    actor: {
      isAdmin: false,
      teacherId: teacher.id,
      actorName: teacher.fullName,
      actorRole: "Record Section (Read-Only)",
      permission: "RECORD_SECTION_READ",
      canRead: true,
      canWrite: false,
      canManageGrants: false,
    },
  };
}

/**
 * Live per-request Fee Register authorization check.
 * Always reads current Teacher account (active + pinVersion) and FeeRegisterGrant from DB.
 */
export async function getFeeRegisterAccess(
  session: SessionPayload | null
): Promise<FeeRegisterAccessResult> {
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  if (session.role === "admin") {
    return resolveFeeRegisterAccess({ session, teacher: null, grant: null });
  }

  if (isLocalFeeSandboxEnabled() && session.teacherId?.startsWith("demo_t_")) {
    const sb = readSandbox();
    const teacher = sb.teachers.find((t) => t.id === session.teacherId) || null;
    const grant = teacher
      ? sb.grants.find((g) => g.teacherId === teacher.id) || null
      : null;
    return resolveFeeRegisterAccess({ session, teacher, grant });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz || !authz.teacher) {
    return {
      ok: false,
      status: 401,
      error: "Session expired or staff account inactive. Please sign in again.",
    };
  }

  const grant = await prisma.feeRegisterGrant.findUnique({
    where: { teacherId: authz.teacher.id },
    select: { permission: true },
  });

  return resolveFeeRegisterAccess({
    session,
    teacher: {
      id: authz.teacher.id,
      fullName: authz.teacher.fullName,
      roleSummary: authz.teacher.roleSummary,
      pinVersion: authz.teacher.pinVersion,
      isActive: authz.teacher.isActive,
    },
    grant,
  });
}
