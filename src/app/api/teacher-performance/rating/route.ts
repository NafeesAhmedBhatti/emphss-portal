import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { AwardError, excluded } from "@/lib/teacher-awards";
import { readSeason, seasonKey, writeSeason } from "@/lib/teacher-award-store";
import { summarizePrincipalRating } from "@/lib/teacher-performance";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Please sign in first." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  if (authz.isAdmin || !authz.teacher || !isPrincipalRole(authz.teacher.roleSummary)) {
    return privateJson(
      { error: "Only the Principal can submit teacher evaluation ratings." },
      { status: 403 }
    );
  }

  const principal = authz.teacher;
  const body = (await request.json().catch(() => null)) as {
    teacherId?: unknown;
    values?: unknown;
  } | null;

  const teacherId =
    typeof body?.teacherId === "string" ? body.teacherId.trim() : "";
  const values = body?.values;

  if (!teacherId) {
    return privateJson({ error: "Please select a teacher." }, { status: 400 });
  }

  if (teacherId === principal.id) {
    return privateJson(
      { error: "Principal cannot submit a rating for their own profile." },
      { status: 400 }
    );
  }

  if (
    !Array.isArray(values) ||
    values.length !== 4 ||
    !values.every(
      (n) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5
    )
  ) {
    return privateJson(
      {
        error:
          "Please rate all four criteria (Teaching Quality, Behaviour, Discipline, Responsibility) from 1 to 5.",
      },
      { status: 400 }
    );
  }

  const cleanValues = values as [number, number, number, number];

  try {
    const saved = await prisma.$transaction(
      async (tx) => {
        const target = await tx.teacher.findFirst({
          where: { id: teacherId, isActive: true },
          select: { id: true, teacherCode: true, fullName: true },
        });
        if (!target || excluded(target.teacherCode, target.fullName)) {
          throw new AwardError("Selected staff member is not eligible for rating.");
        }

        const currentSession = await seasonKey(tx);
        const state = await readSeason(tx, currentSession, "edit");
        if (currentSession !== (await seasonKey(tx))) {
          throw new AwardError(
            "Academic session changed. Please refresh and try again."
          );
        }

        const nowIso = new Date().toISOString();
        const reviewsForTeacher = ((state.reviews ??= {})[target.id] ??= {});
        reviewsForTeacher[principal.id] = {
          values: [...cleanValues],
          at: nowIso,
        };

        await writeSeason(tx, currentSession, state);

        const rating = summarizePrincipalRating(
          reviewsForTeacher,
          { [principal.id]: principal.fullName },
          principal.id
        );

        return {
          session: currentSession,
          teacherId: target.id,
          teacherName: target.fullName,
          rating,
        };
      },
      { timeout: 15000 }
    );

    return privateJson({
      ok: true,
      session: saved.session,
      teacherId: saved.teacherId,
      teacherName: saved.teacherName,
      rating: saved.rating,
    });
  } catch (err) {
    if (err instanceof AwardError) {
      return privateJson({ error: err.message }, { status: 409 });
    }
    console.error("Save principal teacher rating failed:", err);
    return privateJson(
      { error: "Could not save rating right now. Please try again." },
      { status: 500 }
    );
  }
}
