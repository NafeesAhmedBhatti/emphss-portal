import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { StudentStrengthClient } from "@/components/StudentStrengthClient";

export const dynamic = "force-dynamic";

export default async function AdminStrengthPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <StudentStrengthClient isAdmin />;
}
