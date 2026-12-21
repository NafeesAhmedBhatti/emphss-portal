import { fetchR2Object, isAllowedMediaKey } from "@/lib/r2-storage";

/**
 * Serves images stored in the private Cloudflare R2 bucket
 * (emphss-media). Database photo fields hold "/api/media/<key>"
 * references; this route fetches the object server-side with a
 * signed request so the bucket itself stays private.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key: segments } = await context.params;
  const key = (segments ?? []).join("/");

  if (!isAllowedMediaKey(key)) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const upstream = await fetchR2Object(key);
    if (!upstream || !upstream.ok || !upstream.body) {
      return new Response("Not found", { status: 404 });
    }

    const contentType =
      upstream.headers.get("content-type") || "image/jpeg";
    const contentLength = upstream.headers.get("content-length");

    const isPublicNotice = key.startsWith("notices/");

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Cache-Control": isPublicNotice
          ? "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400"
          : "private, max-age=86400, stale-while-revalidate=604800",
        ...(isPublicNotice
          ? {
              "Vercel-CDN-Cache-Control":
                "public, s-maxage=604800, stale-while-revalidate=86400",
            }
          : {}),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Media fetch error:", error);
    return new Response("Unable to load image", { status: 502 });
  }
}
