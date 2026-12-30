import { operationalSession } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getStudentCredential } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { readCalendar } from "@/lib/calendar-store";
import { buildStudentImportantDates, todayIST } from "@/lib/academic-calendar";

/**
 * Student/Parent-facing Important School Dates API.
 * Strictly gated by Admin's `SchoolSettings.calendarParentDatesOpen` toggle:
 * - When OFF (default): returns `{ enabled: false, items: [] }` (ZERO leakage!)
 * - When ON: returns ONLY the logged-in student's class/wing-specific PTM dates,
 *   class-relevant exam dates, all-school celebrations, and confirmed holidays.
 */
export async function GET() {
  const stuSession = await getStudentCredential();
  if (!stuSession) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const [settings, student] = await Promise.all([
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true, calendarParentDatesOpen: true },
      }),
      prisma.student.findUnique({
        where: { id: stuSession.studentId },
        select: { id: true, studentName: true, currentClass: true, status: true },
      }),
    ]);

    if (!settings?.calendarParentDatesOpen) {
      return privateJson({ enabled: false, items: [] });
    }

    if (!student || student.status !== "Active") {
      return privateJson({ enabled: false, items: [] });
    }

    const year = Number(operationalSession(settings.currentSession).slice(0, 4));
    const { data } = await readCalendar(year);
    const { wingLabel, items } = buildStudentImportantDates(
      data,
      student.currentClass,
      year
    );

    return privateJson({
      enabled: true,
      year,
      sessionLabel: `${year}–${String(year + 1).slice(-2)}`,
      studentClass: student.currentClass,
      wingLabel,
      today: todayIST(),
      items,
    });
  } catch {
    return privateJson({ enabled: false, items: [] });
  }
}
