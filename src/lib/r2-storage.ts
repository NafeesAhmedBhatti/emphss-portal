import crypto from "node:crypto";

/**
 * Cloudflare R2 storage for uploaded images (student/teacher photos,
 * homework, notice attachments, correction photos).
 *
 * The bucket is PRIVATE (no r2.dev / custom domain), so objects are
 * served back through our own /api/media/[...key] route, which signs
 * the request server-side. The database stores only the small
 * "/api/media/<folder>/<file>" reference instead of base64 data, so
 * Neon transfer/storage no longer grows with every photo.
 *
 * Safety rule: if R2 is not configured or an upload fails, we fall
 * back to storing the original data URL exactly as before. A photo
 * upload must never break a registration or lose a record.
 */

const ALLOWED_FOLDERS = new Set([
  "students",
  "teachers",
  "notices",
  "homework",
  "corrections",
  "certificates",
]);

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

/** True when a stored value is one of our R2 media references. */
export function isMediaReference(value: string): boolean {
  return value.startsWith("/api/media/");
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

/**
 * Build an AWS Signature V4 signed request for R2's S3-compatible API.
 * Region is "auto" for Cloudflare R2.
 */
function signedR2Request(
  config: R2Config,
  method: "GET" | "PUT" | "HEAD" | "DELETE",
  key: string,
  body?: Buffer,
  contentType?: string,
  condition?: { name: "if-match" | "if-none-match"; value: string }
): { url: string; headers: Record<string, string> } {
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const path = `/${config.bucket}/${encodedKey}`;
  const url = `https://${host}${path}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? "");

  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;

  if (condition) headers[condition.name] = condition.value;
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders =
    signedHeaderNames.map((name) => `${name}:${headers[name].trim()}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    method,
    path,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, "auto");
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  headers.Authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return { url, headers };
}

export interface ParsedDataUrl {
  mimeType: string;
  extension: string;
  bytes: Buffer;
}

export function parseImageDataUrl(dataUrl: string): ParsedDataUrl | null {
  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) return null;
  const mimeType = match[1];
  try {
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length === 0) return null;
    return { mimeType, extension: MIME_TO_EXT[mimeType], bytes };
  } catch {
    return null;
  }
}

/**
 * Upload raw validated image bytes directly to Cloudflare R2 and return
 * "/api/media/<folder>/<uuid>.<ext>". Returns null if R2 is unavailable.
 */
export async function storeBufferInR2(
  bytes: Buffer,
  mimeType: string,
  folder: string
): Promise<string | null> {
  if (!ALLOWED_FOLDERS.has(folder)) return null;
  const extension = MIME_TO_EXT[mimeType];
  if (!extension || bytes.length === 0) return null;

  const config = getR2Config();
  if (!config) return null;

  const key = `${folder}/${crypto.randomUUID()}.${extension}`;
  try {
    const { url, headers } = signedR2Request(
      config,
      "PUT",
      key,
      bytes,
      mimeType
    );
    const response = await fetch(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(bytes),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      console.error(`R2 binary upload failed (${response.status}) for ${key}`);
      return null;
    }
    return `/api/media/${key}`;
  } catch (error) {
    console.error("R2 binary upload error:", error);
    return null;
  }
}

/**
 * Upload an image data URL to R2 and return the reference to store in
 * the database ("/api/media/<folder>/<file>"). On any failure — R2 not
 * configured, network error, bad data — returns the original data URL
 * so the existing flow keeps working exactly as before.
 */
export async function storeImageInR2(
  dataUrl: string,
  folder: string
): Promise<string> {
  if (!dataUrl.startsWith("data:image/")) return dataUrl;
  if (!ALLOWED_FOLDERS.has(folder)) return dataUrl;

  // Reject SVG / non-raster image data URLs strictly BEFORE falling back or uploading
  const parsed = parseImageDataUrl(dataUrl);
  if (!parsed) {
    throw new Error("Only valid JPEG, PNG, WebP, or GIF images are allowed.");
  }

  const config = getR2Config();
  if (!config) {
    console.warn(
      "R2 env vars missing; storing validated raster image in database."
    );
    return dataUrl;
  }

  const key = `${folder}/${crypto.randomUUID()}.${parsed.extension}`;
  try {
    const { url, headers } = signedR2Request(
      config,
      "PUT",
      key,
      parsed.bytes,
      parsed.mimeType
    );
    const response = await fetch(url, {
      method: "PUT",
      headers,
      body: new Uint8Array(parsed.bytes),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(
        `R2 upload failed (${response.status}) for ${key}; falling back to database storage.`
      );
      return dataUrl;
    }
    return `/api/media/${key}`;
  } catch (error) {
    console.error(
      "R2 upload error; falling back to database storage.",
      error
    );
    return dataUrl;
  }
}

/** Fetch an object from the private R2 bucket (server-side, signed). */
export async function fetchR2Object(key: string): Promise<Response | null> {
  const config = getR2Config();
  if (!config) return null;
  const { url, headers } = signedR2Request(config, "GET", key);
  return fetch(url, { method: "GET", headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
}

/** Permanently deletes an object from R2 so deleted/replaced homework photos use zero storage. */
export async function deleteR2Object(key: string): Promise<boolean> {
  if (!isAllowedMediaKey(key)) return false;
  const config = getR2Config();
  if (!config) return false;
  try {
    const { url, headers } = signedR2Request(config, "DELETE", key);
    const res = await fetch(url, {
      method: "DELETE",
      headers,
      signal: AbortSignal.timeout(8000),
    });
    return res.ok || res.status === 404;
  } catch (error) {
    console.error("R2 delete error:", error);
    return false;
  }
}

/** Extracts safe R2 object keys strictly inside the homework/ folder for cleanup. */
export function extractDeletableHomeworkR2Keys(refs: readonly string[]): string[] {
  const keys: string[] = [];
  for (const ref of refs) {
    if (typeof ref !== "string") continue;
    const trimmed = ref.trim();
    if (!trimmed.startsWith("/api/media/homework/")) continue;
    const key = trimmed.slice("/api/media/".length);
    if (isAllowedMediaKey(key) && key.startsWith("homework/") && !keys.includes(key)) {
      keys.push(key);
    }
  }
  return keys;
}

export async function checkPrivateStorage() {
  const config = getR2Config();
  if (!config) return "Not configured";
  const { url, headers } = signedR2Request(config, "HEAD", "private/academic-calendar-2027.json");
  const response = await fetch(url, { method: "HEAD", headers, cache:"no-store", signal: AbortSignal.timeout(3500) });
  if (response.status === 404) return "Reachable · file absent";
  return response.ok ? "Reachable" : "Check connection";
}

export function isAllowedMediaKey(key: string): boolean {
  const segments = key.split("/");
  if (segments.length !== 2) return false;
  const [folder, file] = segments;
  if (!ALLOWED_FOLDERS.has(folder)) return false;
  // File names we (or the earlier migration) created: id + image extension.
  return /^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(file);
}

// Atomic compare-and-set. A stale editor must not overwrite another saved revision.
export async function putPrivateJson(key: string, data: unknown, etag: string | null) {
  const config = getR2Config();
  if (!config) throw new Error("R2 is not configured.");
  const body = Buffer.from(JSON.stringify(data));
  const { url, headers } = signedR2Request(config, "PUT", key, body, "application/json",
    etag ? { name: "if-match", value: etag } : { name: "if-none-match", value: "*" });
  return fetch(url, { method: "PUT", headers, body: new Uint8Array(body), signal: AbortSignal.timeout(8000) });
}

// Only issue these short-lived links when a server-rendered public view has
// already established that this portrait belongs on that view.
function portraitSignature(path: string, expires: number) {
  return crypto.createHmac("sha256", process.env.AUTH_SECRET!)
    .update("school-portrait-v1\n" + path + "\n" + expires).digest("base64url");
}

export function publicPortrait(value: string | null): string | null;
export function publicPortrait(value: string | null) {
  if (!value?.startsWith("/api/media/")) return value;
  if (!process.env.AUTH_SECRET || !isAllowedMediaKey(value.slice(11)) ||
      !/^\/api\/media\/(students|teachers|corrections)\//.test(value)) return null;
  const expires = Math.floor(Date.now() / 1000) + 900;
  return value + "?expires=" + expires + "&portrait=" + portraitSignature(value, expires);
}

export function verifiedPortrait(path: string, params: URLSearchParams) {
  const expires = Number(params.get("expires"));
  if (!process.env.AUTH_SECRET || !Number.isSafeInteger(expires) || expires <= Date.now() / 1000) return false;
  const expected = Buffer.from(portraitSignature(path, expires));
  const actual = Buffer.from(params.get("portrait") || "");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
