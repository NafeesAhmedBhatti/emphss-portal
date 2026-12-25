import { prisma, withFastFallback } from "@/lib/prisma";
import { getAdmissionSessionForDate } from "@/lib/constants";
import { AdmissionsManagerClient } from "@/components/AdmissionsManagerClient";

export const dynamic = "force-dynamic";


export default async function AdminAdmissionsPage() {
  const settings = await withFastFallback(
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, admissionsOpen: true },
    }),
    2500,
    null
  );

  const currentSession = settings?.currentSession ?? "2026-27";
  const admissionsOpen = settings?.admissionsOpen ?? false;
  const admissionSession = getAdmissionSessionForDate(currentSession);

  return (
    <AdmissionsManagerClient
      initialAdmissionsOpen={admissionsOpen}
      admissionSession={admissionSession}
    />
  );
}
