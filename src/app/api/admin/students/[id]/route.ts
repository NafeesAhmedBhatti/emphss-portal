import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER, GENDER_OPTIONS, PASSED_OUT_STATUS, TRANSPORT_ROUTES } from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  canAccessClass,
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { validateStudentPhotoDataUrl } from "@/lib/image-validation";
import { isMediaReference, storeImageInR2 } from "@/lib/r2-storage";

function cleanText(val: unknown): string {
  return typeof val === "string" ? val.trim().replace(/\s+/g, " ") : "";
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }
  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const student = await prisma.student.findUnique({
      where: { id },
      select: { id: true, currentClass: true, photoData: true },
    });
    if (!student) {
      return privateJson({ error: "Student not found." }, { status: 404 });
    }
    if (
      !authz.isAdmin &&
      !hasSchoolWideMonitoringAccess(authz) &&
      !canAccessClass(authz, student.currentClass)
    ) {
      return privateJson({ error: "Forbidden." }, { status: 403 });
    }
    return privateJson({ photoData: student.photoData });
  } catch (error) {
    console.error("Fetch student photo error:", error);
    return privateJson({ error: "Unable to load student photo." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();

    // Direct 1-tap Admin approval for Pending students
    if (body.action === "approve") {
      const approved = await prisma.student.update({
        where: { id },
        data: { status: "Active" },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
        },
      });

      createNotificationAndDispatchPush({
        title: `🎉 ID Card Approved — ${approved.studentName}!`,
        message: `Congratulations! Your EMPHSS Student ID Card (${approved.referenceId} • Class ${approved.currentClass}) has been verified and is ready to download.`,
        category: "Approval",
        targetType: "STUDENT",
        targetValue: approved.referenceId,
        senderName: "EMPHSS Administration",
        linkUrl: "/student",
      }).catch(() => {});

      invalidateAdminOverview();
      return privateJson({ success: true });
    }

    // Direct 1-tap Admin photo update for any student
    if (body.action === "update_photo") {
      const rawPhoto =
        typeof body.photoData === "string" ? body.photoData.trim() : "";
      const photoCheck = validateStudentPhotoDataUrl(rawPhoto);
      if (!photoCheck.valid) {
        return privateJson(
          { error: photoCheck.error || "Invalid or oversized photo file." },
          { status: 400 }
        );
      }
      const storedPhoto = await storeImageInR2(rawPhoto, "students");
      const updated = await prisma.student.update({
        where: { id },
        data: { photoData: storedPhoto },
      });
      invalidateAdminOverview();
      return privateJson({ student: updated });
    }

    const studentName = cleanText(body.studentName).toUpperCase();
    const fatherName = cleanText(body.fatherName).toUpperCase();
    const motherName = cleanText(body.motherName).toUpperCase();
    const gender = cleanText(body.gender);
    const dateOfBirth = cleanText(body.dateOfBirth);
    const mobileNumber = cleanText(body.mobileNumber).replace(/\D/g, "");
    const currentClass = cleanText(body.currentClass);
    const rollNumber = Math.max(
      1,
      Math.min(200, Number.parseInt(String(body.rollNumber ?? "1"), 10) || 1)
    );
    const address = cleanText(body.address).toUpperCase();
    const transportMode = cleanText(body.transportMode);
    const vehicleRoute = cleanText(body.vehicleRoute).toUpperCase();

    if (!studentName || !fatherName || !motherName || !address) {
      return privateJson(
        { error: "All name and address fields are required." },
        { status: 400 }
      );
    }
    if (!GENDER_OPTIONS.includes(gender as (typeof GENDER_OPTIONS)[number])) {
      return privateJson({ error: "Invalid gender." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return privateJson(
        { error: "Invalid date of birth." },
        { status: 400 }
      );
    }
    if (!/^\d{10}$/.test(mobileNumber)) {
      return privateJson(
        { error: "Mobile number must be 10 digits." },
        { status: 400 }
      );
    }
    const validClasses = [...CLASS_ORDER, PASSED_OUT_STATUS];
    if (!validClasses.includes(currentClass)) {
      return privateJson({ error: "Invalid class." }, { status: 400 });
    }
    if (transportMode !== "Local" && transportMode !== "School Transport") {
      return privateJson(
        { error: "Invalid transport mode." },
        { status: 400 }
      );
    }
    if (
      transportMode === "School Transport" &&
      !TRANSPORT_ROUTES.includes(vehicleRoute as (typeof TRANSPORT_ROUTES)[number])
    ) {
      return privateJson(
        { error: "Please select one of the 9 official school transport routes." },
        { status: 400 }
      );
    }

    let incomingPhoto: string | undefined;
    if (typeof body.photoData === "string" && body.photoData.trim() !== "") {
      const trimmedPhoto = body.photoData.trim();
      if (!isMediaReference(trimmedPhoto)) {
        const photoCheck = validateStudentPhotoDataUrl(trimmedPhoto);
        if (!photoCheck.valid) {
          return privateJson(
            { error: photoCheck.error || "Invalid or oversized photo file." },
            { status: 400 }
          );
        }
        // New photo goes to Cloudflare R2; DB keeps only the reference.
        incomingPhoto = await storeImageInR2(trimmedPhoto, "students");
      }
    }

    const updated = await prisma.student.update({
      where: { id },
      data: {
        studentName,
        fatherName,
        motherName,
        gender,
        dateOfBirth,
        mobileNumber,
        currentClass,
        rollNumber,
        address,
        transportMode,
        vehicleRoute:
          transportMode === "School Transport" ? vehicleRoute : null,
        status: currentClass === PASSED_OUT_STATUS ? "Passed Out" : "Active",
        ...(incomingPhoto ? { photoData: incomingPhoto } : {}),
      },
    });

    invalidateAdminOverview();
    return privateJson({ student: updated });
  } catch (error) {
    console.error("Admin student update error:", error);
    return privateJson(
      { error: "Unable to update student record." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    let reason = "Wrong or incomplete registration details submitted.";
    let exitCategory: "LEFT_SCHOOL" | "FORM_REJECTED" = "FORM_REJECTED";
    try {
      const body = await request.json();
      if (typeof body?.reason === "string" && body.reason.trim().length >= 3) {
        reason = body.reason.trim().slice(0, 300);
      }
      if (
        body?.exitCategory === "LEFT_SCHOOL" ||
        /left school|tc issued|transfer certificate/i.test(reason)
      ) {
        exitCategory = "LEFT_SCHOOL";
      }
    } catch {
      // fallback if no JSON body sent
    }

    const target = await prisma.student.findUnique({
      where: { id },
    });
    if (!target) {
      return privateJson({ error: "Student not found." }, { status: 404 });
    }

    await prisma.deletedStudentNotice.create({
      data: {
        studentId: target.id,
        referenceId: target.referenceId,
        studentName: target.studentName,
        fatherName: target.fatherName,
        motherName: target.motherName,
        dateOfBirth: target.dateOfBirth,
        mobileNumber: target.mobileNumber,
        currentClass: target.currentClass,
        rollNumber: target.rollNumber,
        reason,
        exitCategory,
        deletedBy: "School Administration",
      },
    });

    await prisma.correctionRequest.deleteMany({
      where: { studentId: target.id },
    });
    await prisma.pushSubscription.deleteMany({
      where: { role: "student", referenceId: target.referenceId },
    });
    await prisma.student.delete({ where: { id } });

    createNotificationAndDispatchPush({
      title:
        exitCategory === "LEFT_SCHOOL"
          ? `School Exit Recorded (${target.referenceId})`
          : `⚠️ ID Deleted (${target.referenceId}) — Please Re-Submit Form`,
      message:
        exitCategory === "LEFT_SCHOOL"
          ? `Student record (${target.studentName} • Class ${target.currentClass}) has been closed as Left School / TC Issued. Reason: "${reason}".`
          : `Your student record (${target.studentName} • Class ${target.currentClass}) was removed by School Administration. Reason: "${reason}". Please fill the Student Registration Form again with correct details.`,
      category: "Personal",
      targetType: "STUDENT",
      targetValue: target.referenceId,
      senderName: "EMPHSS Administration",
      linkUrl: exitCategory === "LEFT_SCHOOL" ? "/" : "/register",
    }).catch(() => {});

    invalidateAdminOverview();
    return privateJson({ success: true });
  } catch (error) {
    console.error("Admin student delete error:", error);
    return privateJson(
      { error: "Unable to delete student record." },
      { status: 500 }
    );
  }
}
