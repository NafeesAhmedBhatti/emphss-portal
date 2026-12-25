import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [settings, totalRequests, blockedRequests, llmRequests, recentLogs] =
    await Promise.all([
      prisma.aiSettings.findUnique({ where: { id: "main" } }),
      prisma.aiAuditLog.count(),
      prisma.aiAuditLog.count({ where: { wasBlocked: true } }),
      prisma.aiAuditLog.count({ where: { usedLlm: true } }),
      prisma.aiAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

  return NextResponse.json({
    settings: settings || {
      id: "main",
      enabled: true,
      modelName: "gemini-3.5-flash-lite",
      dailyUserLimit: 40,
      voiceEnabled: true,
    },
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    stats: {
      totalRequests,
      blockedRequests,
      llmRequests,
      deterministicRequests: Math.max(0, totalRequests - llmRequests),
    },
    recentLogs,
  });
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const enabled =
    typeof body.enabled === "boolean" ? body.enabled : undefined;
  const voiceEnabled =
    typeof body.voiceEnabled === "boolean" ? body.voiceEnabled : undefined;
  const dailyUserLimit =
    typeof body.dailyUserLimit === "number" &&
    body.dailyUserLimit >= 5 &&
    body.dailyUserLimit <= 500
      ? Math.round(body.dailyUserLimit)
      : undefined;

  const updated = await prisma.aiSettings.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      enabled: enabled ?? true,
      voiceEnabled: voiceEnabled ?? true,
      dailyUserLimit: dailyUserLimit ?? 40,
      modelName: "gemini-3.5-flash-lite",
    },
    update: {
      ...(enabled !== undefined ? { enabled } : {}),
      ...(voiceEnabled !== undefined ? { voiceEnabled } : {}),
      ...(dailyUserLimit !== undefined ? { dailyUserLimit } : {}),
    },
  });

  return NextResponse.json({ settings: updated });
}
