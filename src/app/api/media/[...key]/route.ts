import { getSession, getStudentSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAuthorizedTeacher, canAccessClass, hasSchoolWideMonitoringAccess } from "@/lib/teacher-authz";
import { parseHomeworkPhotos } from "@/lib/homework-photos";
import { verifiedPortrait } from "@/lib/r2-storage";
import { allowedIds, wings, type Season } from "@/lib/teacher-awards";
import { canStudentVoteInTrack, isValidAwardTrack, parseFrozenSnapshotJson, parseStringArrayJson } from "@/lib/discipline-awards";

async function canReadMedia(key: string, params: URLSearchParams) {
  const path = "/api/media/" + key;
  const folder = key.split("/")[0];
  if (verifiedPortrait(path, params)) return true;
  const session = await getSession();
  if (session?.role === "admin") return true;
  const staff = session ? await getAuthorizedTeacher(session) : null;
  if (folder === "notices") {
    return Boolean(await prisma.notice.findFirst({
      where: { attachmentData: path, isActive: true, ...(staff ? {} : {category: {not: "Staff Only"}}), OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      select: { id: true },
    }));
  }
  const pupil = await getStudentSession();
  const student = pupil && await prisma.student.findFirst({
    where: { id: pupil.studentId, referenceId: pupil.referenceId, status: "Active" },
    select: { id: true, currentClass: true },
  });
  if (staff && hasSchoolWideMonitoringAccess(staff)) return true;
  if (folder === "homework") {
    if (!student && !staff) return false;
    const matches = await prisma.homework.findMany({
      where: { photoData: { contains: path } }, select: { className: true, photoData: true, teacherId: true },
    });
    return matches.some(h => parseHomeworkPhotos(h.photoData).includes(path) &&
      (h.className === student?.currentClass || (staff && (h.teacherId === staff.teacher?.id || canAccessClass(staff, h.className)))));
  }
  if (student && await prisma.certificateRequest.findFirst({
    where: { studentId: student.id, photoData: path }, select: { id: true },
  })) return true;
  if (folder === "teachers") {
    const owner = await prisma.teacher.findFirst({ where: { photoData: path, isActive: true }, select: { id: true } });
    if (!owner) return false;
    if (staff) return true; // verified staff directory
    const seasons = await prisma.teacherAwardSeason.findMany({ select: { state: true, session: true } });
    const current = student && await prisma.schoolSettings.findUnique({ where: { id: "main" }, select: { currentSession: true } });
    return seasons.some(row => {
      const state = row.state as unknown as Season;
      if (state.winners) return wings.some(w => state.winners?.[w] === owner.id);
      return row.session === current?.currentSession && state.round && wings.some(w => allowedIds(state, w).includes(owner.id));
    });
  }
  if (folder !== "students" && folder !== "corrections") return false;
  const owner = await prisma.student.findFirst({
    where: { photoData: path }, select: { id: true, currentClass: true },
  });
  if (owner && (student?.id === owner.id || (staff && canAccessClass(staff, owner.currentClass)))) return true;
  if (folder === "corrections" && student && await prisma.correctionRequest.findFirst({
    where: { studentId: student.id, requestedValue: path, fieldToCorrect: "photoData" }, select: { id: true },
  })) return true;
  // Match the existing Hall of Fame visibility without changing any ballots.
  const campaigns = await prisma.studentOfYearCampaign.findMany({
    where: { isArchived: false, status: { in: ["CROWNED", "ROUND1_OPEN", "ROUND2_OPEN"] } },
    select: { status: true, track: true, winnerStudentId: true, runnerUpIdsJson: true, frozenSnapshotJson: true,
      round1NomineesJson: true, round2FinalistsJson: true },
  });
  return campaigns.some(c => {
    const publicResult = c.status === "CROWNED";
    if (!publicResult && !staff && !(student && isValidAwardTrack(c.track) && canStudentVoteInTrack(student.currentClass, c.track))) return false;
    const ids = publicResult ? [c.winnerStudentId, ...parseStringArrayJson(c.runnerUpIdsJson)] :
      parseStringArrayJson(c.status === "ROUND1_OPEN" ? c.round1NomineesJson : c.round2FinalistsJson);
    const snapshot = parseFrozenSnapshotJson(c.frozenSnapshotJson);
    return ids.some(id => id && (snapshot?.nominees[id]?.photoData ?? (id === owner?.id ? path : null)) === path);
  });
}

import { fetchR2Object, isAllowedMediaKey } from "@/lib/r2-storage";

/**
 * Serves images stored in the private Cloudflare R2 bucket
 * (emphss-media). Database photo fields hold "/api/media/<key>"
 * references; this route fetches the object server-side with a
 * signed request so the bucket itself stays private.
 */
function mediaError(status: 404 | 502 | 503) {
  return new Response(status === 404 ? "Not found" : "Unable to load image", {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie, x-emphss-student-token" },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key: segments } = await context.params;
  const key = (segments ?? []).join("/");

  if (!isAllowedMediaKey(key)) {
    return mediaError(404);
  }

  try {
    if (!await canReadMedia(key, new URL(_request.url).searchParams)) {
      return mediaError(404);
    }
    const upstream = await fetchR2Object(key);
    if (upstream?.status === 404) return mediaError(404);
    if (!upstream?.ok || !upstream.body) return mediaError(503);

    const contentType =
      upstream.headers.get("content-type") || "image/jpeg";
    const contentLength = upstream.headers.get("content-length");

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Cache-Control": "private, no-store",
        Vary: "Cookie, x-emphss-student-token",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Media fetch error:", error);
    return mediaError(502);
  }
}
