import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  createNotificationAndDispatchPush,
  VAPID_PUBLIC_KEY,
} from "@/lib/web-push";

let guestNotificationsCache: {
  timestamp: number;
  data: unknown;
} | null = null;

export async function GET() {
  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  const isGuest = !staffSession && !stuSession?.studentId;
  if (isGuest) {
    return privateJson({
      notifications: [],
      vapidPublicKey: VAPID_PUBLIC_KEY || "",
      guest: true,
    });
  }

  let studentInfo: {
    referenceId: string;
    studentName: string;
    currentClass: string;
  } | null = null;
  let teacherInfo: {
    teacherCode: string;
    fullName: string;
    formTeacherClass: string | null;
    classesTaught: string;
    roleSummary: string;
  } | null = null;

  if (stuSession?.studentId) {
    studentInfo = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: {
        referenceId: true,
        studentName: true,
        currentClass: true,
      },
    });
  }

  if (staffSession?.teacherId) {
    teacherInfo = await prisma.teacher.findUnique({
      where: { id: staffSession.teacherId },
      select: {
        teacherCode: true,
        fullName: true,
        formTeacherClass: true,
        classesTaught: true,
        roleSummary: true,
      },
    });
  }

  const orFilters: Record<string, unknown>[] = [{ targetType: "ALL" }];

  // If the user is logged into Staff Portal (Teacher or Admin), prioritize staff targeting so stale student cookies on the same browser never leak student approval alerts!
  const isStaffLoggedIn =
    staffSession?.role === "teacher" || staffSession?.role === "admin";

  if (!isStaffLoggedIn && studentInfo) {
    orFilters.push(
      { targetType: "STUDENTS_ALL" },
      {
        targetType: "CLASS",
        targetValue: { equals: studentInfo.currentClass, mode: "insensitive" },
      },
      {
        targetType: "STUDENT",
        targetValue: { equals: studentInfo.referenceId, mode: "insensitive" },
      }
    );
  }

  if (teacherInfo || staffSession?.role === "teacher") {
    orFilters.push({ targetType: "TEACHERS_ALL" });
    if (teacherInfo) {
      orFilters.push({
        targetType: "TEACHER",
        targetValue: { equals: teacherInfo.teacherCode, mode: "insensitive" },
      });
      if (teacherInfo.formTeacherClass) {
        orFilters.push({
          targetType: "CLASS",
          targetValue: {
            equals: teacherInfo.formTeacherClass,
            mode: "insensitive",
          },
        });
      }
    }
  }

  // If Admin, fetch broadcasts (ALL, STUDENTS_ALL, TEACHERS_ALL, CLASS) — never spam with individual STUDENT approval alerts
  if (staffSession?.role === "admin") {
    orFilters.push(
      { targetType: "STUDENTS_ALL" },
      { targetType: "TEACHERS_ALL" },
      { targetType: "CLASS" }
    );
  }
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const whereClause = { OR: orFilters, createdAt: { gte: sevenDaysAgo } };

  // Opportunistically purge expired alerts older than 7 days so DB stays spotless
  prisma.portalNotification
    .deleteMany({ where: { createdAt: { lt: sevenDaysAgo } } })
    .catch(() => {});

  const [notifications, latestNotices] = await Promise.all([
    prisma.portalNotification.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.notice.findMany({
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 6,
      // Only fields used for the alert snippet; attachmentData is a large
      // base64 image and must never ride along on every poll.
      select: { id: true, title: true, content: true, createdAt: true },
    }),
  ]);

  // Merge active Notice Board items so every student & teacher automatically gets Notice Board alerts too
  const existingTitles = new Set(
    notifications.map((n) => n.title.trim().toLowerCase())
  );

  const syntheticNoticeAlerts = latestNotices
    .filter((n) => !existingTitles.has(n.title.trim().toLowerCase()))
    .map((n) => {
      const firstLine =
        n.content
          .split("\n")
          .map((l) => l.trim())
          .find((l) => l.length > 10) || n.content;
      const shortSnippet =
        firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine;
      return {
        id: `notice-${n.id}`,
        title: n.title,
        message: shortSnippet,
        category: "Notice",
        targetType: "ALL",
        targetValue: "",
        senderName: "EMPHSS Notice Board",
        linkUrl: `/notices/${n.id}`,
        createdAt: n.createdAt.toISOString(),
      };
    });

  const combined = [
    ...notifications.map((n) => ({
      ...n,
      createdAt: n.createdAt.toISOString(),
    })),
    ...syntheticNoticeAlerts,
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 25);

  const resultPayload = {
    notifications: combined,
    vapidPublicKey: VAPID_PUBLIC_KEY,
    identity: {
      role:
        staffSession?.role || (studentInfo ? "student" : "guest"),
      studentReferenceId: studentInfo?.referenceId || "",
      studentName: studentInfo?.studentName || "",
      studentClass: studentInfo?.currentClass || "",
      teacherCode: teacherInfo?.teacherCode || "",
      teacherName: teacherInfo?.fullName || "",
    },
  };

  if (isGuest) {
    guestNotificationsCache = {
      timestamp: Date.now(),
      data: resultPayload,
    };
  }

  return privateJson(resultPayload);
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const targetType =
      body.targetType === "STUDENTS_ALL" ||
      body.targetType === "TEACHERS_ALL" ||
      body.targetType === "CLASS" ||
      body.targetType === "STUDENT" ||
      body.targetType === "TEACHER"
        ? body.targetType
        : "ALL";
    const targetValue =
      typeof body.targetValue === "string" ? body.targetValue.trim() : "";
    const category =
      typeof body.category === "string" && body.category.trim()
        ? body.category.trim()
        : targetType === "STUDENT" || targetType === "TEACHER"
        ? "Personal"
        : targetType === "CLASS"
        ? "Class"
        : targetType === "TEACHERS_ALL"
        ? "Faculty"
        : "General";
    const linkUrl =
      typeof body.linkUrl === "string" && body.linkUrl.trim()
        ? body.linkUrl.trim()
        : targetType === "TEACHERS_ALL" || targetType === "TEACHER"
        ? "/teacher/dashboard"
        : targetType === "STUDENT"
        ? "/student"
        : "/";

    if (title.length < 3 || message.length < 4) {
      return privateJson(
        { error: "Please enter a clear notification title and message." },
        { status: 400 }
      );
    }

    if (
      (targetType === "CLASS" ||
        targetType === "STUDENT" ||
        targetType === "TEACHER") &&
      !targetValue
    ) {
      return privateJson(
        {
          error:
            "Please specify the target Class, Student ID, or Teacher ID.",
        },
        { status: 400 }
      );
    }

    let senderName = "EMPHSS Administration";
    if (session.role === "teacher" && session.teacherId) {
      const t = await prisma.teacher.findUnique({
        where: { id: session.teacherId },
        select: { fullName: true, roleSummary: true },
      });
      if (t) {
        senderName = `${t.fullName} (${t.roleSummary || "Faculty"})`;
      }
    }

    const created = await createNotificationAndDispatchPush({
      title,
      message,
      category,
      targetType,
      targetValue,
      senderName,
      linkUrl,
    });

    return privateJson(
      {
        notification: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Send notification error:", error);
    return privateJson(
      { error: "Unable to send notification." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  if (searchParams.get("all") === "1") {
    await prisma.portalNotification.deleteMany({});
    return privateJson({ success: true, clearedAll: true });
  }
  const id = (searchParams.get("id") || "").trim();
  if (!id) {
    return privateJson({ error: "Notification ID required." }, { status: 400 });
  }

  await prisma.portalNotification.deleteMany({ where: { id } });
  return privateJson({ success: true });
}
