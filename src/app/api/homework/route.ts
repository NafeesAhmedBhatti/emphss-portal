import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { CLASS_ORDER } from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  canAccessClass,
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
  isFeeAccountantRole,
  isPrincipalRole,
  isRecordSectionRole,
} from "@/lib/teacher-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import {
  deleteR2Object,
  extractDeletableHomeworkR2Keys,
  storeImageInR2,
} from "@/lib/r2-storage";
import {
  extractIncomingHomeworkPhotos,
  parseHomeworkPhotos,
  resolveStaffHomeworkScope,
  serializeHomeworkPhotos,
} from "@/lib/homework-photos";

function cleanText(v: unknown, maxLen: number): string {
  return typeof v === "string" ? v.trim().slice(0, maxLen) : "";
}

function isMonitorSummary(roleSummary?: string | null): boolean {
  const role = (roleSummary || "").trim().toLowerCase();
  return (
    isPrincipalRole(roleSummary) ||
    isFeeAccountantRole(roleSummary) ||
    isRecordSectionRole(roleSummary) ||
    role.includes("monitor")
  );
}

export async function GET(request: Request) {
  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  const { searchParams } = new URL(request.url);
  const scope = cleanText(searchParams.get("scope"), 20).toLowerCase();
  const filterClass = cleanText(searchParams.get("className"), 40);
  const requestedTeacherId = cleanText(searchParams.get("teacherId"), 60);
  const viewMode = cleanText(searchParams.get("view"), 16).toLowerCase();

  // Localhost-only demo homework preview (zero DB pollution)
  if (
    process.env.NODE_ENV !== "production" &&
    (searchParams.get("demo") === "1" ||
      stuSession?.referenceId === "EMPHSS-DEMO")
  ) {
    return privateJson({
      role: "student",
      className: "Class 8th",
      items: [
        {
          id: "demo-hw-1",
          className: "Class 8th",
          subject: "Mathematics",
          topic: "Chapter 5: Fractions & Decimals — Exercise 5.2",
          instructions:
            "Write Question 1 to Question 6 neatly in your Maths fair notebook.\nShow complete step-by-step calculation and revise tables 2 to 20 for tomorrow's oral check.",
          photoData: null,
          photos: [],
          assignedDate: "2026-12-15",
          dueDate: "2026-12-18",
          teacherName: "Mr. Nafees Ahmed",
          createdAt: new Date().toISOString(),
          completedByMe: false,
          completedAt: null,
        },
        {
          id: "demo-hw-2",
          className: "Class 8th",
          subject: "Science",
          topic: "Winter Vacation Project: Cell Structure Diagram",
          instructions:
            "Draw a neat, labelled diagram of a Plant Cell and Animal Cell on your Science practical notebook. Prepare short notes on Mitochondria and Nucleus.",
          photoData: "/campus-classroom.jpg",
          photos: ["/campus-classroom.jpg"],
          assignedDate: "2026-12-14",
          dueDate: "2026-12-22",
          teacherName: "Ms. Shabnam Ara",
          createdAt: new Date().toISOString(),
          completedByMe: true,
          completedAt: new Date().toISOString(),
        },
      ],
    });
  }

  // 1. Staff / Teacher / Admin view (NEVER runs when Student Corner explicitly requests scope=student)
  if (
    scope !== "student" &&
    staffSession &&
    (staffSession.role === "admin" || staffSession.role === "teacher")
  ) {
    const authz = await getAuthorizedTeacher(staffSession);
    if (!authz) {
      return privateJson(
        { error: "Please verify your Teacher Profile PIN first." },
        { status: 403 }
      );
    }

    const schoolWideMonitor = hasSchoolWideMonitoringAccess(authz);

    // When Admin opens a specific Teacher ID on /teacher/dashboard?teacherId=...,
    // resolve that teacher so Admin sees THAT teacher's exact scoped homework (not all classes!).
    let viewedTeacher: {
      id: string;
      formTeacherClass: string | null;
      isMonitorRole: boolean;
    } | null = null;

    if (authz.isAdmin && requestedTeacherId) {
      const target = await prisma.teacher.findFirst({
        where: { id: requestedTeacherId, isActive: true },
        select: { id: true, formTeacherClass: true, roleSummary: true },
      });
      if (target) {
        viewedTeacher = {
          id: target.id,
          formTeacherClass: target.formTeacherClass,
          isMonitorRole: isMonitorSummary(target.roleSummary),
        };
      }
    }

    const resolvedScope = resolveStaffHomeworkScope({
      isAdmin: authz.isAdmin,
      schoolWideMonitor,
      loggedInTeacher: authz.teacher
        ? {
            id: authz.teacher.id,
            formTeacherClass: authz.teacher.formTeacherClass,
          }
        : null,
      viewedTeacher,
      viewMode,
    });

    if (filterClass && !schoolWideMonitor && !canAccessClass(authz, filterClass)) {
      return privateJson(
        { error: "You can only view homework for your assigned classes." },
        { status: 403 }
      );
    }

    let where: Record<string, unknown> = {};
    if (resolvedScope.mode === "teacher_owned_and_form") {
      const ownerOrForm: Record<string, unknown>[] = [
        { teacherId: resolvedScope.teacherId },
      ];
      if (resolvedScope.formClass) {
        ownerOrForm.push({ className: resolvedScope.formClass });
      }
      where = filterClass
        ? { AND: [{ className: filterClass }, { OR: ownerOrForm }] }
        : { OR: ownerOrForm };
    } else if (filterClass) {
      where = { className: filterClass };
    }

    const items = await prisma.homework.findMany({
      where,
      orderBy: [{ assignedDate: "desc" }, { createdAt: "desc" }],
      take: 60,
      include: {
        completions: {
          orderBy: { completedAt: "desc" },
          select: {
            studentId: true,
            referenceId: true,
            studentName: true,
            rollNumber: true,
            completedAt: true,
          },
        },
      },
    });

    return privateJson({
      role: staffSession.role,
      schoolWide: resolvedScope.mode === "all",
      scopeMode: resolvedScope.mode,
      items: items.map((hw) => {
        const photos = parseHomeworkPhotos(hw.photoData);
        return {
          ...hw,
          canDelete: authz.isAdmin || hw.teacherId === authz.teacher?.id,
          photoData: photos[0] ?? null,
          photos,
          completedCount: hw.completions.length,
          createdAt: hw.createdAt.toISOString(),
          completions: hw.completions.map((c) => ({
            ...c,
            completedAt: c.completedAt.toISOString(),
          })),
        };
      }),
    });
  }

  // 2. Private Student / Parent view (ONLY logged-in students with an official ID)
  if (stuSession) {
    const student = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, currentClass: true, status: true },
    });

    if (!student || student.status !== "Active") {
      return privateJson({ role: "student", items: [] });
    }

    const items = await prisma.homework.findMany({
      where: { className: student.currentClass },
      orderBy: [{ assignedDate: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: {
        completions: {
          where: { studentId: student.id },
          select: { completedAt: true },
        },
      },
    });

    return privateJson({
      role: "student",
      className: student.currentClass,
      items: items.map((hw) => {
        const photos = parseHomeworkPhotos(hw.photoData);
        return {
          id: hw.id,
          className: hw.className,
          subject: hw.subject,
          topic: hw.topic,
          instructions: hw.instructions,
          photoData: photos[0] ?? null,
          photos,
          assignedDate: hw.assignedDate,
          dueDate: hw.dueDate,
          teacherName: hw.teacherName,
          createdAt: hw.createdAt.toISOString(),
          completedByMe: hw.completions.length > 0,
          completedAt: hw.completions[0]?.completedAt.toISOString() ?? null,
        };
      }),
    });
  }

  return privateJson(
    { error: "Please log in with your Student ID to view class homework." },
    { status: 401 }
  );
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const className = cleanText(body.className, 40);
    const subject = cleanText(body.subject, 60);
    const topic = cleanText(body.topic, 160);
    const instructions = cleanText(body.instructions, 2000);
    const assignedDate =
      cleanText(body.assignedDate, 10) ||
      new Date().toISOString().slice(0, 10);
    const dueDate = cleanText(body.dueDate, 10) || null;
    const actorId = authz.isAdmin ? "admin" : authz.teacher?.id || "teacher";

    const incomingPhotos = extractIncomingHomeworkPhotos(body, actorId);
    if (!incomingPhotos.ok) {
      return privateJson({ error: incomingPhotos.error }, { status: 400 });
    }

    if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
      return privateJson({ error: "Please select a valid class." }, { status: 400 });
    }

    if (!canAccessClass(authz, className)) {
      return privateJson(
        { error: "You can only assign homework to your assigned classes." },
        { status: 403 }
      );
    }

    if (!subject) {
      return privateJson({ error: "Please select a subject." }, { status: 400 });
    }
    if (!topic) {
      return privateJson(
        { error: "Please enter the homework topic/heading." },
        { status: 400 }
      );
    }
    if (
      !instructions &&
      incomingPhotos.preUploaded.length === 0 &&
      incomingPhotos.photos.length === 0
    ) {
      return privateJson(
        { error: "Please write homework instructions or attach at least one photo." },
        { status: 400 }
      );
    }

    // Upload any inline data-URL photos to R2 in parallel, and combine with verified pre-uploaded HD R2 URLs.
    const uploadedInline =
      incomingPhotos.photos.length > 0
        ? await Promise.all(
            incomingPhotos.photos.map((raw) => storeImageInR2(raw, "homework"))
          )
        : [];
    const storedPhotos = [...incomingPhotos.preUploaded, ...uploadedInline];
    const photoData = serializeHomeworkPhotos(storedPhotos);

    // If Admin posts from inside a specific Teacher's dashboard profile, stamp that teacher cleanly.
    let teacherId: string | null = authz.teacher?.id ?? null;
    let teacherName = authz.isAdmin
      ? "School Administration"
      : authz.teacher?.fullName || "Faculty";

    const actingTeacherId = authz.isAdmin ? cleanText(body.teacherId, 60) : "";
    if (authz.isAdmin && actingTeacherId) {
      const targetTeacher = await prisma.teacher.findFirst({
        where: { id: actingTeacherId, isActive: true },
        select: { id: true, fullName: true },
      });
      if (targetTeacher) {
        teacherId = targetTeacher.id;
        teacherName = targetTeacher.fullName;
      }
    }

    const created = await prisma.homework.create({
      data: {
        className,
        subject,
        topic,
        instructions,
        photoData,
        assignedDate,
        dueDate,
        teacherId,
        teacherName,
      },
    });

    // Send a short, crisp class-wide notification (ONLY heading/topic — never the full essay!)
    try {
      await createNotificationAndDispatchPush({
        targetType: "CLASS",
        targetValue: className,
        title: `New Homework: ${subject} (${className})`,
        message: `Topic: ${topic}${dueDate ? ` • Submit by ${dueDate}` : ""}. Open Student Corner → Homework to view details.`,
        category: "HOMEWORK",
        senderName: teacherName,
        linkUrl: "/student?tab=homework",
      });
    } catch {
      // Notification failure should not fail homework creation
    }

    return privateJson(
      {
        homework: {
          ...created,
          canDelete: true,
          photoData: storedPhotos[0] ?? null,
          photos: storedPhotos,
          completedCount: 0,
          completions: [],
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/homework error:", err);
    return privateJson({ error: "Failed to save homework." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = cleanText(body.id, 60);
    if (!id) {
      return privateJson({ error: "Homework ID is required." }, { status: 400 });
    }

    const existing = await prisma.homework.findUnique({ where: { id } });
    if (!existing) {
      return privateJson({ error: "Homework not found." }, { status: 404 });
    }

    const canEdit = authz.isAdmin || existing.teacherId === authz.teacher?.id;
    if (!canEdit) {
      return privateJson(
        { error: "You can only update photos on your own homework." },
        { status: 403 }
      );
    }

    const actorId = authz.isAdmin ? "admin" : authz.teacher?.id || "teacher";
    const incomingPhotos = extractIncomingHomeworkPhotos(body, actorId);
    if (!incomingPhotos.ok) {
      return privateJson({ error: incomingPhotos.error }, { status: 400 });
    }
    if (
      incomingPhotos.preUploaded.length === 0 &&
      incomingPhotos.photos.length === 0
    ) {
      return privateJson(
        { error: "Please select at least one HD photo to update." },
        { status: 400 }
      );
    }

    const uploadedInline =
      incomingPhotos.photos.length > 0
        ? await Promise.all(
            incomingPhotos.photos.map((raw) => storeImageInR2(raw, "homework"))
          )
        : [];
    const newPhotos = [...incomingPhotos.preUploaded, ...uploadedInline];
    const newPhotoData = serializeHomeworkPhotos(newPhotos);
    const oldPhotos = parseHomeworkPhotos(existing.photoData);

    await prisma.homework.update({
      where: { id },
      data: { photoData: newPhotoData },
    });

    // Clean up replaced old/blurry homework files from R2 so zero storage is wasted!
    const removedRefs = oldPhotos.filter((p) => !newPhotos.includes(p));
    const keysToDelete = extractDeletableHomeworkR2Keys(removedRefs);
    if (keysToDelete.length > 0) {
      await Promise.allSettled(keysToDelete.map((k) => deleteR2Object(k)));
    }

    return privateJson({
      updated: true,
      id,
      photoData: newPhotos[0] ?? null,
      photos: newPhotos,
    });
  } catch (err) {
    console.error("PATCH /api/homework error:", err);
    return privateJson(
      { error: "Failed to update homework photos." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = cleanText(searchParams.get("id"), 60);
  if (!id) {
    return privateJson({ error: "Homework ID is required." }, { status: 400 });
  }

  const existing = await prisma.homework.findUnique({ where: { id } });
  if (!existing) {
    return privateJson({ error: "Homework not found." }, { status: 404 });
  }

  const canDelete = authz.isAdmin || existing.teacherId === authz.teacher?.id;

  if (!canDelete) {
    return privateJson({ error: "You cannot delete this homework." }, { status: 403 });
  }

  const oldPhotos = parseHomeworkPhotos(existing.photoData);
  await prisma.homework.delete({ where: { id } });

  // Also purge the homework's R2 images immediately so storage is completely freed!
  const keysToDelete = extractDeletableHomeworkR2Keys(oldPhotos);
  if (keysToDelete.length > 0) {
    await Promise.allSettled(keysToDelete.map((k) => deleteR2Object(k)));
  }

  return privateJson({ deleted: true });
}
