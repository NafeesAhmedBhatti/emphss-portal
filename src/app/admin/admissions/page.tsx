import { prisma, withFastFallback } from "@/lib/prisma";
import { sessionForStartYear } from "@/lib/promotion";
import { AdmissionsManagerClient } from "@/components/AdmissionsManagerClient";

export const dynamic = "force-dynamic";

function getNextAdmissionSession(currentSession: string): string {
  const match = currentSession.match(/^(\d{4})-(\d{2})$/);
  if (!match) return "2027-28";
  const startYear = Number.parseInt(match[1], 10);
  return sessionForStartYear(startYear + 1);
}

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
  const admissionSession = getNextAdmissionSession(currentSession);

  return (
    <AdmissionsManagerClient
      initialAdmissionsOpen={admissionsOpen}
      admissionSession={admissionSession}
    />
  );
}
