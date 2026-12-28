import {operationalSession,getSessionMonths} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { portalNotificationData, pushStoredNotification } from "@/lib/web-push";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import {
  decodeCertificateRemarks,
  encodeCertificateRemarks,
  sanitizeAdmissionNumber,
} from "@/lib/certificate-meta";

function isRecordOfficeOrAdmin(
  authz: Awaited<ReturnType<typeof getAuthorizedTeacher>>
): boolean {
  if (!authz) return false;
  if (authz.isAdmin) return true;
  const role = (authz.teacher?.roleSummary || "").toLowerCase();
  return /record|office|administrative/.test(role);
}

function isPrincipalRole(
  authz: Awaited<ReturnType<typeof getAuthorizedTeacher>>
): boolean {
  if (!authz || authz.isAdmin) return false;
  const role = (authz.teacher?.roleSummary || "").toLowerCase();
  return /\bprincipal\b/.test(role);
}

function certLabel(type: string): string {
  if (type === "character") return "Character Certificate";
  if (type === "tc") return "Transfer Certificate (TC)";
  if (type === "provisional") return "Provisional / Pass Certificate";
  if (type === "dob") return "Date of Birth (DOB) Certificate";
  if (type === "nodues") return "Fee Clearance / No-Dues Certificate";
  return "Bonafide Certificate";
}

function mayDelete(authz:Awaited<ReturnType<typeof getAuthorizedTeacher>>) {
  return !!authz && (authz.isAdmin || (authz.teacher?.id==="cmwwzv3970008kz08dupztwfh" && isRecordOfficeOrAdmin(authz)));
}

export async function GET(request:Request) {
  const [staffSession, stuSession] = await Promise.all([
    getSession(),
    getStudentSession(),
  ]);

  // 1. Record Section (Mr. Khalid), Admin -> Full queue; Principal -> Read-Only view
  if (new URL(request.url).searchParams.get("scope")!=="mine" && staffSession && (staffSession.role === "admin" || staffSession.role === "teacher")) {
    const authz = await getAuthorizedTeacher(staffSession);
    const canManage = isRecordOfficeOrAdmin(authz);
    const canView = canManage || isPrincipalRole(authz);
    if (!canView) {
      return privateJson(
        { error: "Only Record Section (Mr. Khalid), Principal, and Admin can access certificate requests." },
        { status: 403 }
      );
    }

    const items = await prisma.certificateRequest.findMany({
      orderBy: [{ createdAt: "desc" }],

    });

    // Localhost-only demo preview when no real certificate requests exist yet
    if (process.env.NODE_ENV !== "production" && items.length === 0) {
      const nowIso = new Date().toISOString();
      return privateJson({
        role: staffSession.role,
        readOnly: !canManage,
        items: [
          {
            id: "demo-cert-pending-fee",
            studentId: "demo-stu-1",
            referenceId: "EMPHSS-014",
            studentName: "MOHD ARSLAN (DEMO)",
            fatherName: "ABDUL RASHID",
            motherName: "SHAMEEMA BEGUM",
            gender: "Male",
            dateOfBirth: "2012-05-14",
            currentClass: "Class 8th",
            rollNumber: 14,
            academicYear: "2026-27",
            address: "BAWLI, THANA MANDI, RAJOURI",
            photoData: null,
            certType: "bonafide",
            purpose: "NSP Scholarship Verification",
            status: "Pending",
            refNumber: "",
            issueDate: "",
            remarks: "",
            reviewedBy: null,
            reviewedAt: null,
            feePendingAmount: 2000,
            feeCleared: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          {
            id: "demo-cert-cleared",
            studentId: "demo-stu-2",
            referenceId: "EMPHSS-007",
            studentName: "AAYAT FATIMA (DEMO)",
            fatherName: "TARIQ MEHMOOD",
            motherName: "NAZIA KOUSER",
            gender: "Female",
            dateOfBirth: "2013-08-22",
            currentClass: "Class 7th",
            rollNumber: 7,
            academicYear: "2026-27",
            address: "SAAJ, THANA MANDI, RAJOURI",
            photoData: null,
            certType: "character",
            purpose: "Official Record / Admission",
            status: "Pending",
            refNumber: "",
            issueDate: "",
            remarks: "",
            reviewedBy: null,
            reviewedAt: null,
            feePendingAmount: 0,
            feeCleared: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
      });
    }

    // Compute live Fee Pending Balance across ALL active school students
    // so Record Section (Mr. Khalid) can verify fee clearance for ANY student —
    // AND accurately distinguish "Fee Not Set" from "Fee Cleared ✓"!
    const {currentSession}=await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"},select:{currentSession:true}});
    const sessionYear=operationalSession(currentSession);
    const months=getSessionMonths(sessionYear);
    const [activeStudents, allBills, allPayments, allRates] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active" },
        orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }, { studentName: "asc" }],
        select: {
          id: true,
          referenceId: true,
          studentName: true,
          fatherName: true,
          motherName: true,
          gender: true,
          dateOfBirth: true,
          currentClass: true,
          rollNumber: true,
          academicYear: true,
          address: true,
          photoData: true,
          transportMode: true,
          vehicleRoute: true,
        },
      }),
      prisma.feeBill.findMany({where:{sessionYear},
        select: { studentId: true, totalAmount: true, concessionAmount: true },
      }),
      prisma.feePayment.findMany({
        where: { status: "CONFIRMED",sessionYear },
        select: { studentId: true, amount: true },
      }),
      prisma.studentFeeRate.findMany({where:{effectiveMonth:{gte:months[0].ym,lte:months[11].ym}},
        select: { studentId: true },
      }),
    ]);

    const billedByStu = new Map<string, number>();
    const billCountByStu = new Map<string, number>();
    for (const b of allBills) {
      const net = Math.max(0, (b.totalAmount || 0) - (b.concessionAmount || 0));
      billedByStu.set(b.studentId, (billedByStu.get(b.studentId) || 0) + net);
      billCountByStu.set(b.studentId, (billCountByStu.get(b.studentId) || 0) + 1);
    }

    const paidByStu = new Map<string, number>();
    for (const p of allPayments) {
      paidByStu.set(p.studentId, (paidByStu.get(p.studentId) || 0) + (p.amount || 0));
    }

    const rateStuSet = new Set(allRates.map((r) => r.studentId));

    const getPendingFor = (sid: string) =>
      Math.max(0, (billedByStu.get(sid) || 0) - (paidByStu.get(sid) || 0));

    const hasFeeSetupFor = (sid: string) =>
      rateStuSet.has(sid) ||
      (billCountByStu.get(sid) || 0) > 0 ||
      (paidByStu.get(sid) || 0) > 0;

    const studentFeeRoster = activeStudents.map((s) => ({
      studentId: s.id,
      refId: s.referenceId,
      name: s.studentName,
      fatherName: s.fatherName,
      motherName: s.motherName,
      gender: s.gender,
      dateOfBirth: s.dateOfBirth,
      className: s.currentClass,
      rollNumber: s.rollNumber,
      academicYear: s.academicYear,
      address: s.address,
      photoData:
        s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
      transportMode: s.transportMode,
      vehicleRoute: s.vehicleRoute || "",
      hasFeeSetup: hasFeeSetupFor(s.id),
      totalBilled: billedByStu.get(s.id) || 0,
      totalPaid: paidByStu.get(s.id) || 0,
      dueAmount: getPendingFor(s.id),
    }));

    return privateJson({
      role: staffSession.role,
      currentSession,
      readOnly: !canManage,
      canDelete:mayDelete(authz),
      studentFeeRoster,
      items: items.map((r) => {
        const feePendingAmount = getPendingFor(r.studentId);
        const decoded = decodeCertificateRemarks(r.remarks);
        return {
          ...r,
          remarks: decoded.remarks,
          admissionNumber: decoded.admissionNumber,
          feePendingAmount,
          feeCleared: feePendingAmount === 0,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
          reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        };
      }),
    });
  }

  // 2. Logged-in Student -> ONLY their own requests & issued certificates
  if (stuSession) {
    const items = await prisma.certificateRequest.findMany({
      where: { studentId: stuSession.studentId },
      orderBy: { createdAt: "desc" },

    });

    return privateJson({
      role: "student",
      items: items.map((r) => {
        const decoded = decodeCertificateRemarks(r.remarks);
        return {
          ...r,
          remarks: decoded.remarks,
          admissionNumber: decoded.admissionNumber,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
          reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        };
      }),
    });
  }

  return privateJson(
    { error: "Please log in with your Student ID first." },
    { status: 401 }
  );
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const stuSession = await getStudentSession();
  if (!stuSession) {
    return privateJson(
      { error: "Please log in with your Student ID to request a certificate." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const rawType = typeof body.certType === "string" ? body.certType.trim().toLowerCase() : "bonafide";
    const allowedCertTypes = new Set([
      "bonafide",
      "character",
      "tc",
      "provisional",
      "dob",
      "nodues",
    ]);
    const certType = allowedCertTypes.has(rawType) ? rawType : "bonafide";
    const purpose =
      typeof body.purpose === "string" ? body.purpose.trim().slice(0, 200) : "";

    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { certificatesOpen: true,currentSession:true },
    });
    if (settings && settings.certificatesOpen === false) {
      return privateJson(
        {
          error:
            "Online certificate applications are currently closed by School Admin. Please contact the Record Office.",
        },
        { status: 403 }
      );
    }

    const student = await prisma.student.findUnique({
      where: { id: stuSession.studentId },
    });

    if (!student || student.status !== "Active") {
      return privateJson(
        { error: "Only active verified students can request official certificates." },
        { status: 403 }
      );
    }

    const created = await prisma.$transaction(async tx => {
      // Serialize requests for this pupil, even across multiple browser tabs.
      const active = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Student" WHERE id = ${student.id} AND status = 'Active' AND NOT "portalAccessRevoked" FOR UPDATE`;
      if (!active.length) return false;
      // Prevent duplicate pending request of same type
      const existingPending = await tx.certificateRequest.findFirst({
        where: {
          studentId: student.id,
          certType,
          status: "Pending",
        },
      });

      if (existingPending) return null;
      return tx.certificateRequest.create({
        data: {
          studentId: student.id,
          referenceId: student.referenceId,
          studentName: student.studentName,
          fatherName: student.fatherName,
          motherName: student.motherName,
          gender: student.gender,
          dateOfBirth: student.dateOfBirth,
          currentClass: student.currentClass,
          rollNumber: student.rollNumber,
          academicYear: settings?.currentSession || student.academicYear,
          address: student.address,
          photoData: student.photoData,
          certType,
          purpose: purpose || "Official Use",
          status: "Pending",
        },
      });
    });
    if (created === false) return privateJson({ error: "Student access changed." }, { status: 403 });
    if (!created) {
      return privateJson(
        {
          error: `Your ${certLabel(certType)} request is already pending at the Record Office.`,
        },
        { status: 409 }
      );
    }

    invalidateAdminOverview();
    return privateJson(
      {
        request: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          reviewedAt: null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/certificates error:", err);
    return privateJson(
      { error: "Failed to submit certificate request." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return privateJson({ error: "Unauthorized." }, { status: 401 });
  }

  const authz = await getAuthorizedTeacher(session);
  if (!isRecordOfficeOrAdmin(authz)) {
    return privateJson(
      { error: "Only Record Section (Mr. Khalid) and Admin can issue certificates." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const action = body.action;
    if (action !== "issue" && action !== "reject") {
      return privateJson({ error: "Select an action." }, { status: 400 });
    }
    const refNumber =
      typeof body.refNumber === "string" ? body.refNumber.trim().slice(0, 80) : "";
    const editedPurpose =
      typeof body.purpose === "string" && body.purpose.trim().length > 0
        ? body.purpose.trim().slice(0, 180)
        : "";
    const issueDate =
      typeof body.issueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.issueDate)
        ? body.issueDate
        : new Date().toISOString().slice(0, 10);
    const remarks =
      typeof body.remarks === "string" ? body.remarks.trim().slice(0, 240) : "";
    const admissionNumber = sanitizeAdmissionNumber(body.admissionNumber);
    const hasRollInput =
      body.rollNumber !== undefined &&
      body.rollNumber !== null &&
      String(body.rollNumber).trim() !== "";
    const parsedRoll = hasRollInput
      ? Number.parseInt(String(body.rollNumber).trim(), 10)
      : null;
    if (
      hasRollInput &&
      (parsedRoll === null || Number.isNaN(parsedRoll) || parsedRoll < 0 || parsedRoll > 9999)
    ) {
      return privateJson(
        { error: "Enter a valid Roll Number (0–9999)." },
        { status: 400 }
      );
    }

    if (!id) {
      return privateJson({ error: "Request ID is required." }, { status: 400 });
    }

    const existing = await prisma.certificateRequest.findUnique({ where: { id } });
    if (!existing) {
      return privateJson({ error: "Certificate request not found." }, { status: 404 });
    }

    const reviewerName = authz?.isAdmin
      ? "School Administration"
      : authz?.teacher?.fullName || "Record Section";

    const storedRemarks = encodeCertificateRemarks(remarks, admissionNumber);
    const resolvedRollNumber =
      parsedRoll !== null ? parsedRoll : existing.rollNumber;

    const result = await prisma.$transaction(async tx => {
      const [updated] = await tx.certificateRequest.updateManyAndReturn({
        where: { id, status: "Pending" },
        data: {
          status: action === "issue" ? "Issued" : "Rejected",
          purpose: editedPurpose || existing.purpose,
          refNumber: action === "issue" ? refNumber : existing.refNumber,
          issueDate: action === "issue" ? issueDate : existing.issueDate,
          rollNumber: resolvedRollNumber,
          remarks: storedRemarks,
          reviewedBy: reviewerName,
          reviewedAt: new Date(),
        },
      });

      if (!updated) return null;
      if (action === "issue" && existing.certType === "tc") {
        const alreadyLogged = await tx.deletedStudentNotice.findFirst({
          where: {
            studentId: existing.studentId,
            exitCategory: "LEFT_SCHOOL",
          },
          select: { id: true },
        });
        if (!alreadyLogged) {
          await tx.deletedStudentNotice.create({
            data: {
              studentId: existing.studentId,
              referenceId: existing.referenceId,
              studentName: existing.studentName,
              fatherName: existing.fatherName,
              currentClass: existing.currentClass,
              rollNumber: existing.rollNumber,
              exitCategory: "LEFT_SCHOOL",
              reason: `Transfer Certificate (TC) Issued${refNumber ? ` • Ref: ${refNumber}` : ""}`,
              deletedBy: reviewerName,
            },
          });
        }
        await tx.student.updateMany({
          where: { id: existing.studentId, status: "Active" },
          data: { status: "Left" },
        });
      }
      const notification = await tx.portalNotification.create({ data: portalNotificationData({
        targetType: "STUDENT",
        targetValue: existing.referenceId,
        title:
          action === "issue"
            ? `${certLabel(existing.certType)} Ready for Collection!`
            : `${certLabel(existing.certType)} Request Update`,
        message:
          action === "issue"
            ? `Your ${certLabel(existing.certType)}${refNumber ? ` (Ref: ${refNumber})` : ""} is signed and ready at the EMPHSS School Office (Record Section). Please visit school during working hours to collect your original copy.`
            : `Record Office note: ${remarks || "Please visit the Record Office for verification."}`,
        category: "GENERAL",
        senderName: reviewerName,
        linkUrl: "/student?tab=certificates&request="+encodeURIComponent(id),
      }) });
      return { updated, notification };
    });
    if (!result) return privateJson({ error: "This request has already been processed. Refresh the queue." }, { status: 409 });
    const { updated, notification } = result;
    await pushStoredNotification(notification);
    invalidateAdminOverview();
    const decodedUpdated = decodeCertificateRemarks(updated.remarks);
    return privateJson({
      request: {
        ...updated,
        remarks: decodedUpdated.remarks,
        admissionNumber: decodedUpdated.admissionNumber,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        reviewedAt: updated.reviewedAt ? updated.reviewedAt.toISOString() : null,
      },
    });
  } catch (err) {
    console.error("PATCH /api/certificates error:", err);
    return privateJson(
      { error: "Failed to update certificate request." },
      { status: 500 }
    );
  }
}

export async function DELETE(request:Request){
  if(!verifySameOrigin(request))return privateJson({error:"Invalid origin."},{status:403});
  const session=await getSession();
  if(!session || !mayDelete(await getAuthorizedTeacher(session)))
    return privateJson({error:"Only Admin and the designated record officer can delete certificates."},{status:403});
  const body=await request.json().catch(()=>null);
  if(typeof body?.id!=="string" || !body.id || typeof body.updatedAt!=="string")
    return privateJson({error:"Select a certificate and refresh its status."},{status:400});
  const deleted=await prisma.$transaction(async tx=>{
    const item=await tx.certificateRequest.findUnique({where:{id:body.id}});
    if(!item || item.updatedAt.toISOString()!==body.updatedAt)return false;
    const result=await tx.certificateRequest.deleteMany({where:{id:item.id,updatedAt:item.updatedAt}});
    if(!result.count)return false;
    // Only the notification belonging to this request. Student photos and enrolment remain intact.
    await tx.portalNotification.deleteMany({where:{targetType:"STUDENT",targetValue:item.referenceId,
      linkUrl:"/student?tab=certificates&request="+encodeURIComponent(item.id)}});
    return true;
  });
  if(!deleted)return privateJson({error:"Certificate changed or was already removed. Refresh and check again."},{status:409});
  invalidateAdminOverview();
  return privateJson({deleted:true});
}
