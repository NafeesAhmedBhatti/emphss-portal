import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { AdminShell } from "@/components/AdminShell";
import { AdminAttendanceCommandDesk } from "@/components/AdminAttendanceCommandDesk";

export const dynamic = "force-dynamic";

export default async function AdminAttendancePage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const settings = await getCachedPublicSettings();

  return (
    <AdminShell currentSession={settings.currentSession}>
      <div className="space-y-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm">
          <p className="text-[10.5px] font-extrabold tracking-widest text-amber-300 uppercase">
            EMPHSS Command Center • Session {settings.currentSession}
          </p>
          <h1 className="font-heading mt-1 text-xl font-black text-white sm:text-2xl">
            Student Attendance Register
          </h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Live daily roll-call tracker across all classes, chronic absentee alerts, printable monthly registers, and official holidays.
          </p>
        </div>

        <AdminAttendanceCommandDesk />
      </div>
    </AdminShell>
  );
}
