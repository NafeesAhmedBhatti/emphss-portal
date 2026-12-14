import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminTeachersClient } from "@/components/AdminTeachersClient";
import { TeacherLeavePanel } from "@/components/TeacherLeavePanel";

export const dynamic = "force-dynamic";

export default async function AdminTeachersPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [teachers, settings] = await Promise.all([
    prisma.teacher.findMany({
      orderBy: { createdAt: "desc" },
    }),
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { teacherRegistrationOpen: true },
    }),
  ]);

  const serialized = teachers.map(({ pinHash, ...t }) => ({
    ...t,
    hasPin: Boolean(pinHash),
    createdAt: t.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <TeacherLeavePanel mode="admin" />
      <AdminTeachersClient
        initialTeachers={serialized}
        initialTeacherRegistrationOpen={
          settings?.teacherRegistrationOpen ?? true
        }
      />
    </div>
  );
}
