import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  getIstYear,
  runAutoPromotion,
  sessionForStartYear,
} from "@/lib/promotion";

export const dynamic = "force-dynamic";

/**
 * Vercel Cron: runs every year on 15 March (00:00 IST) and automatically
 * promotes all Active students to the next class and starts the new session.
 * Idempotent: if the session for this year is already active, it does nothing.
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
      select: { currentSession: true },
    });

    if (settings?.currentSession === targetSession) {
      return Response.json({
        skipped: true,
        reason: `Session ${targetSession} is already active.`,
      });
    }

    const { summary } = await runAutoPromotion(targetSession);

    revalidatePath("/");
    revalidatePath("/register");
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/teacher/dashboard");

    return Response.json({ success: true, summary });
  } catch (error) {
    console.error("Annual auto promotion cron error:", error);
    return Response.json({ error: "Promotion failed" }, { status: 500 });
  }
}
