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
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133352] to-[#0B1F33] p-5 text-white shadow-sm sm:p-6">
        <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
          Faculty Management
        </span>
        <h1 className="font-heading mt-1.5 text-xl font-extrabold sm:text-2xl">
          Teacher Leave Approvals
        </h1>
        <p className="mt-0.5 text-xs text-slate-300">
          Review, approve, or reject staff leave applications in one dedicated workspace.
        </p>
      </div>

      <TeacherLeavePanel mode="admin" />
    </div>
  );
}
