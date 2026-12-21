import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminHomeworkMonitorClient } from "@/components/AdminHomeworkMonitorClient";

export const dynamic = "force-dynamic";

export default async function AdminHomeworkPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <AdminHomeworkMonitorClient />;
}
