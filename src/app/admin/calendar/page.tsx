import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AcademicCalendar from "@/components/AcademicCalendar";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <AcademicCalendar editable />;
}
