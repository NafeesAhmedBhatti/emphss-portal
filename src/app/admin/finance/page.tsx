import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminFeesBudgetHub } from "@/components/AdminFeesBudgetHub";

export const dynamic = "force-dynamic";

export default async function AdminFinancePage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <AdminFeesBudgetHub />;
}
