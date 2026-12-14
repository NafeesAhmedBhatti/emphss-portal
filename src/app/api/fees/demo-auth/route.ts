import {
  SESSION_COOKIE_NAME,
  STUDENT_COOKIE_NAME,
  signSessionToken,
  signStudentToken,
} from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  isLocalFeeSandboxEnabled,
  readSandbox,
  resetSandbox,
} from "@/lib/local-fee-sandbox";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isLocalFeeSandboxEnabled()) {
    return privateJson({ error: "Not available in production." }, { status: 404 });
  }
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "login";

  if (action === "reset") {
    const state = resetSandbox();
    return privateJson({ ok: true, reset: true, students: state.students.length });
  }

  const persona = typeof body?.persona === "string" ? body.persona : "";
  const sb = readSandbox();

  if (persona === "admin") {
    const token = await signSessionToken({
      role: "admin",
      email: "admin@emphss.edu.in",
      v: 1,
    });
    const res = privateJson({ ok: true, persona: "admin" });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  }

  if (persona.startsWith("demo_t_")) {
    const teacher = sb.teachers.find((t) => t.id === persona);
    if (!teacher) {
      return privateJson({ error: "Demo staff not found." }, { status: 404 });
    }
    const token = await signSessionToken({
      role: "teacher",
      teacherId: teacher.id,
      tv: teacher.pinVersion,
    });
    const res = privateJson({ ok: true, persona: teacher.id, name: teacher.fullName });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  }

  if (persona.startsWith("demo_stu_")) {
    const stu = sb.students.find((s) => s.id === persona);
    if (!stu) {
      return privateJson({ error: "Demo student not found." }, { status: 404 });
    }
    const token = await signStudentToken({
      studentId: stu.id,
      referenceId: stu.referenceId,
    });
    const res = privateJson({
      ok: true,
      persona: stu.id,
      studentName: stu.studentName,
      referenceId: stu.referenceId,
    });
    res.cookies.set(STUDENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  }

  return privateJson({ error: "Unknown demo persona." }, { status: 400 });
}
