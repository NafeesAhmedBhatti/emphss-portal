import { saveTeaching } from "@/lib/teacher-award-store";
import { AwardError } from "@/lib/teacher-awards";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  getSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { validateStudentPhotoDataUrl } from "@/lib/image-validation";
import { isMediaReference, storeImageInR2 } from "@/lib/r2-storage";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";

function cleanText(val: unknown): string {
  return typeof val === "string" ? val.trim().replace(/\s+/g, " ") : "";
}

const SAFE_TEACHER_SELECT = {
  id: true,
  teacherCode: true,
  fullName: true,
  fatherName: true,
  motherName: true,
  address: true,
  mobileNumber: true,
  qualification: true,
  classesTaught: true,
  formTeacherClass: true,
  subjects: true,
  roleSummary: true,
  photoData: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized access." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    if (session.role === "teacher") {
      const authz = await getAuthorizedTeacher(session);
      if (!authz || authz.teacher?.id !== id) {
        return privateJson(
          { error: "You can only update your own verified teacher profile." },
          { status: 403 }
        );
      }
      if (body.roleSummary !== undefined && cleanText(body.roleSummary) !== authz.teacher.roleSummary) {
        return privateJson({ error: "Only the school admin can change staff roles." }, { status: 403 });
      }
      const assigned = authz.teacher;
      const sameList = (a: unknown, b: string) => {
        const normalize = (v: string) => v.split(",").map(x => x.trim().toUpperCase()).filter(Boolean).sort().join(",");
        return normalize(cleanText(a)) === normalize(b);
      };
      if ((body.classesTaught !== undefined && !sameList(body.classesTaught, assigned.classesTaught)) ||
          (body.formTeacherClass !== undefined && (cleanText(body.formTeacherClass) || "None") !== (assigned.formTeacherClass || "None")) ||
          (body.subjects !== undefined && !sameList(body.subjects, assigned.subjects))) {
        return privateJson({ error: "Ask admin to change assigned classes and subjects. Timetable preferences are separate." }, { status: 403 });
      }
      body.roleSummary = assigned.roleSummary;
      body.classesTaught = assigned.classesTaught;
      body.formTeacherClass = assigned.formTeacherClass;
      body.subjects = assigned.subjects;
    }

    // Admin-only action: 1-tap quick update of a teacher's profile photo
    if (body.action === "update_photo") {
      if (session.role !== "admin") {
        return privateJson({ error: "Forbidden." }, { status: 403 });
      }
      const rawPhoto =
        typeof body.photoData === "string" ? body.photoData.trim() : "";
      const photoCheck = validateStudentPhotoDataUrl(rawPhoto);
      if (!photoCheck.valid) {
        return privateJson(
          { error: photoCheck.error || "Invalid or oversized photo file." },
          { status: 400 }
        );
      }
      const storedPhoto = await storeImageInR2(rawPhoto, "teachers");
      const updated = await prisma.teacher.update({
        where: { id },
        data: { photoData: storedPhoto },
        select: {
          ...SAFE_TEACHER_SELECT,
          pinHash: true,
        },
      });
      const { pinHash, ...rest } = updated;
      return privateJson({
        teacher: { ...rest, hasPin: Boolean(pinHash) },
      });
    }

    // Admin-only action: directly set or change a teacher's Personal PIN
    if (body.action === "set_pin") {
      if (session.role !== "admin") {
        return privateJson({ error: "Forbidden." }, { status: 403 });
      }
      const newPin = typeof body.pin === "string" ? body.pin.trim() : "";
      if (newPin.length < 4 || newPin.length > 32) {
        return privateJson(
          { error: "Teacher PIN must be between 4 and 32 characters." },
          { status: 400 }
        );
      }
      const pinHash = await bcrypt.hash(newPin, 10);
      const updated = await prisma.teacher.update({
        where: { id },
        data: {
          pinHash,
          pinVersion: { increment: 1 },
          enrollmentCodeHash: null,
          enrollmentCodeExpiresAt: null,
        },
        select: SAFE_TEACHER_SELECT,
      });
      return privateJson({
        teacher: { ...updated, hasPin: true, hasEnrollmentCode: false },
      });
    }

    // Admin-only action: issue a fresh 24-hour single-use enrollment code (resets PIN & revokes sessions)
    if (body.action === "issue_enrollment_code") {
      if (session.role !== "admin") {
        return privateJson({ error: "Forbidden." }, { status: 403 });
      }
      const rawCode = crypto.randomBytes(4).toString("hex").toUpperCase();
      const enrollmentCodeHash = await bcrypt.hash(rawCode, 10);
      const enrollmentCodeExpiresAt = new Date(Date.now() + 24 * 60 * 60_000);

      const updated = await prisma.teacher.update({
        where: { id },
        data: {
          pinHash: null,
          pinVersion: { increment: 1 },
          enrollmentCodeHash,
          enrollmentCodeExpiresAt,
        },
        select: SAFE_TEACHER_SELECT,
      });

      return privateJson({
        teacher: { ...updated, hasPin: false, hasEnrollmentCode: true },
        enrollmentCode: rawCode,
      });
    }

    const fullName = cleanText(body.fullName).toUpperCase();
    const fatherName = cleanText(body.fatherName).toUpperCase();
    const motherName = cleanText(body.motherName).toUpperCase();
    const address = cleanText(body.address).toUpperCase();
    const mobileNumber = cleanText(body.mobileNumber).replace(/\D/g, "");
    const qualification = cleanText(body.qualification).toUpperCase();
    const formTeacherClass = cleanText(body.formTeacherClass);
    const roleSummary = cleanText(body.roleSummary) || "Teaching Faculty";
    const isNonTeachingOrAdminRole =
      /principal|accountant|fee|record|office|admin/i.test(roleSummary);

    const rawClassesTaught = cleanText(body.classesTaught);
    const classesTaught =
      rawClassesTaught ||
      (isNonTeachingOrAdminRole
        ? /principal/i.test(roleSummary)
          ? "All Wings (Nursery – 12th)"
          : "School Office & Administration"
        : "");

    const rawSubjects = cleanText(body.subjects).toUpperCase();
    const subjects =
      rawSubjects ||
      (isNonTeachingOrAdminRole ? roleSummary.toUpperCase() : "");

    if (
      !fullName ||
      !/^\d{10}$/.test(mobileNumber) ||
      !qualification ||
      !classesTaught ||
      !subjects ||
      !roleSummary
    ) {
      return privateJson(
        { error: "Please fill all required teacher profile fields accurately." },
        { status: 400 }
      );
    }

    const duplicateMobile = await prisma.teacher.findFirst({
      where: { mobileNumber, id: { not: id } },
      select: { teacherCode: true },
    });
    if (duplicateMobile) {
      return privateJson(
        {
          error: `Mobile number ${mobileNumber} is already registered to another teacher (${duplicateMobile.teacherCode}).`,
        },
        { status: 409 }
      );
    }

    const data: Record<string, unknown> = {
      fullName,
      fatherName,
      motherName,
      address,
      mobileNumber,
      qualification,
      classesTaught,
      formTeacherClass:
        formTeacherClass && formTeacherClass !== "None"
          ? formTeacherClass
          : null,
      subjects,
      ...(session.role === "admin" ? { roleSummary } : {}),
    };

    // Never overwrite a concurrent admin assignment with stale profile data.
    if (session.role !== "admin") {
      delete data.classesTaught;
      delete data.formTeacherClass;
      delete data.subjects;
    }
    if (session.role === "admin" && typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
    }

    if (typeof body.photoData === "string" && body.photoData.trim() !== "") {
      const p = body.photoData.trim();
      if (isMediaReference(p)) {
        // Existing R2 photo sent back unchanged by the edit form.
        const owner = await prisma.teacher.findUnique({ where: { id }, select: { photoData: true } });
        if (p !== owner?.photoData) return privateJson({ error: "Upload a new profile photo." }, { status: 400 });
      } else {
        const photoCheck = validateStudentPhotoDataUrl(p);
        if (!photoCheck.valid) {
          return privateJson(
            { error: photoCheck.error || "Invalid or oversized photo file." },
            { status: 400 }
          );
        }
        // New photo goes to Cloudflare R2; DB keeps only the reference.
        data.photoData = await storeImageInR2(p, "teachers");
      }
    }

    if (typeof body.pin === "string" && body.pin.trim() !== "") {
      const newPin = body.pin.trim();
      if (newPin.length < 4 || newPin.length > 32) {
        return privateJson(
          { error: "Teacher PIN must be between 4 and 32 characters." },
          { status: 400 }
        );
      }
      data.pinHash = await bcrypt.hash(newPin, 10);
      data.pinVersion = { increment: 1 };
      data.enrollmentCodeHash = null;
      data.enrollmentCodeExpiresAt = null;
    }

    const teacher = await prisma.$transaction(async tx => {
      const previous = session.role === "admin" ? await tx.teacher.findUniqueOrThrow({
        where:{id}, select:{roleSummary:true}
      }) : null;
      if (previous && (previous.roleSummary !== roleSummary || data.isActive === false)) {
        // A changed staff role must never inherit the previous fee grant.
        await tx.feeRegisterGrant.deleteMany({where:{teacherId:id}});
        data.pinVersion={increment:1};
      }
      const saved = await tx.teacher.update({
        where: { id },
        data,
        select: {
          ...SAFE_TEACHER_SELECT,
          pinHash: true,
          pinVersion: true,
        },
      });
      await saveTeaching(tx, saved, saved.isActive ? body.teaching : [], body.teachingSession);
      return saved;
    });

    const { pinHash, pinVersion, ...rest } = teacher;
    const response = privateJson({
      teacher: { ...rest, hasPin: Boolean(pinHash) },
    });

    if (session.role === "teacher" && session.teacherId === id) {
      const token = await signSessionToken({
        role: session.role,
        email: session.email,
        v: session.v,
        teacherId: id,
        tv: pinVersion,
      });
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    if (error instanceof AwardError) return privateJson({ error: error.message }, { status: 409 });
    console.error("Update teacher error:", error);
    return privateJson(
      { error: "Unable to update teacher profile." },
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
    return privateJson(
      { error: "Only the School Admin can delete teacher records." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    await prisma.teacher.delete({ where: { id } });
    return privateJson({ success: true });
  } catch (error) {
    console.error("Delete teacher error:", error);
    return privateJson(
      { error: "Unable to delete teacher record." },
      { status: 500 }
    );
  }
}
