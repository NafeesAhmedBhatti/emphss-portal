import {validSession} from "@/lib/constants";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { invalidateHallOfFameCache } from "@/app/api/hall-of-fame/route";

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

      if (typeof body.feeAlertsOpen === "boolean") {
        data.feeAlertsOpen = body.feeAlertsOpen;
      }

      if (typeof body.teacherProfileSubjectsOpen === "boolean") {
        data.teacherProfileSubjectsOpen = body.teacherProfileSubjectsOpen;
      }

      if (typeof body.correctionsOpen === "boolean") {
        data.correctionsOpen = body.correctionsOpen;
      }

      if (typeof body.certificatesOpen === "boolean") {
        data.certificatesOpen = body.certificatesOpen;
      }

      if (typeof body.rollNumbersLocked === "boolean") {
        data.rollNumbersLocked = body.rollNumbersLocked;
      }

      if (typeof body.streamUpgradeOpen === "boolean") {
        data.streamUpgradeOpen = body.streamUpgradeOpen;
      }

      if (typeof body.attendanceOpen === "boolean") {
        data.attendanceOpen = body.attendanceOpen;
      }

      if (typeof body.attendanceAbsentAlertsOpen === "boolean") {
        data.attendanceAbsentAlertsOpen = body.attendanceAbsentAlertsOpen;
      }

      if (typeof body.hallOfFameToppersOpen === "boolean") {
        data.hallOfFameToppersOpen = body.hallOfFameToppersOpen;
      }

      if (typeof body.calendarParentDatesOpen === "boolean") {
        data.calendarParentDatesOpen = body.calendarParentDatesOpen;
      }

      if (typeof body.aiEnabled === "boolean") {
        await prisma.aiSettings.upsert({
          where: { id: "main" },
          update: { enabled: body.aiEnabled },
          create: { id: "main", enabled: body.aiEnabled },
        });
      }

      if (typeof body.currentSession === "string") {
        const cleanSession = body.currentSession.trim();
        if (!validSession(cleanSession) || cleanSession < "2026-27") {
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

    const updated =
      Object.keys(data).length > 0
        ? await prisma.schoolSettings.update({
            where: { id: "main" },
            data,
            select: {
              currentSession: true,
              registrationOpen: true,
              teacherRegistrationOpen: true,
              admissionsOpen: true,
              feeCardOpen: true,
              feeAlertsOpen: true,
              teacherProfileSubjectsOpen: true,
              correctionsOpen: true,
              certificatesOpen: true,
              rollNumbersLocked: true,
              streamUpgradeOpen: true,
              attendanceOpen: true,
              attendanceAbsentAlertsOpen: true,
              hallOfFameToppersOpen: true,
              calendarParentDatesOpen: true,
            },
          })
        : await prisma.schoolSettings.findUnique({
            where: { id: "main" },
            select: {
              currentSession: true,
              registrationOpen: true,
              teacherRegistrationOpen: true,
              admissionsOpen: true,
              feeCardOpen: true,
              feeAlertsOpen: true,
              teacherProfileSubjectsOpen: true,
              correctionsOpen: true,
              certificatesOpen: true,
              rollNumbersLocked: true,
              streamUpgradeOpen: true,
              attendanceOpen: true,
              attendanceAbsentAlertsOpen: true,
              hallOfFameToppersOpen: true,
              calendarParentDatesOpen: true,
            },
          });

    // When Admin opens 10th -> 11th Stream Selection, automatically notify Class 10th students!
    if (isAdmin && body.streamUpgradeOpen === true) {
      createNotificationAndDispatchPush({
        targetType: "CLASS",
        targetValue: "10th",
        title: "Class 11th Stream Selection is Now Open!",
        message:
          "Respected Parents & Dear Class 10th Students, Class 11th Stream Selection (Medical, Non-Medical, Combined, or Arts) is now open. Kindly tap View to choose your preferred stream & subjects from your existing EMPHSS ID — no new registration form is required.",
        category: "Notice",
        senderName: "EMPHSS Administration",
        linkUrl: "/student?tab=idcard&action=stream",
      }).catch(() => {});
    }

    invalidateAdminOverview();
    invalidateHallOfFameCache();
    revalidatePath("/");
    revalidatePath("/student");
    revalidatePath("/admissions");
    revalidatePath("/record-office");
    revalidatePath("/results");
    revalidatePath("/hall-of-fame");
    revalidatePath("/register");
    revalidatePath("/login");
    revalidatePath("/teacher/dashboard");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    revalidatePath("/admin/finance");
    revalidatePath("/admin/teachers");
    revalidatePath("/admin/calendar");
    revalidatePath("/admin/settings");
    revalidatePath("/fees");

    return privateJson({ settings: updated });
  } catch (error) {
    console.error("Update settings error:", error);
    return privateJson(
      { error: "Unable to update settings." },
      { status: 500 }
    );
  }
}
