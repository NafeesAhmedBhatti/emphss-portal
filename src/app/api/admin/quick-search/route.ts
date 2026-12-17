import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({ students: [], teachers: [] });
  }

  const [students, teachers] = await Promise.all([
    prisma.student.findMany({
      where: {
        OR: [
          { studentName: { contains: q, mode: "insensitive" } },
          { referenceId: { contains: q, mode: "insensitive" } },
          { fatherName: { contains: q, mode: "insensitive" } },
          { currentClass: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 8,
      orderBy: [{ status: "asc" }, { studentName: "asc" }],
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        fatherName: true,
        currentClass: true,
        rollNumber: true,
        status: true,
      },
    }),
    prisma.teacher.findMany({
      where: {
        isActive: true,
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { teacherCode: { contains: q, mode: "insensitive" } },
          { roleSummary: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 6,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        roleSummary: true,
        formTeacherClass: true,
      },
    }),
  ]);

  return NextResponse.json({ students, teachers });
}
