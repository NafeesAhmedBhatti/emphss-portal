import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminAwardsCenterClient } from "@/components/AdminAwardsCenterClient";

export const dynamic = "force-dynamic";

export default async function AdminAwardsPage({searchParams}: {searchParams:Promise<{group?:string}>}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <AdminAwardsCenterClient key={(await searchParams).group || "student"} teacherFirst={(await searchParams).group === "teacher"} />;
}
