import { prisma } from "@/lib/prisma";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getClientIp } from "@/lib/rate-limit";
import { getProactiveAlert, resolveAiIdentity } from "@/lib/ai/tools";
import { processAiMessage, type ChatTurn } from "@/lib/ai/engine";
import type { AiLanguage, AiRole } from "@/lib/ai/knowledge";

export const dynamic = "force-dynamic";

// Lightweight in-memory rate limiter per userRef (resets per minute)
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxPerMinute = 15): boolean {
  const now = Date.now();
  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt < now) {
    rateBucket.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMinute) return false;
  entry.count += 1;
  return true;
}

function getSuggestedPrompts(role: AiRole): string[] {
  if (role === "principal") {
    return [
      "How much fee was collected today?",
      "Show this month's financial report",
      "Total active students and pending leaves",
      "Show latest notices and date sheets",
    ];
  }
  if (role === "accountant") {
    return [
      "Today's fee collection and expenses",
      "This month's profit and loss summary",
      "Compare last month's finances",
      "Previous arrears collected this month",
    ];
  }
  if (role === "admin") {
    return [
      "Show live school summary",
      "Show this month's financial report",
      "Pending teacher leaves and registrations",
      "Show latest school notices",
    ];
  }
  if (role === "teacher" || role === "office") {
    return [
      "Show my assigned class summary",
      "Show latest date sheet and notices",
      "Award roll and marks entry guidance",
      "School timings and official contacts",
    ];
  }
  return [
    "Where can I find my exam date sheet?",
    "How do I download my Digital ID Card?",
    "How do I complete student registration?",
    "What are the school timings and contact numbers?",
  ];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const currentPath = searchParams.get("path") || "/";
  const [identity, settings] = await Promise.all([
    resolveAiIdentity(currentPath),
    prisma.aiSettings.findUnique({ where: { id: "main" } }).catch(() => null),
  ]);
  const proactiveAlert = await getProactiveAlert(identity);

  return privateJson({
    enabled: settings?.enabled ?? true,
    voiceEnabled: settings?.voiceEnabled ?? true,
    role: identity.role,
    displayName: identity.displayName,
    proactiveAlert,
    suggestedPrompts: getSuggestedPrompts(identity.role),
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }
  const startedAt = Date.now();

  let body: {
    message?: string;
    language?: AiLanguage | "auto";
    currentPath?: string;
    history?: ChatTurn[];
  };
  try {
    body = await request.json();
  } catch {
    return privateJson({ error: "Invalid request body." }, { status: 400 });
  }

  const currentPath =
    typeof body.currentPath === "string" ? body.currentPath.slice(0, 120) : "/";

  const [identity, settings] = await Promise.all([
    resolveAiIdentity(currentPath),
    prisma.aiSettings.findUnique({ where: { id: "main" } }).catch(() => null),
  ]);

  if (settings && !settings.enabled) {
    return privateJson(
      { error: "EMPHSS AI Assistant is currently paused by the School Administrator." },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request);
  const rateKey =
    identity.role === "public"
      ? `public:${clientIp}`
      : `${identity.role}:${identity.userRef}`;
  if (!checkRateLimit(rateKey, 15)) {
    return privateJson(
      { error: "Too many messages. Please wait a moment before asking again." },
      { status: 429 }
    );
  }

  const dailyLimit = Math.max(1, settings?.dailyUserLimit ?? 40);
  if (identity.role !== "admin") {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const auditRef = identity.role === "public" ? `IP:${clientIp}` : identity.userRef;
    const usedToday = await prisma.aiAuditLog
      .count({
        where: {
          userRole: identity.role,
          userRef: auditRef,
          createdAt: { gte: startOfDay },
        },
      })
      .catch(() => 0);
    if (usedToday >= dailyLimit) {
      return privateJson(
        { error: "Daily AI question limit reached. Please try again tomorrow." },
        { status: 429 }
      );
    }
  }

  const message = String(body.message || "").trim();
  if (!message || message.length > 800) {
    return privateJson(
      { error: "Please enter a question between 1 and 800 characters." },
      { status: 400 }
    );
  }

  const preferredLanguage: AiLanguage | "auto" =
    body.language === "en" || body.language === "ur" || body.language === "roman"
      ? body.language
      : "auto";

  const safeHistory: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .filter(
          (h) =>
            h &&
            (h.role === "user" || h.role === "assistant") &&
            typeof h.content === "string"
        )
        .map((h) => ({ role: h.role, content: h.content.slice(0, 500) }))
    : [];

  const result = await processAiMessage({
    identity,
    message,
    preferredLanguage,
    history: safeHistory,
    currentPath: typeof body.currentPath === "string" ? body.currentPath.slice(0, 120) : "/",
    modelName:
      settings?.modelName && settings.modelName !== "gemini-3.5-flash-lite"
        ? settings.modelName
        : "gemini-2.5-flash-lite",
  });

  const latencyMs = Date.now() - startedAt;

  // Privacy-preserving audit log (never stores raw user message or confidential content!)
  prisma.aiAuditLog
    .create({
      data: {
        userRole: identity.role,
        userRef: identity.role === "public" ? `IP:${clientIp}` : identity.userRef,
        language: result.language,
        intent: result.intent,
        wasBlocked: result.wasBlocked,
        usedLlm: result.usedLlm,
        latencyMs,
      },
    })
    .catch(() => {});

  return privateJson({
    reply: result.reply,
    language: result.language,
    navLinks: result.navLinks,
    role: identity.role,
    wasBlocked: result.wasBlocked,
    usedLlm: result.usedLlm,
  });
}
