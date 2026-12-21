import { prisma } from "@/lib/prisma";
import {
  getSession,
  invalidateSessionVersionCache,
  signTeacherInviteToken,
} from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Only Admin can generate teacher invite links." }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const teacherName =
      typeof body?.teacherName === "string" ? body.teacherName.trim().slice(0, 80) : "";
    const rawHours = Number(body?.expiryHours);
    const expiryHours =
      rawHours === 24 || rawHours === 72 || rawHours === 168 ? rawHours : 72;

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { sessionVersion: true },
    });
    const sessionVersion = settings?.sessionVersion ?? 1;

    const token = await signTeacherInviteToken({
      sessionVersion,
      teacherName: teacherName || undefined,
      expiryHours,
    });

    const reqOrigin = new URL(request.url).origin;
    const inviteUrl = `${reqOrigin}/login?tab=teacher&invite=${encodeURIComponent(token)}`;
    const expiresAt = new Date(Date.now() + expiryHours * 3600 * 1000).toISOString();

    return privateJson({
      inviteUrl,
      teacherName: teacherName || null,
      expiryHours,
      expiresAt,
    });
  } catch (error) {
    console.error("Generate teacher invite error:", error);
    return privateJson(
      { error: "Unable to generate teacher invite link." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Only Admin can revoke invite links." }, { status: 403 });
  }

  try {
    await prisma.schoolSettings.update({
      where: { id: "main" },
      data: { sessionVersion: { increment: 1 } },
    });
    invalidateSessionVersionCache();
    return privateJson({
      success: true,
      message: "All previously shared Teacher Invite Links have been revoked.",
    });
  } catch (error) {
    console.error("Revoke teacher invite error:", error);
    return privateJson(
      { error: "Unable to revoke invite links." },
      { status: 500 }
    );
  }
}
