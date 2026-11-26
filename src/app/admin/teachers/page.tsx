import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminTeachersClient } from "@/components/AdminTeachersClient";

export const dynamic = "force-dynamic";

export default async function AdminTeachersPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const teachers = await prisma.teacher.findMany({
    orderBy: { createdAt: "desc" },
  });

  const serialized = teachers.map(({ pinHash, ...t }) => ({
    ...t,
    hasPin: Boolean(pinHash),
    createdAt: t.createdAt.toISOString(),
  }));

  return <AdminTeachersClient initialTeachers={serialized} />;
}
