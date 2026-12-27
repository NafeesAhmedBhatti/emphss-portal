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

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  // A process-local cache cannot see revocations made on another server.
  if (session.role === "teacher") {
    if ((process.env.NODE_ENV !== "production" || process.env.FEE_LOCAL_SANDBOX === "1") &&
        session.teacherId?.startsWith("demo_t_")) return session;
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" }, select: { sessionVersion: true },
    });
    if (!settings || settings.sessionVersion !== session.v) return null;
  }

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

// Public references may be recycled. Never transfer a login to another internal ID.
export async function getStudentCredential(): Promise<StudentSessionPayload | null> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  if (cookieToken) {
    const verified = await verifyStudentToken(cookieToken);
    if (verified) return verified;
  }

  // Fallback to persistent localStorage token sent via X-Emphss-Student-Token header (survives mobile in-app browser closes)
  try {
    const headerStore = await headers();
    const headerToken = headerStore.get(STUDENT_TOKEN_HEADER)?.trim();
    if (headerToken) {
      const verified = await verifyStudentToken(headerToken);
      if (verified) return verified;
    }
  } catch {
    // ignore if headers() is unavailable
  }

  return null;
}

// Only the account status endpoint may use a credential to explain a deletion or graduation.
export async function getStudentSession(): Promise<StudentSessionPayload | null> {
  const credential = await getStudentCredential();
  if (!credential) return null;
  if (process.env.NODE_ENV !== "production" && credential.studentId === "local-demo-student-id") return credential;
  if ((process.env.NODE_ENV !== "production" || process.env.FEE_LOCAL_SANDBOX === "1") &&
      credential.studentId.startsWith("demo_stu_")) return credential;
  const current = await prisma.student.findUnique({
    where: { id: credential.studentId, referenceId: credential.referenceId, portalAccessRevoked: false },
    select: { id: true },
  });
  return current ? credential : null;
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
