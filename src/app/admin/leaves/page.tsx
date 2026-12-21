import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { TeacherLeavePanel } from "@/components/TeacherLeavePanel";

export const dynamic = "force-dynamic";

export default async function AdminLeavesPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return (
    <div className="space-y-4">
      <TeacherLeavePanel mode="admin" />
    </div>
  );
}
