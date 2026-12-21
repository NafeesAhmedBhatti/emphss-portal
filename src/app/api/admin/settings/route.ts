import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession, invalidateSessionVersionCache } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const data: Record<string, unknown> = {};

    if (typeof body.registrationOpen === "boolean") {
      data.registrationOpen = body.registrationOpen;
    }

    if (typeof body.teacherRegistrationOpen === "boolean") {
      data.teacherRegistrationOpen = body.teacherRegistrationOpen;
    }

    if (typeof body.admissionsOpen === "boolean") {
      data.admissionsOpen = body.admissionsOpen;
    }

    if (typeof body.feeCardOpen === "boolean") {
      data.feeCardOpen = body.feeCardOpen;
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

    const updated = await prisma.schoolSettings.update({
      where: { id: "main" },
      data,
      select: {
        currentSession: true,
        registrationOpen: true,
        teacherRegistrationOpen: true,
        admissionsOpen: true,
        feeCardOpen: true,
      },
    });

    invalidateSessionVersionCache();
    invalidateAdminOverview();
    revalidatePath("/");
    revalidatePath("/register");
    revalidatePath("/admissions");
    revalidatePath("/record-office");
    revalidatePath("/student");
    revalidatePath("/login");
    revalidatePath("/admin/teachers");
    revalidatePath("/admin/settings");

    return privateJson({ settings: updated });
  } catch (error) {
    console.error("Update settings error:", error);
    return privateJson(
      { error: "Unable to update settings." },
      { status: 500 }
    );
  }
}
