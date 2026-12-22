import crypto from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { invalidateAdminOverview } from "@/lib/admin-cache";

const RATING_DEVICE_COOKIE = "emphss_rating_device";

function cleanText(val: unknown, maxLen = 80): string {
  if (typeof val !== "string") return "";
  return val.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

async function computeRatingSummary(deviceKey: string | null) {
  const [grouped, myRecord] = await Promise.all([
    prisma.portalRating.groupBy({
      by: ["stars"],
      _count: { stars: true },
    }),
    deviceKey
      ? prisma.portalRating.findUnique({
          where: { deviceKey },
          select: {
            stars: true,
            studentName: true,
            className: true,
            comment: true,
            adminReply: true,
            repliedAt: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let totalRatings = 0;
  let weightedSum = 0;

  for (const row of grouped) {
    const s = row.stars as 1 | 2 | 3 | 4 | 5;
    if (s >= 1 && s <= 5) {
      distribution[s] = row._count.stars;
      totalRatings += row._count.stars;
      weightedSum += s * row._count.stars;
    }
  }

  const averageStars =
    totalRatings > 0 ? Number((weightedSum / totalRatings).toFixed(1)) : 0;

  return {
    averageStars,
    totalRatings,
    distribution,
    myRating: myRecord,
  };
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const deviceKey = cookieStore.get(RATING_DEVICE_COOKIE)?.value ?? null;
    const summary = await computeRatingSummary(deviceKey);
    return privateJson(summary);
  } catch (error) {
    console.error("GET /api/ratings error:", error);
    return privateJson(
      {
        averageStars: 0,
        totalRatings: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        myRating: null,
      },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`rating:${ip}`, 12, 10 * 60_000);
  if (!rl.allowed) {
    return privateJson(
      { error: "Too many rating updates. Please try again after a few minutes." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const stars = Number.parseInt(String(body.stars), 10);
    if (Number.isNaN(stars) || stars < 1 || stars > 5) {
      return privateJson(
        { error: "Please select a star rating between 1 and 5." },
        { status: 400 }
      );
    }

    let studentName = cleanText(body.studentName, 60).toUpperCase();
    let className = cleanText(body.className, 40);
    let referenceId = "";
    const comment = cleanText(body.comment, 160);

    const [cookieStore, studentSession] = await Promise.all([
      cookies(),
      getStudentSession(),
    ]);

    if (studentSession && !studentName && !className) {
      const dbStudent = await prisma.student.findUnique({
        where: { id: studentSession.studentId },
        select: {
          studentName: true,
          currentClass: true,
          referenceId: true,
        },
      });
      if (dbStudent) {
        studentName = dbStudent.studentName;
        className = dbStudent.currentClass;
        referenceId = dbStudent.referenceId;
      }
    }

    let deviceKey = cookieStore.get(RATING_DEVICE_COOKIE)?.value ?? "";
    let setNewCookie = false;
    if (!deviceKey) {
      deviceKey = `dev_${crypto.randomBytes(12).toString("hex")}`;
      setNewCookie = true;
    }

    await prisma.portalRating.upsert({
      where: { deviceKey },
      create: {
        stars,
        studentName,
        className,
        referenceId,
        comment,
        deviceKey,
      },
      update: {
        stars,
        studentName,
        className,
        ...(referenceId ? { referenceId } : {}),
        comment,
      },
    });

    revalidatePath("/developer");
    revalidatePath("/admin");

    const summary = await computeRatingSummary(deviceKey);
    const response = privateJson({
      success: true,
      ...summary,
    });

    if (setNewCookie) {
      response.cookies.set(RATING_DEVICE_COOKIE, deviceKey, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (error) {
    console.error("POST /api/ratings error:", error);
    return privateJson(
      { error: "Unable to save your rating right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson(
      { error: "Only Admin can reply to student feedback." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const reply = cleanText(body.adminReply, 260);

    if (!id || reply.length < 3) {
      return privateJson(
        { error: "Please enter a reply message (at least 3 characters)." },
        { status: 400 }
      );
    }

    const existing = await prisma.portalRating.findUnique({ where: { id } });
    if (!existing) {
      return privateJson({ error: "Feedback item not found." }, { status: 404 });
    }

    const now = new Date();
    const updated = await prisma.portalRating.update({
      where: { id },
      data: {
        adminReply: reply,
        repliedAt: now,
        repliedBy: "EMPHSS Administration",
      },
    });

    let notifiedStudent = false;
    if (existing.referenceId) {
      notifiedStudent = true;
      createNotificationAndDispatchPush({
        title: "💬 Reply to Your EMPHSS Portal Feedback",
        message: `Admin replied to your suggestion: "${reply}"`,
        category: "Personal",
        targetType: "STUDENT",
        targetValue: existing.referenceId,
        senderName: "EMPHSS Administration",
        linkUrl: "/student",
      }).catch(() => {});
    }

    invalidateAdminOverview();
    revalidatePath("/admin");

    return privateJson({
      success: true,
      notifiedStudent,
      adminReply: updated.adminReply,
      repliedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/ratings error:", error);
    return privateJson(
      { error: "Unable to send reply right now." },
      { status: 500 }
    );
  }
}
