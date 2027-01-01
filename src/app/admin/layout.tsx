import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [settings, activeClassRows] = await Promise.all([
    getCachedPublicSettings(),
    prisma.student.findMany({
      where: { status: "Active" },
      distinct: ["currentClass"],
      select: { currentClass: true },
    }),
  ]);
  const activeClasses = activeClassRows
    .map((r) => r.currentClass)
    .filter(Boolean);

  return (
    <Suspense fallback={null}>
      <AdminShell
        currentSession={settings.currentSession}
        activeClasses={activeClasses}
      >
        {children}
      </AdminShell>
    </Suspense>
  );
}
