import crypto from "node:crypto";

export const MAX_HOMEWORK_PHOTOS = 6;
export const MAX_HOMEWORK_PHOTO_DATA_URL_LEN = 3_600_000;
export const MAX_HOMEWORK_BINARY_BYTES = 4_200_000; // 4.2 MB exact original Full-HD per photo (safely under Vercel 4.5 MB limit)

const ALLOWED_DATA_URL_PREFIX =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const HOMEWORK_MEDIA_PATH_RE =
  /^\/api\/media\/homework\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp|gif)$/i;

export interface SignedHomeworkUpload {
  url: string;
  expires: number;
  sig: string;
}

function getHomeworkUploadSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    "emphss-homework-upload-dev-secret"
  );
}

/**
 * Signs a freshly uploaded R2 homework photo URL to the specific uploader
 * (`actorId`: teacher.id or "admin") so POST /api/homework can safely accept
 * pre-uploaded Full-HD R2 URLs without allowing cross-class URL spoofing.
 */
export function signUploadedHomeworkPhoto(
  url: string,
  actorId: string,
  nowSec = Math.floor(Date.now() / 1000)
): SignedHomeworkUpload {
  const expires = nowSec + 1800; // valid for 30 minutes
  const sig = crypto
    .createHmac("sha256", getHomeworkUploadSecret())
    .update(`hw-upload-v1\n${actorId}\n${url}\n${expires}`)
    .digest("base64url");
  return { url, expires, sig };
}

export function verifyUploadedHomeworkPhoto(
  input: unknown,
  actorId: string,
  nowSec = Math.floor(Date.now() / 1000)
): string | null {
  if (!input || typeof input !== "object") return null;
  const rec = input as Record<string, unknown>;
  const url = typeof rec.url === "string" ? rec.url.trim() : "";
  const sig = typeof rec.sig === "string" ? rec.sig.trim() : "";
  const expires = Number(rec.expires);
  if (
    !HOMEWORK_MEDIA_PATH_RE.test(url) ||
    !sig ||
    !Number.isSafeInteger(expires) ||
    expires <= nowSec
  ) {
    return null;
  }
  const expected = crypto
    .createHmac("sha256", getHomeworkUploadSecret())
    .update(`hw-upload-v1\n${actorId}\n${url}\n${expires}`)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return url;
}

/**
 * Inspects actual image magic bytes so renamed/corrupt files cannot be uploaded.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export interface StaffHomeworkVisibilityInput {
  isAdmin: boolean;
  /** True when the logged-in staff user has school-wide monitoring access (Admin, Principal, Monitor, Record, Fee). */
  schoolWideMonitor: boolean;
  /** Logged-in teacher (null when logged in as Admin). */
  loggedInTeacher: {
    id: string;
    formTeacherClass?: string | null;
  } | null;
  /** Optional target teacher when Admin inspects a specific Teacher ID on /teacher/dashboard. */
  viewedTeacher: {
    id: string;
    formTeacherClass?: string | null;
    isMonitorRole: boolean;
  } | null;
  /** Optional explicit view mode ("mine" | "all"). */
  viewMode?: string;
}

export type StaffHomeworkScopeResult =
  | { mode: "all" }
  | {
      mode: "teacher_owned_and_form";
      teacherId: string;
      formClass: string | null;
    };

/**
 * Determines STRICT homework visibility for staff views so teachers NEVER see
 * unrelated classes or other teachers' subjects (e.g. 11th/12th History on
 * a Computer teacher's ID), including when Admin previews a Teacher ID!
 */
export function resolveStaffHomeworkScope(
  input: StaffHomeworkVisibilityInput
): StaffHomeworkScopeResult {
  const cleanForm = (v?: string | null) => {
    const t = String(v || "").trim();
    return t && t !== "None" ? t : null;
  };

  // 1. Admin viewing a specific Teacher ID on /teacher/dashboard?teacherId=...
  if (input.isAdmin && input.viewedTeacher) {
    if (input.viewedTeacher.isMonitorRole && input.viewMode === "all") {
      return { mode: "all" };
    }
    return {
      mode: "teacher_owned_and_form",
      teacherId: input.viewedTeacher.id,
      formClass: cleanForm(input.viewedTeacher.formTeacherClass),
    };
  }

  // 2. Admin on /admin/homework (school-wide monitor)
  if (input.isAdmin) {
    return { mode: "all" };
  }

  // 3. Principal / School-wide Monitor on their own profile
  if (input.schoolWideMonitor && input.viewMode !== "mine") {
    return { mode: "all" };
  }

  // 4. Regular Teacher (or Principal/Monitor switched to "My Homework"):
  // STRICTLY own posted homework + own Form Class homework only!
  if (input.loggedInTeacher) {
    return {
      mode: "teacher_owned_and_form",
      teacherId: input.loggedInTeacher.id,
      formClass: cleanForm(input.loggedInTeacher.formTeacherClass),
    };
  }

  return { mode: "all" };
}

function isSafeStoredPhotoRef(value: string): boolean {
  const s = value.trim();
  if (!s) return false;
  return (
    s.startsWith("/api/media/") ||
    s.startsWith("data:image/") ||
    (s.startsWith("/") && !s.startsWith("//"))
  );
}

/**
 * Parses Homework.photoData into a clean array of photo URLs/references.
 */
export function parseHomeworkPhotos(
  photoData: string | null | undefined
): string[] {
  if (typeof photoData !== "string") return [];
  const trimmed = photoData.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const out: string[] = [];
        for (const item of parsed) {
          if (typeof item === "string" && isSafeStoredPhotoRef(item)) {
            const clean = item.trim();
            if (!out.includes(clean)) {
              out.push(clean);
            }
            if (out.length >= MAX_HOMEWORK_PHOTOS) break;
          }
        }
        return out;
      }
    } catch {
      return [];
    }
  }

  return isSafeStoredPhotoRef(trimmed) ? [trimmed] : [];
}

/**
 * Serializes 0..MAX_HOMEWORK_PHOTOS stored photo references into Homework.photoData.
 */
export function serializeHomeworkPhotos(
  photos: readonly string[]
): string | null {
  const clean: string[] = [];
  for (const item of photos) {
    if (typeof item !== "string") continue;
    const s = item.trim();
    if (!isSafeStoredPhotoRef(s)) continue;
    if (!clean.includes(s)) clean.push(s);
    if (clean.length >= MAX_HOMEWORK_PHOTOS) break;
  }
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0];
  return JSON.stringify(clean);
}

/**
 * Validates and extracts incoming homework photos from POST /api/homework.
 * Supports:
 * - Pre-uploaded signed HD R2 references (`uploadedPhotos: SignedHomeworkUpload[]`)
 * - Legacy inline `photos: string[]` / `photoData: string` data URLs
 */
export function extractIncomingHomeworkPhotos(
  body: {
    uploadedPhotos?: unknown;
    photos?: unknown;
    photoData?: unknown;
  },
  actorId = ""
):
  | { ok: true; photos: string[]; preUploaded: string[] }
  | { ok: false; error: string } {
  const preUploaded: string[] = [];
  const rawList: string[] = [];

  if (Array.isArray(body.uploadedPhotos)) {
    for (let i = 0; i < body.uploadedPhotos.length; i += 1) {
      const verified = verifyUploadedHomeworkPhoto(
        body.uploadedPhotos[i],
        actorId
      );
      if (!verified) {
        return {
          ok: false,
          error: `Uploaded photo ${i + 1} expired or could not be verified. Please re-attach it.`,
        };
      }
      if (!preUploaded.includes(verified)) {
        preUploaded.push(verified);
      }
    }
  }

  if (Array.isArray(body.photos)) {
    for (const item of body.photos) {
      if (typeof item === "string" && item.trim()) {
        rawList.push(item.trim());
      } else if (item !== null && item !== undefined && item !== "") {
        return {
          ok: false,
          error: "Every attached homework photo must be a valid image.",
        };
      }
    }
  } else if (
    preUploaded.length === 0 &&
    typeof body.photoData === "string" &&
    body.photoData.trim()
  ) {
    rawList.push(body.photoData.trim());
  }

  if (preUploaded.length + rawList.length > MAX_HOMEWORK_PHOTOS) {
    return {
      ok: false,
      error: `You can attach up to ${MAX_HOMEWORK_PHOTOS} photos per homework.`,
    };
  }

  for (let i = 0; i < rawList.length; i += 1) {
    const raw = rawList[i];
    if (
      !ALLOWED_DATA_URL_PREFIX.test(raw) ||
      raw.length > MAX_HOMEWORK_PHOTO_DATA_URL_LEN
    ) {
      return {
        ok: false,
        error: `Photo ${i + 1} must be a valid JPG, PNG, or WebP image under 2 MB.`,
      };
    }
  }

  return { ok: true, photos: rawList, preUploaded };
}
