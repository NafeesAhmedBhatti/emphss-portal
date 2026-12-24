import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import {
  SCORING_WEIGHTS,
  canStudentVoteInTrack,
  isValidAwardTrack,
  parseStringArrayJson,
  type AwardTrack,
} from "@/lib/discipline-awards";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const [staffSession, stuSession, settings] = await Promise.all([
    getSession(),
    getStudentSession(),
    getCachedPublicSettings(),
  ]);

  const activeSession = settings.currentSession || "2026-27";

  // Identify authenticated voter (Active Student OR Active Teacher — NEVER guests or Admin!)
  let voterType: "STUDENT" | "TEACHER" | null = null;
  let voterId: string | null = null;
  let voterClass: string | null = null;

  if (staffSession?.role === "teacher") {
    const authz = await getAuthorizedTeacher(staffSession);
    if (authz?.teacher) {
      voterType = "TEACHER";
      voterId = authz.teacher.id;
    }
  } else if (stuSession?.studentId) {
    const stu = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, status: true, currentClass: true },
    });
    if (stu && stu.status === "Active") {
      voterType = "STUDENT";
      voterId = stu.id;
      voterClass = stu.currentClass;
    }
  }

  if (!voterType || !voterId) {
    return privateJson(
      {
        error:
          "Only logged-in active EMPHSS students and faculty members can cast a vote. Please sign in first.",
      },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    if (!isValidAwardTrack(body.track)) {
      return privateJson(
        { error: "Invalid voting wing selected." },
        { status: 400 }
      );
    }
    const track: AwardTrack = body.track;

    if (
      voterType === "STUDENT" &&
      voterClass &&
      !canStudentVoteInTrack(voterClass, track)
    ) {
      return privateJson(
        {
          error:
            "Junior Wing (Nursery – Class 3rd) voting is strictly open only to Nursery–3rd students and teachers.",
        },
        { status: 403 }
      );
    }
    const nomineeStudentId =
      typeof body.nomineeStudentId === "string"
        ? body.nomineeStudentId.trim()
        : "";

    if (!nomineeStudentId) {
      return privateJson(
        { error: "Please choose a student to vote for." },
        { status: 400 }
      );
    }

    // Transaction-safe concurrent vote validation & insertion
    const txResult = await prisma.$transaction(async (tx) => {
      const camp = await tx.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });

      if (
        !camp ||
        (camp.status !== "ROUND1_OPEN" && camp.status !== "ROUND2_OPEN")
      ) {
        return {
          ok: false as const,
          status: 400,
          error: "Voting is currently closed for this wing.",
        };
      }

      const round = camp.status === "ROUND1_OPEN" ? 1 : 2;
      if ((body.round !== undefined && body.round !== round) ||
          (body.session !== undefined && body.session !== activeSession)) {
        return { ok: false as const, status: 409, error: "The round changed. Refresh before voting." };
      }
      const closesAt = round === 1 ? camp.round1ClosesAt : camp.round2ClosesAt;
      if (closesAt && closesAt <= new Date()) {
        return {
          ok: false as const,
          status: 400,
          error: "Voting window has expired.",
        };
      }

      if (voterType === "TEACHER" && !camp.allowTeacherVotes) {
        return {
          ok: false as const,
          status: 403,
          error: "Teacher voting is disabled for this round.",
        };
      }

      if (voterType === "STUDENT" && voterId === nomineeStudentId) {
        return {
          ok: false as const,
          status: 400,
          error:
            "You cannot vote for yourself. Please support another deserving classmate or schoolmate!",
        };
      }

      const validNominees = parseStringArrayJson(
        round === 1 ? camp.round1NomineesJson : camp.round2FinalistsJson
      );
      if (!validNominees.includes(nomineeStudentId)) {
        return {
          ok: false as const,
          status: 400,
          error:
            "Selected student is not in this round's frozen official nominee list.",
        };
      }

      await tx.studentOfYearVote.create({
        data: {
          campaignId: camp.id,
          session: activeSession,
          track,
          round,
          voterType: voterType!,
          voterId: voterId!,
          nomineeStudentId,
          weight: voterType === "TEACHER" ? SCORING_WEIGHTS.teacherPoints : SCORING_WEIGHTS.studentPoints,
        },
      });

      return {
        ok: true as const,
        round,
        track,
        nomineeStudentId,
      };
    });

    if (!txResult.ok) {
      return privateJson(
        { error: txResult.error },
        { status: txResult.status }
      );
    }

    return privateJson({
      success: true,
      round: txResult.round,
      track: txResult.track,
      nomineeStudentId: txResult.nomineeStudentId,
    });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return privateJson(
        { error: "You have already cast your vote for this round." },
        { status: 409 }
      );
    }
    console.error("Cast Student of Year vote error:", errorMessage(err));
    return privateJson(
      { error: "Unable to record your vote right now." },
      { status: 500 }
    );
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
