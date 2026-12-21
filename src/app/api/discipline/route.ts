import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher, isPrincipalRole } from "@/lib/teacher-authz";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { getCurrentIstMonth } from "@/lib/constants";
import {
  computeClassTop3ByTrack,
  computeDisciplineSummary,
  type AwardTrack,
} from "@/lib/discipline-awards";

export const dynamic = "force-dynamic";

function clampRating(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, Math.round(n)));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = (searchParams.get("scope") || "").trim();
  const settings = await getCachedPublicSettings();
  const activeSession = (searchParams.get("session") || settings.currentSession || "2026-27").trim();

  // SCOPE 1: Student checking their own Discipline & Conduct Progress (Zero month labels leaked!)
  if (scope === "me") {
    const stuSession = await getStudentSession();
    const refParam = (searchParams.get("referenceId") || "").trim();

    let studentId = stuSession?.studentId || null;
    if (!studentId && refParam) {
      // Allow Admin / Teacher / Principal inspecting Student 360° or Progress Graph
      const staffSession = await getSession();
      if (staffSession && (staffSession.role === "admin" || staffSession.role === "teacher")) {
        const stu = await prisma.student.findUnique({
          where: { referenceId: refParam },
          select: { id: true },
        });
        studentId = stu?.id || null;
      }
    }

    if (!studentId) {
      return privateJson({ summary: computeDisciplineSummary([]) });
    }

    const rows = await prisma.studentDisciplineRating.findMany({
      where: { studentId, session: activeSession },
      orderBy: { monthKey: "desc" },
    });

    const summary = computeDisciplineSummary(rows);
    // Strip monthsRated & month keys for Student Corner presentation
    return privateJson({
      summary: {
        hasRatings: summary.hasRatings,
        pct: summary.pct,
        uniformPct: summary.uniformPct,
        behaviorPct: summary.behaviorPct,
        disciplinePct: summary.disciplinePct,
        regularityPct: summary.regularityPct,
        badge: summary.badge,
        latestNote: summary.latestNote,
      },
    });
  }

  // Staff / Admin scopes below
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const isAdmin = session.role === "admin";
  const authz = !isAdmin ? await getAuthorizedTeacher(session) : null;
  if (!isAdmin && !authz?.teacher) {
    return privateJson({ error: "Session expired. Please sign in again." }, { status: 401 });
  }

  const teacher = authz?.teacher || null;
  const isPrincipal = Boolean(teacher && isPrincipalRole(teacher.roleSummary));

  // SCOPE 2: Form Teacher rating their OWN Form Class for a given month
  if (scope === "my-class") {
    const monthKey = (searchParams.get("month") || getCurrentIstMonth()).trim();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return privateJson({ error: "Invalid month format." }, { status: 400 });
    }

    const requestedClass = (searchParams.get("className") || "").trim();
    const targetClass = isAdmin
      ? requestedClass
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson(
        {
          error: "Only assigned Form Teachers can submit monthly class discipline ratings.",
          hasFormClass: false,
          students: [],
        },
        { status: 200 }
      );
    }

    // Strict RBAC: Form teacher can ONLY view/rate their own class
    if (!isAdmin && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        { error: "You can only rate students in your own assigned Form Class." },
        { status: 403 }
      );
    }

    const [students, monthRatings] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active", currentClass: targetClass },
        orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          rollNumber: true,
          currentClass: true,
          photoData: true,
        },
      }),
      prisma.studentDisciplineRating.findMany({
        where: { className: targetClass, monthKey, session: activeSession },
      }),
    ]);

    const ratingByStudent = new Map(monthRatings.map((r) => [r.studentId, r]));

    return privateJson({
      hasFormClass: true,
      className: targetClass,
      session: activeSession,
      monthKey,
      ratedCount: monthRatings.length,
      totalCount: students.length,
      students: students.map((s) => {
        const existing = ratingByStudent.get(s.id);
        return {
          ...s,
          photoData: s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
          rating: existing
            ? {
                uniform: existing.uniform,
                behavior: existing.behavior,
                discipline: existing.discipline,
                regularity: existing.regularity,
                totalScore: existing.totalScore,
                note: existing.note,
                updatedAt: existing.updatedAt.toISOString(),
              }
            : null,
        };
      }),
    });
  }

  // SCOPE 3: Private Monthly & Full-Session Class Top-3 Leaderboard (STRICTLY Admin & Principal!)
  if (scope === "leaderboard") {
    if (!isAdmin && !isPrincipal) {
      return privateJson(
        { error: "Discipline Leaderboard is restricted strictly to Principal & Admin." },
        { status: 403 }
      );
    }

    const monthFilter = (searchParams.get("month") || "ALL").trim();
    const trackParam = searchParams.get("track");
    const track: AwardTrack | undefined =
      trackParam === "SENIOR_11_12" || trackParam === "MAIN_N_10"
        ? trackParam
        : undefined;

    const ratingWhere: Record<string, string> = { session: activeSession };
    if (monthFilter && monthFilter !== "ALL") {
      ratingWhere.monthKey = monthFilter;
    }

    const [students, ratings, allMonthKeysRaw, awardRolls] = await Promise.all([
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
        where: ratingWhere,
      }),
      prisma.studentDisciplineRating.findMany({
        where: { session: activeSession },
        distinct: ["monthKey"],
        select: { monthKey: true },
        orderBy: { monthKey: "desc" },
      }),
      prisma.awardRoll.findMany({
        where: { session: activeSession },
        select: { marksJson: true, maxMarksPerSubject: true },
      }),
    ]);

    // Compute quick Academic % per student so Admin/Principal see Marks vs Discipline side-by-side!
    const academicTotals = new Map<string, { obt: number; max: number }>();
    for (const roll of awardRolls) {
      try {
        const parsed = JSON.parse(roll.marksJson || "{}");
        const maxPerSub = roll.maxMarksPerSubject || 20;
        for (const [stuId, subjMap] of Object.entries(parsed)) {
          if (!subjMap || typeof subjMap !== "object") continue;
          const acc = academicTotals.get(stuId) || { obt: 0, max: 0 };
          for (const val of Object.values(subjMap as Record<string, unknown>)) {
            const num = Number(val);
            if (val !== "" && val !== null && val !== undefined && !Number.isNaN(num)) {
              acc.obt += num;
              acc.max += maxPerSub;
            }
          }
          academicTotals.set(stuId, acc);
        }
      } catch {
        // ignore malformed json
      }
    }

    const cleanStudents = students.map((s) => ({
      ...s,
      photoData: s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
    }));

    const classGroups = computeClassTop3ByTrack(cleanStudents, ratings, track).map(
      (grp) => ({
        ...grp,
        top3: grp.top3.map((item) => {
          const acad = academicTotals.get(item.studentId);
          const academicPct =
            acad && acad.max > 0 ? Math.round((acad.obt / acad.max) * 100) : null;
          return { ...item, academicPct };
        }),
      })
    );

    return privateJson({
      session: activeSession,
      monthFilter,
      availableMonths: allMonthKeysRaw.map((m) => m.monthKey),
      classGroups,
      totalRatedEntries: ratings.length,
    });
  }

  return privateJson({ error: "Invalid scope parameter." }, { status: 400 });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const isAdmin = session.role === "admin";
  const authz = !isAdmin ? await getAuthorizedTeacher(session) : null;
  if (!isAdmin && !authz?.teacher) {
    return privateJson({ error: "Session expired. Please sign in again." }, { status: 401 });
  }

  const teacher = authz?.teacher || null;
  const settings = await getCachedPublicSettings();
  const activeSession = settings.currentSession || "2026-27";

  try {
    const body = await request.json();
    const monthKey = typeof body.monthKey === "string" ? body.monthKey.trim() : getCurrentIstMonth();
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return privateJson({ error: "Invalid monthKey (expected YYYY-MM)." }, { status: 400 });
    }

    const requestedClass = typeof body.className === "string" ? body.className.trim() : "";
    const targetClass = isAdmin
      ? requestedClass
      : teacher?.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass.trim()
        : "";

    if (!targetClass) {
      return privateJson(
        { error: "Only assigned Form Teachers or Admin can save discipline ratings." },
        { status: 403 }
      );
    }

    if (!isAdmin && requestedClass && requestedClass !== targetClass) {
      return privateJson(
        { error: "Form Teachers can only submit ratings for their own Form Class." },
        { status: 403 }
      );
    }

    const entries = Array.isArray(body.ratings) ? body.ratings : [];
    if (entries.length === 0) {
      return privateJson({ error: "No ratings submitted." }, { status: 400 });
    }

    // Verify all studentIds belong to targetClass
    const validClassStudents = await prisma.student.findMany({
      where: { status: "Active", currentClass: targetClass },
      select: { id: true },
    });
    const validIds = new Set(validClassStudents.map((s) => s.id));

    const raterId = teacher?.id || null;
    const raterName = teacher ? teacher.fullName : "School Admin";

    const ops = [];
    for (const item of entries) {
      const studentId = typeof item?.studentId === "string" ? item.studentId.trim() : "";
      if (!studentId || !validIds.has(studentId)) continue;
      const uniform = clampRating(item.uniform);
      const behavior = clampRating(item.behavior);
      const discipline = clampRating(item.discipline);
      const regularity = clampRating(item.regularity);
      const totalScore = uniform + behavior + discipline + regularity;
      const note = typeof item.note === "string" ? item.note.trim().slice(0, 160) : "";

      ops.push(
        prisma.studentDisciplineRating.upsert({
          where: { studentId_monthKey: { studentId, monthKey } },
          create: {
            studentId,
            className: targetClass,
            session: activeSession,
            monthKey,
            uniform,
            behavior,
            discipline,
            regularity,
            totalScore,
            note,
            ratedByTeacherId: raterId,
            ratedByName: raterName,
          },
          update: {
            className: targetClass,
            session: activeSession,
            uniform,
            behavior,
            discipline,
            regularity,
            totalScore,
            note,
            ratedByTeacherId: raterId,
            ratedByName: raterName,
          },
        })
      );
    }

    if (ops.length === 0) {
      return privateJson({ error: "No valid students in this class to save." }, { status: 400 });
    }

    await prisma.$transaction(ops);

    return privateJson({
      success: true,
      savedCount: ops.length,
      className: targetClass,
      monthKey,
    });
  } catch (error) {
    console.error("Save discipline ratings error:", error);
    return privateJson({ error: "Unable to save discipline ratings." }, { status: 500 });
  }
}
