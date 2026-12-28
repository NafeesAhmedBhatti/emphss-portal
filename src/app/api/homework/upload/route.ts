import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { storeBufferInR2 } from "@/lib/r2-storage";
import {
  detectImageMimeFromBytes,
  MAX_HOMEWORK_BINARY_BYTES,
  signUploadedHomeworkPhoto,
} from "@/lib/homework-photos";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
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
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return privateJson({ error: "No image file received." }, { status: 400 });
    }
    if (file.size > MAX_HOMEWORK_BINARY_BYTES) {
      return privateJson(
        { error: "Each homework photo must be under 3 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);
    const detectedMime = detectImageMimeFromBytes(bytes);
    if (!detectedMime) {
      return privateJson(
        { error: "Unsupported image format. Please choose JPG, PNG, or WebP." },
        { status: 400 }
      );
    }

    const mediaUrl = await storeBufferInR2(bytes, detectedMime, "homework");
    if (!mediaUrl) {
      // Graceful fallback when R2 is not configured locally
      const fallbackDataUrl = `data:${detectedMime};base64,${bytes.toString("base64")}`;
      return privateJson({ fallbackDataUrl }, { status: 200 });
    }

    const actorId = authz.isAdmin ? "admin" : authz.teacher?.id || "teacher";
    const signed = signUploadedHomeworkPhoto(mediaUrl, actorId);
    return privateJson({ uploaded: signed }, { status: 201 });
  } catch (err) {
    console.error("POST /api/homework/upload error:", err);
    return privateJson(
      { error: "Could not upload HD photo. Please retry." },
      { status: 500 }
    );
  }
}
