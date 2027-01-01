import type { Prisma } from "@prisma/client";
import { CLASS_ORDER, getSubjectsForClass, isCceSession } from "@/lib/constants";
import { computeTeachersPerformance } from "@/lib/teacher-performance";
import {
  AwardError,
  excluded,
  fieldKey,
  grade,
  ownerAt,
  teacherWings,
  ranking,
  wings,
  type Season,
  type Assignment,
  type Wing,
} from "./teacher-awards";
type DB = Prisma.TransactionClient;
export async function seasonKey(db: DB) {
  return (
    await db.schoolSettings.findUniqueOrThrow({
      where: { id: "main" },
      select: { currentSession: true },
    })
  ).currentSession;
}
export async function readSeason(
  db: DB,
  session: string,
  lock: "read" | "vote" | "edit" = "read",
): Promise<Season> {
  if (lock === "edit")
    await db.$queryRaw`SELECT "id" FROM "SchoolSettings" WHERE id='main' FOR UPDATE`;
  if (lock === "vote")
    await db.$queryRaw`SELECT session FROM "TeacherAwardSeason" WHERE session=${session} FOR SHARE`;
  if (lock === "edit")
    await db.$queryRaw`SELECT session FROM "TeacherAwardSeason" WHERE session=${session} FOR UPDATE`;

  const row = await db.teacherAwardSeason.findUnique({ where: { session } });
  const state = (row?.state || {}) as Season;
  // Carry active teaching duties forward once. Never import a previous ballot or rating.
  if (!state.teaching && session > "2026-27" && lock !== "vote") {
    const previous = await db.teacherAwardSeason.findFirst({
      where: { session: { lt: session } },
      orderBy: { session: "desc" },
    });
    const duties = (previous?.state as Season | undefined)?.teaching || {};
    state.teaching = Object.fromEntries(
      Object.entries(duties).map(([id, history]) => [id, history.slice(-1)]),
    );
  }
  return state;
}
export async function writeSeason(db: DB, session: string, state: Season) {
  const data = state as Prisma.InputJsonValue;
  await db.teacherAwardSeason.upsert({
    where: { session },
    create: { session, state: data },
    update: { state: data },
  });
}
export function teachingClasses(classes: string) {
  const list = classes.split(",").map((c) => c.trim());
  return CLASS_ORDER.filter(
    (c) =>
      list.includes(c) ||
      list.includes(c.split(" (")[0]) ||
      classes.startsWith("All Wings"),
  );
}
export async function saveTeaching(
  db: DB,
  teacher: { id: string; classesTaught: string },
  input: unknown,
  expected?: string,
) {
  const session = await seasonKey(db);
  if (expected && session !== expected)
    throw new AwardError("Session changed. Refresh your profile.");
  const state = await readSeason(db, session, "edit");
  if (session !== (await seasonKey(db)))
    throw new AwardError("Session changed. Refresh your profile.");
  const classes = teachingClasses(teacher.classesTaught);
  const history = ((state.teaching ??= {})[teacher.id] ??= []);
  const old = history.at(-1)?.rows || [];
  const raw =
    input === undefined
      ? old.filter((r) =>
          classes.includes(r.className as (typeof classes)[number]),
        )
      : input;
  if (!Array.isArray(raw) || raw.length > 300)
    throw new AwardError("Check your teaching assignments.");
  const seen = new Set<string>();
  const rows: Assignment[] = raw.map((r) => {
    const fixed =
      typeof r?.className === "string"
        ? r.className.match(/Section ([A-Z])/i)?.[1]
        : undefined;
    if (
      !classes.includes(r?.className) ||
      !getSubjectsForClass(r.className).includes(r.subject) ||
      !/^[A-Z]$/.test(String(r.section)) ||
      typeof r.section !== "string" ||
      (fixed && fixed !== r.section)
    )
      throw new AwardError("Check class, section and subject.");
    const row = {
      className: r.className,
      section: r.section,
      subject: r.subject,
    };
    const key = fieldKey(row);
    if (
      seen.has(key) ||
      Object.entries(state.teaching!).some(
        ([id, versions]) =>
          id !== teacher.id &&
          versions.at(-1)?.rows.some((x) => fieldKey(x) === key),
      )
    )
      throw new AwardError(
        r.className +
          " " +
          r.section +
          " • " +
          r.subject +
          " is already assigned. Check the section or arrange a handover.",
      );
    seen.add(key);
    return row;
  });
  if (JSON.stringify(old) === JSON.stringify(rows)) return;
  history.push({ from: new Date().toISOString(), rows });
  await writeSeason(db, session, state);
}
export async function roster(db: DB, session: string, state: Season) {
  const teachers = await db.teacher.findMany({
    where: { isActive: true },
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      teacherCode: true,
      fullName: true,
      classesTaught: true,
      roleSummary: true,
      formTeacherClass: true,
      subjects: true,
      isActive: true,
    },
  });
  const staff = teachers.filter((t) => !excluded(t.teacherCode, t.fullName));
  const scores = new Map<
    string,
    { academic: number | null; punctuality: number }
  >();
  if (session !== "2026-27") {
    const year = Number(session.slice(0, 4));
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" })
      .format(new Date())
      .slice(0, 7);
    const months = Array.from({ length: 12 }, (_, i) =>
      new Date(Date.UTC(year, 2 + i, 1)).toISOString().slice(0, 7),
    ).filter((m) => m <= today);
    const validExamNames = isCceSession(session)
      ? ["F1", "F2", "F3", "F4", "F5", "F6", "SA", "Pre-Board"]
      : ["U1", "U2", "T1", "U3", "T2"];
    const rolls = await db.awardRoll.findMany({
      where: {
        session,
        isPublished: true,
        examName: { in: validExamNames },
      },
    });
    const adjustments = await db.teacherSalaryAdjustment.findMany({
      where: { billingMonth: { in: months } },
      select: {
        id: true,
        teacherId: true,
        billingMonth: true,
        entryDate: true,
        kind: true,
        departureTime: true,
        missedMinutes: true,
        note: true,
      },
    });
    const owners = new Map<string, string | undefined>();
    for (const roll of rolls) {
      const at =
        state.firstPublished?.[roll.id] || roll.publishedAt?.toISOString();
      if (!at) continue;
      for (const subject of JSON.parse(roll.subjectsJson) as string[])
        owners.set(
          roll.id + "|" + subject,
          ownerAt(
            state,
            { className: roll.className, section: roll.section, subject },
            at,
          ),
        );
    }
    for (const month of months) {
      const result = computeTeachersPerformance({
        teachers: staff,
        leaves: [],
        adjustments,
        awardRolls: month === months[0] ? rolls : [],
        billingMonth: month,
        currentSession: session,
        subjectOwner: (id, s) => owners.get(id + "|" + s),
      });
      for (const r of result.teachers) {
        const prev = scores.get(r.teacherId);
        scores.set(r.teacherId, {
          academic: prev?.academic ?? r.academicScore,
          punctuality:
            (prev?.punctuality || 0) + r.punctualityScore / months.length,
        });
      }
    }
  }
  return staff.map((t) => {
    const score = scores.get(t.id);
    const reviews = Object.values(state.reviews?.[t.id] || {}).map(
      (r) => r.values,
    );
    const classes =
      session === "2026-27"
        ? t.classesTaught
        : state.teaching?.[t.id]
            ?.at(-1)
            ?.rows.map((r) => r.className)
            .join(",") || t.classesTaught;
    return {
      id: t.id,
      name: t.fullName,
      wings: teacherWings(t.teacherCode, classes, session),
      ...grade(
        session,
        score?.academic ?? null,
        score?.punctuality ?? null,
        reviews,
      ),
    };
  });
}
export async function tally(db: DB, session: string, state: Season) {
  const groups = await db.teacherAwardVote.groupBy({
    by: ["wing", "teacherId"],
    where: { session, round: state.round },
    _count: true,
  });
  return Object.fromEntries(
    wings.map((w) => [
      w,
      ranking(
        state,
        w,
        new Map(
          groups
            .filter((g) => g.wing === w)
            .map((g) => [g.teacherId, g._count]),
        ),
      ),
    ]),
  ) as Record<Wing, ReturnType<typeof ranking>>;
}
