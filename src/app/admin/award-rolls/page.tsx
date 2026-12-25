import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER } from "@/lib/constants";
import { AdminAwardRollsClient } from "@/components/AdminAwardRollsClient";

export const dynamic = "force-dynamic";

export default async function AdminAwardRollsPage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string; view?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const {currentSession} = await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true}});
  const [resolvedParams, classGroups, savedRolls] = await Promise.all([
    searchParams,
    prisma.student.groupBy({
      by: ["currentClass"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
    prisma.awardRoll.findMany({
      where:{session:currentSession},
      orderBy: { updatedAt: "desc" },
      select: {
        className: true,
        examName: true,
        updatedAt: true,
      },
    }),
  ]);

  const classStudentCounts: Record<string, number> = {};
  for (const cls of CLASS_ORDER) {
    classStudentCounts[cls] = 0;
  }
  for (const row of classGroups) {
    classStudentCounts[row.currentClass] = row._count._all;
  }

  const requestedClass = (resolvedParams.class || "").trim();
  const firstPopulatedClass =
    (requestedClass && (CLASS_ORDER as readonly string[]).includes(requestedClass)
      ? requestedClass
      : null) ??
    CLASS_ORDER.find((cls) => (classStudentCounts[cls] ?? 0) > 0) ??
    CLASS_ORDER[0];

  const serializedRolls = savedRolls.map((r) => ({
    className: r.className,
    examName: r.examName,
    updatedAt: r.updatedAt.toISOString(),
  }));

  const initialView =
    resolvedParams.view === "board"
      ? "board-results"
      : resolvedParams.view === "toppers"
      ? "hall-of-fame"
      : resolvedParams.view === "marks"
      ? "marks-cards"
      : "award-roll";

  return (
    <AdminAwardRollsClient currentSession={currentSession}
      classStudentCounts={classStudentCounts}
      savedRolls={serializedRolls}
      initialClass={firstPopulatedClass}
      initialView={initialView}
    />
  );
}
