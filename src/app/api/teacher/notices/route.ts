import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await getAuthorizedTeacher(session))) return NextResponse.json({ error: "Sign in first." }, { status: 403 });
  const now = new Date();
  const notices = await prisma.notice.findMany({
    where: {
      isActive: true,
      category: "Staff Only",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 15,
    select: {
      id: true,
      title: true,
      content: true,
      isPinned: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    { notices },
    { headers: { "Cache-Control": "no-store" } }
  );
}
