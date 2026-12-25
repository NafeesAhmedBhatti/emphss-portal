import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminOperationsClient } from "@/components/AdminOperationsClient";

export const dynamic = "force-dynamic";

export default async function AdminOperationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const sp = await searchParams;
  const tab = sp.tab === "activity" ? "activity" : "health";

  return <AdminOperationsClient view={tab} />;
}
