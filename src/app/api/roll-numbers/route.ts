import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  canAccessClass,
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import { CLASS_ORDER } from "@/lib/constants";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export const dynamic = "force-dynamic";

async function resolveRollAccess(session: Awaited<ReturnType<typeof getSession>>) {
  if (!session) return { ok: false as const, status: 401, error: "Unauthorized." };
  if (session.role === "admin") {
    return {
      ok: true as const,
      isAdmin: true,
      formTeacherClass: null as string | null,
      allowedClasses: [...CLASS_ORDER] as string[],
      actorName: "School Admin",
    };
  }
  if (session.role === "teacher") {
    const authz = await getAuthorizedTeacher(session);
    if (!authz?.teacher) {
      return {
        ok: false as const,
        status: 403,
        error: "Please verify your Teacher Profile PIN first.",
      };
    }
    const ftRaw = authz.teacher.formTeacherClass?.trim() || "";
    const formTeacherClass = ftRaw && ftRaw !== "None" ? ftRaw : null;
    const allowedClasses = hasSchoolWideMonitoringAccess(authz)
      ? ([...CLASS_ORDER] as string[])
      : CLASS_ORDER.filter((c) => canAccessClass(authz, c));

    return {
      ok: true as const,
      isAdmin: false,
      formTeacherClass,
      allowedClasses,
      actorName: authz.teacher.fullName,
    };
  }
  return { ok: false as const, status: 403, error: "Forbidden." };
}

export async function GET(request: Request) {
  const session = await getSession();
  const access = await resolveRollAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const requestedClass = (searchParams.get("className") || "").trim();

  let targetClass = "";
  if (access.isAdmin) {
    targetClass = requestedClass;
  } else {
    if (access.allowedClasses.length === 0) {
      return privateJson({
        isAdmin: false,
        formTeacherClass: access.formTeacherClass,
        allowedClasses: [],
        currentSession: "2026-27",
        rollNumbersLocked: true,
        canEdit: false,
        classCounts: {},
        students: [],
      });
    }
    targetClass =
      requestedClass && access.allowedClasses.includes(requestedClass)
        ? requestedClass
        : access.formTeacherClass &&
          access.allowedClasses.includes(access.formTeacherClass)
        ? access.formTeacherClass
        : access.allowedClasses[0];
  }

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true, rollNumbersLocked: true },
  });

  const rollNumbersLocked = settings?.rollNumbersLocked ?? true;

  // Return active students in targetClass ordered cleanly by Roll No. -> Name
  const allActive = await prisma.student.findMany({
    where: {
      status: "Active",
      ...(targetClass ? { currentClass: targetClass } : {}),
    },
    orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }, { studentName: "asc" }],
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      fatherName: true,
      currentClass: true,
      rollNumber: true,
    },
  });

  const grouped = await prisma.student.groupBy({
    by: ["currentClass"],
    where: {
      status: "Active",
      ...(access.isAdmin
        ? {}
        : { currentClass: { in: access.allowedClasses } }),
    },
    _count: { id: true },
  });
  const classCounts: Record<string, number> = {};
  for (const g of grouped) {
    classCounts[g.currentClass] = g._count.id;
  }

  const canEdit =
    access.isAdmin ||
    (!rollNumbersLocked &&
      Boolean(access.formTeacherClass) &&
      targetClass === access.formTeacherClass);

  return privateJson({
    isAdmin: access.isAdmin,
    formTeacherClass: access.formTeacherClass,
    allowedClasses: access.allowedClasses,
    selectedClass: targetClass,
    currentSession: settings?.currentSession ?? "2026-27",
    rollNumbersLocked,
    canEdit,
    classCounts,
    students: allActive,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  const access = await resolveRollAccess(session);
  if (!access.ok) {
    return privateJson({ error: access.error }, { status: access.status });
  }

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { rollNumbersLocked: true },
  });
  const rollNumbersLocked = settings?.rollNumbersLocked ?? true;

  if (!access.isAdmin && rollNumbersLocked) {
    return privateJson(
      {
        error:
          "Roll number editing is CLOSED (Admin Only). Only School Admin can update or re-number roll numbers.",
      },
      { status: 403 }
    );
  }
  if (!access.isAdmin && !access.formTeacherClass) {
    return privateJson(
      {
        error:
          "Only School Admin or the assigned Form Teacher (when opened by Admin) can edit roll numbers.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const action = typeof body?.action === "string" ? body.action : "save_class";

    // ACTION 1: Admin-only Auto Re-Number (A -> Z) across ALL active school classes!
    if (action === "auto_az_all") {
      if (!access.isAdmin) {
        return privateJson(
          { error: "Only School Admin can auto re-number all classes at once." },
          { status: 403 }
        );
      }

      const activeStudents = await prisma.student.findMany({
        where: { status: "Active" },
        select: { id: true, currentClass: true, studentName: true, rollNumber: true },
      });

      const byClass = new Map<string, typeof activeStudents>();
      for (const s of activeStudents) {
        const list = byClass.get(s.currentClass) || [];
        list.push(s);
        byClass.set(s.currentClass, list);
      }

      const updates: Array<{ id: string; rollNumber: number }> = [];
      let classesUpdated = 0;

      for (const [, list] of byClass.entries()) {
        if (list.length === 0) continue;
        const sorted = [...list].sort((a, b) =>
          a.studentName.localeCompare(b.studentName, "en", { sensitivity: "base" })
        );
        let classChanged = false;
        sorted.forEach((stu, idx) => {
          const nextRoll = idx + 1;
          if (stu.rollNumber !== nextRoll) {
            updates.push({ id: stu.id, rollNumber: nextRoll });
            classChanged = true;
          }
        });
        if (classChanged) classesUpdated += 1;
      }

      // Batched updates inside chunks of 25 (safe for PgBouncer)
      for (let i = 0; i < updates.length; i += 25) {
        const chunk = updates.slice(i, i + 25);
        await prisma.$transaction(
          chunk.map((u) =>
            prisma.student.update({
              where: { id: u.id },
              data: { rollNumber: u.rollNumber },
            })
          )
        );
      }

      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/teacher/dashboard");
      revalidatePath("/student");
      revalidatePath("/results");

      return privateJson({
        success: true,
        updatedStudents: updates.length,
        classesUpdated,
        totalClasses: byClass.size,
      });
    }

    // ACTION 2: Auto Re-Number (A -> Z) for ONE class (Admin or Form Teacher of that class)
    const className =
      typeof body?.className === "string" ? body.className.trim() : "";

    if (!className || !CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
      return privateJson({ error: "Please select a valid class." }, { status: 400 });
    }
    if (!access.isAdmin && access.formTeacherClass !== className) {
      return privateJson(
        { error: `You can only manage roll numbers for your own class (${access.formTeacherClass}).` },
        { status: 403 }
      );
    }

    if (action === "auto_az_class") {
      const classStudents = await prisma.student.findMany({
        where: { status: "Active", currentClass: className },
        select: { id: true, studentName: true, rollNumber: true },
      });

      const sorted = [...classStudents].sort((a, b) =>
        a.studentName.localeCompare(b.studentName, "en", { sensitivity: "base" })
      );

      const updates: Array<{ id: string; rollNumber: number }> = [];
      sorted.forEach((stu, idx) => {
        const nextRoll = idx + 1;
        if (stu.rollNumber !== nextRoll) {
          updates.push({ id: stu.id, rollNumber: nextRoll });
        }
      });

      for (let i = 0; i < updates.length; i += 25) {
        const chunk = updates.slice(i, i + 25);
        await prisma.$transaction(
          chunk.map((u) =>
            prisma.student.update({
              where: { id: u.id },
              data: { rollNumber: u.rollNumber },
            })
          )
        );
      }

      invalidateAdminOverview();
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/teacher/dashboard");
      revalidatePath("/student");
      revalidatePath("/results");

      return privateJson({
        success: true,
        className,
        updatedCount: updates.length,
        totalStudents: sorted.length,
      });
    }

    // ACTION 3: Save exact manual roll number assignments for ONE class
    const rawEntries = Array.isArray(body?.entries) ? body.entries : [];
    if (rawEntries.length === 0) {
      return privateJson({ error: "No roll number entries provided." }, { status: 400 });
    }

    const classStudents = await prisma.student.findMany({
      where: { status: "Active", currentClass: className },
      select: { id: true, rollNumber: true, studentName: true },
    });
    const allowedIds = new Set(classStudents.map((s) => s.id));
    const currentRollById = new Map(classStudents.map((s) => [s.id, s.rollNumber]));

    const parsedEntries: Array<{ studentId: string; rollNumber: number }> = [];
    const usedRolls = new Set<number>();

    for (const item of rawEntries) {
      const studentId = typeof item?.studentId === "string" ? item.studentId.trim() : "";
      const rollNum = Number.parseInt(String(item?.rollNumber ?? ""), 10);
      if (!allowedIds.has(studentId)) {
        return privateJson(
          { error: "One or more students do not belong to the selected class." },
          { status: 400 }
        );
      }
      if (Number.isNaN(rollNum) || rollNum < 1 || rollNum > 200) {
        return privateJson(
          { error: "Every Roll Number must be a whole number between 1 and 200." },
          { status: 400 }
        );
      }
      if (usedRolls.has(rollNum)) {
        return privateJson(
          { error: `Duplicate Roll Number #${rollNum} found in Class ${className}. Each student must have a unique roll number.` },
          { status: 400 }
        );
      }
      usedRolls.add(rollNum);
      parsedEntries.push({ studentId, rollNumber: rollNum });
    }

    const toUpdate = parsedEntries.filter(
      (e) => currentRollById.get(e.studentId) !== e.rollNumber
    );

    for (let i = 0; i < toUpdate.length; i += 25) {
      const chunk = toUpdate.slice(i, i + 25);
      await prisma.$transaction(
        chunk.map((u) =>
          prisma.student.update({
            where: { id: u.studentId },
            data: { rollNumber: u.rollNumber },
          })
        )
      );
    }

    invalidateAdminOverview();
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/teacher/dashboard");
    revalidatePath("/student");
    revalidatePath("/results");

    return privateJson({
      success: true,
      className,
      updatedCount: toUpdate.length,
    });
  } catch (err) {
    console.error("POST /api/roll-numbers error:", err);
    return privateJson(
      { error: "Unable to update roll numbers right now." },
      { status: 500 }
    );
  }
}
