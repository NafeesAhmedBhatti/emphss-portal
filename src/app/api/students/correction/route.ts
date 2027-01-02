import { prisma } from "@/lib/prisma";
import { getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { validateStudentPhotoDataUrl } from "@/lib/image-validation";
import { storeImageInR2 } from "@/lib/r2-storage";

const ALLOWED_FIELDS = new Set([
  "studentName",
  "rollNumber",
  "fatherName",
  "motherName",
  "dateOfBirth",
  "mobileNumber",
  "address",
  "subjects",
  "photoData",
  "Other",
]);

export async function GET() {
  const stuSession = await getStudentSession();
  if (!stuSession) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const requests = await prisma.correctionRequest.findMany({
    where: { studentId: stuSession.studentId },
    orderBy: { createdAt: "desc" },
  });

  return privateJson({ requests });
}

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
    select: { correctionsOpen: true },
  });
  if (settings && settings.correctionsOpen === false) {
    return privateJson(
      {
        error:
          "Profile correction requests are currently closed by School Admin. Please contact the school office.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const fieldToCorrect =
      typeof body.fieldToCorrect === "string" ? body.fieldToCorrect.trim() : "";
    const requestedValue =
      typeof body.requestedValue === "string" ? body.requestedValue.trim() : "";
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";

    const isPhoto = fieldToCorrect === "photoData";
    if (
      !ALLOWED_FIELDS.has(fieldToCorrect) ||
      requestedValue.length < 1 ||
      (!isPhoto && requestedValue.length > 350) ||
      (isPhoto &&
        (!requestedValue.startsWith("data:image/") ||
          requestedValue.length > 250_000)) ||
      reason.length > 500
    ) {
      return privateJson(
        {
          error: isPhoto
            ? "Please upload a valid student photo (JPG/PNG)."
            : "Please select a valid field and enter a concise correction value (max 250 chars).",
        },
        { status: 400 }
      );
    }

    if (isPhoto) {
      const check = validateStudentPhotoDataUrl(requestedValue);
      if (!check.valid) {
        return privateJson(
          { error: check.error || "Please upload a valid JPG, PNG, or WebP photo." },
          { status: 400 }
        );
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, referenceId: true, studentName: true },
    });

    if (!student) {
      return privateJson(
        { error: "Student record not found." },
        { status: 404 }
      );
    }

    // New photo goes to Cloudflare R2; DB keeps only the reference.
    const storedValue = isPhoto
      ? await storeImageInR2(requestedValue, "corrections")
      : requestedValue;

    const created = await prisma.correctionRequest.create({
      data: {
        studentId: student.id,
        referenceId: student.referenceId,
        studentName: student.studentName,
        fieldToCorrect,
        requestedValue: storedValue,
        reason,
        status: "Pending",
      },
    });

    return privateJson({ request: created }, { status: 201 });
  } catch (error) {
    console.error("Create correction request error:", error);
    return privateJson(
      { error: "Unable to submit correction request." },
      { status: 500 }
    );
  }
}
