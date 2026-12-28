import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminPromotionClient } from "@/components/AdminPromotionClient";

export const dynamic = "force-dynamic";

export default async function AdminPromotionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const sp = await searchParams;
  const initialSection =
    sp?.tab === "rolls"
      ? "rolls"
      : sp?.tab === "streams"
      ? "streams"
      : sp?.tab === "alumni"
      ? "alumni"
      : "promote";

  const [settings, activeStudents, logs] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "main" } }),
    prisma.student.findMany({
      where: { status: "Active" },
      orderBy: [
        { currentClass: "asc" },
        { rollNumber: "asc" },
        { studentName: "asc" },
      ],
      select: {
        id: true,
        referenceId: true,
        rollNumber: true,
        studentName: true,
        fatherName: true,
        currentClass: true,
        academicYear: true,
      },
    }),
    prisma.promotionLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  const serializedLogs = logs.map((l) => ({
    ...l,
    createdAt: l.createdAt.toISOString(),
  }));

  return (
    <AdminPromotionClient
      currentSession={settings?.currentSession ?? "2026-27"}
      activeStudents={activeStudents}
      logs={serializedLogs}
      initialSection={initialSection}
    />
  );
}
