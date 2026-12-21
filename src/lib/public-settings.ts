import { unstable_cache } from "next/cache";
import { prisma, withFastFallback } from "@/lib/prisma";
import { getCurrentAcademicSession } from "@/lib/constants";
import { ensureFeb1AnnualRollover } from "@/lib/promotion";

export interface PublicSchoolSettings {
  currentSession: string;
  feeCardOpen: boolean;
  admissionsOpen: boolean;
  teacherRegistrationOpen: boolean;
}

function getDefaultSettings(): PublicSchoolSettings {
  return {
    currentSession: getCurrentAcademicSession(),
    feeCardOpen: false,
    admissionsOpen: false,
    teacherRegistrationOpen: true,
  };
}

export const getCachedPublicSettings = unstable_cache(
  async (): Promise<PublicSchoolSettings> => {
    const fallback = getDefaultSettings();
    let row = await withFastFallback(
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

    if (!row) return fallback;

    // Self-healing 1st February rollover: if Feb 1 has arrived and DB session hasn't rolled over yet,
    // automatically promote students, advance currentSession (e.g. 2026-27 -> 2027-28) and open Admissions.
    const match = (row.currentSession || "").match(/^(\d{4})-(\d{2})$/);
    if (match) {
      const startYear = Number.parseInt(match[1], 10);
      const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      const todayIst = ist.toISOString().slice(0, 10);
      if (todayIst >= `${startYear + 1}-02-01`) {
        const rolled = await ensureFeb1AnnualRollover();
        if (rolled) {
          const refreshed = await withFastFallback(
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
          if (refreshed) row = refreshed;
        }
      }
    }

    return {
      currentSession: row.currentSession || fallback.currentSession,
      feeCardOpen: Boolean(row.feeCardOpen),
      admissionsOpen: Boolean(row.admissionsOpen),
      teacherRegistrationOpen: Boolean(row.teacherRegistrationOpen),
    };
  },
  ["public-school-settings-v3"],
  { revalidate: 120, tags: ["admin-overview"] }
);
