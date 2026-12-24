import { evaluateParticipation } from "@/lib/discipline-awards";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { privateJson, verifySameOrigin } from "@/lib/http";
import {
  AwardError,
  ballotError,
  excluded,
  nextRound,
  wings,
  type Wing,
} from "@/lib/teacher-awards";
import {
  seasonKey,
  readSeason,
  roster,
  tally,
  writeSeason,
} from "@/lib/teacher-award-store";

export const dynamic = "force-dynamic";
async function actor() {
  const staff = await getSession();
  const teacher =
    staff?.role === "teacher"
      ? (await getAuthorizedTeacher(staff))?.teacher
      : null;
  const student = !staff ? await getStudentSession() : null;
  const active = student
    ? await prisma.student.findFirst({
        where: {
          id: student.studentId,
          status: "Active",
          referenceId: student.referenceId,
        },
        select: { id: true },
      })
    : null;
  return {
    admin: staff?.role === "admin",
    principal: teacher?.roleSummary.trim().toLowerCase() === "principal",
    teacher: teacher?.id,
    voter: teacher
      ? "teacher:" + teacher.id
      : active
        ? "student:" + active.id
        : "",
  };
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const manage = params.has("manage");
  const session = await seasonKey(prisma);
  const selected = params.get("session") || session;
  const key = manage || params.has("profile") ? session : selected;
  if (!/^\d{4}-\d{2}$/.test(key)) return privateJson({ visible: false });
  const state = await readSeason(prisma, key);
  if (
    !manage &&
    !params.has("profile") &&
    (!state.round || (key !== session && !state.winners))
  )
    return privateJson({ visible: false });
  const a = await actor();
  if (params.has("profile")) {
    const id = params.get("profile")!;
    if (!id || (!a.admin && a.teacher !== id))
      return privateJson({ error: "Private profile." }, { status: 403 });
    return privateJson({
      session,
      rows: state.teaching?.[id]?.at(-1)?.rows || [],
    });
  }
  if (manage && !a.admin && !a.principal)
    return privateJson(
      { error: "Restricted to principals and admin." },
      { status: 403 },
    );
  if (!manage && !a.voter && !a.admin && !state.winners)
    return privateJson({ visible: false });
  const ranked = state.round ? await tally(prisma, key, state) : null;
  if (ranked && state.winners)
    for (const w of wings)
      ranked[w] = ranked[w]
        .filter((r) => r.id === state.winners![w])
        .map((r) => ({ ...r, points: manage ? r.points : 0 }));
  if (ranked) {
    const staff = await prisma.teacher.findMany({
      where: {
        id: { in: wings.flatMap((w) => ranked[w].map((r) => r.id)) },
        photoData: { startsWith: "/api/media/" },
      },
      select: { id: true, photoData: true },
    });
    const photos = new Map(staff.map((t) => [t.id, t.photoData]));
    for (const w of wings)
      for (const t of ranked[w]) t.photo = photos.get(t.id) ?? undefined;
  }
  const mine =
    a.voter && state.round && !state.winners
      ? await prisma.teacherAwardVote.findMany({
          where: { session: key, voter: a.voter, round: state.round },
          select: { wing: true, teacherId: true },
        })
      : [];
  const slate = manage
    ? state.slate || (await roster(prisma, key, state))
    : undefined;
  return privateJson({
    visible: true,
    session: key,
    round: state.round || 0,
    deadline: state.deadline,
    closed: Date.now() >= (state.deadline || 0),
    done: !!state.winners,
    ranked,
    mine,
    canVote:
      !!a.voter &&
      key === session &&
      !state.winners &&
      Date.now() < (state.deadline || 0),
    self: a.teacher,
    admin: a.admin,
    principal: a.principal,
    electorate: manage ? state.electorate : undefined,
    slate: slate?.map((t) => ({
      ...t,
      myReview: a.teacher
        ? state.reviews?.[t.id]?.[a.teacher]?.values
        : undefined,
    })),
  });
}
const day = 86400000;
export async function POST(req: Request) {
  if (!verifySameOrigin(req))
    return privateJson({ error: "Invalid origin." }, { status: 403 });
  const a = await actor();
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (
    !(action === "vote" ? a.voter : action === "rate" ? a.principal : a.admin)
  )
    return privateJson({ error: "Access denied." }, { status: 403 });
  try {
    await prisma.$transaction(
      async (tx) => {
        const session = await seasonKey(tx);
        if (body.session !== session)
          throw new AwardError("Please refresh for the current session.");
        const state = await readSeason(
          tx,
          session,
          action === "vote" ? "vote" : "edit",
        );
        if (session !== (await seasonKey(tx)))
          throw new AwardError("The school session changed. Refresh the page.");
        if (state.winners || body.round !== (state.round || 0))
          throw new AwardError("Round changed or closed. Please refresh.");
        const id = typeof body.id === "string" ? body.id : "";
        const now = Date.now();
        if (action === "vote" || action === "rate") {
          const teacher = await tx.teacher.findFirst({
            where: { id, isActive: true },
            select: { teacherCode: true, fullName: true },
          });
          if (!teacher || excluded(teacher.teacherCode, teacher.fullName))
            throw new AwardError("Teacher unavailable.");
          if (action === "vote") {
            const wing = body.wing as Wing;
            if (!wings.includes(wing) || !state.round)
              throw new AwardError("Invalid ballot.");
            const previous = await tx.teacherAwardVote.findMany({
              where: { session, round: state.round, voter: a.voter },
            });
            const error = ballotError(
              state,
              wing,
              id,
              a.voter,
              previous,
              Date.now(),
            );
            if (error) throw new AwardError(error);
            await tx.teacherAwardVote.create({
              data: {
                session,
                round: state.round,
                wing,
                teacherId: id,
                voter: a.voter,
              },
            });
            return;
          }
          if (state.round || id === a.teacher)
            throw new AwardError("Rating not permitted.");
          const values = body.values;
          if (
            !Array.isArray(values) ||
            values.length !== 4 ||
            !values.every((n) => Number.isInteger(n) && n >= 1 && n <= 5)
          )
            throw new AwardError("Rate all four criteria from 1 to 5.");
          const reviews = ((state.reviews ??= {})[id] ??= {});
          reviews[a.teacher!] = { values, at: new Date().toISOString() };
        } else {
          if (action === "open" && !state.round) {
            state.slate = await roster(tx, session, state);
            if (
              wings.some(
                (w) =>
                  !state.slate!.some((t) => t.eligible && t.wings.includes(w)),
              )
            )
              throw new AwardError("Both wings need eligible candidates.");
            state.electorate =
              (await tx.student.count({ where: { status: "Active" } })) +
              (await tx.teacher.count({ where: { isActive: true } }));
            state.round = 1;
            state.deadline = now + 5 * day;
          } else if (action === "extend" && state.round) {
            state.deadline = Math.max(now, state.deadline || 0) + day;
          } else if (
            (action === "final" && state.round === 1) ||
            (action === "publish" && state.round === 2)
          ) {
            const ranked = await tally(tx, session, state);
            for (const wing of wings) {
              const participation = evaluateParticipation({
                eligibleVoters: state.electorate || 0,
                actualUniqueVoters: ranked[wing].reduce((sum, r) => sum + r.points, 0),
                minParticipationPct: 25, minTotalVotes: 15,
              });
              if (!participation.meetsParticipation)
                throw new AwardError(wing + " Wing. " + participation.reason);
            }
            const junior = nextRound(
              ranked.Junior,
              state.round === 2,
              "Junior",
            );
            const senior = nextRound(
              ranked.Senior,
              state.round === 2,
              "Senior",
            );
            if (state.round === 1) {
              state.finalists = { Junior: junior, Senior: senior };
              state.round = 2;
              state.deadline = now + 3 * day;
            } else {
              state.winners = { Junior: junior[0], Senior: senior[0] };
              state.deadline = now;
            }
          } else throw new AwardError("Invalid award action.");
          (state.history ??= []).push({ action, at: new Date().toISOString() });
        }
        await writeSeason(tx, session, state);
      },
      { timeout: 15000 },
    );
    return privateJson({ ok: true });
  } catch (e) {
    if (e instanceof AwardError)
      return privateJson({ error: e.message }, { status: 409 });
    if ((e as { code?: string }).code === "P2002")
      return privateJson(
        {
          error:
            "Already voted for this teacher or wing. Refresh to see your votes.",
        },
        { status: 409 },
      );
    console.error(
      "Teacher awards operation failed",
      (e as { code?: string }).code,
    );
    return privateJson(
      { error: "Could not save. Refresh and verify before retrying." },
      { status: 500 },
    );
  }
}
