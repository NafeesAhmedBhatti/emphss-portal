import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import { readSeason } from "@/lib/teacher-award-store";
import { fetchR2Object, putPrivateJson } from "@/lib/r2-storage";
import {
  checkWeek,
  enabled,
  identity,
  substitutes,
  type Week,
  type Duty,
} from "@/lib/timetable";
export const dynamic = "force-dynamic";
type Store = { draft?: Week; published?: Week; publishedAt?: string };
async function read(key: string) {
  const res = await fetchR2Object(key);
  if (res?.status === 404) return { version: "initial", state: {} as Store };
  const version = res?.headers.get("etag");
  if (!res?.ok || !version) throw Error("Storage unavailable");
  const state: Store = await res.json();
  if (state.published) checkWeek(state.published);
  if (state.draft) checkWeek(state.draft);
  return { version, state };
}
const denied = () => privateJson({ error: "Access denied." }, { status: 403 });
const unavailable = () =>
  privateJson(
    { error: "Timetable storage unavailable. Retry shortly." },
    { status: 503 },
  );
const settings = () =>
  prisma.schoolSettings.findUniqueOrThrow({
    where: { id: "main" },
    select: {
      currentSession: true,
      sessionVersion: true,
      salarySchoolStart: true,
      salarySchoolEnd: true,
    },
  });
async function profile(session: string) {
  const [staff, record] = await Promise.all([
    prisma.teacher.findMany({
      where: { isActive: true },
      select: { id: true, fullName: true },
      orderBy: { teacherCode: "asc" },
    }),
    readSeason(prisma, session),
  ]);
  const duties: Duty[] = staff.flatMap((t) =>
    (record.teaching?.[t.id]?.at(-1)?.rows || []).map((r) => ({
      group:
        r.className +
        (!/Section [A-Z]/.test(r.className) && r.section !== "A"
          ? " (Section " + r.section + ")"
          : ""),
      subject: r.subject,
      teacher: t.id,
      periods: 1,
      room: "",
    })),
  );
  return {
    names: Object.fromEntries(staff.map((t) => [t.id, t.fullName])),
    duties,
  };
}
const same = (a: Duty[], b: Duty[]) =>
  JSON.stringify(a.map(identity).sort()) ===
  JSON.stringify(b.map(identity).sort());
const keyFor = (s: string) => "private/timetable-" + s + ".json";
export async function GET(req: Request) {
  try {
    const s = await settings(),
      session = s.currentSession;
    const studentMode = new URL(req.url).searchParams.get("view") === "student";
    const auth = studentMode ? null : await getSession();
    const ctx =
      auth && auth.v === s.sessionVersion
        ? await getAuthorizedTeacher(auth)
        : null;
    const student = studentMode ? await getStudentSession() : null;
    const pupil =
      student &&
      (await prisma.student.findFirst({
        where: {
          id: student.studentId,
          referenceId: student.referenceId,
          status: "Active",
          portalAccessRevoked: false,
        },
        select: { currentClass: true },
      }));
    if (!pupil && !ctx) return denied();
    if (!enabled(session))
      return ctx?.isAdmin ? privateJson({ session, closed: true }) : denied();
    const admin = !!ctx?.isAdmin,
      monitor = !!ctx && hasSchoolWideMonitoringAccess(ctx);
    const { state, version } = await read(keyFor(session));
    if (!admin && !state.published) return privateJson({ session });
    const { names, duties } = await profile(session);
    const week = state.published;
    if (!monitor && week) {
      const plan = week.plan;
      const chosen = plan.duties.filter((d) =>
        pupil ? d.group === pupil.currentClass : d.teacher === ctx?.teacher?.id,
      );
      const lessons = week.lessons.flatMap((l) => {
        const duty = chosen.indexOf(plan.duties[l.duty]);
        return duty < 0 ? [] : [{ ...l, duty }];
      });
      return privateJson({
        session,
        publishedAt: state.publishedAt,
        published: { plan: { ...plan, duties: chosen }, lessons },
        names: Object.fromEntries(
          chosen.map((d) => [d.teacher, names[d.teacher] || "Staff"]),
        ),
      });
    }
    const today = new Date(Date.now() + 19800000),
      date = today.toISOString().slice(0, 10);
    const absent = await prisma.teacherLeave.findMany({
      where: {
        status: "Approved",
        fromDate: { lte: date },
        toDate: { gte: date },
      },
      select: { teacherId: true },
    });
    const cover = week
      ? substitutes(
          week,
          absent.map((a) => a.teacherId),
        ).filter(
          (l) => Math.floor(l.slot / week.plan.count) === today.getUTCDay() - 1,
        )
      : [];
    return privateJson({
      session,
      admin,
      monitor,
      names,
      published: week,
      publishedAt: state.publishedAt,
      cover,
      ...(admin
        ? {
            version,
            draft: state.draft,
            duties,
            start: s.salarySchoolStart,
            end: s.salarySchoolEnd,
          }
        : {}),
    });
  } catch {
    return unavailable();
  }
}
export async function PUT(req: Request) {
  const a = await getSession();
  if (!verifySameOrigin(req) || a?.role !== "admin") return denied();
  const s = await settings(),
    session = s.currentSession;
  if (a.v !== s.sessionVersion || !enabled(session)) return denied();
  const data = await req.json().catch(() => null);
  if (
    data?.session !== session ||
    !["draft", "publish", "withdraw"].includes(data?.action) ||
    JSON.stringify(data).length > 500000
  )
    return privateJson({ error: "Check session or refresh." }, { status: 400 });
  const stale = () =>
    privateJson(
      { error: "Timetable or assignments changed. Reload and review." },
      { status: 409 },
    );
  try {
    const key = keyFor(session);
    const { state, version } = await read(key);
    if (version !== data.version) return stale();
    if (data.action === "withdraw") {
      delete state.published;
      delete state.publishedAt;
    } else {
      const w: Week = data.week;
      try {
        checkWeek(w);
      } catch {
        return privateJson(
          { error: "Invalid or conflicting timetable." },
          { status: 400 },
        );
      }
      const { duties } = await profile(session);
      if (!same(w.plan.duties, duties)) return stale();
      const { start, end, length, count, breakAfter, breakMinutes } = w.plan;
      const clean: Week = {
        plan: {
          start,
          end,
          length,
          count,
          breakAfter,
          breakMinutes,
          duties: w.plan.duties.map(
            ({ teacher, subject, group, periods, room }) => ({
              teacher,
              subject,
              group,
              periods,
              room,
            }),
          ),
        },
        lessons: w.lessons.map(({ slot, duty }) => ({ slot, duty })),
      };
      state.draft = clean;
      if (data.action === "publish") {
        state.published = clean;
        state.publishedAt = new Date().toISOString();
      }
    }
    if ((await settings()).currentSession !== session) return stale();
    const res = await putPrivateJson(
      key,
      state,
      version === "initial" ? null : version,
    );
    if ([409, 412].includes(res.status)) return stale();
    return res.ok ? privateJson({ ok: true }) : unavailable();
  } catch {
    return unavailable();
  }
}
