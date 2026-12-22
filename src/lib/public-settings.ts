import { unstable_cache } from "next/cache";
import { prisma, withFastFallback } from "@/lib/prisma";
import { getCurrentAcademicSession } from "@/lib/constants";

export interface PublicSchoolSettings {
  currentSession: string;
  feeCardOpen: boolean;
  admissionsOpen: boolean;
  teacherRegistrationOpen: boolean;
  correctionsOpen: boolean;
  certificatesOpen: boolean;
  streamUpgradeOpen: boolean;
}

function getDefaultSettings(): PublicSchoolSettings {
  return {
    currentSession: getCurrentAcademicSession(),
    feeCardOpen: false,
    admissionsOpen: false,
    teacherRegistrationOpen: true,
    correctionsOpen: true,
    certificatesOpen: true,
    streamUpgradeOpen: false,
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
          admissionsOpen: true,
          teacherRegistrationOpen: true,
          correctionsOpen: true,
          certificatesOpen: true,
          streamUpgradeOpen: true,
        },
      }),
      2500,
      null
    );

    if (!row) return fallback;

    return {
      currentSession: row.currentSession || fallback.currentSession,
      feeCardOpen: Boolean(row.feeCardOpen),
      admissionsOpen: Boolean(row.admissionsOpen),
      teacherRegistrationOpen: Boolean(row.teacherRegistrationOpen),
      correctionsOpen: row.correctionsOpen !== false,
      certificatesOpen: row.certificatesOpen !== false,
      streamUpgradeOpen: Boolean(row.streamUpgradeOpen),
    };
  },
  ["public-school-settings-v5"],
  { revalidate: 120, tags: ["admin-overview"] }
);
