interface AttemptEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, AttemptEntry>();

export function getClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercelIp) {
    const first = vercelIp.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((s) => s.trim()).filter(Boolean);
    const ip = parts[parts.length - 1];
    if (ip) return ip.slice(0, 64);
  }

  return "local";
}

export function checkMemoryRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  // Opportunistically prune expired keys to keep memory footprint tiny
  if (memoryBuckets.size > 500) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (now > v.resetAt) memoryBuckets.delete(k);
    }
  }

  const entry = memoryBuckets.get(key);

  if (!entry || now > entry.resetAt) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  // Fast local check first; persist across serverless instances via PostgreSQL RateLimit table
  if (!process.env.DATABASE_URL) {
    return checkMemoryRateLimit(key, maxAttempts, windowMs);
  }
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);
  try {
    const { prisma } = await import("./prisma");
    const rows = await prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt", "updatedAt")
      VALUES (${key}, 1, ${nextReset}, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimit"."resetAt" <= ${now} THEN 1
          ELSE "RateLimit"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimit"."resetAt" <= ${now} THEN ${nextReset}
          ELSE "RateLimit"."resetAt"
        END,
        "updatedAt" = ${now}
      RETURNING "count", "resetAt"
    `;
    const row = rows[0];
    if (row) {
      if (row.count > maxAttempts) {
        return {
          allowed: false,
          retryAfterSec: Math.max(
            1,
            Math.ceil((new Date(row.resetAt).getTime() - now.getTime()) / 1000)
          ),
        };
      }
      return { allowed: true, retryAfterSec: 0 };
    }
  } catch {
    // Graceful fallback if DB is temporarily unreachable
  }
  return checkMemoryRateLimit(key, maxAttempts, windowMs);
}

export async function resetRateLimit(key: string): Promise<void> {
  memoryBuckets.delete(key);
  if (!process.env.DATABASE_URL) return;
  try {
    const { prisma } = await import("./prisma");
    await prisma.rateLimit.deleteMany({ where: { key } });
  } catch {
    // ignore cleanup errors
  }
}
