import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { calendarError, isCalendarPrincipal } from "@/lib/academic-calendar";
import { readCalendar, saveCalendar } from "@/lib/calendar-store";

async function access() {
  const session = await getSession();
  if (!session || session.v == null) return null;
  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" }, select: { sessionVersion: true },
  });
  if (session.v !== settings?.sessionVersion) return null;
  if (session.role === "admin") return "admin";
  const auth = await getAuthorizedTeacher(session);
  return isCalendarPrincipal(auth?.teacher?.roleSummary) ? "principal" : null;
}

const denied = () => privateJson({ error: "Calendar access denied." }, { status: 403 });
const unavailable = () => privateJson({ error: "Calendar storage unavailable. Please retry." }, { status: 503 });

export async function GET() {
  if (!(await access())) return denied();
  try {
    return privateJson(await readCalendar());
  } catch {
    return unavailable();
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request) || (await access()) !== "admin") return denied();
  const body = await request.json().catch(() => null);
  const error = calendarError(body?.data);
  if (error || typeof body.version !== "string" || JSON.stringify(body).length > 50000)
    return privateJson({ error: error || "Invalid revision." }, { status: 400 });
  try {
    const version = await saveCalendar(body.data, body.version);
    if (!version) return privateJson({ error: "Another admin updated the calendar. Reload before editing." }, { status: 409 });
    revalidatePath("/");
    return privateJson({ version });
  } catch {
    return unavailable();
  }
}
