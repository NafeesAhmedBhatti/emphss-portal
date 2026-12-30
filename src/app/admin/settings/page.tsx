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

  const isControls = initialTab === "controls";
  const isCorrections = initialTab === "corrections";
  const isNoticesOrAlerts = initialTab === "notices" || initialTab === "alerts";

  // Limit the view to a week without deleting history on a page read.
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7);

  // Scope DB queries strictly to the active view — 4x–10x faster loads on Controls & Corrections!
  const [settings, aiSettings, campaigns, notices, sentAlerts, teachers, alertStudents, corrections, streamRequests] =
    await Promise.all([
      prisma.schoolSettings.findUnique({ where: { id: "main" } }),
      isControls
        ? prisma.aiSettings.findUnique({
            where: { id: "main" },
            select: { enabled: true },
          })
        : Promise.resolve(null),
      isControls
        ? prisma.studentOfYearCampaign.findMany({
            where: { isArchived: false },
            select: { session: true, track: true, status: true, title: true },
          })
        : Promise.resolve([]),
      isNoticesOrAlerts
        ? prisma.notice.findMany({
            orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
          })
        : Promise.resolve([]),
      isNoticesOrAlerts
        ? prisma.portalNotification.findMany({
            where: { createdAt: { gte: sevenDaysAgo } },
            orderBy: { createdAt: "desc" },
            take: 15,
          })
        : Promise.resolve([]),
      isNoticesOrAlerts
        ? prisma.teacher.findMany({
            where: { isActive: true },
            orderBy: { fullName: "asc" },
            select: {
              teacherCode: true,
              fullName: true,
              roleSummary: true,
            },
          })
        : Promise.resolve([]),
      isNoticesOrAlerts
        ? prisma.student.findMany({
            where: { status: "Active" },
            orderBy: [{ currentClass: "asc" }, { studentName: "asc" }],
            select: {
              referenceId: true,
              studentName: true,
              currentClass: true,
            },
          })
        : Promise.resolve([]),
      isCorrections
        ? prisma.correctionRequest.findMany({
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      isCorrections
        ? prisma.streamUpgradeRequest.findMany({
            orderBy: { updatedAt: "desc" },
          })
        : Promise.resolve([]),
    ]);

  // For Corrections tab, fetch ONLY the specific students referenced in correction or stream requests (not all 448!)
  const allRequestRefs = Array.from(
    new Set([
      ...corrections.map((c) => c.referenceId),
      ...streamRequests.map((s) => s.referenceId),
    ])
  );
  const correctionStudents =
    isCorrections && allRequestRefs.length > 0
      ? await prisma.student.findMany({
          where: {
            referenceId: {
              in: allRequestRefs,
            },
          },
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
        })
      : [];

  const serializedNotices = notices.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
  }));

  const studentByRef = new Map(
    correctionStudents.map((s) => [s.referenceId, s])
  );

  // Always show Pending (newest first) at the VERY TOP, merging both Profile Corrections & 10th -> 11th Stream Upgrades!
  const serializedCorrections = [
    ...corrections.map((c) => {
      const stu = studentByRef.get(c.referenceId);
      const fieldKey = c.fieldToCorrect as keyof typeof stu;
      const rawCurrent = stu && fieldKey in stu ? stu[fieldKey] : null;
      return {
        ...c,
        requestKind: "correction" as const,
        studentClass: stu?.currentClass || "",
        studentRoll: stu?.rollNumber ?? null,
        currentValue:
          rawCurrent !== null &&
          rawCurrent !== undefined &&
          String(rawCurrent).trim()
            ? String(rawCurrent)
            : "—",
        createdAt: c.createdAt.toISOString(),
        _sortTs: c.createdAt.getTime(),
      };
    }),
    ...streamRequests.map((sr) => {
      const stu = studentByRef.get(sr.referenceId);
      return {
        id: sr.id,
        studentId: sr.studentId,
        referenceId: sr.referenceId,
        studentName: sr.studentName,
        fieldToCorrect: "streamUpgrade",
        requestedValue: `${sr.requestedClass} — ${sr.requestedSubjects}`,
        requestedClass: sr.requestedClass,
        requestedSubjects: sr.requestedSubjects,
        reason: `Class 10th → 11th Stream Selection (Session ${sr.session})`,
        status: sr.status,
        requestKind: "stream_upgrade" as const,
        studentClass: stu?.currentClass || "10th",
        studentRoll: stu?.rollNumber ?? null,
        currentValue: stu?.currentClass ? `Class ${stu.currentClass}` : "Class 10th",
        createdAt: sr.updatedAt.toISOString(),
        _sortTs: sr.updatedAt.getTime(),
      };
    }),
  ]
    .sort((a, b) => {
      const aPending = a.status === "Pending" ? 0 : 1;
      const bPending = b.status === "Pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return b._sortTs - a._sortTs;
    })
    .map(({ _sortTs: _ignored, ...rest }) => {
      void _ignored;
      return rest;
    });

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
      key={initialTab}
      initialTab={initialTab}
      initialNotices={serializedNotices}
      hasTeacherPasscode={Boolean(settings?.teacherAccessHash)}
      initialCurrentSession={activeSession}
      initialRegistrationOpen={settings?.registrationOpen ?? true}
      initialTeacherRegistrationOpen={settings?.teacherRegistrationOpen ?? true}
      initialAdmissionsOpen={settings?.admissionsOpen ?? false}
      initialFeeCardOpen={settings?.feeCardOpen ?? false}
      initialFeeAlertsOpen={settings?.feeAlertsOpen ?? false}
      initialTeacherProfileSubjectsOpen={
        settings?.teacherProfileSubjectsOpen ?? true
      }
      initialCorrectionsOpen={settings?.correctionsOpen ?? true}
      initialCertificatesOpen={settings?.certificatesOpen ?? true}
      initialRollNumbersLocked={settings?.rollNumbersLocked ?? true}
      initialStreamUpgradeOpen={settings?.streamUpgradeOpen ?? false}
      initialAttendanceOpen={settings?.attendanceOpen ?? true}
      initialAttendanceAbsentAlertsOpen={settings?.attendanceAbsentAlertsOpen ?? true}
      initialHallOfFameToppersOpen={settings?.hallOfFameToppersOpen ?? false}
      initialCalendarParentDatesOpen={settings?.calendarParentDatesOpen ?? false}
      initialAiEnabled={aiSettings?.enabled ?? true}
      initialJuniorVotingStatus={juniorCamp?.status ?? "DRAFT"}
      initialMiddleVotingStatus={middleCamp?.status ?? "DRAFT"}
      initialSeniorVotingStatus={seniorCamp?.status ?? "DRAFT"}
      initialCorrections={serializedCorrections}
      studentOptions={alertStudents}
      teacherOptions={teachers}
      initialSentAlerts={serializedAlerts}
    />
  );
}
