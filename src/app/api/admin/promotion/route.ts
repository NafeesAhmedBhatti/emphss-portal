import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  CLASS_ORDER,
  nextAcademicSession,
  getSubjectsForClass,
  PASSED_OUT_STATUS,
} from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { findUnpromotedTenthStudents } from "@/lib/roll-number-plan";
import {
  renumberClassesAlphabetically,
  runAutoPromotion,
  PromotionConflict,
} from "@/lib/promotion";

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
    const mode = body?.mode;
    if (mode !== "manual_class" && mode !== "auto_all") {
      return privateJson({error: "Choose a promotion mode."}, {status: 400});
    }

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

      const isAllTwelfth = fromClass === "ALL_12TH";
      const displayFromClass = isAllTwelfth ? "Class 12th (All Streams)" : fromClass;

      const classStudents = await prisma.student.findMany({
        where: {
          status: "Active",
          ...(isAllTwelfth
            ? { currentClass: { startsWith: "12th" } }
            : { currentClass: fromClass }),
        },
        select: { id: true, currentClass: true, referenceId: true },
      });

      const selectedSet = new Set(studentIds);
      const selectedStudents = classStudents.filter((s) => selectedSet.has(s.id));
      const idsToPromote = selectedStudents.map((s) => s.id);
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
      const revokeAndFreeIds = Boolean(body.revokeAndFreeIds);
      const autoRenumber = body.autoRenumber !== false;
      const isEleventhToTwelfth =
        fromClass.startsWith("11th") && targetClass.startsWith("12th");

      // Preserve exact chosen subjects when moving 11th -> 12th!
      const newSubjects =
        isPassingOut || isEleventhToTwelfth
          ? undefined
          : getSubjectsForClass(targetClass).join(", ");

      if (isPassingOut && revokeAndFreeIds) {
        const existingAlum = await prisma.student.findMany({
          where: { referenceId: { startsWith: `ALUM-${fromSession}-` } },
          select: { referenceId: true },
        });
        const usedAlum = new Set(existingAlum.map((r) => r.referenceId));
        for (let i = 0; i < selectedStudents.length; i += 20) {
          const chunk = selectedStudents.slice(i, i + 20);
          await prisma.$transaction(
            chunk.map((stu) => {
              let nextRef = stu.referenceId;
              let origId: string | undefined;
              if (stu.referenceId.startsWith("EMPHSS-")) {
                const suffix = stu.referenceId.replace(/^EMPHSS-/, "");
                let candidate = `ALUM-${fromSession}-${suffix}`;
                let c = 1;
                while (usedAlum.has(candidate)) {
                  candidate = `ALUM-${fromSession}-${suffix}-${c}`;
                  c += 1;
                }
                usedAlum.add(candidate);
                nextRef = candidate;
                origId = stu.referenceId;
              }
              return prisma.student.update({
                where: { id: stu.id },
                data: {
                  currentClass: PASSED_OUT_STATUS,
                  status: "Passed Out",
                  academicYear: fromSession,
                  graduatedBatch: fromSession,
                  graduatedStream: stu.currentClass,
                  portalAccessRevoked: true,
                  referenceId: nextRef,
                  ...(origId ? { alumniOriginalId: origId } : {}),
                },
              });
            })
          );
        }

        // Remove web push subscriptions for permanently logged-out 12th graduates
        const targetRefs = selectedStudents
          .map((s) => s.referenceId)
          .filter(Boolean);
        if (targetRefs.length > 0) {
          await prisma.pushSubscription
            .deleteMany({
              where: { role: "student", referenceId: { in: targetRefs } },
            })
            .catch(() => {});
        }
      } else if (isPassingOut) {
        // Group by each student's exact Class 12th stream so graduatedStream tag is preserved accurately!
        const byStream = new Map<string, string[]>();
        for (const stu of selectedStudents) {
          const streamKey = stu.currentClass || displayFromClass;
          const bucket = byStream.get(streamKey) ?? [];
          bucket.push(stu.id);
          byStream.set(streamKey, bucket);
        }
        await prisma.$transaction(
          Array.from(byStream.entries()).map(([streamName, ids]) =>
            prisma.student.updateMany({
              where: { id: { in: ids } },
              data: {
                currentClass: PASSED_OUT_STATUS,
                status: "Passed Out",
                academicYear: fromSession,
                graduatedBatch: fromSession,
                graduatedStream: streamName,
              },
            })
          )
        );
      } else {
        await prisma.student.updateMany({
          where: { id: { in: idsToPromote } },
          data: {
            currentClass: targetClass,
            academicYear: fromClass.startsWith("10th") && targetClass.startsWith("11th") ? nextAcademicSession(fromSession) : fromSession,
            ...(newSubjects ? { subjects: newSubjects } : {}),
          },
        });
      }

      let renumberedStudents = 0;
      let updatedRolls: Record<string, number> = {};
      if (!isPassingOut && autoRenumber) {
        const classesToRenumber = [targetClass];
        if (heldBackCount > 0 && !isAllTwelfth) {
          classesToRenumber.push(fromClass);
        }
        const renum = await renumberClassesAlphabetically(classesToRenumber);
        renumberedStudents = renum.updatedStudents;
        updatedRolls = renum.rollByStudentId;
      }

      const promotedCount = isPassingOut ? 0 : idsToPromote.length;
      const passedOutCount = isPassingOut ? idsToPromote.length : 0;

      const logEntry = await prisma.promotionLog.create({
        data: {
          fromSession: `${fromSession} (${displayFromClass})`,
          toSession: `${fromSession} (${targetClass})`,
          promotedCount,
          heldBackCount,
          passedOutCount,
        },
      });

      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/teacher/dashboard");
      revalidatePath("/student");
      revalidatePath("/results");

      return privateJson({
        success: true,
        summary: {
          fromClass,
          targetClass,
          promotedCount,
          heldBackCount,
          passedOutCount,
          autoRenumbered: !isPassingOut && autoRenumber,
          renumberedStudents,
        },
        promotedIds: idsToPromote,
        updatedRolls,
        log: {
          ...logEntry,
          createdAt: logEntry.createdAt.toISOString(),
        },
      });
    }

    // MODE 2: Automatic Full-School Promotion Across All Classes
    const toSession = nextAcademicSession(fromSession);
    if (body.toSession !== toSession) {
      return privateJson({error: "Refresh and select session " + toSession + "."}, {status: 409});
    }
    const heldBackIds = Array.isArray(body.heldBackStudentIds)
      ? (body.heldBackStudentIds.filter(
          (id: unknown) => typeof id === "string"
        ) as string[])
      : [];

    const activeList = await prisma.student.findMany({
      where: { status: "Active", academicYear: {lt: toSession} },
      select: { id: true, currentClass: true },
    });
    if (activeList.length === 0) {
      return privateJson(
        { error: "There are no active students to promote." },
        { status: 400 }
      );
    }

    const unpromotedTenth = findUnpromotedTenthStudents(
      activeList,
      heldBackIds
    );
    if (unpromotedTenth.length > 0) {
      return privateJson(
        {
          error: `Please promote Class 10th (${unpromotedTenth.length} active student${unpromotedTenth.length === 1 ? "" : "s"}) in the 10th → 11th tab first so Class 9th does not mix with unpromoted Class 10th students.`,
        },
        { status: 409 }
      );
    }

    const autoRenumber = body.autoRenumber !== false;
    const { summary, logId, createdAt } = await runAutoPromotion(
      toSession,
      heldBackIds,
      { autoRenumber }
    );

    invalidateAdminOverview();
    revalidatePath("/");
    revalidatePath("/register");
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    revalidatePath("/admin/promotion");
    revalidatePath("/teacher/dashboard");

    return privateJson({
      success: true,
      summary,
      log: {
        id: logId,
        ...summary,
        createdAt: createdAt.toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof PromotionConflict) return privateJson({error: error.message}, {status:409});
    if (error instanceof Error && "code" in error && (error.code === "P2034" ||
      (error.code === "P2010" && "meta" in error && (error.meta as {code?: string})?.code === "40001"))) {
      return privateJson({error: "Records changed. Please refresh before promoting."}, {status:409});
    }
    console.error("Class promotion error:", error);
    return privateJson(
      { error: "Unable to complete class promotion. Please try again." },
      { status: 500 }
    );
  }
}
