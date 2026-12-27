import { canonicalizeAwardSubject } from "@/lib/teacher-performance";
import { parseTeacherAllowedClasses } from "@/lib/weekly-tests";
import { awardAccess } from "@/lib/award-access";
import { prisma } from "@/lib/prisma";
import type { SessionPayload } from "@/lib/auth";

export interface AuthorizedTeacherContext {
  isAdmin: boolean;
  teacher: {
    id: string;
    teacherCode: string;
    fullName: string;
    roleSummary: string;
    classesTaught: string;
    formTeacherClass: string | null;
    subjects: string;
    pinVersion: number;
    isActive: boolean;
  } | null;
}

export function parseClassList(classesTaught: string): string[] {
  return classesTaught
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}

export function parseSubjectList(subjects: string): string[] {
  return subjects
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function getAuthorizedTeacher(
  session: SessionPayload
): Promise<AuthorizedTeacherContext | null> {
  if (session.role === "admin") {
    return { isAdmin: true, teacher: null };
  }

  if (!session.teacherId) {
    return null;
  }

  const teacher = await prisma.teacher.findFirst({
    where: { id: session.teacherId, isActive: true },
    select: {
      id: true,
      teacherCode: true,
      fullName: true,
      roleSummary: true,
      classesTaught: true,
      formTeacherClass: true,
      subjects: true,
      pinVersion: true,
      isActive: true,
    },
  });

  if (!teacher) {
    return null;
  }

  // Revoke session immediately if teacher's PIN was reset/rotated
  if (session.tv !== teacher.pinVersion) {
    return null;
  }

  return { isAdmin: false, teacher };
}

export function isPrincipalRole(roleSummary?: string | null): boolean {
  const role = (roleSummary || "").trim().toLowerCase();
  return /\bprincipal\b/.test(role);
}

export function isFeeAccountantRole(roleSummary?: string | null): boolean {
  const role = (roleSummary || "").trim().toLowerCase();
  return role.includes("fee") || role.includes("accountant");
}

export function isRecordSectionRole(roleSummary?: string | null): boolean {
  const role = (roleSummary || "").trim().toLowerCase();
  return (
    (role.includes("record") ||
      role.includes("office") ||
      role.includes("administrative")) &&
    !isFeeAccountantRole(roleSummary) &&
    !isPrincipalRole(roleSummary)
  );
}

/**
 * STRICT: Only Admin & Principal can view All Teachers' Performance.
 * Record Section, Fee Accountant, and regular teachers ONLY ever view their own performance.
 */
export function canViewAllStaffPerformance(
  authz: AuthorizedTeacherContext
): boolean {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  return isPrincipalRole(authz.teacher.roleSummary);
}

/**
 * STRICT: Only Admin, Principal, and Record Section can view/approve New Admissions.
 * Normal teachers and Fee/Accountants have ZERO admissions approval access.
 */
export function canManageAdmissions(
  authz: AuthorizedTeacherContext
): boolean {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  return (
    isPrincipalRole(authz.teacher.roleSummary) ||
    isRecordSectionRole(authz.teacher.roleSummary)
  );
}

export function hasSchoolWideMonitoringAccess(
  authz: AuthorizedTeacherContext
): boolean {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  const role = (authz.teacher.roleSummary || "").trim().toLowerCase();
  return (
    isPrincipalRole(authz.teacher.roleSummary) ||
    isFeeAccountantRole(authz.teacher.roleSummary) ||
    isRecordSectionRole(role) ||
    role.includes("monitor")
  );
}

// School-wide monitoring is a read grant, not a teaching assignment.
export function assignedClasses(teacher: {formTeacherClass?: string | null; classesTaught?: string}) {
  return parseTeacherAllowedClasses(teacher.formTeacherClass, teacher.classesTaught);
}

export function canAccessClass(authz: AuthorizedTeacherContext, className: string): boolean {
  return authz.isAdmin || Boolean(authz.teacher && assignedClasses(authz.teacher).includes(className));
}

export function canReadAwardRoll(authz: AuthorizedTeacherContext, className: string) {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  const access = awardAccess(authz.teacher.roleSummary);
  return access === "monitor" || (access === "assigned" && canAccessClass(authz, className));
}

export function canWriteAwardRoll(authz: AuthorizedTeacherContext, className: string) {
  return authz.isAdmin || Boolean(
    authz.teacher && awardAccess(authz.teacher.roleSummary) === "assigned" &&
    canAccessClass(authz, className)
  );
}

export function canApproveClass(
  authz: AuthorizedTeacherContext,
  className: string
): boolean {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  return authz.teacher.formTeacherClass === className;
}

export function canEditSubject(
  authz: AuthorizedTeacherContext,
  className: string,
  subject: string
): boolean {
  if (authz.isAdmin) return true;
  if (!authz.teacher) return false;
  if (authz.teacher.formTeacherClass === className) return true;
  const assigned = parseSubjectList(authz.teacher.subjects);
  const norm = canonicalizeAwardSubject(subject);
  return Boolean(norm) && assigned.some(s => canonicalizeAwardSubject(s) === norm);
}
