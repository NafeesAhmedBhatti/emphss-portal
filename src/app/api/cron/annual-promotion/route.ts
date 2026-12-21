import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import {
  getIstYear,
  runAutoPromotion,
  sessionForStartYear,
} from "@/lib/promotion";

export const dynamic = "force-dynamic";

/**
 * Vercel Cron: runs every year on 1st February (05:35 IST) and automatically:
 * 1. Opens New Admissions (admissionsOpen = true) for the new academic session
 * 2. Promotes all Active students to the next class and advances currentSession (e.g. 2026-27 -> 2027-28)
 * 3. Unlocks all 5 Award Roll & Marks Card exams (U1, U2, T1, U3, T2) automatically.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const year = getIstYear();
    const targetSession = sessionForStartYear(year);

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, admissionsOpen: true },
    });

    if (settings?.currentSession === targetSession) {
      // Session already started manually — still make sure Admissions open on 1st February!
      if (!settings.admissionsOpen) {
        await prisma.schoolSettings.update({
          where: { id: "main" },
          data: { admissionsOpen: true },
        });
      }
      invalidateAdminOverview();
      revalidatePath("/");
      revalidatePath("/admissions");
      revalidatePath("/record-office");
      return Response.json({
        skippedPromotion: true,
        admissionsOpened: true,
        reason: `Session ${targetSession} was already active; admissions ensured open for 1st February.`,
      });
    }

    const { summary } = await runAutoPromotion(targetSession);

    invalidateAdminOverview();
    revalidatePath("/");
    revalidatePath("/admissions");
    revalidatePath("/record-office");
    revalidatePath("/register");
    revalidatePath("/student");
    revalidatePath("/results");
    revalidatePath("/hall-of-fame");
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/teacher/dashboard");

    return Response.json({ success: true, admissionsOpened: true, summary });
  } catch (error) {
    console.error("Annual 1st Feb rollover cron error:", error);
    return Response.json({ error: "Rollover failed" }, { status: 500 });
  }
}
