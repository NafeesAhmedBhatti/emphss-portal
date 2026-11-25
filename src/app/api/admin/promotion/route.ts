import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  CLASS_ORDER,
  getNextClass,
  getSubjectsForClass,
  PASSED_OUT_STATUS,
} from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const mode = body.mode === "manual_class" ? "manual_class" : "auto_all";

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
    });
    const fromSession = settings?.currentSession ?? "2026-27";

    // MODE 1: Direct Class-Wise Manual Promotion (Select Class -> Select Students -> Promote To Class)
    if (mode === "manual_class") {
      const fromClass =
        typeof body.fromClass === "string" ? body.fromClass.trim() : "";
      const targetClass =
        typeof body.targetClass === "string" ? body.targetClass.trim() : "";
      const studentIds = Array.isArray(body.studentIds)
        ? (body.studentIds.filter(
            (id: unknown) => typeof id === "string" && id.trim().length > 0
          ) as string[])
        : [];

      const validTargetClasses = new Set<string>([
        ...CLASS_ORDER,
        PASSED_OUT_STATUS,
      ]);

      if (!fromClass || !targetClass || !validTargetClasses.has(targetClass)) {
        return privateJson(
          { error: "Please select both the current class and a valid target class." },
          { status: 400 }
        );
      }

      if (fromClass === targetClass) {
        return privateJson(
          { error: "Target class must be different from the current class." },
          { status: 400 }
        );
      }

      if (studentIds.length === 0) {
        return privateJson(
          { error: "Please select at least one student to promote." },
          { status: 400 }
        );
      }

      const classStudents = await prisma.student.findMany({
        where: {
          status: "Active",
          currentClass: fromClass,
        },
        select: { id: true },
      });

      const selectedSet = new Set(studentIds);
      const idsToPromote = classStudents
        .filter((s) => selectedSet.has(s.id))
        .map((s) => s.id);
      const heldBackCount = Math.max(
        0,
        classStudents.length - idsToPromote.length
      );

      if (idsToPromote.length === 0) {
        return privateJson(
          { error: "No matching active students found in the selected class." },
          { status: 400 }
        );
      }

      const isPassingOut = targetClass === PASSED_OUT_STATUS;
      const newSubjects = isPassingOut
        ? undefined
        : getSubjectsForClass(targetClass).join(", ");

      await prisma.student.updateMany({
        where: { id: { in: idsToPromote } },
        data: isPassingOut
          ? {
              currentClass: PASSED_OUT_STATUS,
              status: "Passed Out",
            }
          : {
              currentClass: targetClass,
              ...(newSubjects ? { subjects: newSubjects } : {}),
            },
      });

      const promotedCount = isPassingOut ? 0 : idsToPromote.length;
      const passedOutCount = isPassingOut ? idsToPromote.length : 0;

      const logEntry = await prisma.promotionLog.create({
        data: {
          fromSession: `${fromSession} (${fromClass})`,
          toSession: `${fromSession} (${targetClass})`,
          promotedCount,
          heldBackCount,
          passedOutCount,
        },
      });

      revalidatePath("/admin");
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/teacher/dashboard");

      return privateJson({
        success: true,
        summary: {
          fromClass,
          targetClass,
          promotedCount,
          heldBackCount,
          passedOutCount,
        },
        promotedIds: idsToPromote,
        log: {
          ...logEntry,
          createdAt: logEntry.createdAt.toISOString(),
        },
      });
    }

    // MODE 2: Automatic Full-School Promotion Across All Classes
    const toSession =
      typeof body.toSession === "string" && body.toSession.trim().length >= 4
        ? body.toSession.trim()
        : fromSession;
    const heldBackIds = Array.isArray(body.heldBackStudentIds)
      ? (body.heldBackStudentIds.filter(
          (id: unknown) => typeof id === "string"
        ) as string[])
      : [];

    const heldBackSet = new Set(heldBackIds);

    const activeStudents = await prisma.student.findMany({
      where: { status: "Active" },
      select: { id: true, currentClass: true },
    });

    if (activeStudents.length === 0) {
      return privateJson(
        { error: "There are no active students to promote." },
        { status: 400 }
      );
    }

    let promotedCount = 0;
    let heldBackCount = 0;
    let passedOutCount = 0;

    // Group student IDs by target class for fast PgBouncer-safe batch updateMany queries
    const idsByTargetClass = new Map<string, string[]>();
    const heldBackStudentIdList: string[] = [];

    for (const s of activeStudents) {
      if (heldBackSet.has(s.id)) {
        heldBackCount += 1;
        heldBackStudentIdList.push(s.id);
        continue;
      }
      const nextClass = getNextClass(s.currentClass);
      if (nextClass === PASSED_OUT_STATUS) {
        passedOutCount += 1;
      } else {
        promotedCount += 1;
      }
      const list = idsByTargetClass.get(nextClass) ?? [];
      list.push(s.id);
      idsByTargetClass.set(nextClass, list);
    }

    const updatePromises: Promise<unknown>[] = [];

    if (heldBackStudentIdList.length > 0 && toSession !== fromSession) {
      updatePromises.push(
        prisma.student.updateMany({
          where: { id: { in: heldBackStudentIdList } },
          data: { academicYear: toSession },
        })
      );
    }

    for (const [targetCls, ids] of idsByTargetClass.entries()) {
      if (ids.length === 0) continue;
      if (targetCls === PASSED_OUT_STATUS) {
        updatePromises.push(
          prisma.student.updateMany({
            where: { id: { in: ids } },
            data: {
              currentClass: PASSED_OUT_STATUS,
              status: "Passed Out",
              academicYear: toSession,
            },
          })
        );
      } else {
        const nextSubjects = getSubjectsForClass(targetCls).join(", ");
        updatePromises.push(
          prisma.student.updateMany({
            where: { id: { in: ids } },
            data: {
              currentClass: targetCls,
              academicYear: toSession,
              ...(nextSubjects ? { subjects: nextSubjects } : {}),
            },
          })
        );
      }
    }

    if (toSession !== fromSession) {
      updatePromises.push(
        prisma.schoolSettings.update({
          where: { id: "main" },
          data: { currentSession: toSession },
        })
      );
    }

    await Promise.all(updatePromises);

    const logEntry = await prisma.promotionLog.create({
      data: {
        fromSession,
        toSession,
        promotedCount,
        heldBackCount,
        passedOutCount,
      },
    });

    revalidatePath("/");
    revalidatePath("/register");
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/teacher/dashboard");

    return privateJson({
      success: true,
      summary: {
        fromSession,
        toSession,
        promotedCount,
        heldBackCount,
        passedOutCount,
      },
      log: {
        ...logEntry,
        createdAt: logEntry.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Class promotion error:", error);
    return privateJson(
      { error: "Unable to complete class promotion. Please try again." },
      { status: 500 }
    );
  }
}
