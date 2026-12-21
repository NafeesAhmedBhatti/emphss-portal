import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { AdminSettingsClient } from "@/components/AdminSettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }
  const sp = (await searchParams) || {};
  const rawTab = (sp.tab || "").toLowerCase();
  const initialTab =
    rawTab === "controls" ||
    rawTab === "notices" ||
    rawTab === "alerts" ||
    rawTab === "corrections"
      ? rawTab
      : "controls";

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  // Auto-clean delivered push alerts older than 7 days
  prisma.portalNotification
    .deleteMany({ where: { createdAt: { lt: sevenDaysAgo } } })
    .catch(() => {});

  const [settings, notices, corrections, students, teachers, sentAlerts, campaigns] =
    await Promise.all([
      prisma.schoolSettings.findUnique({ where: { id: "main" } }),
      prisma.notice.findMany({
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      }),
      prisma.correctionRequest.findMany({
        orderBy: { createdAt: "desc" },
      }),
      prisma.student.findMany({
        orderBy: [{ currentClass: "asc" }, { studentName: "asc" }],
        select: {
          referenceId: true,
          studentName: true,
          fatherName: true,
          motherName: true,
          dateOfBirth: true,
          mobileNumber: true,
          address: true,
          subjects: true,
          photoData: true,
          currentClass: true,
          rollNumber: true,
          status: true,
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
        where: { createdAt: { gte: sevenDaysAgo } },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.studentOfYearCampaign.findMany({
        where: { isArchived: false },
        select: { session: true, track: true, status: true, title: true },
      }),
    ]);

  const serializedNotices = notices.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
  }));

  const studentByRef = new Map(students.map((s) => [s.referenceId, s]));

  // Always show Pending (newest first) at the VERY TOP, followed by Approved/Rejected (newest first)
  const serializedCorrections = [...corrections]
    .sort((a, b) => {
      const aPending = a.status === "Pending" ? 0 : 1;
      const bPending = b.status === "Pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b.createdAt.getTime() - a.createdAt.getTime();
    })
    .map((c) => {
      const stu = studentByRef.get(c.referenceId);
      const fieldKey = c.fieldToCorrect as keyof typeof stu;
      const rawCurrent = stu && fieldKey in stu ? stu[fieldKey] : null;
      return {
        ...c,
        studentClass: stu?.currentClass || "",
        studentRoll: stu?.rollNumber ?? null,
        currentValue:
          rawCurrent !== null && rawCurrent !== undefined && String(rawCurrent).trim()
            ? String(rawCurrent)
            : "—",
        createdAt: c.createdAt.toISOString(),
      };
    });

  const activeStudents = students
    .filter((s) => s.status === "Active")
    .map((s) => ({
      referenceId: s.referenceId,
      studentName: s.studentName,
      currentClass: s.currentClass,
    }));

  const serializedAlerts = sentAlerts.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }));

  const activeSession = settings?.currentSession ?? "2026-27";
  const juniorCamp = campaigns.find(
    (c) => c.session === activeSession && c.track === "JUNIOR_N_3"
  );
  const middleCamp = campaigns.find(
    (c) => c.session === activeSession && c.track === "MIDDLE_4_10"
  );
  const seniorCamp = campaigns.find(
    (c) => c.session === activeSession && c.track === "SENIOR_11_12"
  );

  return (
    <AdminSettingsClient
      initialTab={initialTab}
      initialNotices={serializedNotices}
      hasTeacherPasscode={Boolean(settings?.teacherAccessHash)}
      initialCurrentSession={activeSession}
      initialRegistrationOpen={settings?.registrationOpen ?? true}
      initialTeacherRegistrationOpen={settings?.teacherRegistrationOpen ?? true}
      initialAdmissionsOpen={settings?.admissionsOpen ?? false}
      initialFeeCardOpen={settings?.feeCardOpen ?? false}
      initialJuniorVotingStatus={juniorCamp?.status ?? "DRAFT"}
      initialMiddleVotingStatus={middleCamp?.status ?? "DRAFT"}
      initialSeniorVotingStatus={seniorCamp?.status ?? "DRAFT"}
      initialCorrections={serializedCorrections}
      studentOptions={activeStudents}
      teacherOptions={teachers}
      initialSentAlerts={serializedAlerts}
    />
  );
}
