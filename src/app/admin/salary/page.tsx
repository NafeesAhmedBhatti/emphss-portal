import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import TeacherSalaryPanel from "@/components/TeacherSalaryPanel";

export const dynamic = "force-dynamic";

export default async function AdminSalaryPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <TeacherSalaryPanel mode="manage" />;
}
