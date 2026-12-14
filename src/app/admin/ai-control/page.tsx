import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminAiControlPanel } from "@/components/AdminAiControlPanel";

export const dynamic = "force-dynamic";

export default async function AdminAiControlPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <AdminAiControlPanel />;
}
