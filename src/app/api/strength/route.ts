import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";
import {
  CLASS_ORDER,
  PASSED_OUT_STATUS,
  getAdmissionSessionForDate,
} from "@/lib/constants";
import { getCachedPublicSettings } from "@/lib/public-settings";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";

export const dynamic = "force-dynamic";

function isGraduatingClass(className: string): boolean {
  const c = String(className || "").trim();
  return c === "12th" || c.startsWith("12th (");
}

export async function GET(request: Request) {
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
  const defaultTargetSession = getAdmissionSessionForDate(activeSession);
  const requestedSession = (
    new URL(request.url).searchParams.get("session") || ""
  ).trim();

  // Fetch ALL Active Students, Left/TC logs, ALL Admission Bills (BOTH New & Re-Admission!),
  // Admission Payments (for receipt numbers & paid amounts), and Online Enquiries.
  const [
    activeStudents,
    passedOutCount,
    leftSchoolLogs,
    issuedTcRequests,
    allAdmissionBills,
    allAdmissionPayments,
    admissions,
  ] = await Promise.all([
    prisma.student.findMany({
      where: { status: "Active" },
      select: {
        id: true,
        referenceId: true,
        rollNumber: true,
        studentName: true,
        fatherName: true,
        mobileNumber: true,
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
      where: { billingMonth: "ADMISSION-FEE" },
      orderBy: { updatedAt: "desc" },
      take: 600,
      select: {
        id: true,
        studentId: true,
        sessionYear: true,
        totalAmount: true,
        concessionAmount: true,
        status: true,
        isNewAdmission: true,
        studentNameSnapshot: true,
        fatherNameSnapshot: true,
        referenceIdSnapshot: true,
        classSnapshot: true,
        createdBy: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.feePayment.findMany({
      where: { billingMonth: "ADMISSION-FEE", status: "CONFIRMED" },
      orderBy: { createdAt: "desc" },
      take: 600,
      select: {
        billId: true,
        sessionYear: true,
        amount: true,
        receiptNo: true,
        paymentDate: true,
        paymentMode: true,
      },
    }),
    prisma.admissionEnquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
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

  // Build available admission sessions list cleanly (newest first)
  const sessionSet = new Set<string>([activeSession, defaultTargetSession]);
  for (const b of allAdmissionBills) {
    if (b.sessionYear && /^\d{4}-\d{2}$/.test(b.sessionYear)) {
      sessionSet.add(b.sessionYear);
    }
  }
  for (const a of admissions) {
    if (a.sessionYear && /^\d{4}-\d{2}$/.test(a.sessionYear)) {
      sessionSet.add(a.sessionYear);
    }
  }
  const availableSessions = Array.from(sessionSet).sort((a, b) =>
    b.localeCompare(a)
  );

  // Pick requested session if valid; otherwise auto-pick the latest session that has recorded Admissions
  // (or defaultTargetSession if none yet) so a 2027-28 Re-Admission shows up IMMEDIATELY!
  const latestSessionWithBills =
    allAdmissionBills
      .map((b) => b.sessionYear)
      .filter((s) => /^\d{4}-\d{2}$/.test(s))
      .sort((a, b) => b.localeCompare(a))[0] || "";

  const admissionSession =
    requestedSession && /^\d{4}-\d{2}$/.test(requestedSession)
      ? requestedSession
      : latestSessionWithBills || defaultTargetSession || activeSession;

  // Map paid amounts & latest receipt by (billId + sessionYear)
  const paidByBill = new Map<
    string,
    { paid: number; receiptNo: string; paymentDate: string; paymentMode: string }
  >();
  for (const p of allAdmissionPayments) {
    if (p.sessionYear !== admissionSession) continue;
    const cur = paidByBill.get(p.billId);
    if (!cur) {
      paidByBill.set(p.billId, {
        paid: p.amount,
        receiptNo: p.receiptNo,
        paymentDate: p.paymentDate,
        paymentMode: p.paymentMode,
      });
    } else {
      cur.paid += p.amount;
    }
  }

  const activeStuById = new Map(activeStudents.map((s) => [s.id, s]));

  // Track confirmed New Admissions and Re-Admissions for `admissionSession`
  const newAdmittedStuIds = new Set<string>();
  const reAdmittedStuIds = new Set<string>();

  interface AdmissionFeedRow {
    id: string;
    enquiryNo: string;
    sessionYear: string;
    studentName: string;
    fatherName: string;
    applyingClass: string;
    mobileNumber: string;
    transportNeeded: boolean;
    admissionType: "NEW" | "READMISSION" | "ENQUIRY";
    status: string;
    receiptNo?: string;
    paidAmount?: number;
    admissionTotal?: number;
    createdAt: string;
  }

  const confirmedRows: AdmissionFeedRow[] = [];
  const seenConfirmedStuIds = new Set<string>();
  const seenNewNameKeys = new Set<string>();

  // 1. Process ALL Fee-Desk Admission Bills (BOTH New Admissions AND Re-Admissions!) for `admissionSession`
  const sessionBills = allAdmissionBills.filter(
    (b) => b.sessionYear === admissionSession
  );

  for (const fb of sessionBills) {
    const liveStu = activeStuById.get(fb.studentId);
    const isNew = Boolean(fb.isNewAdmission);
    if (isNew) {
      newAdmittedStuIds.add(fb.studentId);
    } else {
      reAdmittedStuIds.add(fb.studentId);
    }
    seenConfirmedStuIds.add(fb.studentId);

    const stuName = liveStu?.studentName || fb.studentNameSnapshot;
    const clsName = liveStu?.currentClass || fb.classSnapshot;
    const nameKey = `${stuName.trim().toLowerCase()}__${clsName.trim().toLowerCase()}`;
    if (isNew) seenNewNameKeys.add(nameKey);

    const payInfo = paidByBill.get(fb.id);
    confirmedRows.push({
      id: `fee-adm-${fb.id}`,
      enquiryNo:
        liveStu?.referenceId ||
        (fb.referenceIdSnapshot && fb.referenceIdSnapshot !== "UNREGISTERED"
          ? fb.referenceIdSnapshot
          : isNew
            ? "NEW-ADM"
            : "RE-ADM"),
      sessionYear: fb.sessionYear || admissionSession,
      studentName: stuName,
      fatherName: liveStu?.fatherName || fb.fatherNameSnapshot || "—",
      applyingClass: clsName,
      mobileNumber: liveStu?.mobileNumber || "",
      transportNeeded: liveStu?.transportMode === "School Transport",
      admissionType: isNew ? "NEW" : "READMISSION",
      status: "Confirmed",
      receiptNo: payInfo?.receiptNo || "",
      paidAmount: payInfo?.paid ?? 0,
      admissionTotal: fb.totalAmount,
      createdAt: (fb.updatedAt || fb.createdAt).toISOString(),
    });
  }

  // 2. Include any Active Student registered directly as New Admission for `admissionSession` (not already in FeeBill)
  for (const s of activeStudents) {
    if (!s.isNewAdmission) continue;
    if ((s.academicYear || activeSession) !== admissionSession) continue;
    if (seenConfirmedStuIds.has(s.id)) continue;
    const nameKey = `${s.studentName.trim().toLowerCase()}__${s.currentClass.trim().toLowerCase()}`;
    if (seenNewNameKeys.has(nameKey)) continue;

    newAdmittedStuIds.add(s.id);
    seenConfirmedStuIds.add(s.id);
    seenNewNameKeys.add(nameKey);
    confirmedRows.push({
      id: `stu-${s.id}`,
      enquiryNo: s.referenceId,
      sessionYear: s.academicYear || admissionSession,
      studentName: s.studentName,
      fatherName: s.fatherName,
      applyingClass: s.currentClass,
      mobileNumber: s.mobileNumber,
      transportNeeded: s.transportMode === "School Transport",
      admissionType: "NEW",
      status: "Confirmed",
      createdAt: s.createdAt.toISOString(),
    });
  }

  // 3. Online Admission Enquiries for `admissionSession`
  const sessionEnquiries: AdmissionFeedRow[] = admissions
    .filter((a) => !a.sessionYear || a.sessionYear === admissionSession)
    .map((a) => ({
      id: a.id,
      enquiryNo: a.enquiryNo,
      sessionYear: a.sessionYear || admissionSession,
      studentName: a.studentName,
      fatherName: a.fatherName,
      applyingClass: a.applyingClass,
      mobileNumber: a.mobileNumber,
      transportNeeded: a.transportNeeded,
      admissionType: "ENQUIRY" as const,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    }));

  const combinedAdmissions = [...confirmedRows, ...sessionEnquiries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Class-Wise Strength + New Admissions + Re-Admitted + Pending Old Students (Nursery–11th)
  const classMap = new Map<
    string,
    {
      active: number;
      van: number;
      local: number;
      left: number;
      newAdmissions: number;
      reAdmitted: number;
      pendingReAdmission: number;
    }
  >();
  for (const cls of CLASS_ORDER) {
    classMap.set(cls, {
      active: 0,
      van: 0,
      local: 0,
      left: 0,
      newAdmissions: 0,
      reAdmitted: 0,
      pendingReAdmission: 0,
    });
  }

  let totalVan = 0;
  let totalLocal = 0;

  const pendingOldStudents: Array<{
    id: string;
    referenceId: string;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    currentClass: string;
    mobileNumber: string;
    transportMode: string;
  }> = [];

  for (const s of activeStudents) {
    const entry = classMap.get(s.currentClass) || {
      active: 0,
      van: 0,
      local: 0,
      left: 0,
      newAdmissions: 0,
      reAdmitted: 0,
      pendingReAdmission: 0,
    };
    entry.active += 1;
    if (s.transportMode === "School Transport") {
      entry.van += 1;
      totalVan += 1;
    } else {
      entry.local += 1;
      totalLocal += 1;
    }

    if (newAdmittedStuIds.has(s.id)) {
      entry.newAdmissions += 1;
    } else if (reAdmittedStuIds.has(s.id)) {
      entry.reAdmitted += 1;
    } else if (!isGraduatingClass(s.currentClass)) {
      // Existing continuing student (Nursery–11th) who has NOT yet confirmed Re-Admission!
      entry.pendingReAdmission += 1;
      pendingOldStudents.push({
        id: s.id,
        referenceId: s.referenceId,
        rollNumber: s.rollNumber,
        studentName: s.studentName,
        fatherName: s.fatherName,
        currentClass: s.currentClass,
        mobileNumber: s.mobileNumber,
        transportMode: s.transportMode,
      });
    }

    classMap.set(s.currentClass, entry);
  }

  // Also count any unregistered/manual Fee-Desk New Admissions in class breakdown
  for (const r of confirmedRows) {
    if (r.admissionType === "NEW" && r.id.startsWith("fee-adm-")) {
      const fbId = r.id.slice("fee-adm-".length);
      const fb = sessionBills.find((b) => b.id === fbId);
      if (fb && !activeStuById.has(fb.studentId)) {
        const entry = classMap.get(r.applyingClass);
        if (entry) entry.newAdmissions += 1;
      }
    }
  }

  // Sort pending old students cleanly by CLASS_ORDER then Roll Number
  const classOrderIndex = new Map<string, number>(
    CLASS_ORDER.map((c, i) => [c, i])
  );
  pendingOldStudents.sort((a, b) => {
    const ca = classOrderIndex.get(a.currentClass) ?? 999;
    const cb = classOrderIndex.get(b.currentClass) ?? 999;
    if (ca !== cb) return ca - cb;
    if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
    return a.studentName.localeCompare(b.studentName);
  });

  // Merge genuine Left/TC logs + Issued TC certificates (deduplicated by referenceId)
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
      newAdmissions: 0,
      reAdmitted: 0,
      pendingReAdmission: 0,
    };
    return {
      className: cls,
      isGraduatingClass: isGraduatingClass(cls),
      ...stats,
    };
  }).filter(
    (c) =>
      c.active > 0 ||
      c.left > 0 ||
      c.newAdmissions > 0 ||
      c.reAdmitted > 0
  );

  const newAdmissionsCount = confirmedRows.filter(
    (r) => r.admissionType === "NEW"
  ).length;
  const reAdmissionsCount = confirmedRows.filter(
    (r) => r.admissionType === "READMISSION"
  ).length;
  const totalConfirmedAdmissions = newAdmissionsCount + reAdmissionsCount;
  const graduating12thCount = activeStudents.filter((s) =>
    isGraduatingClass(s.currentClass)
  ).length;
  const pendingReAdmissionsCount = pendingOldStudents.length;
  const eligibleOldStudentsCount = reAdmissionsCount + pendingReAdmissionsCount;
  const reAdmissionPct =
    eligibleOldStudentsCount > 0
      ? Math.round((reAdmissionsCount / eligibleOldStudentsCount) * 100)
      : 0;
  const pendingEnquiriesCount = sessionEnquiries.filter(
    (a) => a.status === "New" || a.status === "Contacted"
  ).length;

  return privateJson({
    session: activeSession,
    admissionSession,
    availableSessions,
    totals: {
      active: activeStudents.length,
      van: totalVan,
      local: totalLocal,
      leftCount: combinedLeftRecords.length,
      passedOutCount,
      graduating12thCount,
      approvedAdmissionsCount: totalConfirmedAdmissions,
      newAdmissionsCount,
      reAdmissionsCount,
      pendingReAdmissionsCount,
      eligibleOldStudentsCount,
      reAdmissionPct,
      pendingAdmissionsCount: pendingEnquiriesCount,
    },
    classBreakdown,
    pendingOldStudents,
    leftStudents: combinedLeftRecords,
    recentAdmissions: combinedAdmissions,
  });
}
