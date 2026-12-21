import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { parseStringArrayJson, type AwardTrack } from "@/lib/discipline-awards";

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

  // Identify authenticated voter (Active Student OR Active Teacher — NEVER guests!)
  let voterType: "STUDENT" | "TEACHER" | null = null;
  let voterId: string | null = null;

  if (staffSession?.role === "teacher") {
    const authz = await getAuthorizedTeacher(staffSession);
    if (authz?.teacher) {
      voterType = "TEACHER";
      voterId = authz.teacher.id;
    }
  } else if (stuSession?.studentId) {
    const stu = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, status: true },
    });
    if (stu && stu.status === "Active") {
      voterType = "STUDENT";
      voterId = stu.id;
    }
  }

  if (!voterType || !voterId) {
    return privateJson(
      {
        error:
          "Only logged-in EMPHSS students and faculty members can cast a vote. Please sign in first.",
      },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const track: AwardTrack =
      body.track === "SENIOR_11_12" ? "SENIOR_11_12" : "MAIN_N_10";
    const nomineeStudentId =
      typeof body.nomineeStudentId === "string" ? body.nomineeStudentId.trim() : "";

    if (!nomineeStudentId) {
      return privateJson({ error: "Please choose a student to vote for." }, { status: 400 });
    }

    const camp = await prisma.studentOfYearCampaign.findUnique({
      where: { session_track: { session: activeSession, track } },
    });

    if (!camp || (camp.status !== "ROUND1_OPEN" && camp.status !== "ROUND2_OPEN")) {
      return privateJson(
        { error: "Voting is currently closed for this track." },
        { status: 400 }
      );
    }

    const round = camp.status === "ROUND1_OPEN" ? 1 : 2;
    const closesAt = round === 1 ? camp.round1ClosesAt : camp.round2ClosesAt;
    if (closesAt && closesAt <= new Date()) {
      return privateJson(
        { error: "Voting window has closed." },
        { status: 400 }
      );
    }

    if (voterType === "TEACHER" && !camp.allowTeacherVotes) {
      return privateJson(
        { error: "Teacher voting is disabled for this round." },
        { status: 403 }
      );
    }

    if (voterType === "STUDENT" && voterId === nomineeStudentId) {
      return privateJson(
        { error: "You cannot vote for yourself. Please support another deserving classmate or schoolmate!" },
        { status: 400 }
      );
    }

    const validNominees = parseStringArrayJson(
      round === 1 ? camp.round1NomineesJson : camp.round2FinalistsJson
    );
    if (!validNominees.includes(nomineeStudentId)) {
      return privateJson(
        { error: "Selected student is not in this round's official nominee list." },
        { status: 400 }
      );
    }

    const weight = voterType === "TEACHER" ? camp.teacherVoteWeight || 3 : 1;

    try {
      await prisma.studentOfYearVote.create({
        data: {
          session: activeSession,
          track,
          round,
          voterType,
          voterId,
          nomineeStudentId,
          weight,
        },
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "P2002") {
        return privateJson(
          { error: "You have already cast your vote for this round." },
          { status: 409 }
        );
      }
      throw err;
    }

    return privateJson({
      success: true,
      round,
      track,
      nomineeStudentId,
    });
  } catch (error) {
    console.error("Cast Student of Year vote error:", error);
    return privateJson({ error: "Unable to record your vote right now." }, { status: 500 });
  }
}
