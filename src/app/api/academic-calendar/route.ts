import { operationalSession } from "@/lib/constants";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { calendarError, isCalendarPrincipal } from "@/lib/academic-calendar";
import { readCalendar, saveCalendar } from "@/lib/calendar-store";

async function access(): Promise<"admin" | "principal" | "teacher" | null> {
  const session = await getSession();
  if (!session || session.v == null) return null;
  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { sessionVersion: true },
  });
  if (session.v !== settings?.sessionVersion) return null;
  if (session.role === "admin") return "admin";
  const auth = await getAuthorizedTeacher(session);
  if (!auth?.teacher) return null;
  return isCalendarPrincipal(auth.teacher.roleSummary) ? "principal" : "teacher";
}

const denied = () => privateJson({ error: "Calendar access denied." }, { status: 403 });
const unavailable = () =>
  privateJson({ error: "Calendar storage unavailable. Please retry." }, { status: 503 });

async function calendarContext() {
  const settings = await prisma.schoolSettings.findUniqueOrThrow({
    where: { id: "main" },
    select: { currentSession: true, calendarParentDatesOpen: true },
  });
  return {
    year: Number(operationalSession(settings.currentSession).slice(0, 4)),
    parentDatesOpen: Boolean(settings.calendarParentDatesOpen),
  };
}

export async function GET() {
  const role = await access();
  if (!role) return denied();
  try {
    const { year, parentDatesOpen } = await calendarContext();
    return privateJson({
      ...(await readCalendar(year)),
      year,
      accessRole: role,
      parentDatesOpen,
    });
  } catch {
    return unavailable();
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request) || (await access()) !== "admin") return denied();
  const body = await request.json().catch(() => null);
  const { year } = await calendarContext();
  if (body?.year !== year) {
    return privateJson(
      { error: "School session changed. Reload the calendar." },
      { status: 409 }
    );
  }
  const error = calendarError(body?.data, year);
  if (error || typeof body.version !== "string" || JSON.stringify(body).length > 50000) {
    return privateJson({ error: error || "Invalid revision." }, { status: 400 });
  }
  try {
    const version = await saveCalendar(body.data, body.version, year);
    if (!version) {
      return privateJson(
        { error: "Another admin updated the calendar. Reload before editing." },
        { status: 409 }
      );
    }
    revalidatePath("/");
    return privateJson({ version });
  } catch {
    return unavailable();
  }
}
