import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import { CLASS_ORDER, PASSED_OUT_STATUS } from "@/lib/constants";
import { getCachedPublicSettings } from "@/lib/public-settings";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const isAdmin = session.role === "admin";
  const authz = !isAdmin ? await getAuthorizedTeacher(session) : null;
  if (!isAdmin && !authz?.teacher) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const roleSummary = (authz?.teacher?.roleSummary || "").toLowerCase();
  const canAccess =
    isAdmin ||
    hasSchoolWideMonitoringAccess(authz!) ||
    /accountant|fee/.test(roleSummary);

  if (!canAccess) {
    return privateJson(
      {
        error:
          "Access restricted to Admin, Principal, Record Section & Fee Section.",
      },
      { status: 403 }
    );
  }

  const settings = await getCachedPublicSettings();
  const activeSession = settings.currentSession || "2026-27";

  // Strictly track ONLY genuine School Exits (exitCategory = "LEFT_SCHOOL")
  // PLUS any officially Issued Transfer Certificates (TC) — deduplicated by referenceId!
  // And for New Admissions: scan Students (isNewAdmission), Fee Desk New Admissions (FeeBill), and Online Enquiries!
  const [
    activeStudents,
    passedOutCount,
    leftSchoolLogs,
    issuedTcRequests,
    feeDeskNewAdmissions,
    admissions,
  ] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active" },
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          currentClass: true,
          transportMode: true,
          isNewAdmission: true,
          academicYear: true,
          createdAt: true,
        },
      }),
      prisma.student.count({
        where: {
          OR: [{ status: "Passed Out" }, { currentClass: PASSED_OUT_STATUS }],
        },
      }),
      prisma.deletedStudentNotice.findMany({
        where: { exitCategory: "LEFT_SCHOOL" },
        orderBy: { deletedAt: "desc" },
        take: 150,
      }),
      prisma.certificateRequest.findMany({
        where: { certType: "tc", status: "Issued" },
        orderBy: { reviewedAt: "desc" },
        take: 150,
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          currentClass: true,
          rollNumber: true,
          refNumber: true,
          reviewedBy: true,
          reviewedAt: true,
          updatedAt: true,
        },
      }),
      prisma.feeBill.findMany({
        where: { billingMonth: {startsWith:"ADMISSION-FEE"}, isNewAdmission: true },
        orderBy: { createdAt: "desc" },
        take: 150,
        select: {
          id: true,
          studentId: true,
          sessionYear: true,
          studentNameSnapshot: true,
          fatherNameSnapshot: true,
          referenceIdSnapshot: true,
          classSnapshot: true,
          createdAt: true,
        },
      }),
      prisma.admissionEnquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          enquiryNo: true,
          sessionYear: true,
          studentName: true,
          fatherName: true,
          applyingClass: true,
          mobileNumber: true,
          transportNeeded: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

  const classMap = new Map<
    string,
    { active: number; van: number; local: number; left: number }
  >();
  for (const cls of CLASS_ORDER) {
    classMap.set(cls, { active: 0, van: 0, local: 0, left: 0 });
  }

  let totalVan = 0;
  let totalLocal = 0;
  const newAdmissionStudents: Array<{
    id: string;
    enquiryNo: string;
    sessionYear: string;
    studentName: string;
    fatherName: string;
    applyingClass: string;
    transportNeeded: boolean;
    status: string;
    createdAt: string;
  }> = [];

  for (const s of activeStudents) {
    const entry = classMap.get(s.currentClass) || {
      active: 0,
      van: 0,
      local: 0,
      left: 0,
    };
    entry.active += 1;
    if (s.transportMode === "School Transport") {
      entry.van += 1;
      totalVan += 1;
    } else {
      entry.local += 1;
      totalLocal += 1;
    }
    classMap.set(s.currentClass, entry);

    if (s.isNewAdmission) {
      newAdmissionStudents.push({
        id: `stu-${s.id}`,
        enquiryNo: s.referenceId,
        sessionYear: s.academicYear || activeSession,
        studentName: s.studentName,
        fatherName: s.fatherName,
        applyingClass: s.currentClass,
        transportNeeded: s.transportMode === "School Transport",
        status: "Approved",
        createdAt: s.createdAt.toISOString(),
      });
    }
  }

  // Merge genuine Left/TC logs + any officially Issued TC certificates (deduplicated by referenceId)
  const seenLeftRefs = new Set<string>();
  const combinedLeftRecords: Array<{
    id: string;
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    reason: string;
    deletedBy: string;
    deletedAt: string;
  }> = [];

  for (const d of leftSchoolLogs) {
    const key = d.referenceId.toUpperCase();
    if (seenLeftRefs.has(key)) continue;
    seenLeftRefs.add(key);
    combinedLeftRecords.push({
      id: d.id,
      referenceId: d.referenceId,
      studentName: d.studentName,
      fatherName: d.fatherName,
      currentClass: d.currentClass,
      rollNumber: d.rollNumber,
      reason: d.reason,
      deletedBy: d.deletedBy,
      deletedAt: d.deletedAt.toISOString(),
    });
  }

  for (const tc of issuedTcRequests) {
    const key = tc.referenceId.toUpperCase();
    if (seenLeftRefs.has(key)) continue;
    seenLeftRefs.add(key);
    combinedLeftRecords.push({
      id: `tc-${tc.id}`,
      referenceId: tc.referenceId,
      studentName: tc.studentName,
      fatherName: tc.fatherName,
      currentClass: tc.currentClass,
      rollNumber: tc.rollNumber,
      reason: `Transfer Certificate (TC) Issued${tc.refNumber ? ` • Ref: ${tc.refNumber}` : ""}`,
      deletedBy: tc.reviewedBy || "Record Section",
      deletedAt: (tc.reviewedAt || tc.updatedAt).toISOString(),
    });
  }

  combinedLeftRecords.sort(
    (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()
  );

  for (const d of combinedLeftRecords) {
    const entry = classMap.get(d.currentClass);
    if (entry) {
      entry.left += 1;
    }
  }

  const classBreakdown = CLASS_ORDER.map((cls) => {
    const stats = classMap.get(cls) || {
      active: 0,
      van: 0,
      local: 0,
      left: 0,
    };
    return {
      className: cls,
      ...stats,
    };
  }).filter((c) => c.active > 0 || c.left > 0);

  // Deduplicate Fee-Desk New Admissions (registered or unregistered) against Student rows
  const seenNewStuIds = new Set(
    activeStudents.filter((s) => s.isNewAdmission).map((s) => s.id)
  );
  const seenNewNameKeys = new Set(
    activeStudents
      .filter((s) => s.isNewAdmission)
      .map(
        (s) =>
          `${s.studentName.trim().toLowerCase()}__${s.currentClass.trim().toLowerCase()}`
      )
  );
  const feeDeskEntries: Array<{
    id: string;
    enquiryNo: string;
    sessionYear: string;
    studentName: string;
    fatherName: string;
    applyingClass: string;
    transportNeeded: boolean;
    status: string;
    createdAt: string;
  }> = [];

  for (const fb of feeDeskNewAdmissions) {
    if (!fb.studentId.startsWith("manual_") && seenNewStuIds.has(fb.studentId)) {
      continue;
    }
    const nameKey = `${fb.studentNameSnapshot.trim().toLowerCase()}__${fb.classSnapshot.trim().toLowerCase()}`;
    if (seenNewNameKeys.has(nameKey)) continue;
    seenNewNameKeys.add(nameKey);
    feeDeskEntries.push({
      id: `fee-adm-${fb.id}`,
      enquiryNo:
        fb.referenceIdSnapshot && fb.referenceIdSnapshot !== "UNREGISTERED"
          ? fb.referenceIdSnapshot
          : "FEE-ADMISSION",
      sessionYear: fb.sessionYear || activeSession,
      studentName: fb.studentNameSnapshot,
      fatherName: fb.fatherNameSnapshot || "Recorded at Fee Desk",
      applyingClass: fb.classSnapshot,
      transportNeeded: false,
      status: "Approved",
      createdAt: fb.createdAt.toISOString(),
    });
  }

  const combinedAdmissions = [
    ...newAdmissionStudents,
    ...feeDeskEntries,
    ...admissions.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
  ].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const approvedAdmissionsCount = combinedAdmissions.filter(
    (a) => a.status === "Approved"
  ).length;
  const pendingAdmissionsCount = combinedAdmissions.filter(
    (a) => a.status === "New" || a.status === "Contacted"
  ).length;

  return privateJson({
    session: activeSession,
    totals: {
      active: activeStudents.length,
      van: totalVan,
      local: totalLocal,
      leftCount: combinedLeftRecords.length,
      passedOutCount,
      approvedAdmissionsCount,
      pendingAdmissionsCount,
    },
    classBreakdown,
    leftStudents: combinedLeftRecords,
    recentAdmissions: combinedAdmissions,
  });
}
