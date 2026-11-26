import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const [staffSession, stuSession] = await Promise.all([
      getSession(),
      getStudentSession(),
    ]);

    const body = await request.json();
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

    let role = typeof body.role === "string" ? body.role : "student";
    let referenceId =
      typeof body.referenceId === "string"
        ? body.referenceId.trim().toUpperCase()
        : "";
    let className =
      typeof body.className === "string" ? body.className.trim() : "";

    const activeTeacherIdFromBody =
      typeof body.activeTeacherId === "string"
        ? body.activeTeacherId.trim()
        : "";

    if (staffSession?.teacherId || activeTeacherIdFromBody) {
      const targetTeacherId =
        staffSession?.teacherId || activeTeacherIdFromBody;
      const tea = await prisma.teacher.findUnique({
        where: { id: targetTeacherId },
        select: { teacherCode: true, formTeacherClass: true },
      });
      if (tea) {
        role = "teacher";
        referenceId = tea.teacherCode;
        className = tea.formTeacherClass || "";
      }
    } else if (stuSession?.studentId) {
      const stu = await prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: { referenceId: true, currentClass: true },
      });
      if (stu) {
        role = "student";
        referenceId = stu.referenceId;
        className = stu.currentClass;
      }
    } else if (staffSession?.role === "admin") {
      role = "admin";
      referenceId = "ADMIN";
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
