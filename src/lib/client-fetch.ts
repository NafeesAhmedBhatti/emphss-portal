"use client";

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function makeKey(url: string, headers?: Record<string, string>): string {
  if (!headers) return url;
  const authHeader = headers["x-emphss-student-token"] || "";
  return authHeader ? `${url}::${authHeader}` : url;
}

/**
 * Deduplicates concurrent GET requests and caches JSON responses for a short TTL
 * so multiple components mounting on the same page share a single network call.
 */
export async function cachedFetchJson<T = unknown>(
  url: string,
  options?: {
    ttlMs?: number;
    headers?: Record<string, string>;
    force?: boolean;
  }
): Promise<T | null> {
  const ttlMs = options?.ttlMs ?? 15_000;
  const key = makeKey(url, options?.headers);
  const now = Date.now();

  if (!options?.force) {
    const cached = responseCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.data as T;
    }

    const existing = inFlightRequests.get(key);
    if (existing) {
      return (await existing) as T | null;
    }
  }

  const promise = (async () => {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        credentials: "include",
        headers: options?.headers,
      });
      if (!res.ok) return null;
      const json = (await res.json()) as T;
      responseCache.set(key, {
        expiresAt: Date.now() + ttlMs,
        data: json,
      });
      return json;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return (await promise) as T | null;
}

export function invalidateClientFetchCache(urlPrefix?: string) {
  if (!urlPrefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(urlPrefix)) {
      responseCache.delete(key);
    }
  }
}
