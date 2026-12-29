import { saveTeaching } from "@/lib/teacher-award-store";
import { AwardError } from "@/lib/teacher-awards";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  getSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
  signTeacherDeviceToken,
  TEACHER_DEVICE_COOKIE_NAME,
} from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { validateStudentPhotoDataUrl } from "@/lib/image-validation";
import { storeImageInR2 } from "@/lib/r2-storage";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { BASE_CLASS_ORDER, CLASS_ORDER } from "@/lib/constants";

const VALID_CLASS_SET = new Set<string>([...CLASS_ORDER, ...BASE_CLASS_ORDER]);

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

export async function GET() {
  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized access." }, { status: 401 });
  }

  // Unbound shared-passcode sessions only see minimal profile selector (no PII)
  const authz = await getAuthorizedTeacher(session);
  if (!authz && session.teacherId) return privateJson({ error: "Please sign in again." }, { status: 403 });
  if (!authz) {
    const directory = await prisma.teacher.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        pinHash: true,
        enrollmentCodeHash: true,
        enrollmentCodeExpiresAt: true,
      },
    });
    const now = new Date();
    return privateJson({
      teachers: directory.map((t) => ({
        id: t.id,
        teacherCode: t.teacherCode,
        fullName: t.fullName,
        hasPin: Boolean(t.pinHash),
        hasEnrollmentCode: Boolean(
          t.enrollmentCodeHash &&
            t.enrollmentCodeExpiresAt &&
            t.enrollmentCodeExpiresAt > now
        ),
      })),
    });
  }

  const teachers = await prisma.teacher.findMany({
    where: session.role === "admin" ? {} : { isActive: true },
    orderBy: { createdAt: "desc" },
    select: {
      ...SAFE_TEACHER_SELECT,
      pinHash: true,
      enrollmentCodeHash: true,
      enrollmentCodeExpiresAt: true,
    },
  });

  const now = new Date();
  const safeTeachers = teachers.map(
    ({ pinHash, enrollmentCodeHash, enrollmentCodeExpiresAt, ...rest }) => ({
      ...(authz.isAdmin || rest.id === authz.teacher?.id ? rest : {
        id: rest.id, teacherCode: rest.teacherCode, fullName: rest.fullName,
        roleSummary: rest.roleSummary, classesTaught: rest.classesTaught,
        formTeacherClass: rest.formTeacherClass, subjects: rest.subjects,
      }),
      hasPin: Boolean(pinHash),
      hasEnrollmentCode: Boolean(
        enrollmentCodeHash &&
          enrollmentCodeExpiresAt &&
          enrollmentCodeExpiresAt > now
      ),
    })
  );

  return privateJson({ teachers: safeTeachers });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized access." }, { status: 401 });
  }

  if (session.role === "teacher" && session.teacherId) {
    return privateJson({ error: "Only admin can create another staff profile." }, { status: 403 });
  }
  if (session.role !== "admin" && session.viaInvite !== true) {
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { teacherRegistrationOpen: true },
    });
    if (settings && settings.teacherRegistrationOpen === false) {
      return privateJson(
        {
          error:
            "New Teacher Profile Registration is currently closed by the School Administration.",
        },
        { status: 403 }
      );
    }
  }

  try {
    const body = await request.json();
    const fullName = cleanText(body.fullName).toUpperCase();
    const fatherName = cleanText(body.fatherName).toUpperCase();
    const motherName = cleanText(body.motherName).toUpperCase();
    const address = cleanText(body.address).toUpperCase();
    const rawMobile =
      cleanText(body.mobileNumber).replace(/\D/g, "") ||
      (session.pendingMobile ?? "");
    const mobileNumber = rawMobile;
    const qualification = cleanText(body.qualification).toUpperCase();
    const formTeacherClass = cleanText(body.formTeacherClass);
    const roleSummary = cleanText(body.roleSummary) || "Teaching Faculty";
    if (session.role !== "admin" && roleSummary !== "Teaching Faculty") {
      return privateJson({ error: "Only the school admin can assign staff roles." }, { status: 403 });
    }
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

    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const photoData =
      typeof body.photoData === "string" ? body.photoData.trim() : "";

    if (!fullName || fullName.length < 2) {
      return privateJson(
        { error: "Please enter the full name." },
        { status: 400 }
      );
    }
    if (!fatherName || fatherName.length < 2) {
      return privateJson(
        { error: "Please enter the father's name." },
        { status: 400 }
      );
    }
    if (!motherName || motherName.length < 2) {
      return privateJson(
        { error: "Please enter the mother's name." },
        { status: 400 }
      );
    }
    if (!address || address.length < 2) {
      return privateJson(
        { error: "Please enter the residential address / village." },
        { status: 400 }
      );
    }
    if (!/^\d{10}$/.test(mobileNumber)) {
      return privateJson(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }
    if (!qualification || qualification.length < 2) {
      return privateJson(
        { error: "Please enter the qualification." },
        { status: 400 }
      );
    }
    if (!classesTaught) {
      return privateJson(
        { error: "Please select at least one class taught." },
        { status: 400 }
      );
    }
    if (!subjects || subjects.length < 2) {
      return privateJson(
        { error: "Please select at least one subject taught." },
        { status: 400 }
      );
    }

    if (
      session.role === "teacher" &&
      !session.pendingPinHash &&
      (pin.length < 4 || pin.length > 32)
    ) {
      return privateJson(
        { error: "Please choose a personal Teacher PIN (4–32 characters)." },
        { status: 400 }
      );
    }
    if (pin && (pin.length < 4 || pin.length > 32)) {
      return privateJson(
        { error: "Teacher PIN must be between 4 and 32 characters." },
        { status: 400 }
      );
    }

    const existingWithMobile = await prisma.teacher.findFirst({
      where: { mobileNumber },
      select: { id: true, teacherCode: true },
    });
    if (existingWithMobile) {
      return privateJson(
        {
          error: `A teacher profile (${existingWithMobile.teacherCode}) is already registered with mobile number ${mobileNumber}. Please log in with that mobile number and your Personal PIN.`,
        },
        { status: 409 }
      );
    }

    if (photoData) {
      const photoCheck = validateStudentPhotoDataUrl(photoData);
      if (!photoCheck.valid) {
        return privateJson(
          { error: photoCheck.error || "Invalid or oversized photo file." },
          { status: 400 }
        );
      }
    }

    // Photo goes to Cloudflare R2; DB keeps only the small reference.
    const storedPhoto = photoData
      ? await storeImageInR2(photoData, "teachers")
      : null;

    const pinHash = pin
      ? await bcrypt.hash(pin, 10)
      : session.pendingPinHash ?? null;
    // If Admin didn't set a PIN upfront, issue a 24h single-use enrollment code
    const rawEnrollmentCode = pinHash
      ? null
      : crypto.randomBytes(4).toString("hex").toUpperCase();
    const enrollmentCodeHash = rawEnrollmentCode
      ? await bcrypt.hash(rawEnrollmentCode, 10)
      : null;
    const enrollmentCodeExpiresAt = rawEnrollmentCode
      ? new Date(Date.now() + 24 * 60 * 60_000)
      : null;

    let teacher = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const allTeacherCodes = await prisma.teacher.findMany({
        where: { teacherCode: { startsWith: "EMPHSS-T" } },
        select: { teacherCode: true },
      });

      const usedNums = new Set<number>();
      for (const row of allTeacherCodes) {
        const match = row.teacherCode.match(/^EMPHSS-T(\d+)$/);
        if (match) {
          const parsed = Number.parseInt(match[1], 10);
          if (!Number.isNaN(parsed) && parsed > 0) {
            usedNums.add(parsed);
          }
        }
      }

      let nextNum = 1;
      while (usedNums.has(nextNum)) {
        nextNum += 1;
      }

      const teacherCode = `EMPHSS-T${String(nextNum).padStart(2, "0")}`;

      try {
        teacher = await prisma.$transaction(async tx => {
          const saved = await tx.teacher.create({
            data: {
              teacherCode,
              fullName,
              fatherName,
              motherName,
              address,
              mobileNumber,
              qualification,
              classesTaught:
                session.role === "admin"
                  ? classesTaught
                  : (() => {
                      const valid = Array.from(
                        new Set(
                          classesTaught
                            .split(",")
                            .map((c) => c.trim())
                            .filter((c) => VALID_CLASS_SET.has(c))
                        )
                      );
                      return valid.length > 0 ? valid.join(", ") : "Awaiting timetable";
                    })(),
              formTeacherClass:
                session.role === "admin" && formTeacherClass && formTeacherClass !== "None"
                  ? formTeacherClass
                  : null,
              subjects,
              roleSummary,
              photoData: storedPhoto,
              pinHash,
              enrollmentCodeHash,
              enrollmentCodeExpiresAt,
              isActive: true,
            },
            select: SAFE_TEACHER_SELECT,
          });
          if (session.role === "admin") await saveTeaching(tx, saved, body.teaching, body.teachingSession);
          return saved;
        });
        break;
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "code" in err
            ? (err as { code?: string }).code
            : undefined;
        if (code === "P2002" && attempt < 4) {
          continue;
        }
        throw err;
      }
    }

    if (!teacher) {
      throw new Error("Failed to allocate unique teacher code.");
    }

    const response = privateJson(
      {
        teacher: {
          ...teacher,
          hasPin: Boolean(pinHash),
          hasEnrollmentCode: Boolean(rawEnrollmentCode),
        },
        enrollmentCode: rawEnrollmentCode,
      },
      { status: 201 }
    );

    if (session.role === "teacher") {
      const [token, deviceToken] = await Promise.all([
        signSessionToken({
          role: session.role,
          email: session.email,
          v: session.v,
          teacherId: teacher.id,
          tv: 1,
        }),
        signTeacherDeviceToken(teacher.id),
      ]);
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      response.cookies.set(TEACHER_DEVICE_COOKIE_NAME, deviceToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (error) {
    if (error instanceof AwardError) return privateJson({ error: error.message }, { status: 409 });
    console.error("Create teacher error:", error);
    return privateJson(
      { error: "Unable to save teacher profile. Please try again." },
      { status: 500 }
    );
  }
}
