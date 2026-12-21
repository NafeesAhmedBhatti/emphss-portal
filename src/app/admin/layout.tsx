import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { AdminShell } from "@/components/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const settings = await getCachedPublicSettings();
  return (
    <Suspense fallback={null}>
      <AdminShell currentSession={settings.currentSession}>
        {children}
      </AdminShell>
    </Suspense>
  );
}
