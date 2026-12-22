import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER } from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { canApproveClass, getAuthorizedTeacher } from "@/lib/teacher-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const requestedClass = (searchParams.get("className") || "").trim();

  if (!authz.isAdmin) {
    const formClass = authz.teacher?.formTeacherClass;
    if (!formClass) {
      return privateJson({ students: [] });
    }
    if (requestedClass && requestedClass !== formClass) {
      return privateJson(
        { error: "You can only view pending approvals for your own Form Teacher class." },
        { status: 403 }
      );
    }
  }

  const where: Record<string, string> = { status: "Pending" };
  if (!authz.isAdmin && authz.teacher?.formTeacherClass) {
    where.currentClass = authz.teacher.formTeacherClass;
  } else if (requestedClass) {
    where.currentClass = requestedClass;
  }

  const pendingStudents = await prisma.student.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      fatherName: true,
      motherName: true,
      gender: true,
      dateOfBirth: true,
      mobileNumber: true,
      currentClass: true,
      address: true,
      transportMode: true,
      vehicleRoute: true,
      photoData: true,
      createdAt: true,
    },
  });

  return privateJson({ students: pendingStudents });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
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
    const action = body.action as string;
    const studentId = typeof body.studentId === "string" ? body.studentId : "";
    const className = typeof body.className === "string" ? body.className : "";

    if (action === "approve" && studentId) {
      const target = await prisma.student.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
          status: true,
        },
      });
      if (!target || target.status !== "Pending") {
        return privateJson(
          { error: "Pending student not found or already processed." },
          { status: 404 }
        );
      }
      if (!canApproveClass(authz, target.currentClass)) {
        return privateJson(
          { error: "Only the assigned Form Teacher or Admin can approve this class." },
          { status: 403 }
        );
      }

      const result = await prisma.student.updateMany({
        where: { id: studentId, status: "Pending" },
        data: { status: "Active" },
      });
      if (result.count === 0) {
        return privateJson(
          { error: "Pending student not found or already processed." },
          { status: 404 }
        );
      }

      createNotificationAndDispatchPush({
        title: `🎉 ID Card Approved — ${target.studentName}!`,
        message: `Your Class ${target.currentClass} Form Teacher has verified your details. Your official EMPHSS Student ID Card (${target.referenceId}) is now ready to download!`,
        category: "Approval",
        targetType: "STUDENT",
        targetValue: target.referenceId,
        senderName: authz.teacher?.fullName
          ? `${authz.teacher.fullName} (Form Teacher)`
          : "Class Form Teacher",
        linkUrl: "/student",
      }).catch(() => {});

      invalidateAdminOverview();
      return privateJson({ success: true });
    }

    if (action === "approve_all") {
      if (className && !CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
        return privateJson(
          { error: "Invalid class name." },
          { status: 400 }
        );
      }
      if (!authz.isAdmin && (!className || !canApproveClass(authz, className))) {
        return privateJson(
          { error: "Only the assigned Form Teacher or Admin can approve this class." },
          { status: 403 }
        );
      }

      const pendingWhere: Record<string, string> = { status: "Pending" };
      if (className) {
        pendingWhere.currentClass = className;
      }

      const pendingTargets = await prisma.student.findMany({
        where: pendingWhere,
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          currentClass: true,
        },
      });

      if (pendingTargets.length === 0) {
        return privateJson({ success: true, count: 0 });
      }

      const result = await prisma.student.updateMany({
        where: pendingWhere,
        data: { status: "Active" },
      });

      const senderLabel = authz.isAdmin
        ? "EMPHSS Administration"
        : authz.teacher?.fullName
          ? `${authz.teacher.fullName} (Form Teacher)`
          : "Class Form Teacher";

      for (const stu of pendingTargets) {
        createNotificationAndDispatchPush({
          title: `🎉 ID Card Approved — ${stu.studentName}!`,
          message: `Congratulations! Your EMPHSS Student ID Card (${stu.referenceId} • Class ${stu.currentClass}) has been verified and is ready to download.`,
          category: "Approval",
          targetType: "STUDENT",
          targetValue: stu.referenceId,
          senderName: senderLabel,
          linkUrl: "/student",
        }).catch(() => {});
      }

      invalidateAdminOverview();
      return privateJson({ success: true, count: result.count });
    }

    if (action === "reject" && studentId) {
      const reason =
        typeof body.reason === "string" && body.reason.trim().length >= 3
          ? body.reason.trim().slice(0, 300)
          : "Incorrect or incomplete details found during Form Teacher verification.";

      const target = await prisma.student.findUnique({
        where: { id: studentId },
      });
      if (!target || target.status !== "Pending") {
        return privateJson(
          { error: "Only pending registrations can be rejected." },
          { status: 404 }
        );
      }
      if (!canApproveClass(authz, target.currentClass)) {
        return privateJson(
          { error: "Only the assigned Form Teacher or Admin can reject this class." },
          { status: 403 }
        );
      }

      const deletedByLabel = authz.teacher?.fullName
        ? `${authz.teacher.fullName} (Class ${target.currentClass} Form Teacher)`
        : "Class Form Teacher";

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
          deletedBy: deletedByLabel,
        },
      });

      const result = await prisma.student.deleteMany({
        where: { id: studentId, status: "Pending" },
      });
      if (result.count === 0) {
        return privateJson(
          { error: "Only pending registrations can be rejected." },
          { status: 404 }
        );
      }

      createNotificationAndDispatchPush({
        title: `⚠️ Form Rejected (${target.referenceId}) — Please Fill Again`,
        message: `Your Class ${target.currentClass} registration (${target.studentName}) was removed by ${deletedByLabel}. Reason: "${reason}". Please fill the Student Form again carefully.`,
        category: "Personal",
        targetType: "STUDENT",
        targetValue: target.referenceId,
        senderName: deletedByLabel,
        linkUrl: "/register",
      }).catch(() => {});

      invalidateAdminOverview();
      return privateJson({ success: true });
    }

    // Form Teacher (or Admin) can permanently delete an already-approved student of their own class
    if (action === "delete_student" && studentId) {
      const reason =
        typeof body.reason === "string" && body.reason.trim().length >= 3
          ? body.reason.trim().slice(0, 300)
          : "Incorrect details in student record.";

      const target = await prisma.student.findUnique({
        where: { id: studentId },
      });
      if (!target) {
        return privateJson({ error: "Student not found." }, { status: 404 });
      }
      if (!canApproveClass(authz, target.currentClass)) {
        return privateJson(
          { error: "Only the Form Teacher of this class or Admin can delete this student." },
          { status: 403 }
        );
      }

      const deletedByLabel = authz.teacher?.fullName
        ? `${authz.teacher.fullName} (Class ${target.currentClass} Form Teacher)`
        : "School Administration";

      const exitCategory: "LEFT_SCHOOL" | "FORM_REJECTED" =
        body.exitCategory === "LEFT_SCHOOL" ||
        /left school|tc issued|transfer certificate/i.test(reason)
          ? "LEFT_SCHOOL"
          : "FORM_REJECTED";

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
          deletedBy: deletedByLabel,
        },
      });

      await prisma.correctionRequest.deleteMany({
        where: { studentId: target.id },
      });
      await prisma.student.delete({ where: { id: target.id } });

      createNotificationAndDispatchPush({
        title:
          exitCategory === "LEFT_SCHOOL"
            ? `School Exit Recorded (${target.referenceId})`
            : `⚠️ ID Deleted (${target.referenceId}) — Please Re-Submit Form`,
        message:
          exitCategory === "LEFT_SCHOOL"
            ? `Student record (${target.studentName} • Class ${target.currentClass}) has been marked Left School / TC Issued by ${deletedByLabel}.`
            : `Your student record (${target.studentName} • Class ${target.currentClass}) was removed by ${deletedByLabel}. Reason: "${reason}". Please fill the Student Registration Form again with correct details.`,
        category: "Personal",
        targetType: "STUDENT",
        targetValue: target.referenceId,
        senderName: deletedByLabel,
        linkUrl: exitCategory === "LEFT_SCHOOL" ? "/" : "/register",
      }).catch(() => {});

      invalidateAdminOverview();
      return privateJson({ success: true });
    }

    return privateJson({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    console.error("Approval action error:", error);
    return privateJson(
      { error: "Unable to process approval action." },
      { status: 500 }
    );
  }
}
