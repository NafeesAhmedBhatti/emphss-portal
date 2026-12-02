import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminSettingsClient } from "@/components/AdminSettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  const [settings, notices, corrections, students, teachers, sentAlerts] =
    await Promise.all([
      prisma.schoolSettings.findUnique({ where: { id: "main" } }),
      prisma.notice.findMany({
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      }),
      prisma.correctionRequest.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.student.findMany({
        where: { status: "Active" },
        orderBy: [{ currentClass: "asc" }, { studentName: "asc" }],
        select: {
          referenceId: true,
          studentName: true,
          currentClass: true,
        },
      }),
      prisma.teacher.findMany({
        where: { isActive: true },
        orderBy: { fullName: "asc" },
        select: {
          teacherCode: true,
          fullName: true,
          roleSummary: true,
        },
      }),
      prisma.portalNotification.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

  const serializedNotices = notices.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
  }));

  // Always show Pending (newest first) at the VERY TOP, followed by Approved/Rejected (newest first)
  const serializedCorrections = [...corrections]
    .sort((a, b) => {
      const aPending = a.status === "Pending" ? 0 : 1;
      const bPending = b.status === "Pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b.createdAt.getTime() - a.createdAt.getTime();
    })
    .map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
    }));

  const serializedAlerts = sentAlerts.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <AdminSettingsClient
      initialNotices={serializedNotices}
      hasTeacherPasscode={Boolean(settings?.teacherAccessHash)}
      initialRegistrationOpen={settings?.registrationOpen ?? true}
      initialTeacherRegistrationOpen={settings?.teacherRegistrationOpen ?? true}
      initialCorrections={serializedCorrections}
      studentOptions={students}
      teacherOptions={teachers}
      initialSentAlerts={serializedAlerts}
    />
  );
}
