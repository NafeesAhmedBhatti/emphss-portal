import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "emphss_session";
export const STUDENT_COOKIE_NAME = "emphss_student";
export const STUDENT_TOKEN_HEADER = "x-emphss-student-token";
export const TEACHER_DEVICE_COOKIE_NAME = "emphss_teacher_device";

export type UserRole = "admin" | "teacher";

export interface SessionPayload {
  role: UserRole;
  email?: string;
  v?: number;
  teacherId?: string;
  tv?: number;
  pendingMobile?: string;
  pendingPinHash?: string;
  viaInvite?: boolean;
}

export interface StudentSessionPayload {
  studentId: string;
  referenceId: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set in production.");
  }
  return new TextEncoder().encode(
    secret || "emphss-bawli-local-dev-secret-key-2026"
  );
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const expiration = payload.role === "admin" ? "7d" : "30d";
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.role === "admin" || payload.role === "teacher") {
      return {
        role: payload.role,
        email: typeof payload.email === "string" ? payload.email : undefined,
        v: typeof payload.v === "number" ? payload.v : undefined,
        teacherId:
          typeof payload.teacherId === "string" ? payload.teacherId : undefined,
        tv: typeof payload.tv === "number" ? payload.tv : undefined,
        pendingMobile:
          typeof payload.pendingMobile === "string"
            ? payload.pendingMobile
            : undefined,
        pendingPinHash:
          typeof payload.pendingPinHash === "string"
            ? payload.pendingPinHash
            : undefined,
        viaInvite: payload.viaInvite === true ? true : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

let cachedSessionVersion: { value: number; expiresAt: number } | null = null;

export function invalidateSessionVersionCache(): void {
  cachedSessionVersion = null;
}

async function getCurrentSessionVersion(): Promise<number | null> {
  const now = Date.now();
  if (cachedSessionVersion && cachedSessionVersion.expiresAt > now) {
    return cachedSessionVersion.value;
  }
  try {
    const settings = await Promise.race([
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { sessionVersion: true },
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    if (!settings) return null;
    cachedSessionVersion = {
      value: settings.sessionVersion,
      expiresAt: now + 5 * 60_000,
    };
    return settings.sessionVersion;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;
  return session;
}

export async function signStudentToken(
  payload: StudentSessionPayload
): Promise<string> {
  return new SignJWT({ ...payload, kind: "student" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("365d")
    .sign(getSecretKey());
}

export async function verifyStudentToken(
  token: string
): Promise<StudentSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind === "student" &&
      typeof payload.studentId === "string" &&
      typeof payload.referenceId === "string"
    ) {
      return {
        studentId: payload.studentId,
        referenceId: payload.referenceId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// Short-lived cache so resolving a session does not query the DB on every poll.
const studentSessionCache = new Map<
  string,
  { value: StudentSessionPayload; expiresAt: number }
>();

/**
 * Self-heal stale student tokens.
 * A token issued while the site ran on a temporary database copy carries
 * that copy's internal student id, which no longer exists in the live DB,
 * so lookups by id fail ("Student record not found"). The signed token also
 * carries the public referenceId (e.g. EMPHSS-045), which is unique and
 * stable, so resolve the live record by referenceId and return its id.
 * /api/students/me then re-issues a corrected 365-day token, permanently
 * repairing the student's saved login. On any DB error or no match the
 * original session is returned unchanged (deleted-notice flow still works).
 */
async function resolveStudentSession(
  session: StudentSessionPayload
): Promise<StudentSessionPayload> {
  const key = `${session.studentId}|${session.referenceId}`;
  const cached = studentSessionCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  try {
    const matches = await prisma.student.findMany({
      where: {
        OR: [{ id: session.studentId }, { referenceId: session.referenceId }],
      },
      select: { id: true, referenceId: true },
      take: 2,
    });
    const byReference = matches.find(
      (m: { id: string; referenceId: string }) => m.referenceId === session.referenceId
    );
    const resolved =
      byReference && byReference.id !== session.studentId
        ? { studentId: byReference.id, referenceId: session.referenceId }
        : session;
    if (studentSessionCache.size > 2000) studentSessionCache.clear();
    studentSessionCache.set(key, {
      value: resolved,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
    return resolved;
  } catch {
    return session;
  }
}

export async function getStudentSession(): Promise<StudentSessionPayload | null> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  if (cookieToken) {
    const verified = await verifyStudentToken(cookieToken);
    if (verified) return resolveStudentSession(verified);
  }

  // Fallback to persistent localStorage token sent via X-Emphss-Student-Token header (survives mobile in-app browser closes)
  try {
    const headerStore = await headers();
    const headerToken = headerStore.get(STUDENT_TOKEN_HEADER)?.trim();
    if (headerToken) {
      const verified = await verifyStudentToken(headerToken);
      if (verified) return resolveStudentSession(verified);
    }
  } catch {
    // ignore if headers() is unavailable
  }

  return null;
}

export async function signTeacherDeviceToken(
  teacherId: string
): Promise<string> {
  return new SignJWT({ teacherId, kind: "teacher_device" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("365d")
    .sign(getSecretKey());
}

export async function verifyTeacherDeviceToken(
  token: string
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind === "teacher_device" &&
      typeof payload.teacherId === "string"
    ) {
      return payload.teacherId;
    }
    return null;
  } catch {
    return null;
  }
}

export interface TeacherInvitePayload {
  sv: number;
  teacherName?: string;
}

export async function signTeacherInviteToken(opts: {
  sessionVersion: number;
  teacherName?: string;
  expiryHours?: number;
}): Promise<string> {
  const hours = Math.min(168, Math.max(1, opts.expiryHours ?? 72));
  const cleanName = opts.teacherName?.trim().slice(0, 80) || undefined;
  return new SignJWT({
    kind: "teacher_invite",
    sv: opts.sessionVersion,
    ...(cleanName ? { teacherName: cleanName } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(getSecretKey());
}

export async function verifyTeacherInviteToken(
  token: string
): Promise<TeacherInvitePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.kind === "teacher_invite" &&
      typeof payload.sv === "number"
    ) {
      return {
        sv: payload.sv,
        teacherName:
          typeof payload.teacherName === "string"
            ? payload.teacherName
            : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}
