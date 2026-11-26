import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { CLASS_ORDER } from "@/lib/constants";
import { AdminAwardRollsClient } from "@/components/AdminAwardRollsClient";

export const dynamic = "force-dynamic";

export default async function AdminAwardRollsPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [classGroups, savedRolls] = await Promise.all([
    prisma.student.groupBy({
      by: ["currentClass"],
      where: { status: "Active" },
      _count: { _all: true },
    }),
    prisma.awardRoll.findMany({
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

  const firstPopulatedClass =
    CLASS_ORDER.find((cls) => (classStudentCounts[cls] ?? 0) > 0) ??
    CLASS_ORDER[0];

  const serializedRolls = savedRolls.map((r) => ({
    className: r.className,
    examName: r.examName,
    updatedAt: r.updatedAt.toISOString(),
  }));

  return (
    <AdminAwardRollsClient
      classStudentCounts={classStudentCounts}
      savedRolls={serializedRolls}
      initialClass={firstPopulatedClass}
    />
  );
}
