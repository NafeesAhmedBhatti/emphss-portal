import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession, invalidateSessionVersionCache } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  const isAdmin = session.role === "admin";
  let isPrincipal = false;
  if (!isAdmin && session.role === "teacher") {
    const authz = await getAuthorizedTeacher(session);
    isPrincipal = Boolean(authz && isPrincipalRole(authz.teacher?.roleSummary));
  }

  if (!isAdmin && !isPrincipal) {
    return privateJson(
      { error: "Only Admin or Principal can change portal controls." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const data: Record<string, unknown> = {};

    // Principal can ONLY toggle Admissions Open/Close; Admin can manage every portal control.
    if (typeof body.admissionsOpen === "boolean") {
      data.admissionsOpen = body.admissionsOpen;
    }

    if (isAdmin) {
      if (typeof body.registrationOpen === "boolean") {
        data.registrationOpen = body.registrationOpen;
      }

      if (typeof body.teacherRegistrationOpen === "boolean") {
        data.teacherRegistrationOpen = body.teacherRegistrationOpen;
      }

      if (typeof body.feeCardOpen === "boolean") {
        data.feeCardOpen = body.feeCardOpen;
      }

      if (typeof body.rollNumbersLocked === "boolean") {
        data.rollNumbersLocked = body.rollNumbersLocked;
      }

      if (typeof body.currentSession === "string") {
        const cleanSession = body.currentSession.trim();
        if (!/^\d{4}-\d{2}$/.test(cleanSession)) {
          return privateJson(
            { error: "Session must be in YYYY-YY format (e.g. 2026-27 or 2027-28)." },
            { status: 400 }
          );
        }
        data.currentSession = cleanSession;
      }

      if (typeof body.teacherPasscode === "string") {
        const newTeacherPasscode = body.teacherPasscode.trim();
        if (newTeacherPasscode.length < 6 || newTeacherPasscode.length > 128) {
          return privateJson(
            { error: "Teacher access password must be between 6 and 128 characters." },
            { status: 400 }
          );
        }
        data.teacherAccessHash = await bcrypt.hash(newTeacherPasscode, 10);
        data.teacherPasscodeRaw = "[REDACTED]";
        data.sessionVersion = { increment: 1 };
      }
    } else if (Object.keys(data).length === 0) {
      return privateJson(
        { error: "Principal can only open or close New Admissions." },
        { status: 403 }
      );
    }

    const updated = await prisma.schoolSettings.update({
      where: { id: "main" },
      data,
      select: {
        currentSession: true,
        registrationOpen: true,
        teacherRegistrationOpen: true,
        admissionsOpen: true,
        feeCardOpen: true,
        rollNumbersLocked: true,
      },
    });

    invalidateSessionVersionCache();
    invalidateAdminOverview();
    revalidatePath("/");
    revalidatePath("/register");
    revalidatePath("/admissions");
    revalidatePath("/record-office");
    revalidatePath("/student");
    revalidatePath("/results");
    revalidatePath("/hall-of-fame");
    revalidatePath("/login");
    revalidatePath("/admin");
    revalidatePath("/admin/teachers");
    revalidatePath("/admin/settings");
    revalidatePath("/teacher/dashboard");

    return privateJson({ settings: updated });
  } catch (error) {
    console.error("Update settings error:", error);
    return privateJson(
      { error: "Unable to update settings." },
      { status: 500 }
    );
  }
}
