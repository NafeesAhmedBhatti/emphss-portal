export const MAX_HOMEWORK_PHOTOS = 6;
export const MAX_HOMEWORK_PHOTO_DATA_URL_LEN = 950_000;

const ALLOWED_DATA_URL_PREFIX = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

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
 * Supports:
 * - null / empty string -> []
 * - legacy single photo string ("/api/media/homework/...", "data:image/...", "/campus-...") -> [str]
 * - multi-photo JSON array string ('["/api/media/homework/a.jpg","/api/media/homework/b.jpg"]') -> string[]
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
 * - 0 photos -> null
 * - 1 photo  -> single string (100% identical to legacy format)
 * - 2+ photos -> JSON array string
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
 * Validates and extracts incoming homework photo data URLs from POST /api/homework.
 * Accepts both the new `photos: string[]` field and the legacy `photoData: string` field.
 */
export function extractIncomingHomeworkPhotos(body: {
  photos?: unknown;
  photoData?: unknown;
}): { ok: true; photos: string[] } | { ok: false; error: string } {
  const rawList: string[] = [];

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
  } else if (typeof body.photoData === "string" && body.photoData.trim()) {
    rawList.push(body.photoData.trim());
  }

  if (rawList.length > MAX_HOMEWORK_PHOTOS) {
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
        error: `Photo ${i + 1} must be a valid JPG, PNG, or WebP image under 700 KB.`,
      };
    }
  }

  return { ok: true, photos: rawList };
}
