import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/AdminShell";
import TeacherSalaryPanel from "@/components/TeacherSalaryPanel";

export const dynamic = "force-dynamic";

export default async function AdminSalaryPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true },
  });

  return (
    <AdminShell currentSession={settings?.currentSession}>
      <TeacherSalaryPanel mode="manage" />
    </AdminShell>
  );
}
