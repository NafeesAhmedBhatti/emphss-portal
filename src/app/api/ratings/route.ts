import crypto from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { privateJson, verifySameOrigin } from "@/lib/http";

const RATING_DEVICE_COOKIE = "emphss_rating_device";

function cleanText(val: unknown, maxLen = 80): string {
  if (typeof val !== "string") return "";
  return val.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

async function resolveViewerIdentity() {
  const [cookieStore, studentSession, staffSession] = await Promise.all([
    cookies(),
    getStudentSession(),
    getSession(),
  ]);

  if (staffSession?.role === "teacher" && staffSession.teacherId) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: staffSession.teacherId },
      select: {
        id: true,
        fullName: true,
        teacherCode: true,
        formTeacherClass: true,
      },
    });
    if (teacher) {
      return {
        cookieStore,
        deviceKey: `teacher:${teacher.id}`,
        viewerProfile: {
          role: "teacher" as const,
          name: teacher.fullName,
          className: teacher.formTeacherClass
            ? `Faculty (Form Teacher • ${teacher.formTeacherClass})`
            : "Faculty (Teacher)",
          referenceId: teacher.teacherCode,
        },
      };
    }
  }

  if (studentSession) {
    const student = await prisma.student.findUnique({
      where: { id: studentSession.studentId },
      select: {
        id: true,
        studentName: true,
        currentClass: true,
        referenceId: true,
      },
    });
    if (student) {
      return {
        cookieStore,
        deviceKey: `student:${student.id}`,
        viewerProfile: {
          role: "student" as const,
          name: student.studentName,
          className: student.currentClass,
          referenceId: student.referenceId,
        },
      };
    }
  }

  const cookieDevice = cookieStore.get(RATING_DEVICE_COOKIE)?.value ?? null;
  return {
    cookieStore,
    deviceKey: cookieDevice,
    viewerProfile: null,
  };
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
    const { deviceKey, viewerProfile } = await resolveViewerIdentity();
    const summary = await computeRatingSummary(deviceKey);
    return privateJson({
      ...summary,
      viewerProfile,
    });
  } catch (error) {
    console.error("GET /api/ratings error:", error);
    return privateJson(
      {
        averageStars: 0,
        totalRatings: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        myRating: null,
        viewerProfile: null,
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

    const { cookieStore, deviceKey: resolvedKey, viewerProfile } =
      await resolveViewerIdentity();

    if (viewerProfile) {
      studentName = viewerProfile.name;
      className = viewerProfile.className;
      referenceId = viewerProfile.referenceId;
    }

    let cookieDevice = cookieStore.get(RATING_DEVICE_COOKIE)?.value ?? "";
    let setNewCookie = false;
    if (!resolvedKey && !cookieDevice) {
      cookieDevice = `dev_${crypto.randomBytes(12).toString("hex")}`;
      setNewCookie = true;
    }

    const finalDeviceKey = resolvedKey || cookieDevice;

    await prisma.portalRating.upsert({
      where: { deviceKey: finalDeviceKey },
      create: {
        stars,
        studentName,
        className,
        referenceId,
        comment,
        deviceKey: finalDeviceKey,
      },
      update: {
        stars,
        ...(studentName ? { studentName } : {}),
        ...(className ? { className } : {}),
        ...(referenceId ? { referenceId } : {}),
        comment,
      },
    });

    revalidatePath("/developer");
    revalidatePath("/admin");

    const summary = await computeRatingSummary(finalDeviceKey);
    const response = privateJson({
      success: true,
      ...summary,
      viewerProfile,
    });

    if (setNewCookie) {
      response.cookies.set(RATING_DEVICE_COOKIE, cookieDevice, {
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
