import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { buildStudentAttendancePctMap } from "@/lib/attendance";
import {
  ALL_AWARD_TRACKS,
  awardMonths,
  AWARD_TRACKS,
  SCORING_WEIGHTS,
  canStudentVoteInTrack,
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  computeRound1TieSlotsNeeded,
  evaluateParticipation,
  isClassInTrack,
  isJuniorClass,
  isValidAwardTrack,
  MAX_NOMINEES_PER_CLASS,
  parseFrozenSnapshotJson,
  parseStringArrayJson,
  resolveRound1CutoffTie,
  scoreAndRankRound,
  type AwardTrack,
  type FrozenCampaignSnapshot,
  type FrozenNomineeSnapshot,
} from "@/lib/discipline-awards";

export const dynamic = "force-dynamic";

function buildMetricsFromSnapshot(
  snapshot: FrozenCampaignSnapshot | null,
  fallbackDiscipline: Map<string, number>
): Map<string, { disciplinePct: number; academicPct: number | null }> {
  const map = new Map<
    string,
    { disciplinePct: number; academicPct: number | null }
  >();
  if (snapshot) {
    for (const [id, nom] of Object.entries(snapshot.nominees)) {
      map.set(id, {
        disciplinePct: nom.disciplinePct,
        academicPct: null,
      });
    }
  }
  for (const [id, disc] of fallbackDiscipline.entries()) {
    if (!map.has(id)) {
      map.set(id, {
        disciplinePct: disc,
        academicPct: null,
      });
    }
  }
  return map;
}

/**
 * Enforces server-side deadlines cleanly:
 * - NEVER auto-selects finalists or winners with 0 or insufficient participation!
 * - Transitions expired under-participated rounds to ROUND1_INSUFFICIENT / ROUND2_INSUFFICIENT
 *   so Admin can extend voting without losing recorded votes.
 */
async function handleExpiredCampaignDeadlines(sessionYear: string) {
  const now = new Date();
  const openCampaigns = await prisma.studentOfYearCampaign.findMany({
    where: {
      session: sessionYear,
      isArchived: false,
      status: { in: ["ROUND1_OPEN", "ROUND2_OPEN"] },
    },
  });

  if (openCampaigns.length === 0) return;

  for (const camp of openCampaigns) {
    const isR1 = camp.status === "ROUND1_OPEN";
    const closesAt = isR1 ? camp.round1ClosesAt : camp.round2ClosesAt;
    if (!closesAt || closesAt > now) continue;

    const round = isR1 ? 1 : 2;
    const nomineeIds = parseStringArrayJson(
      isR1 ? camp.round1NomineesJson : camp.round2FinalistsJson
    );
    const snapshot = parseFrozenSnapshotJson(camp.frozenSnapshotJson);
    const votes = await prisma.studentOfYearVote.findMany({
      where: { campaignId: camp.id, round },
      select: { nomineeStudentId: true, voterType: true },
    });

    const eligibleVoters = Math.max(
      1,
      camp.frozenEligibleVoters || snapshot?.eligibleVotersCount || 1
    );
    const participation = evaluateParticipation({
      eligibleVoters,
      actualUniqueVoters: votes.length,
      minParticipationPct: camp.minParticipationPct,
      minTotalVotes: camp.minTotalVotes,
    });

    if (!participation.meetsParticipation) {
      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: isR1 ? "ROUND1_INSUFFICIENT" : "ROUND2_INSUFFICIENT",
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: sessionYear,
            track: camp.track,
            action: isR1 ? "DEADLINE_R1_INSUFFICIENT" : "DEADLINE_R2_INSUFFICIENT",
            actorName: "System Scheduler",
            actorRole: "system",
            reason: participation.reason,
            detailsJson: JSON.stringify(participation),
          },
        }),
      ]);
      continue;
    }

    const metricsMap = buildMetricsFromSnapshot(snapshot, new Map());
    const evalRes = scoreAndRankRound(nomineeIds, votes, metricsMap);

    if (isR1) {
      const top3Ids = evalRes.ranked.slice(0, 3).map((r) => r.studentId);
      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND1_CLOSED",
            round1ResultJson: JSON.stringify(evalRes.ranked),
            round2FinalistsJson: JSON.stringify(top3Ids),
            unresolvedTie: evalRes.unresolvedTieAtCutoff3,
            tiedStudentIdsJson: JSON.stringify(evalRes.tiedCutoffIds),
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: sessionYear,
            track: camp.track,
            action: "AUTO_CLOSE_ROUND1",
            actorName: "System Scheduler",
            actorRole: "system",
            reason: evalRes.unresolvedTieAtCutoff3
              ? "Round 1 deadline ended with an unresolved tie at Top-3 cutoff — Admin review required."
              : "Round 1 deadline ended with valid participation — Top 3 Finalists calculated.",
            detailsJson: JSON.stringify({
              participation,
              top3Ids,
              unresolvedTie: evalRes.unresolvedTieAtCutoff3,
            }),
          },
        }),
      ]);
    } else {
      const winnerId = evalRes.unresolvedTieAtTop
        ? null
        : evalRes.ranked[0]?.studentId || null;
      const runnerUps = evalRes.unresolvedTieAtTop
        ? []
        : evalRes.ranked.slice(1, 3).map((r) => r.studentId);

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND2_CLOSED",
            round2ResultJson: JSON.stringify(evalRes.ranked),
            winnerStudentId: winnerId,
            runnerUpIdsJson: JSON.stringify(runnerUps),
            unresolvedTie: evalRes.unresolvedTieAtTop,
            tiedStudentIdsJson: JSON.stringify(evalRes.tiedTopIds),
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: sessionYear,
            track: camp.track,
            action: "AUTO_CLOSE_ROUND2",
            actorName: "System Scheduler",
            actorRole: "system",
            reason: evalRes.unresolvedTieAtTop
              ? "Round 2 deadline ended with an exact unresolved tie for #1 — Admin documented review required."
              : "Round 2 deadline ended with valid participation — #1 Winner calculated (awaiting manual publish).",
            detailsJson: JSON.stringify({
              participation,
              winnerId,
              runnerUps,
              unresolvedTie: evalRes.unresolvedTieAtTop,
            }),
          },
        }),
      ]);
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const host = (request.headers.get("host") || "").toLowerCase();
  const isLocalDemo =
    process.env.NODE_ENV !== "production" &&
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")) &&
    searchParams.get("demo") === "1";

  if (isLocalDemo) {
    const demoSession = (searchParams.get("session") || "2026-27").trim();
    return new Response(
      JSON.stringify({
        session: demoSession,
        viewerRole: "guest",
        viewerId: null,
        tracks: [
          {
            track: "JUNIOR_N_3",
            title: AWARD_TRACKS.JUNIOR_N_3.defaultTitle,
            badgeLabel: AWARD_TRACKS.JUNIOR_N_3.badgeLabel,
            status: "CROWNED",
            winner: {
              id: "demo-soty-j",
              studentName: "SUMAIYA FAROOQ",
              currentClass: "2nd (Section A)",
              photoData: null,
            },
            runnerUps: [
              { id: "demo-soty-jr1", studentName: "SAYAM UL HAQ", currentClass: "3rd (Section A)", photoData: null },
              { id: "demo-soty-jr2", studentName: "AARIB AL HASAN", currentClass: "1st", photoData: null },
            ],
            announcedAt: new Date().toISOString(),
          },
          {
            track: "MIDDLE_4_10",
            title: AWARD_TRACKS.MIDDLE_4_10.defaultTitle,
            badgeLabel: AWARD_TRACKS.MIDDLE_4_10.badgeLabel,
            status: "CROWNED",
            winner: {
              id: "demo-soty-m",
              studentName: "AYAAN TARIQ",
              currentClass: "9th",
              photoData: null,
            },
            runnerUps: [
              { id: "demo-soty-mr1", studentName: "MARIYAM FATIMA", currentClass: "8th", photoData: null },
              { id: "demo-soty-mr2", studentName: "ZAINAB BASHARAT", currentClass: "5th", photoData: null },
            ],
            announcedAt: new Date().toISOString(),
          },
          {
            track: "SENIOR_11_12",
            title: AWARD_TRACKS.SENIOR_11_12.defaultTitle,
            badgeLabel: AWARD_TRACKS.SENIOR_11_12.badgeLabel,
            status: "CROWNED",
            winner: {
              id: "demo-soty-s",
              studentName: "ZAINAB KOUSER",
              currentClass: "12th (Medical)",
              photoData: null,
            },
            runnerUps: [
              { id: "demo-soty-sr1", studentName: "AFAQ AHMED", currentClass: "12th (Non-Medical)", photoData: null },
              { id: "demo-soty-sr2", studentName: "HAYA FATIMA", currentClass: "11th (Medical)", photoData: null },
            ],
            announcedAt: new Date().toISOString(),
          },
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }
    );
  }

  const manageMode = searchParams.get("manage") === "1";
  const settings = await getCachedPublicSettings();
  const activeSession = (
    searchParams.get("session") ||
    settings.currentSession ||
    "2026-27"
  ).trim();

  await handleExpiredCampaignDeadlines(activeSession);

  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  const isAdmin = staffSession?.role === "admin";
  let teacherInfo: { id: string; fullName: string; roleSummary: string } | null =
    null;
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
  const isPrincipal = Boolean(
    teacherInfo && isPrincipalRole(teacherInfo.roleSummary)
  );

  let activeStudent: {
    id: string;
    studentName: string;
    currentClass: string;
  } | null = null;
  if (!isAdmin && !teacherInfo && stuSession?.studentId) {
    const stu = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
      select: { id: true, studentName: true, currentClass: true, status: true },
    });
    if (stu && stu.status === "Active") {
      activeStudent = {
        id: stu.id,
        studentName: stu.studentName,
        currentClass: stu.currentClass,
      };
    }
  }

  if (manageMode && !isAdmin && !isPrincipal) {
    return privateJson(
      { error: "Access restricted to Admin & Principal." },
      { status: 403 }
    );
  }

  const [
    allCampaigns,
    allActiveStudents,
    activeTeachersCount,
    allSessionRatings,
    allSessionVotes,
    monthLocks,
    exceptions,
    auditLogs,
    sessionAttendance,
    sessionHolidays,
    classShortlists,
  ] = await Promise.all([
    prisma.studentOfYearCampaign.findMany({
      where: { session: activeSession },
      orderBy: [{ isArchived: "asc" }, { archiveSequence: "desc" }],
    }),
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
        createdAt: true,
      },
    }),
    prisma.teacher.count({ where: { isActive: true } }),
    prisma.studentDisciplineRating.findMany({
      where: {
        session: activeSession,
        ...(awardMonths(activeSession)
          ? { monthKey: { in: awardMonths(activeSession) } }
          : {}),
      },
    }),
    prisma.studentOfYearVote.findMany({
      where: { session: activeSession },
      select: {
        campaignId: true,
        track: true,
        round: true,
        voterType: true,
        voterId: true,
        nomineeStudentId: true,
      },
    }),
    manageMode
      ? prisma.disciplineMonthLock.findMany({ where: { session: activeSession } })
      : Promise.resolve([]),
    manageMode
      ? prisma.disciplineEligibilityException.findMany({ where: { session: activeSession } })
      : Promise.resolve([]),
    manageMode
      ? prisma.awardCampaignAuditLog.findMany({
          where: { session: activeSession },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
    manageMode
      ? prisma.studentAttendance.findMany({
          where: { session: activeSession },
          select: { studentId: true, date: true, status: true },
        })
      : Promise.resolve([]),
    manageMode
      ? prisma.schoolHoliday.findMany({
          where: { session: activeSession },
          select: { date: true },
        })
      : Promise.resolve([]),
    manageMode
      ? prisma.disciplineClassShortlist.findMany({
          where: { session: activeSession },
        })
      : Promise.resolve([]),
  ]);

  const cleanStudents = allActiveStudents.map((s) => ({
    ...s,
    photoData:
      s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
    admittedAt: s.createdAt,
  }));
  const studentById = new Map(cleanStudents.map((s) => [s.id, s]));

  const ratingsByStudent = new Map<string, typeof allSessionRatings>();
  for (const r of allSessionRatings) {
    const arr = ratingsByStudent.get(r.studentId) || [];
    arr.push(r);
    ratingsByStudent.set(r.studentId, arr);
  }

  const disciplinePctByStudent = new Map<string, number>();
  const summaryByStudent = new Map<
    string,
    ReturnType<typeof computeDisciplineSummary>
  >();
  for (const s of cleanStudents) {
    const summary = computeDisciplineSummary(ratingsByStudent.get(s.id) || []);
    disciplinePctByStudent.set(s.id, summary.precisePct);
    summaryByStudent.set(s.id, summary);
  }

  const officialMonthsByClass = new Map<string, string[]>();
  for (const ml of monthLocks) {
    if (ml.isOfficialMonth && ml.isLocked) {
      const arr = officialMonthsByClass.get(ml.className) || [];
      arr.push(ml.monthKey);
      officialMonthsByClass.set(ml.className, arr);
    }
  }
  const excusedMonthsByStudent = new Map<string, number>(
    exceptions.map((e) => [e.studentId, e.excusedMonths])
  );
  const attendancePctByStudent = buildStudentAttendancePctMap(
    cleanStudents,
    sessionAttendance,
    sessionHolidays
  );
  const classShortlistByClass = new Map<string, string[]>(
    classShortlists.map((cs) => [
      cs.className,
      parseStringArrayJson(cs.selectedStudentIdsJson),
    ])
  );
  const classShortlistMetaRowByClass = new Map(
    classShortlists.map((cs) => [cs.className, cs])
  );

  const activeCampaignByTrack = new Map<
    AwardTrack,
    (typeof allCampaigns)[number]
  >();
  const archivedByTrack = new Map<AwardTrack, typeof allCampaigns>();
  for (const c of allCampaigns) {
    if (!isValidAwardTrack(c.track)) continue;
    if (!c.isArchived && !activeCampaignByTrack.has(c.track)) {
      activeCampaignByTrack.set(c.track, c);
    } else if (c.isArchived) {
      const arr = archivedByTrack.get(c.track) || [];
      arr.push(c);
      archivedByTrack.set(c.track, arr);
    }
  }

  const isAuthenticatedVoter = Boolean(activeStudent || teacherInfo);
  const voterType = teacherInfo ? "TEACHER" : activeStudent ? "STUDENT" : null;
  const voterId = teacherInfo?.id || activeStudent?.id || null;

  const trackPayloads = ALL_AWARD_TRACKS.map((track) => {
    const meta = AWARD_TRACKS[track];
    const camp = activeCampaignByTrack.get(track);
    const status = camp?.status || "DRAFT";
    const snapshot = parseFrozenSnapshotJson(camp?.frozenSnapshotJson);
    const r1Ids = parseStringArrayJson(camp?.round1NomineesJson);
    const r2Ids = parseStringArrayJson(camp?.round2FinalistsJson);
    const runnerUpIds = parseStringArrayJson(camp?.runnerUpIdsJson);
    const tiedStudentIds = parseStringArrayJson(camp?.tiedStudentIdsJson);

    // STRICT PRIVACY: Public Guest Card (ZERO referenceId, ZERO fatherName, ZERO rollNumber, ZERO private discipline scores!)
    const buildPublicWinnerCard = (id: string) => {
      const snap = snapshot?.nominees[id];
      const stu = studentById.get(id);
      if (!snap && !stu) return null;
      return {
        id,
        studentName: snap?.studentName || stu!.studentName,
        currentClass: snap?.currentClass || stu!.currentClass,
        photoData: snap?.photoData ?? stu?.photoData ?? null,
      };
    };

    // STRICT PRIVACY: Authenticated Voter Card (ONLY name, class, photo, non-numeric conduct badge — NO referenceId, NO fatherName, NO rollNumber, NO raw discipline %, NO vote counts!)
    const buildVoterNomineeCard = (id: string) => {
      const snap = snapshot?.nominees[id];
      const stu = studentById.get(id);
      if (!snap && !stu) return null;
      const sum = summaryByStudent.get(id);
      return {
        id,
        studentName: snap?.studentName || stu!.studentName,
        currentClass: snap?.currentClass || stu!.currentClass,
        photoData: snap?.photoData ?? stu?.photoData ?? null,
        badge: snap?.badge ?? sum?.badge ?? { label: "Good", tone: "amber" as const },
      };
    };

    // Authorized Admin & Principal Card (includes full frozen metrics for transparent audit)
    const buildAdminCard = (id: string) => {
      const snap = snapshot?.nominees[id];
      const stu = studentById.get(id);
      if (!snap && !stu) return null;
      const sum = summaryByStudent.get(id);
      return {
        id,
        referenceId: stu?.referenceId || "",
        studentName: snap?.studentName || stu!.studentName,
        currentClass: snap?.currentClass || stu!.currentClass,
        rollNumber: stu?.rollNumber ?? 0,
        photoData: snap?.photoData ?? stu?.photoData ?? null,
        disciplinePct: Number(
          (snap?.disciplinePct ?? sum?.precisePct ?? 0).toFixed(2)
        ),
        academicPct: null,
        badge: snap?.badge ?? sum?.badge ?? { label: "Good", tone: "amber" as const },
      };
    };

    // 1. PUBLIC GUEST VIEW — ONLY officially CROWNED winners with approved minimal public info!
    if (!manageMode && !isAuthenticatedVoter && !isAdmin) {
      const canShowWinner = status === "CROWNED" && Boolean(camp?.winnerStudentId);
      return {
        track,
        title: camp?.title || meta.defaultTitle,
        badgeLabel: meta.badgeLabel,
        status: canShowWinner ? "CROWNED" : "HIDDEN",
        winner: canShowWinner ? buildPublicWinnerCard(camp!.winnerStudentId!) : null,
        runnerUps: canShowWinner
          ? runnerUpIds.map(buildPublicWinnerCard).filter(Boolean)
          : [],
        announcedAt: canShowWinner ? camp?.announcedAt?.toISOString() || null : null,
      };
    }

    const campVotes = camp
      ? allSessionVotes.filter((v) => v.campaignId === camp.id)
      : [];
    const r1Votes = campVotes.filter((v) => v.round === 1);
    const r2Votes = campVotes.filter((v) => v.round === 2);

    const myRound1Vote =
      voterType && voterId
        ? r1Votes.find(
            (v) => v.voterType === voterType && v.voterId === voterId
          )?.nomineeStudentId || null
        : null;
    const myRound2Vote =
      voterType && voterId
        ? r2Votes.find(
            (v) => v.voterType === voterType && v.voterId === voterId
          )?.nomineeStudentId || null
        : null;

    // 2. AUTHENTICATED VOTER VIEW (Hall of Fame Live Voting Arena — ZERO live vote counts, ZERO private PII!)
    if (!manageMode) {
      // STRICT JUNIOR WING ISOLATION: While Junior Wing voting is open (not yet CROWNED),
      // Class 4th–12th students must NOT see or vote in Junior Wing!
      // Once CROWNED, the official winner is publicly visible to everyone.
      if (
        voterType === "STUDENT" &&
        activeStudent &&
        !canStudentVoteInTrack(activeStudent.currentClass, track) &&
        status !== "CROWNED"
      ) {
        return {
          track,
          title: camp?.title || meta.defaultTitle,
          badgeLabel: meta.badgeLabel,
          status: "HIDDEN",
          activeRound: null,
          closesAt: null,
          allowTeacherVotes: camp?.allowTeacherVotes ?? true,
          canVote: false,
          myVotedNomineeId: null,
          nominees: [],
          winner: null,
          runnerUps: [],
          announcedAt: null,
        };
      }

      const activeRound =
        activeSession !== settings.currentSession ? null : status === "ROUND1_OPEN" ? 1 : status === "ROUND2_OPEN" ? 2 : null;
      const activeIds =
        activeRound === 1 ? r1Ids : activeRound === 2 ? r2Ids : [];
      const studentEligibleForTrack =
        voterType === "STUDENT" && activeStudent
          ? canStudentVoteInTrack(activeStudent.currentClass, track)
          : false;
      return {
        track,
        title: camp?.title || meta.defaultTitle,
        badgeLabel: meta.badgeLabel,
        status:
          status === "ROUND1_INSUFFICIENT" || status === "ROUND2_INSUFFICIENT"
            ? "PAUSED"
            : status,
        activeRound,
        closesAt:
          activeRound === 1
            ? camp?.round1ClosesAt?.toISOString() || null
            : activeRound === 2
              ? camp?.round2ClosesAt?.toISOString() || null
              : null,
        allowTeacherVotes: camp?.allowTeacherVotes ?? true,
        canVote: Boolean(
          activeRound &&
            (studentEligibleForTrack ||
              (voterType === "TEACHER" && (camp?.allowTeacherVotes ?? true)))
        ),
        myVotedNomineeId:
          activeRound === 1
            ? myRound1Vote
            : activeRound === 2
              ? myRound2Vote
              : null,
        nominees: activeIds.map(buildVoterNomineeCard).filter(Boolean),
        winner:
          status === "CROWNED" && camp?.winnerStudentId
            ? buildPublicWinnerCard(camp.winnerStudentId)
            : null,
        runnerUps:
          status === "CROWNED"
            ? runnerUpIds.map(buildPublicWinnerCard).filter(Boolean)
            : [],
        announcedAt: camp?.announcedAt?.toISOString() || null,
      };
    }

    // 3. ADMIN & PRINCIPAL MANAGEMENT VIEW (Full Normalized Breakdown, Participation, Completion, Archives)
    const classTop3Groups = computeClassTop3ByTrack(
      cleanStudents,
      allSessionRatings,
      track,
      {
        session: activeSession,
        officialMonthsByClass:
          officialMonthsByClass.size > 0 ? officialMonthsByClass : undefined,
        excusedMonthsByStudent,
        attendancePctByStudent:
          attendancePctByStudent.size > 0 ? attendancePctByStudent : undefined,
        classShortlistByClass:
          classShortlistByClass.size > 0 ? classShortlistByClass : undefined,
      }
    );
    const autoQualifiedNominees = classTop3Groups.flatMap((g) =>
      g.top3.map((t) => ({
        studentId: t.studentId,
        studentName: t.studentName,
        currentClass: t.currentClass,
        disciplinePct: Number(t.preciseDisciplinePct.toFixed(2)),
        academicPct:
          t.academicPct !== null ? Number(t.academicPct.toFixed(2)) : null,
        monthsRated: t.monthsRated,
        requiredMonths: t.requiredMonths,
      }))
    );

    const eligibleStudentsForTrack = cleanStudents.filter((s) =>
      canStudentVoteInTrack(s.currentClass, track)
    ).length;
    const currentEligibleVoters =
      eligibleStudentsForTrack +
      ((camp?.allowTeacherVotes ?? true) ? activeTeachersCount : 0);
    const frozenEligibleVoters =
      camp?.frozenEligibleVoters ||
      snapshot?.eligibleVotersCount ||
      currentEligibleVoters;

    const minParticipationPct = camp?.minParticipationPct ?? 25;
    const minTotalVotes = camp?.minTotalVotes ?? 15;

    const r1Participation = evaluateParticipation({
      eligibleVoters: frozenEligibleVoters,
      actualUniqueVoters: r1Votes.length,
      minParticipationPct,
      minTotalVotes,
    });
    const r2Participation = evaluateParticipation({
      eligibleVoters: frozenEligibleVoters,
      actualUniqueVoters: r2Votes.length,
      minParticipationPct,
      minTotalVotes,
    });

    const metricsMap = buildMetricsFromSnapshot(snapshot, disciplinePctByStudent);

    const r1Eval = scoreAndRankRound(r1Ids, r1Votes, metricsMap);
    const r2Eval = scoreAndRankRound(r2Ids, r2Votes, metricsMap);

    const archivedCampaigns = (archivedByTrack.get(track) || []).map((ac) => {
      const aSnap = parseFrozenSnapshotJson(ac.frozenSnapshotJson);
      const aWinner = ac.winnerStudentId
        ? aSnap?.nominees[ac.winnerStudentId] ||
          studentById.get(ac.winnerStudentId)
        : null;
      return {
        id: ac.id,
        archiveSequence: ac.archiveSequence,
        title: ac.title,
        status: ac.status,
        archivedAt: ac.archivedAt?.toISOString() || null,
        archivedBy: ac.archivedBy || "",
        archiveReason: ac.archiveReason || "",
        winnerName: aWinner?.studentName || null,
        winnerClass: aWinner?.currentClass || null,
        announcedAt: ac.announcedAt?.toISOString() || null,
      };
    });

    const trackAuditLogs = auditLogs
      .filter((l) => l.track === track)
      .slice(0, 12)
      .map((l) => ({
        id: l.id,
        action: l.action,
        actorName: l.actorName,
        actorRole: l.actorRole,
        reason: l.reason,
        createdAt: l.createdAt.toISOString(),
      }));

    const classReadiness = classTop3Groups.map((g) => {
      const lockedMonths = officialMonthsByClass.get(g.className) || [];
      const meta = g.tieShortlistMeta || null;
      const savedRow = classShortlistMetaRowByClass.get(g.className);
      const mapStu = (id: string) => {
        const s = studentById.get(id);
        const sum = summaryByStudent.get(id);
        return {
          studentId: id,
          studentName: s?.studentName || "Student",
          fatherName: s?.fatherName || "",
          rollNumber: s?.rollNumber ?? 0,
          disciplinePct: Number((sum?.precisePct ?? 0).toFixed(1)),
        };
      };
      return {
        className: g.className,
        totalStudents: g.totalStudents,
        ratedStudents: g.ratedStudents,
        pendingStudents: g.pendingStudents,
        nomineeCount: g.top3.length,
        excludedRedFlagCount: g.excludedRedFlagCount ?? 0,
        excludedBelowFloorCount: g.excludedBelowFloorCount ?? 0,
        needsTieShortlist: Boolean(g.needsTieShortlist),
        tieShortlist: meta
          ? {
              lockedIn: meta.lockedInIds.map(mapStu),
              tiedCandidates: meta.tiedCutoffIds.map(mapStu),
              slotsNeeded: meta.slotsNeeded,
              shortlistApplied: meta.shortlistApplied,
              savedShortlistIds: meta.savedShortlistIds,
              tiedScorePct: meta.tiedScorePct,
              savedReason: savedRow?.reason || "",
            }
          : null,
        isLocked: lockedMonths.length > 0,
        lockedMonths,
      };
    });

    const tieSlotsNeeded =
      status === "ROUND1_CLOSED" && Boolean(camp?.unresolvedTie)
        ? computeRound1TieSlotsNeeded(r2Ids, tiedStudentIds, r1Ids.length)
            .slotsNeeded
        : 1;

    return {
      track,
      label: meta.label,
      shortLabel: meta.shortLabel,
      description: meta.description,
      badgeLabel: meta.badgeLabel,
      defaultSampleClass: meta.defaultSampleClass,
      title: camp?.title || meta.defaultTitle,
      status,
      round1ClosesAt: camp?.round1ClosesAt?.toISOString() || null,
      round2ClosesAt: camp?.round2ClosesAt?.toISOString() || null,
      allowTeacherVotes: camp?.allowTeacherVotes ?? true,
      minParticipationPct,
      minTotalVotes,
      frozenAt: snapshot?.frozenAt || null,
      frozenEligibleVoters,
      scoringWeights: snapshot?.weights || SCORING_WEIGHTS,
      autoQualifiedCount: autoQualifiedNominees.length,
      autoQualifiedPreview: autoQualifiedNominees,
      classReadiness,
      classesWithRatings: classTop3Groups.filter((g) => g.top3.length > 0)
        .length,
      totalClassesInTrack: classTop3Groups.length,
      round1NomineeCount: r1Ids.length,
      round1TotalVoters: r1Votes.length,
      round1Participation: r1Participation,
      round1Tally: r1Eval.ranked.map((r) => ({
        ...r,
        student: buildAdminCard(r.studentId),
      })),
      round2Finalists: r2Ids.map(buildAdminCard).filter(Boolean),
      round2TotalVoters: r2Votes.length,
      round2Participation: r2Participation,
      round2Tally: r2Eval.ranked.map((r) => ({
        ...r,
        student: buildAdminCard(r.studentId),
      })),
      unresolvedTie: Boolean(camp?.unresolvedTie),
      tieSlotsNeeded,
      tiedStudents: tiedStudentIds.map(buildAdminCard).filter(Boolean),
      tieResolutionNote: camp?.tieResolutionNote || "",
      winner: camp?.winnerStudentId
        ? buildAdminCard(camp.winnerStudentId)
        : null,
      runnerUps: runnerUpIds.map(buildAdminCard).filter(Boolean),
      announcedAt: camp?.announcedAt?.toISOString() || null,
      archives: archivedCampaigns,
      auditLogs: trackAuditLogs,
    };
  });

  return privateJson({
    session: activeSession,
    viewerRole: isAdmin
      ? "admin"
      : isPrincipal
        ? "principal"
        : teacherInfo
          ? "teacher"
          : activeStudent
            ? "student"
            : "guest",
    viewerId: voterId,
    viewerName: activeStudent?.studentName || teacherInfo?.fullName || null,
    canManage: isAdmin,
    eligibleVotersSchoolWide: cleanStudents.length + activeTeachersCount,
    tracks: trackPayloads,
  });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson(
      { error: "Only Admin can control voting rounds." },
      { status: 403 }
    );
  }

  const settings = await getCachedPublicSettings();
  const activeSession = settings.currentSession || "2026-27";

  try {
    const body = await request.json();
    if (!isValidAwardTrack(body.track)) {
      return privateJson(
        { error: "Invalid voting wing specified." },
        { status: 400 }
      );
    }
    const track: AwardTrack = body.track;
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const meta = AWARD_TRACKS[track];

    const durationDays = Math.max(
      1,
      Math.min(10, Number(body.durationDays) || 2)
    );
    const allowTeacherVotes = body.allowTeacherVotes !== false;
    const minParticipationPct = Math.max(
      5,
      Math.min(100, Number(body.minParticipationPct) || 25)
    );
    const minTotalVotes = Math.max(
      1,
      Math.min(500, Number(body.minTotalVotes) || 15)
    );
    const customTitle =
      typeof body.title === "string" && body.title.trim().length >= 3
        ? body.title.trim().slice(0, 80)
        : meta.defaultTitle;

    // 0. SAVE OR CLEAR TIED-CLASS EXACT TOP-3 SHORTLIST (Admin only, while wing is DRAFT!)
    if (action === "save_class_shortlist" || action === "clear_class_shortlist") {
      const existingActive = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (existingActive && existingActive.status !== "DRAFT") {
        return privateJson(
          { error: "Cannot change class shortlists once voting has already started." },
          { status: 409 }
        );
      }

      const targetClass =
        typeof body.className === "string" ? body.className.trim() : "";
      if (!targetClass || !isClassInTrack(targetClass, track)) {
        return privateJson(
          { error: "Selected class does not belong to this voting wing." },
          { status: 400 }
        );
      }

      if (action === "clear_class_shortlist") {
        await prisma.$transaction([
          prisma.disciplineClassShortlist.deleteMany({
            where: { session: activeSession, className: targetClass },
          }),
          prisma.awardCampaignAuditLog.create({
            data: {
              session: activeSession,
              track,
              action: "CLEAR_CLASS_SHORTLIST",
              actorName: "School Admin",
              actorRole: "admin",
              reason: `Cleared Top-3 tie shortlist for Class ${targetClass}.`,
              detailsJson: JSON.stringify({ className: targetClass }),
            },
          }),
        ]);
        return privateJson({ success: true });
      }

      const chosenRaw: string[] = Array.isArray(body.selectedStudentIds)
        ? body.selectedStudentIds.filter(
            (x: unknown): x is string => typeof x === "string" && x.trim().length > 0
          )
        : [];
      const reason =
        typeof body.reason === "string" && body.reason.trim().length >= 5
          ? body.reason.trim().slice(0, 240)
          : `Principal / Form Teacher verified Top-${MAX_NOMINEES_PER_CLASS} conduct shortlist for Class ${targetClass}.`;

      const [
        students,
        ratings,
        monthLocks,
        exceptions,
        sessionAttendance,
        sessionHolidays,
      ] = await Promise.all([
        prisma.student.findMany({
          where: { status: "Active", currentClass: targetClass },
          orderBy: [{ rollNumber: "asc" }],
          select: {
            id: true,
            referenceId: true,
            studentName: true,
            fatherName: true,
            currentClass: true,
            rollNumber: true,
            photoData: true,
            createdAt: true,
          },
        }),
        prisma.studentDisciplineRating.findMany({
          where: {
            session: activeSession,
            className: targetClass,
            ...(awardMonths(activeSession)
              ? { monthKey: { in: awardMonths(activeSession) } }
              : {}),
          },
        }),
        prisma.disciplineMonthLock.findMany({
          where: { session: activeSession, className: targetClass },
        }),
        prisma.disciplineEligibilityException.findMany({
          where: { session: activeSession },
        }),
        prisma.studentAttendance.findMany({
          where: { session: activeSession, className: targetClass },
          select: { studentId: true, date: true, status: true },
        }),
        prisma.schoolHoliday.findMany({
          where: { session: activeSession },
          select: { date: true },
        }),
      ]);

      const officialMonthsByClass = new Map<string, string[]>();
      for (const ml of monthLocks) {
        if (ml.isOfficialMonth && ml.isLocked) {
          const arr = officialMonthsByClass.get(ml.className) || [];
          arr.push(ml.monthKey);
          officialMonthsByClass.set(ml.className, arr);
        }
      }
      const excusedMonthsByStudent = new Map<string, number>(
        exceptions.map((e) => [e.studentId, e.excusedMonths])
      );
      const cleanStudents = students.map((s) => ({
        ...s,
        photoData:
          s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
        admittedAt: s.createdAt,
      }));
      const attendancePctByStudent = buildStudentAttendancePctMap(
        cleanStudents,
        sessionAttendance,
        sessionHolidays
      );

      const grp = computeClassTop3ByTrack(cleanStudents, ratings, track, {
        session: activeSession,
        officialMonthsByClass:
          officialMonthsByClass.size > 0 ? officialMonthsByClass : undefined,
        excusedMonthsByStudent,
        attendancePctByStudent:
          attendancePctByStudent.size > 0 ? attendancePctByStudent : undefined,
      }).find((g) => g.className === targetClass);

      if (!grp?.tieShortlistMeta) {
        return privateJson(
          { error: `Class ${targetClass} does not have >3 tied toppers requiring a shortlist.` },
          { status: 400 }
        );
      }

      const { tiedCutoffIds, slotsNeeded } = grp.tieShortlistMeta;
      const tiedSet = new Set(tiedCutoffIds);
      const uniqueChosen = Array.from(new Set(chosenRaw.map((x) => x.trim())));
      if (uniqueChosen.length !== slotsNeeded) {
        return privateJson(
          {
            error: `Select exactly ${slotsNeeded} student${slotsNeeded > 1 ? "s" : ""} from the tied toppers of Class ${targetClass}.`,
          },
          { status: 400 }
        );
      }
      if (uniqueChosen.some((id) => !tiedSet.has(id))) {
        return privateJson(
          {
            error: "Every shortlisted student MUST be one of the officially tied top-rated students (≥85%, Zero Red-Flag).",
          },
          { status: 400 }
        );
      }

      await prisma.$transaction([
        prisma.disciplineClassShortlist.upsert({
          where: {
            session_className: { session: activeSession, className: targetClass },
          },
          create: {
            session: activeSession,
            className: targetClass,
            selectedStudentIdsJson: JSON.stringify(uniqueChosen),
            reason,
            approvedBy: "School Admin",
          },
          update: {
            selectedStudentIdsJson: JSON.stringify(uniqueChosen),
            reason,
            approvedBy: "School Admin",
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            session: activeSession,
            track,
            action: "CLASS_TIE_SHORTLIST",
            actorName: "School Admin",
            actorRole: "admin",
            reason,
            detailsJson: JSON.stringify({
              className: targetClass,
              lockedInIds: grp.tieShortlistMeta.lockedInIds,
              selectedStudentIds: uniqueChosen,
            }),
          },
        }),
      ]);

      return privateJson({ success: true });
    }

    // 1. OPEN ROUND 1 (Freezes nominees, discipline %, eligible voter count & scoring weights!)
    if (action === "open_round1") {
      const existingActive = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (existingActive && existingActive.status !== "DRAFT") {
        return privateJson(
          {
            error:
              "An active campaign already exists for this wing. Complete it or archive it with a reason before starting a new one.",
          },
          { status: 409 }
        );
      }

      const [
        students,
        activeTeachersCount,
        ratings,
        monthLocks,
        exceptions,
        sessionAttendance,
        sessionHolidays,
        classShortlists,
      ] = await Promise.all([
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
            createdAt: true,
          },
        }),
        prisma.teacher.count({ where: { isActive: true } }),
        prisma.studentDisciplineRating.findMany({
          where: {
            session: activeSession,
            ...(awardMonths(activeSession)
              ? { monthKey: { in: awardMonths(activeSession) } }
              : {}),
          },
        }),
        prisma.disciplineMonthLock.findMany({
          where: { session: activeSession },
        }),
        prisma.disciplineEligibilityException.findMany({
          where: { session: activeSession },
        }),
        prisma.studentAttendance.findMany({
          where: { session: activeSession },
          select: { studentId: true, date: true, status: true },
        }),
        prisma.schoolHoliday.findMany({
          where: { session: activeSession },
          select: { date: true },
        }),
        prisma.disciplineClassShortlist.findMany({
          where: { session: activeSession },
        }),
      ]);

      const officialMonthsByClass = new Map<string, string[]>();
      for (const ml of monthLocks) {
        if (ml.isOfficialMonth && ml.isLocked) {
          const arr = officialMonthsByClass.get(ml.className) || [];
          arr.push(ml.monthKey);
          officialMonthsByClass.set(ml.className, arr);
        }
      }
      const excusedMonthsByStudent = new Map<string, number>(
        exceptions.map((e) => [e.studentId, e.excusedMonths])
      );

      const cleanStudents = students.map((s) => ({
        ...s,
        photoData:
          s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
        admittedAt: s.createdAt,
      }));
      const attendancePctByStudent = buildStudentAttendancePctMap(
        cleanStudents,
        sessionAttendance,
        sessionHolidays
      );
      const classShortlistByClass = new Map<string, string[]>(
        classShortlists.map((cs) => [
          cs.className,
          parseStringArrayJson(cs.selectedStudentIdsJson),
        ])
      );

      const classGroups = computeClassTop3ByTrack(cleanStudents, ratings, track, {
        session: activeSession,
        officialMonthsByClass:
          officialMonthsByClass.size > 0 ? officialMonthsByClass : undefined,
        excusedMonthsByStudent,
        attendancePctByStudent:
          attendancePctByStudent.size > 0 ? attendancePctByStudent : undefined,
        classShortlistByClass:
          classShortlistByClass.size > 0 ? classShortlistByClass : undefined,
      });

      const unratedClasses = classGroups.filter(
        (g) => g.totalStudents > 0 && g.ratedStudents === 0
      );
      if (unratedClasses.length > 0) {
        const missingList = unratedClasses
          .map((c) => `Class ${c.className} (0/${c.totalStudents})`)
          .join(", ");
        return privateJson(
          {
            error: `Cannot open ${meta.label} voting yet — ${missingList} has zero discipline ratings. Rate every active class in this wing first so no class is unfairly excluded.`,
          },
          { status: 400 }
        );
      }

      const tiedClasses = classGroups.filter((g) => g.needsTieShortlist);
      if (tiedClasses.length > 0) {
        const tiedList = tiedClasses
          .map((c) => `Class ${c.className} (${c.top3.length} tied)`)
          .join(", ");
        return privateJson(
          {
            error: `Strict Max-3 per Class Rule: ${tiedList} still exceed 3 nominees due to tied scores. Use "Shortlist Exact Top-3" (or complete January ratings under the 20/20 cap) before opening voting.`,
          },
          { status: 400 }
        );
      }

      const qualifiedNominees = classGroups.flatMap((g) => g.top3);
      if (qualifiedNominees.length === 0) {
        return privateJson(
          {
            error: `No eligible rated students found yet in ${meta.label}. Submit explicit discipline ratings first.`,
          },
          { status: 400 }
        );
      }

      const nomineeIds = qualifiedNominees.map((n) => n.studentId);
      const frozenNominees: Record<string, FrozenNomineeSnapshot> = {};
      for (const n of qualifiedNominees) {
        frozenNominees[n.studentId] = {
          studentId: n.studentId,
          studentName: n.studentName,
          currentClass: n.currentClass,
          photoData: n.photoData,
          disciplinePct: n.preciseDisciplinePct,
          academicPct: n.academicPct,
          uniformPct: n.uniformPct,
          behaviorPct: n.behaviorPct,
          disciplinePillarPct: n.disciplinePillarPct,
          regularityPct: n.regularityPct,
          badge: n.badge,
        };
      }

      const eligibleStudentsCount = cleanStudents.filter((s) =>
        canStudentVoteInTrack(s.currentClass, track)
      ).length;
      const eligibleVotersCount =
        eligibleStudentsCount + (allowTeacherVotes ? activeTeachersCount : 0);

      const frozenSnapshot: FrozenCampaignSnapshot = {
        frozenAt: new Date().toISOString(),
        eligibleVotersCount,
        eligibleStudentsCount,
        eligibleTeachersCount: allowTeacherVotes ? activeTeachersCount : 0,
        weights: SCORING_WEIGHTS,
        nominees: frozenNominees,
      };

      const closesAt = new Date(Date.now() + durationDays * 24 * 3600 * 1000);

      const camp = existingActive
        ? await prisma.studentOfYearCampaign.update({
            where: { id: existingActive.id },
            data: {
              title: customTitle,
              status: "ROUND1_OPEN",
              round1ClosesAt: closesAt,
              allowTeacherVotes,
              teacherVoteWeight: SCORING_WEIGHTS.teacherPoints,
              minParticipationPct,
              minTotalVotes,
              frozenEligibleVoters: eligibleVotersCount,
              frozenSnapshotJson: JSON.stringify(frozenSnapshot),
              round1NomineesJson: JSON.stringify(nomineeIds),
              unresolvedTie: false,
              tiedStudentIdsJson: "[]",
            },
          })
        : await prisma.studentOfYearCampaign.create({
            data: {
              session: activeSession,
              track,
              title: customTitle,
              status: "ROUND1_OPEN",
              round1ClosesAt: closesAt,
              allowTeacherVotes,
              teacherVoteWeight: SCORING_WEIGHTS.teacherPoints,
              minParticipationPct,
              minTotalVotes,
              frozenEligibleVoters: eligibleVotersCount,
              frozenSnapshotJson: JSON.stringify(frozenSnapshot),
              round1NomineesJson: JSON.stringify(nomineeIds),
              isArchived: false,
              archiveSequence: 0,
            },
          });

      await prisma.awardCampaignAuditLog.create({
        data: {
          campaignId: camp.id,
          session: activeSession,
          track,
          action: "OPEN_ROUND1",
          actorName: "School Admin",
          actorRole: "admin",
          reason: `Opened Round 1 with ${nomineeIds.length} frozen nominees (${durationDays}d window, min ${minParticipationPct}% / ${minTotalVotes} votes).`,
          detailsJson: JSON.stringify({
            nomineeCount: nomineeIds.length,
            eligibleVotersCount,
            minParticipationPct,
            minTotalVotes,
            closesAt: closesAt.toISOString(),
          }),
        },
      });

      if (track === "JUNIOR_N_3") {
        // Notify Teachers + Junior Wing classes ONLY (never spam 4th–12th students for Junior voting!)
        const juniorClasses = Array.from(
          new Set(
            cleanStudents
              .filter((s) => isJuniorClass(s.currentClass))
              .map((s) => s.currentClass)
          )
        );
        createNotificationAndDispatchPush({
          title: `🏆 ${customTitle} — Round 1 Voting is LIVE!`,
          message: `Junior Wing (${meta.badgeLabel}) voting is open for Teachers & Nursery–3rd students. Closes in ${durationDays} day${durationDays > 1 ? "s" : ""}!`,
          category: "Awards",
          targetType: "TEACHERS_ALL",
          targetValue: "",
          senderName: "EMPHSS Administration",
          linkUrl: "/hall-of-fame#voting",
        }).catch(() => {});
        for (const jCls of juniorClasses) {
          createNotificationAndDispatchPush({
            title: `🏆 ${customTitle} — Round 1 Voting is LIVE!`,
            message: `Cast your vote for Junior Wing (${meta.badgeLabel}) in Hall of Fame. Voting closes in ${durationDays} day${durationDays > 1 ? "s" : ""}!`,
            category: "Awards",
            targetType: "CLASS",
            targetValue: jCls,
            senderName: "EMPHSS Administration",
            linkUrl: "/hall-of-fame#voting",
          }).catch(() => {});
        }
      } else {
        createNotificationAndDispatchPush({
          title: `🏆 ${customTitle} — Round 1 Voting is LIVE!`,
          message: `Cast your authenticated vote (${meta.badgeLabel}) in Hall of Fame. Voting closes in ${durationDays} day${durationDays > 1 ? "s" : ""}!`,
          category: "Awards",
          targetType: "ALL",
          targetValue: "",
          senderName: "EMPHSS Administration",
          linkUrl: "/hall-of-fame#voting",
        }).catch(() => {});
      }

      return privateJson({
        success: true,
        status: "ROUND1_OPEN",
        nomineeCount: nomineeIds.length,
        eligibleVotersCount,
        closesAt: closesAt.toISOString(),
      });
    }

    // 2. EXTEND VOTING WINDOW (Works for OPEN or INSUFFICIENT rounds without losing votes!)
    if (action === "extend_round") {
      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (!camp) {
        return privateJson({ error: "Active campaign not found." }, { status: 404 });
      }
      const isR1 =
        camp.status === "ROUND1_OPEN" || camp.status === "ROUND1_INSUFFICIENT";
      const isR2 =
        camp.status === "ROUND2_OPEN" || camp.status === "ROUND2_INSUFFICIENT";
      if (!isR1 && !isR2) {
        return privateJson(
          { error: "Only an active or paused voting round can be extended." },
          { status: 400 }
        );
      }

      const extraDays = Math.max(1, Math.min(7, Number(body.extraDays) || 1));
      const baseTime = Math.max(
        Date.now(),
        (isR1 ? camp.round1ClosesAt : camp.round2ClosesAt)?.getTime() || 0
      );
      const newClosesAt = new Date(baseTime + extraDays * 24 * 3600 * 1000);

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: isR1
            ? { status: "ROUND1_OPEN", round1ClosesAt: newClosesAt }
            : { status: "ROUND2_OPEN", round2ClosesAt: newClosesAt },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: activeSession,
            track,
            action: isR1 ? "EXTEND_ROUND1" : "EXTEND_ROUND2",
            actorName: "School Admin",
            actorRole: "admin",
            reason:
              typeof body.reason === "string" && body.reason.trim()
                ? body.reason.trim().slice(0, 200)
                : `Extended ${isR1 ? "Round 1" : "Round 2"} voting by +${extraDays} day(s).`,
            detailsJson: JSON.stringify({
              extraDays,
              newClosesAt: newClosesAt.toISOString(),
            }),
          },
        }),
      ]);

      return privateJson({
        success: true,
        status: isR1 ? "ROUND1_OPEN" : "ROUND2_OPEN",
        closesAt: newClosesAt.toISOString(),
      });
    }

    // 3. CLOSE ROUND 1 (Enforces minimum participation + frozen snapshot fair scoring + tie detection!)
    if (action === "close_round1") {
      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (
        !camp ||
        (camp.status !== "ROUND1_OPEN" && camp.status !== "ROUND1_INSUFFICIENT")
      ) {
        return privateJson(
          { error: "Round 1 is not currently open for this wing." },
          { status: 400 }
        );
      }

      const nomineeIds = parseStringArrayJson(camp.round1NomineesJson);
      const snapshot = parseFrozenSnapshotJson(camp.frozenSnapshotJson);
      const votes = await prisma.studentOfYearVote.findMany({
        where: { campaignId: camp.id, round: 1 },
        select: { nomineeStudentId: true, voterType: true },
      });

      const eligibleVoters = Math.max(
        1,
        camp.frozenEligibleVoters || snapshot?.eligibleVotersCount || 1
      );
      const participation = evaluateParticipation({
        eligibleVoters,
        actualUniqueVoters: votes.length,
        minParticipationPct: camp.minParticipationPct,
        minTotalVotes: camp.minTotalVotes,
      });

      if (!participation.meetsParticipation) {
        return privateJson(
          {
            error: participation.reason,
            participation,
            canExtend: true,
          },
          { status: 400 }
        );
      }

      const metricsMap = buildMetricsFromSnapshot(snapshot, new Map());
      const evalRes = scoreAndRankRound(nomineeIds, votes, metricsMap);
      const top3Ids = evalRes.ranked.slice(0, 3).map((r) => r.studentId);

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND1_CLOSED",
            round1ClosesAt: new Date(),
            round1ResultJson: JSON.stringify(evalRes.ranked),
            round2FinalistsJson: JSON.stringify(top3Ids),
            unresolvedTie: evalRes.unresolvedTieAtCutoff3,
            tiedStudentIdsJson: JSON.stringify(evalRes.tiedCutoffIds),
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: activeSession,
            track,
            action: "CLOSE_ROUND1",
            actorName: "School Admin",
            actorRole: "admin",
            reason: evalRes.unresolvedTieAtCutoff3
              ? "Round 1 closed with an unresolved tie at Top-3 cutoff — documented review required."
              : `Round 1 closed with ${votes.length} votes (${participation.participationPct.toFixed(1)}%) — Top 3 Finalists selected.`,
            detailsJson: JSON.stringify({
              participation,
              top3Ids,
              unresolvedTie: evalRes.unresolvedTieAtCutoff3,
            }),
          },
        }),
      ]);

      return privateJson({
        success: true,
        status: "ROUND1_CLOSED",
        finalistIds: top3Ids,
        unresolvedTie: evalRes.unresolvedTieAtCutoff3,
        tiedStudentIds: evalRes.tiedCutoffIds,
        participation,
      });
    }

    // 4. OPEN ROUND 2 (Grand Finale Voting for Top 3 Finalists)
    if (action === "open_round2") {
      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (!camp || camp.status !== "ROUND1_CLOSED") {
        return privateJson(
          { error: "Complete Round 1 before opening Round 2 Grand Finale." },
          { status: 400 }
        );
      }
      if (camp.unresolvedTie) {
        return privateJson(
          {
            error:
              "Resolve the documented tie at the Top-3 cutoff before opening Round 2.",
          },
          { status: 400 }
        );
      }

      const finalistIds = parseStringArrayJson(camp.round2FinalistsJson);
      if (finalistIds.length === 0) {
        return privateJson(
          { error: "No Top 3 Finalists calculated yet." },
          { status: 400 }
        );
      }

      const closesAt = new Date(Date.now() + durationDays * 24 * 3600 * 1000);

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND2_OPEN",
            round2ClosesAt: closesAt,
            minParticipationPct,
            minTotalVotes,
            unresolvedTie: false,
            tiedStudentIdsJson: "[]",
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: activeSession,
            track,
            action: "OPEN_ROUND2",
            actorName: "School Admin",
            actorRole: "admin",
            reason: `Opened Round 2 Grand Finale for ${finalistIds.length} finalists (${durationDays}d window, min ${minParticipationPct}% / ${minTotalVotes} votes).`,
            detailsJson: JSON.stringify({
              finalistIds,
              closesAt: closesAt.toISOString(),
            }),
          },
        }),
      ]);

      if (track === "JUNIOR_N_3") {
        const juniorActive = await prisma.student.findMany({
          where: { status: "Active" },
          select: { currentClass: true },
        });
        const juniorClasses = Array.from(
          new Set(
            juniorActive
              .filter((s) => isJuniorClass(s.currentClass))
              .map((s) => s.currentClass)
          )
        );
        createNotificationAndDispatchPush({
          title: `👑 Grand Finale Voting LIVE — ${camp.title}!`,
          message: `Junior Wing Top ${finalistIds.length} Finalists are ready! Cast your final vote in Hall of Fame. Closes in ${durationDays} day${durationDays > 1 ? "s" : ""}.`,
          category: "Awards",
          targetType: "TEACHERS_ALL",
          targetValue: "",
          senderName: "EMPHSS Administration",
          linkUrl: "/hall-of-fame#voting",
        }).catch(() => {});
        for (const jCls of juniorClasses) {
          createNotificationAndDispatchPush({
            title: `👑 Grand Finale Voting LIVE — ${camp.title}!`,
            message: `Top ${finalistIds.length} Finalists are ready! Cast your final vote in Hall of Fame. Closes in ${durationDays} day${durationDays > 1 ? "s" : ""}.`,
            category: "Awards",
            targetType: "CLASS",
            targetValue: jCls,
            senderName: "EMPHSS Administration",
            linkUrl: "/hall-of-fame#voting",
          }).catch(() => {});
        }
      } else {
        createNotificationAndDispatchPush({
          title: `👑 Grand Finale Voting LIVE — ${camp.title}!`,
          message: `Top ${finalistIds.length} Finalists are ready! Cast your final vote in Hall of Fame. Closes in ${durationDays} day${durationDays > 1 ? "s" : ""}.`,
          category: "Awards",
          targetType: "ALL",
          targetValue: "",
          senderName: "EMPHSS Administration",
          linkUrl: "/hall-of-fame#voting",
        }).catch(() => {});
      }

      return privateJson({
        success: true,
        status: "ROUND2_OPEN",
        closesAt: closesAt.toISOString(),
      });
    }

    // 5. CLOSE ROUND 2 (Enforces minimum participation + frozen snapshot fair scoring + tie detection!)
    if (action === "close_round2") {
      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (
        !camp ||
        (camp.status !== "ROUND2_OPEN" && camp.status !== "ROUND2_INSUFFICIENT")
      ) {
        return privateJson(
          { error: "Round 2 is not currently open for this wing." },
          { status: 400 }
        );
      }

      const finalistIds = parseStringArrayJson(camp.round2FinalistsJson);
      const snapshot = parseFrozenSnapshotJson(camp.frozenSnapshotJson);
      const votes = await prisma.studentOfYearVote.findMany({
        where: { campaignId: camp.id, round: 2 },
        select: { nomineeStudentId: true, voterType: true },
      });

      const eligibleVoters = Math.max(
        1,
        camp.frozenEligibleVoters || snapshot?.eligibleVotersCount || 1
      );
      const participation = evaluateParticipation({
        eligibleVoters,
        actualUniqueVoters: votes.length,
        minParticipationPct: camp.minParticipationPct,
        minTotalVotes: camp.minTotalVotes,
      });

      if (!participation.meetsParticipation) {
        return privateJson(
          {
            error: participation.reason,
            participation,
            canExtend: true,
          },
          { status: 400 }
        );
      }

      const metricsMap = buildMetricsFromSnapshot(snapshot, new Map());
      const evalRes = scoreAndRankRound(finalistIds, votes, metricsMap);
      const winnerId = evalRes.unresolvedTieAtTop
        ? null
        : evalRes.ranked[0]?.studentId || null;
      const runnerUps = evalRes.unresolvedTieAtTop
        ? []
        : evalRes.ranked.slice(1, 3).map((r) => r.studentId);

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            status: "ROUND2_CLOSED",
            round2ClosesAt: new Date(),
            round2ResultJson: JSON.stringify(evalRes.ranked),
            winnerStudentId: winnerId,
            runnerUpIdsJson: JSON.stringify(runnerUps),
            unresolvedTie: evalRes.unresolvedTieAtTop,
            tiedStudentIdsJson: JSON.stringify(evalRes.tiedTopIds),
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: activeSession,
            track,
            action: "CLOSE_ROUND2",
            actorName: "School Admin",
            actorRole: "admin",
            reason: evalRes.unresolvedTieAtTop
              ? "Round 2 closed with an exact unresolved tie for #1 — Admin documented review required."
              : `Round 2 closed with ${votes.length} votes (${participation.participationPct.toFixed(1)}%) — #1 Winner calculated.`,
            detailsJson: JSON.stringify({
              participation,
              winnerId,
              runnerUps,
              unresolvedTie: evalRes.unresolvedTieAtTop,
            }),
          },
        }),
      ]);

      return privateJson({
        success: true,
        status: "ROUND2_CLOSED",
        winnerStudentId: winnerId,
        unresolvedTie: evalRes.unresolvedTieAtTop,
        tiedStudentIds: evalRes.tiedTopIds,
        participation,
      });
    }

    // 6. DOCUMENTED TIE RESOLUTION (Only when an exact unresolved tie remains after all merit tie-breakers!)
    if (action === "resolve_tie") {
      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (!camp || !camp.unresolvedTie) {
        return privateJson(
          { error: "There is no unresolved tie on this wing." },
          { status: 400 }
        );
      }

      const tiedIds = parseStringArrayJson(camp.tiedStudentIdsJson);
      const selectedStudentId =
        typeof body.selectedStudentId === "string"
          ? body.selectedStudentId.trim()
          : "";
      const selectedStudentIds: string[] = Array.isArray(body.selectedStudentIds)
        ? body.selectedStudentIds.filter(
            (x: unknown): x is string => typeof x === "string" && x.trim().length > 0
          )
        : selectedStudentId
          ? [selectedStudentId]
          : [];
      const note =
        typeof body.tieResolutionNote === "string"
          ? body.tieResolutionNote.trim().slice(0, 300)
          : "";

      if (note.length < 12) {
        return privateJson(
          {
            error:
              "Please enter a documented review reason (at least 12 characters) for tie resolution.",
          },
          { status: 400 }
        );
      }

      if (camp.status === "ROUND2_CLOSED") {
        const winnerChoice = selectedStudentIds[0] || "";
        if (selectedStudentIds.length !== 1 || !tiedIds.includes(winnerChoice)) {
          return privateJson(
            { error: "Select exactly one officially tied candidate as the winner." },
            { status: 400 }
          );
        }
        const finalists = parseStringArrayJson(camp.round2FinalistsJson);
        const runnerUps = finalists.filter((id) => id !== winnerChoice).slice(0, 2);
        await prisma.$transaction([
          prisma.studentOfYearCampaign.update({
            where: { id: camp.id },
            data: {
              winnerStudentId: winnerChoice,
              runnerUpIdsJson: JSON.stringify(runnerUps),
              unresolvedTie: false,
              tiedStudentIdsJson: "[]",
              tieResolutionNote: note,
            },
          }),
          prisma.awardCampaignAuditLog.create({
            data: {
              campaignId: camp.id,
              session: activeSession,
              track,
              action: "RESOLVE_TIE_WINNER",
              actorName: "School Admin",
              actorRole: "admin",
              reason: note,
              detailsJson: JSON.stringify({ tiedIds, selectedStudentId: winnerChoice }),
            },
          }),
        ]);
      } else if (camp.status === "ROUND1_CLOSED") {
        const currentFinalists = parseStringArrayJson(camp.round2FinalistsJson);
        const r1Nominees = parseStringArrayJson(camp.round1NomineesJson);
        const resolved = resolveRound1CutoffTie(
          currentFinalists,
          tiedIds,
          selectedStudentIds,
          r1Nominees.length
        );
        if (!resolved.ok) {
          return privateJson({ error: resolved.error }, { status: 400 });
        }
        const resolvedFinalists = resolved.finalists;
        await prisma.$transaction([
          prisma.studentOfYearCampaign.update({
            where: { id: camp.id },
            data: {
              round2FinalistsJson: JSON.stringify(resolvedFinalists),
              unresolvedTie: false,
              tiedStudentIdsJson: "[]",
              tieResolutionNote: note,
            },
          }),
          prisma.awardCampaignAuditLog.create({
            data: {
              campaignId: camp.id,
              session: activeSession,
              track,
              action: "RESOLVE_TIE_CUTOFF",
              actorName: "School Admin",
              actorRole: "admin",
              reason: note,
              detailsJson: JSON.stringify({
                tiedIds,
                selectedStudentIds,
                resolvedFinalists,
              }),
            },
          }),
        ]);
      }

      return privateJson({ success: true });
    }

    // 7. CROWN / PUBLISH WINNER (Atomic single-publish guard + manual consent verification!)
    if (action === "crown_winner") {
      const consentConfirmed = body.publishConsentVerified === true;
      if (!consentConfirmed) {
        return privateJson(
          {
            error:
              "Please confirm winner review & public announcement consent before publishing.",
          },
          { status: 400 }
        );
      }

      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (!camp) {
        return privateJson({ error: "Campaign not found." }, { status: 404 });
      }
      if (camp.status === "CROWNED" || camp.announcedAt) {
        return privateJson(
          { error: "Winner has already been published for this campaign." },
          { status: 409 }
        );
      }
      if (camp.status !== "ROUND2_CLOSED" || !camp.winnerStudentId || camp.unresolvedTie) {
        return privateJson(
          {
            error:
              "Close Round 2 (and resolve any tie) before publishing the official winner.",
          },
          { status: 400 }
        );
      }

      const now = new Date();
      // Atomic conditional update prevents repeated/concurrent winner publication!
      const updated = await prisma.studentOfYearCampaign.updateMany({
        where: {
          id: camp.id,
          status: "ROUND2_CLOSED",
          announcedAt: null,
        },
        data: {
          status: "CROWNED",
          publishConsentVerified: true,
          announcedAt: now,
        },
      });

      if (updated.count === 0) {
        return privateJson(
          { error: "Winner has already been published." },
          { status: 409 }
        );
      }

      const snapshot = parseFrozenSnapshotJson(camp.frozenSnapshotJson);
      const winnerSnap = snapshot?.nominees[camp.winnerStudentId];
      const winnerStu = winnerSnap
        ? {
            studentName: winnerSnap.studentName,
            currentClass: winnerSnap.currentClass,
          }
        : await prisma.student.findUnique({
            where: { id: camp.winnerStudentId },
            select: { studentName: true, currentClass: true },
          });

      await prisma.awardCampaignAuditLog.create({
        data: {
          campaignId: camp.id,
          session: activeSession,
          track,
          action: "CROWN_WINNER",
          actorName: "School Admin",
          actorRole: "admin",
          reason: "Manually verified and published official winner in Hall of Fame.",
          detailsJson: JSON.stringify({
            winnerStudentId: camp.winnerStudentId,
            winnerName: winnerStu?.studentName,
            announcedAt: now.toISOString(),
          }),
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

    // 8. SAFE ARCHIVAL RESET (NEVER permanently deletes campaigns or votes — requires documented reason!)
    if (action === "archive_campaign" || action === "reset_track") {
      const reason =
        typeof body.reason === "string" ? body.reason.trim().slice(0, 260) : "";
      if (reason.length < 10) {
        return privateJson(
          {
            error:
              "A documented reason (at least 10 characters) is required to archive and reset this campaign.",
          },
          { status: 400 }
        );
      }

      const camp = await prisma.studentOfYearCampaign.findFirst({
        where: { session: activeSession, track, isArchived: false },
      });
      if (!camp) {
        return privateJson(
          { error: "No active campaign to archive for this wing." },
          { status: 404 }
        );
      }

      const maxSeqRow = await prisma.studentOfYearCampaign.aggregate({
        where: { session: activeSession, track },
        _max: { archiveSequence: true },
      });
      const nextSeq = (maxSeqRow._max.archiveSequence || 0) + 1;

      await prisma.$transaction([
        prisma.studentOfYearCampaign.update({
          where: { id: camp.id },
          data: {
            isArchived: true,
            archiveSequence: nextSeq,
            archivedAt: new Date(),
            archivedBy: "School Admin",
            archiveReason: reason,
          },
        }),
        prisma.awardCampaignAuditLog.create({
          data: {
            campaignId: camp.id,
            session: activeSession,
            track,
            action: "ARCHIVE_RESET",
            actorName: "School Admin",
            actorRole: "admin",
            reason,
            detailsJson: JSON.stringify({
              previousStatus: camp.status,
              archiveSequence: nextSeq,
              winnerStudentId: camp.winnerStudentId,
            }),
          },
        }),
      ]);

      return privateJson({
        success: true,
        status: "DRAFT",
        archivedSequence: nextSeq,
      });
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
