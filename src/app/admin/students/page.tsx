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
    prisma.student.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        referenceId: true,
        rollNumber: true,
        studentName: true,
        fatherName: true,
        motherName: true,
        gender: true,
        dateOfBirth: true,
        mobileNumber: true,
        currentClass: true,
        academicYear: true,
        subjects: true,
        address: true,
        transportMode: true,
        vehicleRoute: true,
        photoData: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  const serialized = students.map((s) => ({
    ...s,
    photoData:
      s.photoData && s.photoData.startsWith("/api/media/")
        ? s.photoData
        : null,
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
