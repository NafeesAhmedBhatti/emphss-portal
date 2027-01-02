import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  parseNotificationScope,
  resolveEffectiveNotificationRole,
} from "@/lib/notification-scope";
import {
  isPrincipalRole,
  canAccessClass,
  getAuthorizedTeacher,
  isRecordSectionRole,
} from "@/lib/teacher-authz";
import {
  createNotificationAndDispatchPush,
  VAPID_PUBLIC_KEY,
} from "@/lib/web-push";

let lastNotifPruneAt = 0;

export async function GET(request: Request) {
  const scope = parseNotificationScope(
    new URL(request.url).searchParams.get("scope")
  );
  const [staffSession, stuSession] = await Promise.all([
    scope === "student" ? null : getSession(),
    scope === "teacher" || scope === "admin" ? null : getStudentSession(),
  ]);

  const staff = staffSession ? await getAuthorizedTeacher(staffSession) : null;
  const staffRole = staff ? (staffSession?.role ?? null) : null;

  const effectiveRole = resolveEffectiveNotificationRole({
    scope,
    staffRole,
    hasStudent: Boolean(stuSession?.studentId),
  });

  if (effectiveRole === "guest") {
    return privateJson({
      notifications: [],
      vapidPublicKey: VAPID_PUBLIC_KEY || "",
      guest: true,
      identity: {
        role: "guest",
        studentReferenceId: "",
        studentName: "",
        studentClass: "",
        teacherCode: "",
        teacherName: "",
      },
    });
  }

  let studentInfo: {
    referenceId: string;
    studentName: string;
    currentClass: string;
  } | null = null;
  const teacherInfo = staff?.teacher;

  if (effectiveRole === "student" && stuSession?.studentId) {
    studentInfo = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: {
        referenceId: true,
        studentName: true,
        currentClass: true,
      },
    });
    if (!studentInfo) {
      return privateJson({
        notifications: [],
        vapidPublicKey: VAPID_PUBLIC_KEY || "",
        guest: true,
      });
    }
  }

  const orFilters: Record<string, unknown>[] = [{ targetType: "ALL" }];

  let canReceiveAdmissionAlerts = effectiveRole === "admin";

  if (effectiveRole === "student" && studentInfo) {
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
  } else if (effectiveRole === "teacher") {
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
      if (
        isPrincipalRole(teacherInfo.roleSummary) ||
        isRecordSectionRole(teacherInfo.roleSummary)
      ) {
        canReceiveAdmissionAlerts = true;
        orFilters.push({ targetType: "ADMIN", category: "ADMISSION" });
      }
    }
  } else if (effectiveRole === "admin") {
    // Admin receives broadcasts + Admin-only alerts (Admission Enquiries, etc.) — never flooded with every class's homework!
    orFilters.push(
      { targetType: "ADMIN" },
      { targetType: "STUDENTS_ALL" },
      { targetType: "TEACHERS_ALL" }
    );
  }
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const whereClause = { OR: orFilters, createdAt: { gte: sevenDaysAgo } };

  // Opportunistically purge expired alerts at most once every 30 minutes (never write on every GET!)
  if (Date.now() - lastNotifPruneAt > 30 * 60 * 1000) {
    lastNotifPruneAt = Date.now();
    prisma.portalNotification
      .deleteMany({ where: { createdAt: { lt: sevenDaysAgo } } })
      .catch(() => {});
  }

  const [alerts, latestNotices] = await Promise.all([
    prisma.portalNotification.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.notice.findMany({
      where: {
        isActive: true,
        ...(effectiveRole === "student" ? { category: { not: "Staff Only" } } : {}),
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 6,
      // Only fields used for the alert snippet; attachmentData is a large
      // base64 image and must never ride along on every poll.
      select: { id: true, title: true, content: true, createdAt: true },
    }),
  ]);

  // Legacy broadcasts may have targeted ALL. Check the source notice before sending any snippet.
  const noticeLinks = alerts.filter(n => n.linkUrl.startsWith("/notices/"));
  const visible = noticeLinks.length ? await prisma.notice.findMany({
    where: {
      id: { in: noticeLinks.map(n => n.linkUrl.slice("/notices/".length)) },
      isActive: true,
      ...(effectiveRole === "student" ? { category: { not: "Staff Only" } } : {}),
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { id: true },
  }) : [];
  const allowedLinks = new Set(visible.map(n => `/notices/${n.id}`));
  const notifications = alerts.filter(n => !n.linkUrl.startsWith("/notices/") || allowedLinks.has(n.linkUrl));
  const existingLinks = new Set(notifications.map(n => n.linkUrl));
  const existingTitles = new Set(
    notifications.map((n) => n.title.trim().toLowerCase())
  );

  const syntheticNoticeAlerts = latestNotices
    .filter((n) => !existingLinks.has(`/notices/${n.id}`) && !existingTitles.has(n.title.trim().toLowerCase()))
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
      role: effectiveRole,
      studentReferenceId: effectiveRole === "student" ? (studentInfo?.referenceId || "") : "",
      studentName: effectiveRole === "student" ? (studentInfo?.studentName || "") : "",
      studentClass: effectiveRole === "student" ? (studentInfo?.currentClass || "") : "",
      teacherCode: effectiveRole === "teacher" ? (teacherInfo?.teacherCode || "") : "",
      teacherName: effectiveRole === "teacher" ? (teacherInfo?.fullName || "") : "",
      canReceiveAdmissionAlerts,
    },
  };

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
    const rawLink =
      typeof body.linkUrl === "string" ? body.linkUrl.trim() : "";
    const safeCustomLink =
      rawLink.startsWith("/") && !rawLink.startsWith("//") ? rawLink : "";
    const linkUrl =
      safeCustomLink ||
      (targetType === "TEACHERS_ALL" || targetType === "TEACHER"
        ? "/teacher/dashboard"
        : targetType === "STUDENT"
        ? "/student"
        : "/");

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

    const actor = await getAuthorizedTeacher(session);
    if (!actor) return privateJson({ error: "Please sign in again." }, { status: 403 });
    if (!actor.isAdmin) {
      const recipient = targetType === "STUDENT" ? await prisma.student.findFirst({
        where: { referenceId: targetValue.toUpperCase(), status: "Active", portalAccessRevoked: false },
        select: { currentClass: true },
      }) : null;
      const targetClass = targetType === "CLASS" ? targetValue : recipient?.currentClass;
      if (!targetClass || !canAccessClass(actor, targetClass)) {
        return privateJson({ error: "Choose an assigned class or student." }, { status: 403 });
      }
    }
    const senderName = actor.teacher
      ? `${actor.teacher.fullName} (${actor.teacher.roleSummary || "Faculty"})`
      : "EMPHSS Administration";

    const created = await createNotificationAndDispatchPush({
      title,
      message,
      category: actor.isAdmin ? category : targetType === "CLASS" ? "Class" : "Personal",
      targetType,
      targetValue,
      senderName,
      linkUrl: actor.isAdmin ? linkUrl : "/student",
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
