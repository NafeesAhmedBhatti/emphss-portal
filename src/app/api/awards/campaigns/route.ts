import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import {
  AWARD_TRACKS,
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  parseStringArrayJson,
  tallyVotes,
  type AwardTrack,
} from "@/lib/discipline-awards";

export const dynamic = "force-dynamic";

const ALL_TRACKS: AwardTrack[] = ["SENIOR_11_12", "MAIN_N_10"];

async function autoCloseExpiredCampaigns(sessionYear: string) {
  const now = new Date();
  const openCampaigns = await prisma.studentOfYearCampaign.findMany({
    where: {
      session: sessionYear,
      status: { in: ["ROUND1_OPEN", "ROUND2_OPEN"] },
    },
  });

  for (const camp of openCampaigns) {
    if (camp.status === "ROUND1_OPEN" && camp.round1ClosesAt && camp.round1ClosesAt <= now) {
      const nomineeIds = parseStringArrayJson(camp.round1NomineesJson);
      const [votes, ratings] = await Promise.all([
        prisma.studentOfYearVote.findMany({
          where: { session: sessionYear, track: camp.track, round: 1 },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: sessionYear, studentId: { in: nomineeIds } },
        }),
      ]);
      const pctMap = new Map<string, number>();
      for (const id of nomineeIds) {
        pctMap.set(id, computeDisciplineSummary(ratings.filter((r) => r.studentId === id)).pct);
      }
      const ranked = tallyVotes(nomineeIds, votes, pctMap);
      if (camp.track === "SENIOR_11_12" && ranked.length > 0) {
        const topPts = ranked[0].totalPoints;
        const tiedTop = ranked.filter((r) => r.totalPoints === topPts);
        if (tiedTop.length === 1) {
          await prisma.studentOfYearCampaign.update({
            where: { id: camp.id },
            data: {
              status: "ROUND2_CLOSED",
              winnerStudentId: ranked[0].studentId,
              runnerUpIdsJson: JSON.stringify(ranked.slice(1, 3).map((r) => r.studentId)),
              round2FinalistsJson: JSON.stringify(ranked.slice(0, 3).map((r) => r.studentId)),
            },
          });
        } else {
          await prisma.studentOfYearCampaign.update({
            where: { id: camp.id },
            data: {
              status: "ROUND1_CLOSED",
              round2FinalistsJson: JSON.stringify(tiedTop.map((r) => r.studentId)),
            },
          });
        }
      } else {
        const top3Ids = ranked.slice(0, 3).map((r) => r.studentId);
        await prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND1_CLOSED",
            round2FinalistsJson: JSON.stringify(top3Ids),
          },
        });
      }
    } else if (
      camp.status === "ROUND2_OPEN" &&
      camp.round2ClosesAt &&
      camp.round2ClosesAt <= now
    ) {
      const finalistIds = parseStringArrayJson(camp.round2FinalistsJson);
      const [votes, ratings] = await Promise.all([
        prisma.studentOfYearVote.findMany({
          where: { session: sessionYear, track: camp.track, round: 2 },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: sessionYear, studentId: { in: finalistIds } },
        }),
      ]);
      const pctMap = new Map<string, number>();
      for (const id of finalistIds) {
        pctMap.set(id, computeDisciplineSummary(ratings.filter((r) => r.studentId === id)).pct);
      }
      const ranked = tallyVotes(finalistIds, votes, pctMap);
      const winnerId = ranked[0]?.studentId || null;
      const runnerUps = ranked.slice(1, 3).map((r) => r.studentId);
      await prisma.studentOfYearCampaign.update({
        where: { id: camp.id },
        data: {
          status: "ROUND2_CLOSED",
          winnerStudentId: winnerId,
          runnerUpIdsJson: JSON.stringify(runnerUps),
        },
      });
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const manageMode = searchParams.get("manage") === "1";
  const settings = await getCachedPublicSettings();
  const activeSession = (searchParams.get("session") || settings.currentSession || "2026-27").trim();

  await autoCloseExpiredCampaigns(activeSession);

  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  const isAdmin = staffSession?.role === "admin";
  let teacherInfo: { id: string; fullName: string; roleSummary: string } | null = null;
  if (!isAdmin && staffSession?.role === "teacher") {
    const authz = await getAuthorizedTeacher(staffSession);
    if (authz?.teacher) {
      teacherInfo = {
        id: authz.teacher.id,
        fullName: authz.teacher.fullName,
        roleSummary: authz.teacher.roleSummary || "",
      };
    }
  }
  const isPrincipal = Boolean(teacherInfo && isPrincipalRole(teacherInfo.roleSummary));

  let activeStudent: { id: string; referenceId: string; studentName: string; currentClass: string } | null = null;
  if (!isAdmin && !teacherInfo && stuSession?.studentId) {
    const stu = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, referenceId: true, studentName: true, currentClass: true, status: true },
    });
    if (stu && stu.status === "Active") {
      activeStudent = {
        id: stu.id,
        referenceId: stu.referenceId,
        studentName: stu.studentName,
        currentClass: stu.currentClass,
      };
    }
  }

  if (manageMode && !isAdmin && !isPrincipal) {
    return privateJson({ error: "Access restricted to Admin & Principal." }, { status: 403 });
  }

  const [campaigns, allActiveStudents, allSessionRatings, allSessionVotes] = await Promise.all([
    prisma.studentOfYearCampaign.findMany({ where: { session: activeSession } }),
    prisma.student.findMany({
      where: { status: "Active" },
      orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }],
      select: {
        id: true,
        referenceId: true,
        studentName: true,
        fatherName: true,
        currentClass: true,
        rollNumber: true,
        photoData: true,
      },
    }),
    prisma.studentDisciplineRating.findMany({
      where: { session: activeSession },
    }),
    prisma.studentOfYearVote.findMany({
      where: { session: activeSession },
    }),
  ]);

  const cleanStudents = allActiveStudents.map((s) => ({
    ...s,
    photoData: s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
  }));
  const studentById = new Map(cleanStudents.map((s) => [s.id, s]));

  const ratingsByStudent = new Map<string, typeof allSessionRatings>();
  for (const r of allSessionRatings) {
    const arr = ratingsByStudent.get(r.studentId) || [];
    arr.push(r);
    ratingsByStudent.set(r.studentId, arr);
  }

  const disciplinePctByStudent = new Map<string, number>();
  const summaryByStudent = new Map<string, ReturnType<typeof computeDisciplineSummary>>();
  for (const s of cleanStudents) {
    const summary = computeDisciplineSummary(ratingsByStudent.get(s.id) || []);
    disciplinePctByStudent.set(s.id, summary.pct);
    summaryByStudent.set(s.id, summary);
  }

  const campaignByTrack = new Map(campaigns.map((c) => [c.track as AwardTrack, c]));

  const isAuthenticatedVoter = Boolean(activeStudent || teacherInfo);
  const voterType = teacherInfo ? "TEACHER" : activeStudent ? "STUDENT" : null;
  const voterId = teacherInfo?.id || activeStudent?.id || null;

  const trackPayloads = ALL_TRACKS.map((track) => {
    const meta = AWARD_TRACKS[track];
    const camp = campaignByTrack.get(track);
    const status = camp?.status || "DRAFT";
    const r1Ids = parseStringArrayJson(camp?.round1NomineesJson);
    const r2Ids = parseStringArrayJson(camp?.round2FinalistsJson);
    const runnerUpIds = parseStringArrayJson(camp?.runnerUpIdsJson);

    const buildStudentCard = (id: string) => {
      const stu = studentById.get(id);
      if (!stu) return null;
      const sum = summaryByStudent.get(id);
      return {
        id: stu.id,
        referenceId: stu.referenceId,
        studentName: stu.studentName,
        fatherName: stu.fatherName,
        currentClass: stu.currentClass,
        rollNumber: stu.rollNumber,
        photoData: stu.photoData,
        disciplinePct: sum?.pct ?? 0,
        uniformPct: sum?.uniformPct ?? 0,
        behaviorPct: sum?.behaviorPct ?? 0,
        disciplinePillarPct: sum?.disciplinePct ?? 0,
        regularityPct: sum?.regularityPct ?? 0,
        badge: sum?.badge ?? { label: "Good", tone: "amber" as const },
      };
    };

    // Public guests NEVER see voting rounds or nominees — ONLY officially CROWNED winners!
    if (!manageMode && !isAuthenticatedVoter && !isAdmin) {
      return {
        track,
        title: camp?.title || meta.defaultTitle,
        badgeLabel: meta.badgeLabel,
        status: status === "CROWNED" ? "CROWNED" : "HIDDEN",
        winner: status === "CROWNED" && camp?.winnerStudentId ? buildStudentCard(camp.winnerStudentId) : null,
        runnerUps:
          status === "CROWNED"
            ? runnerUpIds.map(buildStudentCard).filter(Boolean)
            : [],
        announcedAt: status === "CROWNED" ? camp?.announcedAt?.toISOString() || null : null,
      };
    }

    const trackVotes = allSessionVotes.filter((v) => v.track === track);
    const r1Votes = trackVotes.filter((v) => v.round === 1);
    const r2Votes = trackVotes.filter((v) => v.round === 2);

    const myRound1Vote =
      voterType && voterId
        ? r1Votes.find((v) => v.voterType === voterType && v.voterId === voterId)?.nomineeStudentId || null
        : null;
    const myRound2Vote =
      voterType && voterId
        ? r2Votes.find((v) => v.voterType === voterType && v.voterId === voterId)?.nomineeStudentId || null
        : null;

    // For authenticated voters (Hall of Fame Live Voting Arena — NO live vote counts shown!)
    if (!manageMode) {
      const activeRound =
        status === "ROUND1_OPEN" ? 1 : status === "ROUND2_OPEN" ? 2 : null;
      const activeIds = activeRound === 1 ? r1Ids : activeRound === 2 ? r2Ids : [];
      return {
        track,
        title: camp?.title || meta.defaultTitle,
        badgeLabel: meta.badgeLabel,
        status,
        activeRound,
        closesAt:
          activeRound === 1
            ? camp?.round1ClosesAt?.toISOString() || null
            : activeRound === 2
              ? camp?.round2ClosesAt?.toISOString() || null
              : null,
        allowTeacherVotes: camp?.allowTeacherVotes ?? true,
        teacherVoteWeight: camp?.teacherVoteWeight ?? 3,
        canVote: Boolean(
          activeRound &&
            (voterType === "STUDENT" || (voterType === "TEACHER" && (camp?.allowTeacherVotes ?? true)))
        ),
        myVotedNomineeId: activeRound === 1 ? myRound1Vote : activeRound === 2 ? myRound2Vote : null,
        nominees: activeIds.map(buildStudentCard).filter(Boolean),
        winner: status === "CROWNED" && camp?.winnerStudentId ? buildStudentCard(camp.winnerStudentId) : null,
        runnerUps:
          status === "CROWNED"
            ? runnerUpIds.map(buildStudentCard).filter(Boolean)
            : [],
        announcedAt: camp?.announcedAt?.toISOString() || null,
      };
    }

    // For Admin & Principal Management View: Full Live Tallies + Auto-Qualified Class Top 3 Preview
    const classTop3Groups = computeClassTop3ByTrack(cleanStudents, allSessionRatings, track);
    const autoQualifiedIds = classTop3Groups.flatMap((g) => g.top3.map((t) => t.studentId));

    const r1Tally = tallyVotes(r1Ids, r1Votes, disciplinePctByStudent).map((t) => ({
      ...t,
      student: buildStudentCard(t.studentId),
    }));
    const r2Tally = tallyVotes(r2Ids, r2Votes, disciplinePctByStudent).map((t) => ({
      ...t,
      student: buildStudentCard(t.studentId),
    }));

    return {
      track,
      label: meta.label,
      shortLabel: meta.shortLabel,
      description: meta.description,
      badgeLabel: meta.badgeLabel,
      title: camp?.title || meta.defaultTitle,
      status,
      round1ClosesAt: camp?.round1ClosesAt?.toISOString() || null,
      round2ClosesAt: camp?.round2ClosesAt?.toISOString() || null,
      allowTeacherVotes: camp?.allowTeacherVotes ?? true,
      teacherVoteWeight: camp?.teacherVoteWeight ?? 3,
      autoQualifiedCount: autoQualifiedIds.length,
      classesWithRatings: classTop3Groups.filter((g) => g.top3.length > 0).length,
      totalClassesInTrack: classTop3Groups.length,
      round1NomineeCount: r1Ids.length,
      round1TotalVoters: r1Votes.length,
      round1Tally: r1Tally,
      round2Finalists: r2Ids.map(buildStudentCard).filter(Boolean),
      round2TotalVoters: r2Votes.length,
      round2Tally: r2Tally,
      winner: camp?.winnerStudentId ? buildStudentCard(camp.winnerStudentId) : null,
      runnerUps: runnerUpIds.map(buildStudentCard).filter(Boolean),
      announcedAt: camp?.announcedAt?.toISOString() || null,
    };
  });

  return privateJson({
    session: activeSession,
    viewerRole: isAdmin ? "admin" : isPrincipal ? "principal" : teacherInfo ? "teacher" : activeStudent ? "student" : "guest",
    viewerId: voterId,
    viewerName: activeStudent?.studentName || teacherInfo?.fullName || null,
    canManage: isAdmin,
    tracks: trackPayloads,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Only Admin can control voting rounds." }, { status: 403 });
  }

  const settings = await getCachedPublicSettings();
  const activeSession = settings.currentSession || "2026-27";

  try {
    const body = await request.json();
    const track: AwardTrack =
      body.track === "SENIOR_11_12" ? "SENIOR_11_12" : "MAIN_N_10";
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const meta = AWARD_TRACKS[track];

    const durationDays = Math.max(1, Math.min(10, Number(body.durationDays) || 2));
    const allowTeacherVotes = body.allowTeacherVotes !== false;
    const teacherVoteWeight = Number(body.teacherVoteWeight) === 1 ? 1 : 3;
    const customTitle =
      typeof body.title === "string" && body.title.trim().length >= 3
        ? body.title.trim().slice(0, 80)
        : meta.defaultTitle;

    if (action === "open_round1") {
      const [students, ratings] = await Promise.all([
        prisma.student.findMany({
          where: { status: "Active" },
          orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }],
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
            rollNumber: true,
            photoData: true,
          },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: activeSession },
        }),
      ]);

      const classGroups = computeClassTop3ByTrack(students, ratings, track);
      const nomineeIds = classGroups.flatMap((g) => g.top3.map((t) => t.studentId));

      if (nomineeIds.length === 0) {
        return privateJson(
          {
            error: `No rated students found yet in ${meta.label}. Ask Form Teachers to submit Discipline Ratings first.`,
          },
          { status: 400 }
        );
      }

      const closesAt = new Date(Date.now() + durationDays * 24 * 3600 * 1000);

      await prisma.studentOfYearCampaign.upsert({
        where: { session_track: { session: activeSession, track } },
        create: {
          session: activeSession,
          track,
          title: customTitle,
          status: "ROUND1_OPEN",
          round1ClosesAt: closesAt,
          allowTeacherVotes,
          teacherVoteWeight,
          round1NomineesJson: JSON.stringify(nomineeIds),
        },
        update: {
          title: customTitle,
          status: "ROUND1_OPEN",
          round1ClosesAt: closesAt,
          allowTeacherVotes,
          teacherVoteWeight,
          round1NomineesJson: JSON.stringify(nomineeIds),
        },
      });

      // Announce to logged-in students & teachers
      createNotificationAndDispatchPush({
        title: `🏆 ${customTitle} — Round 1 Voting is LIVE!`,
        message: `Vote for the most disciplined & punctual students (${meta.badgeLabel}) in Hall of Fame. Voting closes in ${durationDays} day${durationDays > 1 ? "s" : ""}!`,
        category: "Awards",
        targetType: "ALL",
        targetValue: "",
        senderName: "EMPHSS Administration",
        linkUrl: "/hall-of-fame#voting",
      }).catch(() => {});

      return privateJson({
        success: true,
        status: "ROUND1_OPEN",
        nomineeCount: nomineeIds.length,
        closesAt: closesAt.toISOString(),
      });
    }

    if (action === "close_round1") {
      const camp = await prisma.studentOfYearCampaign.findUnique({
        where: { session_track: { session: activeSession, track } },
      });
      if (!camp) {
        return privateJson({ error: "Campaign not found." }, { status: 404 });
      }
      const nomineeIds = parseStringArrayJson(camp.round1NomineesJson);
      const [votes, ratings] = await Promise.all([
        prisma.studentOfYearVote.findMany({
          where: { session: activeSession, track, round: 1 },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: activeSession, studentId: { in: nomineeIds } },
        }),
      ]);
      const pctMap = new Map<string, number>();
      for (const id of nomineeIds) {
        pctMap.set(id, computeDisciplineSummary(ratings.filter((r) => r.studentId === id)).pct);
      }
      const ranked = tallyVotes(nomineeIds, votes, pctMap);

      // Senior Wing (11th-12th Farewell): Direct #1 Winner in 1 Round, automatic Tie-Breaker Runoff ONLY if top 2+ tie!
      if (track === "SENIOR_11_12" && ranked.length > 0) {
        const topPts = ranked[0].totalPoints;
        const tiedTop = ranked.filter((r) => r.totalPoints === topPts);
        if (tiedTop.length === 1) {
          await prisma.studentOfYearCampaign.update({
            where: { id: camp.id },
            data: {
              status: "ROUND2_CLOSED",
              round1ClosesAt: new Date(),
              winnerStudentId: ranked[0].studentId,
              runnerUpIdsJson: JSON.stringify(ranked.slice(1, 3).map((r) => r.studentId)),
              round2FinalistsJson: JSON.stringify(ranked.slice(0, 3).map((r) => r.studentId)),
            },
          });
          return privateJson({
            success: true,
            status: "ROUND2_CLOSED",
            directWinner: true,
            winnerStudentId: ranked[0].studentId,
          });
        }
        const tiedIds = tiedTop.map((r) => r.studentId);
        await prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND1_CLOSED",
            round1ClosesAt: new Date(),
            round2FinalistsJson: JSON.stringify(tiedIds),
          },
        });
        return privateJson({
          success: true,
          status: "ROUND1_CLOSED",
          tieDetected: true,
          finalistIds: tiedIds,
        });
      }

      const top3Ids = ranked.slice(0, 3).map((r) => r.studentId);

      await prisma.studentOfYearCampaign.update({
        where: { id: camp.id },
        data: {
          status: "ROUND1_CLOSED",
          round1ClosesAt: new Date(),
          round2FinalistsJson: JSON.stringify(top3Ids),
        },
      });

      return privateJson({
        success: true,
        status: "ROUND1_CLOSED",
        finalistIds: top3Ids,
      });
    }

    if (action === "open_round2") {
      const camp = await prisma.studentOfYearCampaign.findUnique({
        where: { session_track: { session: activeSession, track } },
      });
      if (!camp) {
        return privateJson({ error: "Open and complete Round 1 first." }, { status: 400 });
      }
      const finalistIds = parseStringArrayJson(camp.round2FinalistsJson);
      if (finalistIds.length === 0) {
        return privateJson({ error: "No Top 3 Finalists calculated yet." }, { status: 400 });
      }

      const closesAt = new Date(Date.now() + durationDays * 24 * 3600 * 1000);

      await prisma.studentOfYearCampaign.update({
        where: { id: camp.id },
        data: {
          status: "ROUND2_OPEN",
          round2ClosesAt: closesAt,
          allowTeacherVotes,
          teacherVoteWeight,
        },
      });

      createNotificationAndDispatchPush({
        title: `👑 Grand Finale Voting LIVE — ${camp.title}!`,
        message: `Top 3 Finalists are ready! Cast your final vote in Hall of Fame to choose the winner. Closes in ${durationDays} day${durationDays > 1 ? "s" : ""}.`,
        category: "Awards",
        targetType: "ALL",
        targetValue: "",
        senderName: "EMPHSS Administration",
        linkUrl: "/hall-of-fame#voting",
      }).catch(() => {});

      return privateJson({
        success: true,
        status: "ROUND2_OPEN",
        closesAt: closesAt.toISOString(),
      });
    }

    if (action === "close_round2") {
      const camp = await prisma.studentOfYearCampaign.findUnique({
        where: { session_track: { session: activeSession, track } },
      });
      if (!camp) {
        return privateJson({ error: "Campaign not found." }, { status: 404 });
      }
      const finalistIds = parseStringArrayJson(camp.round2FinalistsJson);
      const [votes, ratings] = await Promise.all([
        prisma.studentOfYearVote.findMany({
          where: { session: activeSession, track, round: 2 },
        }),
        prisma.studentDisciplineRating.findMany({
          where: { session: activeSession, studentId: { in: finalistIds } },
        }),
      ]);
      const pctMap = new Map<string, number>();
      for (const id of finalistIds) {
        pctMap.set(id, computeDisciplineSummary(ratings.filter((r) => r.studentId === id)).pct);
      }
      const ranked = tallyVotes(finalistIds, votes, pctMap);
      const winnerId = ranked[0]?.studentId || null;
      const runnerUps = ranked.slice(1, 3).map((r) => r.studentId);

      await prisma.studentOfYearCampaign.update({
        where: { id: camp.id },
        data: {
          status: "ROUND2_CLOSED",
          round2ClosesAt: new Date(),
          winnerStudentId: winnerId,
          runnerUpIdsJson: JSON.stringify(runnerUps),
        },
      });

      return privateJson({
        success: true,
        status: "ROUND2_CLOSED",
        winnerStudentId: winnerId,
      });
    }

    if (action === "crown_winner") {
      const camp = await prisma.studentOfYearCampaign.findUnique({
        where: { session_track: { session: activeSession, track } },
      });
      if (!camp || !camp.winnerStudentId) {
        return privateJson(
          { error: "Close Round 2 first so the #1 Winner is calculated." },
          { status: 400 }
        );
      }

      const winnerStu = await prisma.student.findUnique({
        where: { id: camp.winnerStudentId },
        select: { studentName: true, currentClass: true },
      });

      await prisma.studentOfYearCampaign.update({
        where: { id: camp.id },
        data: {
          status: "CROWNED",
          announcedAt: new Date(),
        },
      });

      if (winnerStu) {
        createNotificationAndDispatchPush({
          title: `👑 ${camp.title} Announced!`,
          message: `Congratulations to ${winnerStu.studentName} (Class ${winnerStu.currentClass}) — crowned ${camp.title} for Session ${activeSession}! View in Hall of Fame.`,
          category: "Awards",
          targetType: "ALL",
          targetValue: "",
          senderName: "EMPHSS Administration",
          linkUrl: "/hall-of-fame",
        }).catch(() => {});
      }

      return privateJson({ success: true, status: "CROWNED" });
    }

    if (action === "reset_track") {
      await prisma.$transaction([
        prisma.studentOfYearVote.deleteMany({
          where: { session: activeSession, track },
        }),
        prisma.studentOfYearCampaign.deleteMany({
          where: { session: activeSession, track },
        }),
      ]);
      return privateJson({ success: true, status: "DRAFT" });
    }

    return privateJson({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Awards campaign action error:", error);
    return privateJson(
      { error: "Unable to update voting campaign." },
      { status: 500 }
    );
  }
}
