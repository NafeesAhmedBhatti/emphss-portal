import { nextAcademicSession } from "@/lib/constants";
import { isClassTenth } from "@/lib/roll-number-plan";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { isMediaReference, storeImageInR2 } from "@/lib/r2-storage";
import { createNotificationAndDispatchPush } from "@/lib/web-push";

const AUTO_UPDATABLE_FIELDS = new Set([
  "studentName",
  "rollNumber",
  "fatherName",
  "motherName",
  "dateOfBirth",
  "mobileNumber",
  "address",
  "subjects",
  "photoData",
]);

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  const rawRequests = await prisma.correctionRequest.findMany({
    orderBy: { createdAt: "desc" },
  });
  const requests = [...rawRequests].sort((a, b) => {
    const aPending = a.status === "Pending" ? 0 : 1;
    const bPending = b.status === "Pending" ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return privateJson({ requests });
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (body.action !== "Approve" && body.action !== "Reject") {
      return privateJson(
        { error: "Invalid action. Expected Approve or Reject." },
        { status: 400 }
      );
    }
    const action = body.action === "Approve" ? "Approved" : "Rejected";

    const requestKind =
      typeof body.requestKind === "string" ? body.requestKind.trim() : "";

    // Unified Approvals Queue: handle Class 10th -> 11th Stream Upgrade requests with 1-click Approve / Reject!
    if (requestKind === "stream_upgrade") {
      const streamReq = await prisma.streamUpgradeRequest.findUnique({
        where: { id },
      });
      if (!streamReq) {
        return privateJson(
          { error: "Stream upgrade request not found." },
          { status: 404 }
        );
      }
      if (streamReq.status !== "Pending") {
        return privateJson(
          { error: "This stream request has already been processed." },
          { status: 409 }
        );
      }

      const settings = await prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true },
      });
      const currentSession = settings?.currentSession ?? streamReq.session ?? "2026-27";

      const updatedStream = await prisma.$transaction(async (tx) => {
        if (action === "Approved") {
          const stu = await tx.student.findUnique({
            where: { id: streamReq.studentId },
            select: { id: true, referenceId: true, currentClass: true, status: true },
          });
          if (!stu || stu.status !== "Active" || !isClassTenth(stu.currentClass) || streamReq.session !== currentSession) return null;
          await tx.student.update({
            where: { id: stu.id, status: "Active", currentClass: stu.currentClass },
            data: {
              currentClass: streamReq.requestedClass,
              subjects: streamReq.requestedSubjects,
              academicYear: nextAcademicSession(currentSession),
            },
          });
          await tx.promotionLog.create({
            data: {
              fromSession: `${currentSession} (10th)`,
              toSession: `${nextAcademicSession(currentSession)} (${streamReq.requestedClass})`,
              promotedCount: 1,
              heldBackCount: 0,
              passedOutCount: 0,
            },
          });
        }
        return tx.streamUpgradeRequest.update({
          where: { id, status: "Pending" },
          data: { status: action },
        });
      });

      if (!updatedStream) return privateJson({error:"Refresh the student and stream request."}, {status:409});
      if (action === "Approved") {
        createNotificationAndDispatchPush({
          targetType: "STUDENT",
          targetValue: streamReq.referenceId,
          title: `Promoted to ${streamReq.requestedClass}!`,
          message: `Your Class 11th Stream (${streamReq.requestedClass}) & Subjects have been approved. Tap View to see your updated Digital ID Card.`,
          category: "Approval",
          senderName: "EMPHSS Administration",
          linkUrl: "/student?tab=idcard",
        }).catch(() => {});
      } else {
        createNotificationAndDispatchPush({
          targetType: "STUDENT",
          targetValue: streamReq.referenceId,
          title: "Class 11th Stream Request Needs Revision",
          message:
            "Your Class 11th stream request was returned by School Office. Please review your stream/subjects and submit again.",
          category: "Notice",
          senderName: "EMPHSS Administration",
          linkUrl: "/student?tab=idcard",
        }).catch(() => {});
      }

      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/settings");
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/teacher/dashboard");
      revalidatePath("/student");
      revalidatePath("/results");

      return privateJson({ request: updatedStream });
    }

    const existing = await prisma.correctionRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      return privateJson(
        { error: "Correction request not found." },
        { status: 404 }
      );
    }
    if (existing.status !== "Pending") {
      return privateJson(
        { error: "This correction request has already been processed." },
        { status: 409 }
      );
    }

    let validatedValue: string | number =
      existing.fieldToCorrect === "photoData"
        ? existing.requestedValue.trim()
        : existing.requestedValue.trim().replace(/\s+/g, " ");
    if (
      action === "Approved" &&
      AUTO_UPDATABLE_FIELDS.has(existing.fieldToCorrect)
    ) {
      if (existing.fieldToCorrect === "photoData") {
        if (
          typeof validatedValue !== "string" ||
          (!validatedValue.startsWith("data:image/") &&
            !isMediaReference(validatedValue))
        ) {
          return privateJson(
            { error: "Invalid student photo data." },
            { status: 400 }
          );
        }
        // Legacy pending requests may still hold base64; move to R2.
        if (validatedValue.startsWith("data:image/")) {
          validatedValue = await storeImageInR2(validatedValue, "students");
        }
      } else if (existing.fieldToCorrect === "rollNumber") {
        const digitsOnly = String(validatedValue).replace(/\D/g, "");
        const parsedRoll = Number.parseInt(digitsOnly, 10);
        if (Number.isNaN(parsedRoll) || parsedRoll < 1 || parsedRoll > 500) {
          return privateJson(
            { error: "Invalid Roll Number (expected 1 to 500)." },
            { status: 400 }
          );
        }
        validatedValue = parsedRoll;
      } else if (existing.fieldToCorrect === "dateOfBirth") {
        // Accept YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, or DD.MM.YYYY and normalize to YYYY-MM-DD
        const isoMatch = validatedValue.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
        const dmyMatch = validatedValue.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
        if (isoMatch) {
          validatedValue = `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
        } else if (dmyMatch) {
          validatedValue = `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
        } else {
          return privateJson(
            { error: "Invalid Date of Birth format. Expected DD-MM-YYYY or YYYY-MM-DD." },
            { status: 400 }
          );
        }
      } else if (existing.fieldToCorrect === "mobileNumber") {
        const digits = validatedValue.replace(/\D/g, "");
        const normalizedMobile = digits.length >= 10 ? digits.slice(-10) : digits;
        if (!/^\d{10}$/.test(normalizedMobile)) {
          return privateJson(
            { error: "Invalid 10-digit mobile number in correction request." },
            { status: 400 }
          );
        }
        validatedValue = normalizedMobile;
      } else if (existing.fieldToCorrect === "subjects") {
        // Keep clean Title Case for subject names so they match Award Roll subjects exactly
        if (validatedValue.length < 2 || validatedValue.length > 350) {
          return privateJson(
            { error: "Please select at least one valid subject." },
            { status: 400 }
          );
        }
      } else {
        if (validatedValue.length < 1 || validatedValue.length > 250) {
          return privateJson(
            { error: "Correction value must be between 1 and 250 characters." },
            { status: 400 }
          );
        }
        validatedValue = validatedValue.toUpperCase();
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (
        action === "Approved" &&
        AUTO_UPDATABLE_FIELDS.has(existing.fieldToCorrect)
      ) {
        const studentExists = await tx.student.findUnique({
          where: { id: existing.studentId },
          select: { id: true },
        });
        if (studentExists) {
          await tx.student.update({
            where: { id: existing.studentId },
            data: {
              [existing.fieldToCorrect]: validatedValue,
            },
          });
        }
      }

      return tx.correctionRequest.update({
        where: { id },
        data: { status: action },
      });
    });

    invalidateAdminOverview();
    return privateJson({ request: updated });
  } catch (error) {
    console.error("Update correction request error:", error);
    return privateJson(
      { error: "Unable to process correction request." },
      { status: 500 }
    );
  }
}
