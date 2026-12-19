import { PrismaClient } from "@prisma/client";

function getOptimizedDatabaseUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes("pooler") || parsed.port === "6543") {
      parsed.searchParams.set("pgbouncer", "true");
    }
    parsed.searchParams.set("connect_timeout", "10");
    parsed.searchParams.set("pool_timeout", "10");
    parsed.searchParams.set("socket_timeout", "15");
    parsed.searchParams.set("connection_limit", "5");
    // channel_binding=require causes SCRAM-SHA-256-PLUS negotiation stalls on PgBouncer poolers
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export async function withFastFallback<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallback: T
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.catch(() => fallback),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), Math.min(timeoutMs, 4000));
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const optimizedUrl = getOptimizedDatabaseUrl(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(optimizedUrl ? { datasources: { db: { url: optimizedUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prisma = prisma;
