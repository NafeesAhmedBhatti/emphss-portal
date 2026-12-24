import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/http";
import { getCachedPublicSettings } from "@/lib/public-settings";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set([
  "Parent",
  "Student",
  "Teacher",
  "Alumni",
  "Well-Wisher",
]);

// Basic profanity/spam guard for public school congratulation wall
const BLOCKED_TERMS = [
  "fuck",
  "shit",
  "bitch",
  "bastard",
  "asshole",
  "porn",
  "xxx",
  "casino",
  "betting",
  "viagra",
  "crypto",
  "loan",
  "madarchod",
  "behenchod",
  "chutiya",
  "harami",
  "kamina",
  "bc ",
  "mc ",
];

// Simple per-instance rate limiter (max 4 wishes per IP per 10 minutes)
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const prev = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (prev.length >= 4) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return false;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function containsDisallowedContent(text: string): string | null {
  const lower = ` ${text.toLowerCase()} `;
  if (/(https?:\/\/|www\.|\.[a-z]{2,4}\/)/i.test(text)) {
    return "Links or URLs are not allowed in wishes.";
  }
  for (const bad of BLOCKED_TERMS) {
    if (lower.includes(bad)) {
      return "Please keep your message respectful and school-appropriate.";
    }
  }
  return null;
}

function isLocalhostDemo(request: Request, url: URL): boolean {
  if (process.env.NODE_ENV === "production") return false;
  if (url.searchParams.get("demo") !== "1") return false;
  const host = (request.headers.get("host") || "").toLowerCase();
  return host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
}

function buildDemoWishes(session: string) {
  const now = Date.now();
  return [
    {
      id: "demo-wish-1",
      session,
      authorName: "Tariq Ahmed",
      authorRole: "Parent",
      message:
        "Heartiest congratulations to all toppers and teachers of EMPHSS Bawli! So proud to see such brilliant results.",
      applause: 18,
      createdAt: new Date(now - 3600 * 1000 * 2).toISOString(),
    },
    {
      id: "demo-wish-2",
      session,
      authorName: "Farhana Kouser",
      authorRole: "Alumni",
      message:
        "Mubarakbaad to the whole EMPHSS family! Best wishes to every student for an even brighter future ahead.",
      applause: 14,
      createdAt: new Date(now - 3600 * 1000 * 7).toISOString(),
    },
    {
      id: "demo-wish-3",
      session,
      authorName: "Imran Shah",
      authorRole: "Well-Wisher",
      message:
        "Outstanding discipline and academic performance across all classes. Keep shining EMPHSS!",
      applause: 11,
      createdAt: new Date(now - 3600 * 1000 * 20).toISOString(),
    },
    {
      id: "demo-wish-4",
      session,
      authorName: "Areeba Jan",
      authorRole: "Student",
      message:
        "Congratulations seniors and classmates! Thank you to our respected teachers for guiding us so well.",
      applause: 9,
      createdAt: new Date(now - 3600 * 1000 * 34).toISOString(),
    },
  ];
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const requestedSession = (url.searchParams.get("session") || "").trim();

    if (isLocalhostDemo(request, url)) {
      const demoSession = requestedSession || "2026-27";
      const demoWishes = buildDemoWishes(demoSession);
      return NextResponse.json({
        session: demoSession,
        wishes: demoWishes,
        totalCount: demoWishes.length,
        isAdmin: false,
      });
    }

    const [settings, adminSession] = await Promise.all([
      getCachedPublicSettings(),
      getSession().catch(() => null),
    ]);
    const session = requestedSession || settings.currentSession || "2026-27";

    const [wishes, totalCount] = await Promise.all([
      prisma.hallOfFameWish.findMany({
        where: { session, isHidden: false },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          session: true,
          authorName: true,
          authorRole: true,
          message: true,
          applause: true,
          createdAt: true,
        },
      }),
      prisma.hallOfFameWish.count({
        where: { session, isHidden: false },
      }),
    ]);

    return NextResponse.json({
      session,
      wishes,
      totalCount,
      isAdmin: adminSession?.role === "admin",
    });
  } catch (error) {
    console.error("Failed to fetch Hall of Fame wishes:", error);
    return NextResponse.json(
      { session: "2026-27", wishes: [], totalCount: 0, isAdmin: false },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const authorName = sanitizeText(body.authorName, 45);
    const rawRole = sanitizeText(body.authorRole, 20);
    const authorRole = ALLOWED_ROLES.has(rawRole) ? rawRole : "Well-Wisher";
    const message = sanitizeText(body.message, 240);

    if (authorName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (message.length < 4) {
      return NextResponse.json(
        { error: "Please write a short congratulation or feedback message." },
        { status: 400 }
      );
    }

    const badName = containsDisallowedContent(authorName);
    const badMsg = containsDisallowedContent(message);
    if (badName || badMsg) {
      return NextResponse.json({ error: badName || badMsg }, { status: 400 });
    }

    if (isLocalhostDemo(request, url)) {
      return NextResponse.json(
        {
          wish: {
            id: `demo-wish-${Date.now()}`,
            session: String(body.session || "2026-27"),
            authorName,
            authorRole,
            message,
            applause: 0,
            createdAt: new Date().toISOString(),
          },
        },
        { status: 201 }
      );
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "You have posted several wishes recently. Please try again in a few minutes." },
        { status: 429 }
      );
    }

    const settings = await getCachedPublicSettings();
    const session =
      sanitizeText(body.session, 20) || settings.currentSession || "2026-27";

    const created = await prisma.hallOfFameWish.create({
      data: {
        session,
        authorName,
        authorRole,
        message,
      },
      select: {
        id: true,
        session: true,
        authorName: true,
        authorRole: true,
        message: true,
        applause: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ wish: created }, { status: 201 });
  } catch (error) {
    console.error("Failed to create Hall of Fame wish:", error);
    return NextResponse.json(
      { error: "Unable to post your wish right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const id = sanitizeText(body.id, 64);
    if (!id) {
      return NextResponse.json({ error: "Missing wish id." }, { status: 400 });
    }

    if (isLocalhostDemo(request, url) || id.startsWith("demo-wish-")) {
      return NextResponse.json({ id, ok: true });
    }

    const updated = await prisma.hallOfFameWish.update({
      where: { id },
      data: { applause: { increment: 1 } },
      select: { id: true, applause: true },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Could not record applause." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const adminSession = await getSession().catch(() => null);
  if (!adminSession || adminSession.role !== "admin") {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  try {
    const url = new URL(request.url);
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing wish id." }, { status: 400 });
    }
    await prisma.hallOfFameWish.update({
      where: { id },
      data: { isHidden: true },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to remove wish." }, { status: 500 });
  }
}
