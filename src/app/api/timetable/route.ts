import { feeManagerId } from "@/lib/fee-register-authz";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  getAuthorizedTeacher,
  isPrincipalRole,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import { CLASS_ORDER, getSubjectsForClass } from "@/lib/constants";
import { fetchR2Object, putPrivateJson } from "@/lib/r2-storage";
import {
  checkWeek,
  enabled,
  allocate,
  verifyCourses,
  coverOptions,
  allowedGroup,
  subjectAllowed,
  time,
  validPreferences,
  profileChoices,
  makeCourses,
  type TeacherChoice,
  type Limits,
  type StaffRule,
  type CoverRecord,
  type Preference,
  repeatsDaily,
  dailyCount,
  timetableSubjects,
  subjectKey,
  type Week,
} from "@/lib/timetable";
export const dynamic = "force-dynamic";
type Store = {
  preferences?: Record<string, { choices: Preference[]; revision: string }>;
  covers?: CoverRecord[];
  excluded?: string[];
  draft?: Week;
  published?: Week;
  publishedAt?: string;
};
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
// Locked by stable account ID, independent of editable classes and designations.
const foundation = new Set([
  "cmwym6hoj0000jr08efhubb0v",
  "cmwyn2ijo000mjw07hutklvj9",
  "cmwyn8ik6000bjv08999k849r",
]);
const primary = new Set([
  "cmwxp69g60000jx08ng4ykxg8",
  "cmwydwvh70000jv08khq152nc",
  "cmwyehqpb000ejw088jslemo9",
]);
function staffRule(id: string): StaffRule {
  if (id === feeManagerId()) return "cover";
  if (id === "cmwwzotnf0002kz08fz8ln0za") return "pe";
  if (id === "cmwwzv3970008kz08dupztwfh") return "office";
  if (foundation.has(id)) return "foundation";
  if (primary.has(id)) return "primary";
  if (id === "cmwym9zt1000kl507yl738iqr") return "mixed";
  if (id === "cmwx3uav60000ku08sv5wejf5") return "chemistry";
  return "regular";
}
function catalogFor(rule: StaffRule) {
  return Object.fromEntries(
    CLASS_ORDER.filter((g) => allowedGroup(rule, g)).map((g) => [
      g,
      [
        ...new Set([
          ...getSubjectsForClass(g),
          ...(/^(11th|12th) /.test(g)
            ? ["Computer", "IP (Information Practice)"]
            : []),
        ]),
      ].filter((subject) => subjectAllowed(rule, subject)),
    ]),
  );
}
function preferenceView(state: Store, t: TeacherChoice) {
  const rule = staffRule(t.id),
    catalog = catalogFor(rule),
    saved = state.preferences?.[t.id];
  return {
    rule,
    catalog,
    choices:
      saved?.choices ??
      (rule === "cover" ? [] : profileChoices(t, rule, catalog)),
    revision: saved?.revision ?? null,
  };
}
async function profile(state: Store, published?: Week) {
  const [staff, students] = await Promise.all([
    prisma.teacher.findMany({
      where: { isActive: true },
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        classesTaught: true,
        subjects: true,
      },
      orderBy: { teacherCode: "asc" },
    }),
    published
      ? []
      : prisma.student.findMany({
          where: { status: "Active" },
          select: { currentClass: true, subjects: true },
          orderBy: { currentClass: "asc" },
        }),
  ]);
  const groups: Record<string, string[]> = {};
  for (const group of new Set(students.map((s) => s.currentClass))) {
    const chosen = new Set(
      students
        .filter((s) => s.currentClass === group)
        .flatMap((s) => s.subjects.split(",").map(subjectKey))
        .filter(Boolean),
    );
    groups[group] = timetableSubjects(
      group,
      getSubjectsForClass(group),
      chosen,
    );
  }
  // Readers only need the subjects on the published plan for cover.
  for (const d of published?.plan.duties || [])
    (groups[d.group] ??= []).push(d.subject);
  const limits: Limits = {};
  const roster = staff.map((t) => {
    const { rule, choices, revision } = preferenceView(state, t);
    if (rule === "cover") limits[t.id] = 0;
    if (rule === "office") limits[t.id] = 1;
    if (rule === "pe") limits[t.id] = 2;
    return { id: t.id, choices, rule, confirmed: !!revision };
  });
  const courses = makeCourses(groups, roster);
  return {
    courses,
    limits,
    roster,
    nonTeaching: staff
      .filter(
        (t, i) =>
          t.subjects === "INSTITUTIONAL LEADERSHIP & ADMINISTRATION" &&
          !roster[i].choices.length,
      )
      .map((t) => t.id),
    names: Object.fromEntries(staff.map((t) => [t.id, t.fullName])),
    codes: Object.fromEntries(staff.map((t) => [t.id, t.teacherCode])),
  };
}
function todayIST() {
  const day = new Date(Date.now() + 19800000);
  return { date: day.toISOString().slice(0, 10), index: day.getUTCDay() - 1 };
}
async function dailyCover(
  state: Store,
  staff: Awaited<ReturnType<typeof profile>>,
) {
  const { date, index } = todayIST(),
    week = state.published;
  if (!week || index < 0) return { date, changes: [] };
  const [absent, entries] = await Promise.all([
    prisma.teacherLeave.findMany({
      where: {
        status: "Approved",
        fromDate: { lte: date },
        toDate: { gte: date },
      },
      select: { teacherId: true },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      where: {
        entryDate: date,
        kind: { in: ["FULL_DAY", "HALF_DAY", "LATE_ENTRY"] },
      },
      select: { teacherId: true, kind: true, departureTime: true },
    }),
  ]);
  const changes = coverOptions(
    week,
    absent.map((a) => a.teacherId),
    staff.courses,
    entries,
    index,
    state.covers,
    date,
    state.publishedAt,
    new Set(Object.keys(staff.names)),
  ).map((l) => {
    const d = week.plan.duties[l.duty];
    return {
      ...l,
      period: l.slot % week.plan.count,
      group: d.group,
      subject: d.subject,
      original: d.teacher,
      name: l.cover ? staff.names[l.cover] : null,
    };
  });
  return { date, changes };
}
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
    if (ctx && new URL(req.url).searchParams.get("view") === "session")
      return privateJson({ session });
    if (!enabled(session))
      return ctx?.isAdmin ? privateJson({ session, closed: true }) : denied();
    const admin = !!ctx?.isAdmin,
      monitor = !!ctx && hasSchoolWideMonitoringAccess(ctx);
    const { state, version } = await read(keyFor(session));
    if (new URL(req.url).searchParams.get("view") === "preferences") {
      if (!ctx?.teacher) return denied();
      return privateJson({
        session,
        teacher: ctx.teacher.id,
        ...preferenceView(state, ctx.teacher),
      });
    }
    if (!admin && !state.published) return privateJson({ session });
    const staff = await profile(state, admin ? undefined : state.published);
    const { names, courses, limits, roster } = staff;
    const excluded = (state.excluded || []).filter((key) =>
      courses.some((c) => key === c.group + "|" + c.subject),
    );
    const week = state.published;
    const { date, changes: todayDuties } = await dailyCover(state, staff);
    const canCover = admin || isPrincipalRole(ctx?.teacher?.roleSummary);
    if (!monitor && week) {
      const plan = week.plan;
      const chosen = plan.duties.filter((d) =>
        pupil ? d.group === pupil.currentClass : d.teacher === ctx?.teacher?.id,
      );
      const lessons = week.lessons.flatMap((l) => {
        const duty = chosen.indexOf(plan.duties[l.duty]);
        return duty < 0 ? [] : [{ ...l, duty }];
      });
      const visible = todayDuties.filter((d) =>
        pupil
          ? d.group === pupil.currentClass
          : d.confirmed && d.cover === ctx?.teacher?.id,
      );
      return privateJson({
        session,
        date,
        changes: visible.map((d) => ({
          period: d.period,
          group: d.group,
          subject: d.subject,
          confirmed: d.confirmed,
          supervision: d.confirmed && d.supervision,
          name: d.confirmed ? d.name : null,
        })),
        publishedAt: state.publishedAt,
        published: { plan: { ...plan, duties: chosen }, lessons },
        names: Object.fromEntries(
          chosen.map((d) => [d.teacher, names[d.teacher] || "Staff"]),
        ),
      });
    }
    return privateJson({
      session,
      admin,
      monitor,
      names,
      published: week,
      publishedAt: state.publishedAt,
      date,
      changes: todayDuties,
      canCover,
      nonTeaching: staff.nonTeaching,
      limits,
      ...(canCover ? { version } : {}),
      ...(admin
        ? {
            version,
            draft: state.draft,
            courses,
            excluded,
            roster,
            duties:
              state.draft &&
              repeatsDaily(state.draft) &&
              verifyCourses(courses, state.draft.plan, excluded, limits)
                ? state.draft.plan.duties
                : allocate(
                    courses.filter(
                      (c) => !excluded.includes(c.group + "|" + c.subject),
                    ),
                    state.draft?.plan.count || dailyCount(courses),
                    state.draft?.plan.duties,
                    limits,
                  ),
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
    if (
      data.action !== "draft" &&
      state.covers?.some(
        (c) =>
          c.date === todayIST().date && c.publishedAt === state.publishedAt,
      )
    )
      return privateJson(
        {
          error:
            "Today’s confirmed cover is active. Save a draft and change the live timetable tomorrow.",
        },
        { status: 409 },
      );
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
      if (!repeatsDaily(w))
        return privateJson(
          { error: "All six days must have the same timetable." },
          { status: 400 },
        );
      const { courses, limits } = await profile(state);
      if (!verifyCourses(courses, w.plan, data.excluded, limits))
        return stale();
      state.excluded = data.excluded;
      const { start, end, length, count, breakAfter, breakMinutes } = w.plan;
      const clean: Week = {
        plan: {
          fit: w.plan.fit === true,
          start,
          end,
          length,
          count,
          breakAfter,
          breakMinutes,
          duties: w.plan.duties.map(
            ({ teacher, subject, group, periods, room, locked }) => ({
              locked: locked === true,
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

export async function PATCH(req: Request) {
  if (!verifySameOrigin(req)) return denied();
  try {
    const [auth, s] = await Promise.all([getSession(), settings()]);
    if (!auth || auth.v !== s.sessionVersion || !enabled(s.currentSession))
      return denied();
    const ctx = await getAuthorizedTeacher(auth);
    if (!ctx) return denied();
    const data = await req.json().catch(() => null);
    const session = s.currentSession,
      key = keyFor(session);
    const stale = () =>
      privateJson(
        { error: "Details have changed. Refresh and review before saving." },
        { status: 409 },
      );
    if (data?.session !== session) return stale();
    let { state, version } = await read(key);
    let notice: { code: string; message: string } | undefined;
    if (data.action === "preferences") {
      const t = ctx.teacher;
      if (!t || data.teacher !== t.id) return denied();
      const { rule, catalog, revision } = preferenceView(state, t);
      if (data.revision !== revision) return stale();
      if (
        !validPreferences(data.choices, rule, catalog) ||
        (rule !== "cover" && !data.choices.length)
      ) {
        return privateJson(
          {
            error:
              "Select a subject and at least one permitted class for each subject.",
          },
          { status: 400 },
        );
      }
      (state.preferences ??= {})[t.id] = {
        revision: crypto.randomUUID(),
        choices: data.choices.map(({ subject, groups }: Preference) => ({
          subject,
          groups,
        })),
      };
    } else if (data.action === "cover") {
      if (!ctx.isAdmin && !isPrincipalRole(ctx.teacher?.roleSummary))
        return denied();
      if (!state.published || !state.publishedAt || data.version !== version)
        return stale();
      const staff = await profile(state, state.published);
      const { date, changes } = await dailyCover(state, staff);
      const change = changes.find(
        (c) => c.slot === data.slot && c.duty === data.duty,
      );
      if (
        data.date !== date ||
        !change ||
        change.confirmed ||
        !change.options.includes(data.teacher) ||
        !staff.codes[data.teacher]
      )
        return stale();
      const { slot, group, subject, original, period } = change;
      state.covers = (state.covers || []).filter(
        (c) => !(c.date === date && c.slot === slot && c.group === group),
      );
      state.covers.push({
        date,
        publishedAt: state.publishedAt,
        slot,
        group,
        subject,
        original,
        supervision: staff.limits[data.teacher] === 0,
        teacher: data.teacher,
      });
      const task = staff.limits[data.teacher] === 0 ? "Supervision" : subject;
      notice = {
        code: staff.codes[data.teacher],
        message:
          date +
          " · P" +
          (period + 1) +
          " · " +
          time(state.published.plan, period) +
          " · " +
          group +
          " · " +
          task +
          ". Check My Timetable for updates.",
      };
    } else return denied();
    if ((await settings()).currentSession !== session) return stale();
    // An unrelated colleague may have saved their preferences concurrently.
    // Merge only our own row and only while its revision still matches.
    let nextVersion: string | null = null;
    for (let attempt = 0; ; attempt++) {
      const saved = await putPrivateJson(
        key,
        state,
        version === "initial" ? null : version,
      );
      if (saved.ok) {
        nextVersion = saved.headers.get("etag");
        break;
      }
      if (![409, 412].includes(saved.status)) return unavailable();
      if (data.action !== "preferences" || attempt >= 2 || !ctx.teacher)
        return stale();
      const id = ctx.teacher.id,
        own = state.preferences![id];
      ({ state, version } = await read(key));
      if (
        (state.preferences?.[id]?.revision ?? null) !== data.revision ||
        (await settings()).currentSession !== session
      )
        return stale();
      (state.preferences ??= {})[id] = own;
    }
    if (notice) {
      try {
        await createNotificationAndDispatchPush({
          title: "Substitute duty confirmed",
          message: notice.message,
          targetType: "TEACHER",
          targetValue: notice.code,
          category: "Time Table",
          linkUrl: "/teacher/dashboard?tab=timetable",
        });
      } catch {
        return privateJson({
          ok: true,
          version: nextVersion,
          warning:
            "Cover saved. The notification could not be saved. Please inform the teacher directly.",
        });
      }
    }
    return privateJson({
      ok: true,
      ...(notice ? { version: nextVersion } : {}),
    });
  } catch {
    return unavailable();
  }
}
