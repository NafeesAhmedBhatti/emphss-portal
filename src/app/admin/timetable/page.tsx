import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import SchoolTimetable from "@/components/SchoolTimetable";

export const dynamic = "force-dynamic";

export default async function TimetablePage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <SchoolTimetable />;
}
