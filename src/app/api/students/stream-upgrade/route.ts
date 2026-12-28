const tenthGrades=["10th","10th (Section A)","10th (Section B)"];
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  HIGHER_SECONDARY_STREAMS,
  nextAcademicSession,
  STREAM_SUBJECT_CATALOG,
  sortSubjectsCanonically,
  type HigherSecondaryStream,
} from "@/lib/constants";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { renumberClassesAlphabetically } from "@/lib/promotion";
import { createNotificationAndDispatchPush } from "@/lib/web-push";

export const dynamic = "force-dynamic";

function isValidStream(val: unknown): val is HigherSecondaryStream {
  return (
    typeof val === "string" &&
    (HIGHER_SECONDARY_STREAMS as readonly string[]).includes(val)
  );
}

function validateStreamSubjects(
  stream: HigherSecondaryStream,
  rawSubjects: unknown
): { ok: true; subjects: string[] } | { ok: false; error: string } {
  const rule = STREAM_SUBJECT_CATALOG[stream];
  const allowed = new Set([...rule.compulsory, ...rule.electives]);
  const incoming = Array.isArray(rawSubjects)
    ? rawSubjects
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim())
        .filter((s) => allowed.has(s))
    : [];

  // Always include all compulsory subjects for this stream
  const merged = Array.from(new Set([...rule.compulsory, ...incoming]));
  const sorted = sortSubjectsCanonically(merged);

  if (sorted.length < rule.minSubjects) {
    return {
      ok: false,
      error: `${rule.label} requires at least ${rule.minSubjects} subjects (currently ${sorted.length} selected).`,
    };
  }
  return { ok: true, subjects: sorted };
}

export async function GET() {
  const [staffSession, stuSession, settings] = await Promise.all([
    getSession(),
    getStudentSession(),
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, streamUpgradeOpen: true },
    }),
  ]);

  const currentSession = settings?.currentSession ?? "2026-27";
  const streamUpgradeOpen = Boolean(settings?.streamUpgradeOpen);

  // Admin view: load ALL Active Class 10th students + all submitted stream upgrade requests
  if (staffSession && staffSession.role === "admin") {
    const [tenthStudents, requests] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active", currentClass: {in:tenthGrades} },
        orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
        select: {
          id: true,
          referenceId: true,
          rollNumber: true,
          studentName: true,
          fatherName: true,
          mobileNumber: true,
          currentClass: true,
          subjects: true,
        },
      }),
      prisma.streamUpgradeRequest.findMany({
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const reqByStudentId = new Map(requests.map((r) => [r.studentId, r]));

    return privateJson({
      role: "admin",
      currentSession,
      streamUpgradeOpen,
      students: tenthStudents.map((s) => {
        const req = reqByStudentId.get(s.id);
        return {
          ...s,
          request: req
            ? {
                id: req.id,
                requestedStream: req.requestedStream,
                requestedClass: req.requestedClass,
                requestedSubjects: req.requestedSubjects,
                status: req.status,
                updatedAt: req.updatedAt.toISOString(),
              }
            : null,
        };
      }),
    });
  }

  // Student view: only own Class 10th request
  if (stuSession) {
    const [student, existing] = await Promise.all([
      prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: { id: true, currentClass: true, status: true },
      }),
      prisma.streamUpgradeRequest.findUnique({
        where: { studentId: stuSession.studentId },
      }),
    ]);

    return privateJson({
      role: "student",
      currentSession,
      streamUpgradeOpen,
      eligible: Boolean(
        student && student.status === "Active" && tenthGrades.includes(student.currentClass)
      ),
      request: existing
        ? {
            id: existing.id,
            requestedStream: existing.requestedStream,
            requestedClass: existing.requestedClass,
            requestedSubjects: existing.requestedSubjects,
            status: existing.status,
            updatedAt: existing.updatedAt.toISOString(),
          }
        : null,
    });
  }

  return privateJson({ error: "Unauthorized." }, { status: 401 });
}

// POST: Class 10th Student submits/updates their Class 11th Stream & Subject preference
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const stuSession = await getStudentSession();
  if (!stuSession) {
    return privateJson(
      { error: "Please open your Student ID profile first." },
      { status: 401 }
    );
  }

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true, streamUpgradeOpen: true },
  });

  if (!settings?.streamUpgradeOpen) {
    return privateJson(
      {
        error:
          "Class 10th → 11th Stream Selection is currently closed by School Admin.",
      },
      { status: 403 }
    );
  }

  const student = await prisma.student.findUnique({
    where: { id: stuSession.studentId },
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      currentClass: true,
      status: true,
    },
  });

  if (!student || student.status !== "Active" || !tenthGrades.includes(student.currentClass)) {
    return privateJson(
      {
        error:
          "Stream selection is only open for active Class 10th students moving to Class 11th.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    if (!isValidStream(body?.stream)) {
      return privateJson(
        {
          error:
            "Please select a valid stream (Medical, Non-Medical, Combined, or Arts).",
        },
        { status: 400 }
      );
    }

    const validated = validateStreamSubjects(body.stream, body?.subjects);
    if (!validated.ok) {
      return privateJson({ error: validated.error }, { status: 400 });
    }

    const requestedClass = `11th (${body.stream})`;
    const requestedSubjects = validated.subjects.join(", ");

    const saved = await prisma.streamUpgradeRequest.upsert({
      where: { studentId: student.id },
      update: {
        referenceId: student.referenceId,
        studentName: student.studentName,
        session: settings.currentSession,
        requestedStream: body.stream,
        requestedClass,
        requestedSubjects,
        status: "Pending",
      },
      create: {
        studentId: student.id,
        referenceId: student.referenceId,
        studentName: student.studentName,
        session: settings.currentSession,
        requestedStream: body.stream,
        requestedClass,
        requestedSubjects,
        status: "Pending",
      },
    });

    revalidatePath("/admin/promotion");
    revalidatePath("/admin/settings");

    return privateJson({
      success: true,
      request: {
        id: saved.id,
        requestedStream: saved.requestedStream,
        requestedClass: saved.requestedClass,
        requestedSubjects: saved.requestedSubjects,
        status: saved.status,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("POST /api/students/stream-upgrade error:", err);
    return privateJson(
      { error: "Unable to submit stream selection right now." },
      { status: 500 }
    );
  }
}

// PATCH: Admin 1-Click Approve & Promote assigned Class 10th students to Class 11th (with exact Stream & Subjects)
export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const staffSession = await getSession();
  if (!staffSession || staffSession.role !== "admin") {
    return privateJson({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const assignments = Array.isArray(body?.assignments) ? body.assignments : [];
    if (assignments.length === 0) {
      return privateJson(
        { error: "Please assign at least one Class 10th student." },
        { status: 400 }
      );
    }

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true },
    });
    const currentSession = settings?.currentSession ?? "2026-27";

    const activeTenth = await prisma.student.findMany({
      where: { status: "Active", currentClass: {in:tenthGrades} },
      select: { id: true, referenceId: true, studentName: true },
    });
    const activeMap = new Map(activeTenth.map((s) => [s.id, s]));

    const toPromote: Array<{
      studentId: string;
      referenceId: string;
      studentName: string;
      targetClass: string;
      subjects: string;
    }> = [];
    const toLeft: string[] = [];
    let heldCount = 0;

    for (const item of assignments) {
      const stuId = typeof item?.studentId === "string" ? item.studentId.trim() : "";
      const stu = activeMap.get(stuId);
      if (!stu) continue;

      const action = typeof item?.action === "string" ? item.action : "hold";
      if (action === "left") {
        toLeft.push(stuId);
        continue;
      }
      if (action === "hold") {
        heldCount += 1;
        continue;
      }
      if (action === "promote") {
        if (!isValidStream(item?.stream)) {
          return privateJson(
            { error: `Invalid stream selected for ${stu.studentName}.` },
            { status: 400 }
          );
        }
        const validated = validateStreamSubjects(item.stream, item?.subjects);
        if (!validated.ok) {
          return privateJson(
            { error: `${stu.studentName}: ${validated.error}` },
            { status: 400 }
          );
        }
        toPromote.push({
          studentId: stu.id,
          referenceId: stu.referenceId,
          studentName: stu.studentName,
          targetClass: `11th (${item.stream})`,
          subjects: validated.subjects.join(", "),
        });
      }
    }

    if (toPromote.length === 0 && toLeft.length === 0) {
      return privateJson(
        { error: "No students selected to promote or mark as Left." },
        { status: 400 }
      );
    }

    // Batched updates safe for Neon PgBouncer
    for (let i = 0; i < toPromote.length; i += 20) {
      const chunk = toPromote.slice(i, i + 20);
      await prisma.$transaction(
        chunk.flatMap((u) => [
          prisma.student.update({
            where: { id: u.studentId, status: "Active", currentClass: {in:tenthGrades} },
            data: {
              currentClass: u.targetClass,
              subjects: u.subjects,
              academicYear: nextAcademicSession(currentSession),
            },
          }),
          prisma.streamUpgradeRequest.updateMany({
            where: { studentId: u.studentId },
            data: {
              requestedClass: u.targetClass,
              requestedSubjects: u.subjects,
              status: "Approved",
            },
          }),
        ])
      );
    }

    if (toLeft.length > 0) {
      await prisma.student.updateMany({
        where: { id: { in: toLeft } },
        data: { status: "Left" },
      });
      await prisma.streamUpgradeRequest.updateMany({
        where: { studentId: { in: toLeft } },
        data: { status: "Rejected" },
      });
    }

    if (toPromote.length > 0) {
      // Automatically re-number newly populated Class 11th streams (A -> Z)!
      await renumberClassesAlphabetically(
        Array.from(new Set(toPromote.map((p) => p.targetClass)))
      );

      await prisma.promotionLog.create({
        data: {
          fromSession: `${currentSession} (10th)`,
          toSession: `${nextAcademicSession(currentSession)} (11th Streams)`,
          promotedCount: toPromote.length,
          heldBackCount: heldCount,
          passedOutCount: toLeft.length,
        },
      });

      // Notify promoted students that their Class 11th ID Card is now updated!
      for (const p of toPromote.slice(0, 60)) {
        createNotificationAndDispatchPush({
          targetType: "STUDENT",
          targetValue: p.referenceId,
          title: `Promoted to ${p.targetClass}!`,
          message: `Your Class 11th Stream (${p.targetClass}) & Subjects have been approved. Tap View to see your updated Digital ID Card.`,
          category: "Approval",
          senderName: "EMPHSS Administration",
          linkUrl: "/student?tab=idcard",
        }).catch(() => {});
      }
    }

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/admin/settings");
    revalidatePath("/teacher/dashboard");
    revalidatePath("/student");
    revalidatePath("/results");

    return privateJson({
      success: true,
      promotedCount: toPromote.length,
      leftCount: toLeft.length,
      heldCount,
    });
  } catch (err) {
    console.error("PATCH /api/students/stream-upgrade error:", err);
    return privateJson(
      { error: "Unable to complete 10th → 11th stream promotion." },
      { status: 500 }
    );
  }
}
