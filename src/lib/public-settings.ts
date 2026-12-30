import { unstable_cache } from "next/cache";
import { prisma, withFastFallback } from "@/lib/prisma";
import { getCurrentAcademicSession } from "@/lib/constants";

export interface PublicSchoolSettings {
  currentSession: string;
  feeCardOpen: boolean;
  feeAlertsOpen: boolean;
  teacherProfileSubjectsOpen: boolean;
  admissionsOpen: boolean;
  teacherRegistrationOpen: boolean;
  correctionsOpen: boolean;
  certificatesOpen: boolean;
  streamUpgradeOpen: boolean;
  attendanceOpen: boolean;
  attendanceAbsentAlertsOpen: boolean;
  calendarParentDatesOpen: boolean;
}

function getDefaultSettings(): PublicSchoolSettings {
  return {
    currentSession: getCurrentAcademicSession(),
    feeCardOpen: false,
    feeAlertsOpen: false,
    teacherProfileSubjectsOpen: true,
    admissionsOpen: false,
    teacherRegistrationOpen: true,
    correctionsOpen: true,
    certificatesOpen: true,
    streamUpgradeOpen: false,
    attendanceOpen: true,
    attendanceAbsentAlertsOpen: true,
    calendarParentDatesOpen: false,
  };
}

export const getCachedPublicSettings = unstable_cache(
  async (): Promise<PublicSchoolSettings> => {
    const fallback = getDefaultSettings();
    const row = await withFastFallback(
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: {
          currentSession: true,
          feeCardOpen: true,
          feeAlertsOpen: true,
          teacherProfileSubjectsOpen: true,
          admissionsOpen: true,
          teacherRegistrationOpen: true,
          correctionsOpen: true,
          certificatesOpen: true,
          streamUpgradeOpen: true,
          attendanceOpen: true,
          attendanceAbsentAlertsOpen: true,
          calendarParentDatesOpen: true,
        },
      }),
      2500,
      null
    );

    if (!row) return fallback;

    return {
      currentSession: row.currentSession || fallback.currentSession,
      feeCardOpen: Boolean(row.feeCardOpen),
      feeAlertsOpen: Boolean(row.feeAlertsOpen),
      teacherProfileSubjectsOpen: row.teacherProfileSubjectsOpen !== false,
      admissionsOpen: Boolean(row.admissionsOpen),
      teacherRegistrationOpen: Boolean(row.teacherRegistrationOpen),
      correctionsOpen: row.correctionsOpen !== false,
      certificatesOpen: row.certificatesOpen !== false,
      streamUpgradeOpen: Boolean(row.streamUpgradeOpen),
      attendanceOpen: row.attendanceOpen !== false,
      attendanceAbsentAlertsOpen: row.attendanceAbsentAlertsOpen !== false,
      calendarParentDatesOpen: Boolean(row.calendarParentDatesOpen),
    };
  },
  ["public-school-settings-v8"],
  { revalidate: 120, tags: ["admin-overview"] }
);
