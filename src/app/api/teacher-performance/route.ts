import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import {
  canViewAllStaffPerformance,
  getAuthorizedTeacher,
  isPrincipalRole,
} from "@/lib/teacher-authz";
import { computeTeachersPerformance } from "@/lib/teacher-performance";
import type { Season } from "@/lib/teacher-awards";

export const dynamic = "force-dynamic";

function getCurrentIstMonth(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .slice(0, 7);
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!authz) {
    return privateJson(
      { error: "Please verify your Teacher Profile PIN first." },
      { status: 403 }
    );
  }

  const canViewAll = canViewAllStaffPerformance(authz);
  const canRateTeachers =
    !authz.isAdmin && isPrincipalRole(authz.teacher?.roleSummary);
  const { searchParams } = new URL(request.url);
  const rawMonth = (searchParams.get("month") || "").trim();
  const billingMonth = /^\d{4}-\d{2}$/.test(rawMonth)
    ? rawMonth
    : getCurrentIstMonth();

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true },
  });
  const currentSession = settings?.currentSession || "2026-27";

  const teacherWhere = canViewAll
    ? { isActive: true }
    : { id: authz.teacher?.id || "__none__", isActive: true };

  const scopedTeacherId = canViewAll ? undefined : authz.teacher?.id;

  const [
    teachers,
    supportStaff,
    leaves,
    adjustments,
    awardRolls,
    distinctAdjMonths,
    awardSeasonRow,
  ] = await Promise.all([
    prisma.teacher.findMany({
      where: teacherWhere,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        teacherCode: true,
        fullName: true,
        roleSummary: true,
        classesTaught: true,
        formTeacherClass: true,
        subjects: true,
        photoData: true,
        isActive: true,
      },
    }),
    canViewAll
      ? prisma.supportStaff.findMany({
          where: { isActive: true },
          orderBy: { fullName: "asc" },
          select: {
            id: true,
            staffCode: true,
            fullName: true,
            staffType: true,
            isActive: true,
          },
        })
      : Promise.resolve([]),
    prisma.teacherLeave.findMany({
      where: {
        status: "Approved",
        ...(scopedTeacherId ? { teacherId: scopedTeacherId } : {}),
      },
      select: {
        id: true,
        teacherId: true,
        leaveType: true,
        fromDate: true,
        toDate: true,
        status: true,
        reason: true,
      },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      where: {
        billingMonth,
        ...(scopedTeacherId ? { teacherId: scopedTeacherId } : {}),
      },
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
    }),
    prisma.awardRoll.findMany({
      where: { session: currentSession, isPublished: true },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        className: true,
        examName: true,
        session: true,
        maxMarksPerSubject: true,
        passMarksPerSubject: true,
        subjectsJson: true,
        marksJson: true,
        isPublished: true,
        updatedAt: true,
      },
    }),
    prisma.teacherSalaryAdjustment.findMany({
      distinct: ["billingMonth"],
      select: { billingMonth: true },
      orderBy: { billingMonth: "desc" },
      take: 12,
    }),
    prisma.teacherAwardSeason.findUnique({
      where: { session: currentSession },
      select: { state: true },
    }),
  ]);

  const seasonState = (awardSeasonRow?.state || {}) as Season;
  const principalReviews = seasonState.reviews || {};

  // Resolve Principal reviewer names cleanly for both "school" and "self" views
  const reviewerNames: Record<string, string> = {};
  for (const t of teachers) {
    reviewerNames[t.id] = t.fullName;
  }
  const missingReviewerIds = new Set<string>();
  const targetTeacherIds = new Set(teachers.map((t) => t.id));
  for (const [targetId, byReviewer] of Object.entries(principalReviews)) {
    if (!targetTeacherIds.has(targetId) || !byReviewer) continue;
    for (const reviewerId of Object.keys(byReviewer)) {
      if (!reviewerNames[reviewerId]) {
        missingReviewerIds.add(reviewerId);
      }
    }
  }
  if (missingReviewerIds.size > 0) {
    const reviewers = await prisma.teacher.findMany({
      where: { id: { in: Array.from(missingReviewerIds) } },
      select: { id: true, fullName: true },
    });
    for (const r of reviewers) {
      reviewerNames[r.id] = r.fullName;
    }
  }

  const { teachers: performanceRows, overview } = computeTeachersPerformance({
    teachers,
    supportStaff,
    leaves,
    adjustments,
    awardRolls,
    billingMonth,
    currentSession,
    principalReviews,
    reviewerNames,
    viewerTeacherId: authz.teacher?.id ?? null,
  });

  const monthSet = new Set<string>([getCurrentIstMonth(), billingMonth]);
  for (const m of distinctAdjMonths) {
    if (/^\d{4}-\d{2}$/.test(m.billingMonth)) {
      monthSet.add(m.billingMonth);
    }
  }
  const availableMonths = Array.from(monthSet).sort((a, b) =>
    b.localeCompare(a)
  );

  return privateJson({
    scope: canViewAll ? "school" : "self",
    canRateTeachers,
    isAdminViewer: authz.isAdmin,
    viewerTeacherId: authz.teacher?.id ?? null,
    currentSession,
    billingMonth,
    availableMonths,
    overview,
    teachers: performanceRows,
  });
}
