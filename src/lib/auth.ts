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

  const currentVersion = await getCurrentSessionVersion();
  if (currentVersion !== null && session.v !== currentVersion) {
    return null;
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

export async function getStudentSession(): Promise<StudentSessionPayload | null> {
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
      return await verifyStudentToken(headerToken);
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
