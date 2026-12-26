/**
 * Triple-Layer Same-Origin / CSRF Shield for all mutating API routes:
 * 1. Blocks modern Fetch Metadata `Sec-Fetch-Site: cross-site` (unforgeable by attacker JS)
 * 2. Strictly validates `Origin` host match when present
 * 3. Falls back to `Referer` host match when `Origin` is omitted
 */
export function verifySameOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");

  const origin = request.headers.get("origin");
  if (origin) {
    if (!host) return false;
    try {
      const parsed = new URL(origin);
      return parsed.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    if (!host) return false;
    try {
      const parsed = new URL(referer);
      return parsed.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  return true;
}
