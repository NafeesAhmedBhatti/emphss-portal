import { unstable_cache } from "next/cache";
import { prisma, withFastFallback } from "@/lib/prisma";

export interface PublicSchoolSettings {
  currentSession: string;
  feeCardOpen: boolean;
  admissionsOpen: boolean;
  teacherRegistrationOpen: boolean;
}

const DEFAULT_SETTINGS: PublicSchoolSettings = {
  currentSession: "2026-27",
  feeCardOpen: false,
  admissionsOpen: false,
  teacherRegistrationOpen: true,
};

export const getCachedPublicSettings = unstable_cache(
  async (): Promise<PublicSchoolSettings> => {
    const row = await withFastFallback(
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: {
          currentSession: true,
          feeCardOpen: true,
          admissionsOpen: true,
          teacherRegistrationOpen: true,
        },
      }),
      2500,
      null
    );

    if (!row) return DEFAULT_SETTINGS;
    return {
      currentSession: row.currentSession || DEFAULT_SETTINGS.currentSession,
      feeCardOpen: Boolean(row.feeCardOpen),
      admissionsOpen: Boolean(row.admissionsOpen),
      teacherRegistrationOpen: Boolean(row.teacherRegistrationOpen),
    };
  },
  ["public-school-settings-v2"],
  { revalidate: 120, tags: ["admin-overview"] }
);
