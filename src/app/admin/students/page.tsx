import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminStudentsClient } from "@/components/AdminStudentsClient";

export const dynamic = "force-dynamic";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    class?: string;
    transport?: string;
    route?: string;
    status?: string;
  }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [resolvedParams, students] = await Promise.all([
    searchParams,
    prisma.student.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  const serialized = students.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
  }));

  return (
    <AdminStudentsClient
      initialStudents={serialized}
      initialClassFilter={resolvedParams.class || "All"}
      initialTransportFilter={resolvedParams.transport || "All"}
      initialRouteFilter={resolvedParams.route || "All"}
      initialStatusFilter={resolvedParams.status || "All"}
    />
  );
}
