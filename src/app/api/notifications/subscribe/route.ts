import { parseNotificationScope, resolveEffectiveNotificationRole } from "@/lib/notification-scope";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const scope = parseNotificationScope(body.scope);
    const [staffSession, stuSession] = await Promise.all([
      scope === "student" ? null : getSession(),
      scope === "teacher" || scope === "admin" ? null : getStudentSession(),
    ]);
    const staff = staffSession && await getAuthorizedTeacher(staffSession);
    const audience = resolveEffectiveNotificationRole({
      scope, staffRole: staff ? staffSession?.role ?? null : null, hasStudent: Boolean(stuSession),
    });
    if (audience === "guest") {
      return privateJson({ error: "Please log in to enable notifications." }, { status: 401 });
    }
    const sub = body.subscription;
    if (
      !sub ||
      typeof sub.endpoint !== "string" ||
      !sub.keys ||
      typeof sub.keys.p256dh !== "string" ||
      typeof sub.keys.auth !== "string"
    ) {
      return privateJson(
        { error: "Invalid push subscription payload." },
        { status: 400 }
      );
    }

    let role = "student";
    let referenceId = "";
    let className = "";

    if (audience === "teacher" && staff?.teacher) {
      role = "teacher";
      referenceId = staff.teacher.teacherCode;
      className = staff.teacher.formTeacherClass || "";
    } else if (audience === "admin") {
      role = "admin";
      referenceId = "ADMIN";
    } else if (stuSession?.studentId) {
      const stu = await prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: { referenceId: true, currentClass: true },
      });
      if (!stu) {
        return privateJson({ error: "Student not found." }, { status: 404 });
      }
      role = "student";
      referenceId = stu.referenceId;
      className = stu.currentClass;
    } else {
      return privateJson({ error: "Unauthorized." }, { status: 401 });
    }

    await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      update: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        role,
        referenceId,
        className,
      },
      create: {
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        role,
        referenceId,
        className,
      },
    });

    return privateJson({ success: true });
  } catch (error) {
    console.error("Push subscribe error:", error);
    return privateJson(
      { error: "Unable to save push subscription." },
      { status: 500 }
    );
  }
}
