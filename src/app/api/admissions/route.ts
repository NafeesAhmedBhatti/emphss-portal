import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  canManageAdmissions,
  getAuthorizedTeacher,
  isPrincipalRole,
} from "@/lib/teacher-authz";
import { isLocalFeeSandboxEnabled } from "@/lib/local-fee-sandbox";
import { CLASS_ORDER, getAdmissionSessionForDate,getSessionMonths } from "@/lib/constants";
import {
  findDuplicateActiveEnquiry,
  findMatchingActiveStudent,
} from "@/lib/admission-guard";
import { revalidatePath } from "next/cache";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { createNotificationAndDispatchPush } from "@/lib/web-push";

function isGraduating12th(cls: string): boolean {
  const c = String(cls || "").trim();
  return c === "12th" || c.startsWith("12th (");
}

export interface AdmissionEnquiryRecord {
  id: string;
  enquiryNo: string;
  sessionYear: string;
  studentName: string;
  fatherName: string;
  applyingClass: string;
  dateOfBirth: string;
  mobileNumber: string;
  address: string;
  transportNeeded: boolean;
  status: "New" | "Contacted" | "Approved" | "Rejected";
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
}

const STORE_PATH = path.join(os.tmpdir(), "emphss-local-admissions-v1.json");

function readLocalEnquiries(): AdmissionEnquiryRecord[] {
  try {
    if (!fs.existsSync(STORE_PATH)) return [];
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEnquiries(items: AdmissionEnquiryRecord[]) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(items, null, 2), "utf8");
}

async function getAdmissionsAccess(session: Awaited<ReturnType<typeof getSession>>) {
  if (!session) return { ok: false as const, status: 401 };
  const authz = await getAuthorizedTeacher(session);
  if (!authz || !canManageAdmissions(authz)) {
    return { ok: false as const, status: 403 };
  }

  if (authz.isAdmin) {
    return {
      ok: true as const,
      actor: {
        isAdmin: true,
        isPrincipal: false,
        canApprove: true,
        canEdit: true,
        canDelete: true,
        actorName: "Principal / Admin",
        actorRole: "Admin",
      },
    };
  }

  const isPrincipal = isPrincipalRole(authz.teacher?.roleSummary);
  return {
    ok: true as const,
    actor: {
      isAdmin: false,
      isPrincipal,
      canApprove: true,
      canEdit: true,
      canDelete: isPrincipal,
      actorName: authz.teacher?.fullName || "Office Staff",
      actorRole: authz.teacher?.roleSummary || "Staff",
    },
  };
}

export async function GET() {
  const session = await getSession();
  const access = await getAdmissionsAccess(session);
  if (!access.ok) {
    return privateJson(
      {
        error:
          "Access denied. Only Admin, Principal, or Record Section can manage admissions.",
      },
      { status: access.status }
    );
  }

  const actorPayload = {
    isAdmin: access.actor.isAdmin,
    isPrincipal: access.actor.isPrincipal,
    canToggleOpen: access.actor.isAdmin || access.actor.isPrincipal,
    canApprove: access.actor.canApprove,
    canEdit: access.actor.canEdit,
    actorName: access.actor.actorName,
    actorRole: access.actor.actorRole,
  };

  if (isLocalFeeSandboxEnabled()) {
    return privateJson({
      enquiries: readLocalEnquiries(),
      actor: actorPayload,
      admissionsOpen: true,
    });
  }

  const settings = await prisma.schoolSettings.findUniqueOrThrow({
    where:{id:"main"},select:{admissionsOpen:true,currentSession:true},
  });
  const targetAdmSession=getAdmissionSessionForDate(settings.currentSession);
  const months=getSessionMonths(targetAdmSession);
  const [rows,admissionBills,admissionPayments,activeStudents] = await Promise.all([
      prisma.admissionEnquiry.findMany({
        where:{sessionYear:targetAdmSession},orderBy:{createdAt:"desc"},
      }),
      prisma.feeBill.findMany({
        where: { sessionYear:targetAdmSession,billingMonth: {startsWith:"ADMISSION-FEE"} },
        orderBy: { createdAt: "desc" },

      }),
      prisma.feePayment.findMany({
        where: { sessionYear:targetAdmSession,billingMonth: "ADMISSION-FEE", status: "CONFIRMED" },
        orderBy: { createdAt: "desc" },

      }),
      prisma.student.findMany({
        where: { status: "Active" },
        select: {
          id: true,
          referenceId: true,
          rollNumber: true,
          studentName: true,
          fatherName: true,
          currentClass: true,
          mobileNumber: true,
          transportMode: true,
          isNewAdmission: true,
          academicYear: true,
        },
      }),
    ]);

  const paidByBill = new Map<
    string,
    { paid: number; receiptNo: string; paymentDate: string; paymentMode: string }
  >();
  for (const p of admissionPayments) {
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

  const admStuIds = Array.from(
    new Set(
      admissionBills
        .map((b) => b.studentId)
        .filter((id) => !id.startsWith("manual_"))
    )
  );
  const [admStudents, admRates] = await Promise.all([
    admStuIds.length > 0
      ? prisma.student.findMany({
          where: { id: { in: admStuIds } },
          select: { id: true, fatherName: true, photoData: true, isNewAdmission: true },
        })
      : Promise.resolve([]),
    admStuIds.length > 0
      ? prisma.studentFeeRate.findMany({
          where: { studentId: { in: admStuIds },effectiveMonth:{gte:months[0].ym,lte:months[11].ym} },
          orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
  ]);
  const admStuMap = new Map(admStudents.map((s) => [s.id, s]));
  const admRateMap = new Map<string, { tuitionFee: number; transportFee: number | null }>();
  for (const r of admRates) {
    if (!admRateMap.has(r.studentId)) {
      admRateMap.set(r.studentId, {
        tuitionFee: r.tuitionFee,
        transportFee: r.transportFee,
      });
    }
  }

  const completedAdmissions = admissionBills.map((b) => {
    const payInfo = paidByBill.get(b.id);
    const stu = admStuMap.get(b.studentId);
    const rate = admRateMap.get(b.studentId);
    const netTotal = Math.max(0, b.totalAmount - (b.concessionAmount || 0));
    const paidAmount = payInfo?.paid || 0;
    return {
      id: b.id,
      referenceId: b.referenceIdSnapshot,
      studentName: b.studentNameSnapshot,
      fatherName: b.fatherNameSnapshot || stu?.fatherName || "",
      currentClass: b.classSnapshot,
      sessionYear: b.sessionYear,
      isNewAdmission: Boolean(b.isNewAdmission),
      photoPending: stu ? !stu.photoData : true,
      admissionTotal: b.totalAmount,
      paidAmount,
      dueAmount: Math.max(0, netTotal - paidAmount),
      receiptNo: payInfo?.receiptNo || "",
      paymentDate: payInfo?.paymentDate || b.createdAt.toISOString().slice(0, 10),
      monthlyTotal: rate ? rate.tuitionFee + (rate.transportFee ?? 0) : null,
      createdBy: b.createdBy,
      createdAt: b.createdAt.toISOString(),
    };
  });

  const enquiries: AdmissionEnquiryRecord[] = rows.map((r) => ({
    id: r.id,
    enquiryNo: r.enquiryNo,
    sessionYear: r.sessionYear,
    studentName: r.studentName,
    fatherName: r.fatherName,
    applyingClass: r.applyingClass,
    dateOfBirth: r.dateOfBirth,
    mobileNumber: r.mobileNumber,
    address: r.address,
    transportNeeded: r.transportNeeded,
    status: r.status as AdmissionEnquiryRecord["status"],
    approvedBy: r.approvedBy,
    approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));

  // Compute Pending Old Students (Nursery–11th, excluding graduating 12th) for active admission session


  const admittedInTargetIds = new Set<string>();
  let reAdmittedInTarget = 0;
  for (const b of admissionBills) {
    if (b.sessionYear === targetAdmSession) {
      admittedInTargetIds.add(b.studentId);
      if (!b.isNewAdmission) reAdmittedInTarget += 1;
    }
  }
  const classOrderIdx = new Map<string, number>(
    CLASS_ORDER.map((c, i) => [c, i])
  );
  let graduating12thCount = 0;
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
    if (isGraduating12th(s.currentClass)) {
      graduating12thCount += 1;
      continue;
    }
    if (admittedInTargetIds.has(s.id)) continue;
    if (s.isNewAdmission && s.academicYear === targetAdmSession) continue;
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
  pendingOldStudents.sort((a, b) => {
    const ca = classOrderIdx.get(a.currentClass) ?? 999;
    const cb = classOrderIdx.get(b.currentClass) ?? 999;
    if (ca !== cb) return ca - cb;
    if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
    return a.studentName.localeCompare(b.studentName);
  });

  const eligibleOldCount = reAdmittedInTarget + pendingOldStudents.length;
  const reAdmissionPct =
    eligibleOldCount > 0
      ? Math.round((reAdmittedInTarget / eligibleOldCount) * 100)
      : 0;

  return privateJson({
    enquiries,
    completedAdmissions,
    pendingOldStudents,
    admissionStats: {
      session: targetAdmSession,
      graduating12thCount,
      reAdmittedCount: reAdmittedInTarget,
      pendingOldCount: pendingOldStudents.length,
      eligibleOldCount,
      reAdmissionPct,
    },
    actor: actorPayload,
    admissionsOpen: Boolean(settings?.admissionsOpen),
    admissionSession:targetAdmSession,
  });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }

  if (!isLocalFeeSandboxEnabled()) {
    const ip = getClientIp(request);
    const rl = await checkRateLimit(`adm-submit:${ip}`, 5, 30 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error:
            "Respected Parent, too many admission requests were sent from this connection. Kindly wait a few minutes or call our school office (+91 91032 14843).",
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "private, no-store",
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }
  }

  try {
    const body = await request.json();
    const studentName = String(body.studentName || "").trim();
    const fatherName = String(body.fatherName || "").trim();
    const applyingClass = String(body.applyingClass || "").trim();
    const dateOfBirth = String(body.dateOfBirth || "").trim();
    const mobileNumber = String(body.mobileNumber || "")
      .replace(/\D/g, "")
      .slice(-10);
    const address = String(body.address || "").trim();
    const settings = isLocalFeeSandboxEnabled() ? null : await prisma.schoolSettings.findUniqueOrThrow({
      where:{id:"main"},select:{currentSession:true,admissionsOpen:true},
    });
    const sessionYear = getAdmissionSessionForDate(settings?.currentSession || "");
    if (body.sessionYear && body.sessionYear !== sessionYear)
      return privateJson({error:"Admission session changed. Reload the form."},{status:409});
    const transportNeeded = Boolean(body.transportNeeded);

    if (!studentName || !fatherName || !applyingClass || mobileNumber.length !== 10) {
      return NextResponse.json(
        {
          error:
            "Please enter Student Name, Father's Name, Class, and a valid 10-digit mobile number.",
        },
        { status: 400 }
      );
    }

    const yearShort = sessionYear.slice(0, 4);

    if (isLocalFeeSandboxEnabled()) {
      const list = readLocalEnquiries();
      const seq = String(list.length + 1).padStart(3, "0");
      const record: AdmissionEnquiryRecord = {
        id: `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        enquiryNo: `ADM-${yearShort}-${seq}`,
        sessionYear,
        studentName,
        fatherName,
        applyingClass,
        dateOfBirth,
        mobileNumber,
        address,
        transportNeeded,
        status: "New",
        approvedBy: null,
        approvedAt: null,
        createdAt: new Date().toISOString(),
      };
      list.unshift(record);
      writeLocalEnquiries(list);
      return NextResponse.json(
        { ok: true, enquiry: record },
        { status: 201, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Respect Portal Controls switch strictly when online admissions are closed.
    if (!settings?.admissionsOpen) {
      return NextResponse.json(
        {
          error:
            "Respected Parent, online admissions are currently closed by the school administration. Kindly contact the EMPHSS Bawli School Office (+91 91032 14843) for assistance.",
        },
        { status: 403 }
      );
    }

    // Prevent existing active EMPHSS students from accidentally submitting a New Admission form,
    // while still allowing younger siblings using the same parent mobile number.
    const [activeStudentsOnMobile, sessionEnquiriesOnMobile] = await Promise.all([
      prisma.student.findMany({
        where: { status: "Active", mobileNumber },
        select: { referenceId: true, studentName: true, currentClass: true },
      }),
      prisma.admissionEnquiry.findMany({
        where: { sessionYear, mobileNumber },
        select: { enquiryNo: true, studentName: true, status: true },
      }),
    ]);

    const existingStudent = findMatchingActiveStudent(
      activeStudentsOnMobile,
      studentName
    );
    if (existingStudent) {
      return NextResponse.json(
        {
          error: `Respected Parent, ${existingStudent.studentName} is already registered as an active EMPHSS student (${existingStudent.referenceId}, Class ${existingStudent.currentClass}). No new admission form is needed — kindly open Student Corner or contact our school office for assistance.`,
        },
        { status: 409 }
      );
    }

    const duplicateEnquiry = findDuplicateActiveEnquiry(
      sessionEnquiriesOnMobile,
      studentName
    );
    if (duplicateEnquiry) {
      return NextResponse.json(
        {
          error: `Respected Parent, an admission enquiry (${duplicateEnquiry.enquiryNo}) for ${duplicateEnquiry.studentName} is already recorded for Session ${sessionYear}. Kindly use the Track Status tab with Enquiry No. ${duplicateEnquiry.enquiryNo} to view live updates.`,
        },
        { status: 409 }
      );
    }

    // Generate clean sequential Enquiry Number: ADM-2027-001, ADM-2027-002...
    const existing = await prisma.admissionEnquiry.findMany({
      where: { sessionYear },
      select: { enquiryNo: true },
    });
    let maxSeq = 0;
    for (const row of existing) {
      const m = row.enquiryNo.match(/ADM-\d{4}-(\d+)/i);
      if (m) {
        const n = Number.parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    }
    const enquiryNo = `ADM-${yearShort}-${String(maxSeq + 1).padStart(3, "0")}`;

    const created = await prisma.admissionEnquiry.create({
      data: {
        enquiryNo,
        sessionYear,
        studentName,
        fatherName,
        applyingClass,
        dateOfBirth,
        mobileNumber,
        address,
        transportNeeded,
        status: "New",
      },
    });

    try {
      await createNotificationAndDispatchPush({
        targetType: "ADMIN",
        title: `New Admission Enquiry (${enquiryNo})`,
        message: `${studentName} (S/o ${fatherName}) enquired for Class ${applyingClass} • Mobile: ${mobileNumber}${transportNeeded ? " • Van needed" : ""}.`,
        category: "ADMISSION",
        senderName: "EMPHSS Admissions Desk",
        linkUrl: "/admin/admissions",
      });
    } catch {
      // Do not fail enquiry submission if push notification fails
    }

    return NextResponse.json(
      {
        ok: true,
        enquiry: {
          ...created,
          approvedAt: created.approvedAt ? created.approvedAt.toISOString() : null,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to submit admission enquiry." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid origin." }, { status: 403 });
  }

  const session = await getSession();
  const access = await getAdmissionsAccess(session);
  if (!access.ok) {
    return privateJson(
      {
        error:
          "Access denied. Only Admin, Principal, Record Section, or Fee Section can approve admissions.",
      },
      { status: access.status }
    );
  }
  const actor = access.actor;

  try {
    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return privateJson({ error: "Missing enquiry id." }, { status: 400 });
    }

    const hasEditFields =
      body.studentName !== undefined ||
      body.fatherName !== undefined ||
      body.applyingClass !== undefined ||
      body.mobileNumber !== undefined ||
      body.address !== undefined ||
      body.transportNeeded !== undefined;

    if (hasEditFields && !actor.canEdit) {
      return privateJson(
        {
          error:
            "Only Admin and Principal can edit admission details. Record Section and Fee Section have approval access only.",
        },
        { status: 403 }
      );
    }

    if (isLocalFeeSandboxEnabled()) {
      const list = readLocalEnquiries();
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) {
        return privateJson({ error: "Admission enquiry not found." }, { status: 404 });
      }
      const next: AdmissionEnquiryRecord = { ...list[idx] };
      if (body.status !== undefined) {
        const s = String(body.status);
        if (s === "New" || s === "Contacted" || s === "Approved" || s === "Rejected") {
          next.status = s;
          if (s === "Approved") {
            next.approvedBy = `${actor.actorName} (${actor.actorRole})`;
            next.approvedAt = new Date().toISOString();
          }
        }
      }
      if (actor.canEdit && hasEditFields) {
        if (body.studentName !== undefined) next.studentName = String(body.studentName).trim();
        if (body.fatherName !== undefined) next.fatherName = String(body.fatherName).trim();
        if (body.applyingClass !== undefined) next.applyingClass = String(body.applyingClass).trim();
        if (body.mobileNumber !== undefined) {
          next.mobileNumber = String(body.mobileNumber).replace(/\D/g, "").slice(-10);
        }
        if (body.address !== undefined) next.address = String(body.address).trim();
        if (body.transportNeeded !== undefined) next.transportNeeded = Boolean(body.transportNeeded);
      }
      list[idx] = next;
      writeLocalEnquiries(list);
      return privateJson({ ok: true, enquiry: next });
    }

    const data: Record<string, unknown> = {};
    if (body.status !== undefined) {
      const s = String(body.status);
      if (s === "New" || s === "Contacted" || s === "Approved" || s === "Rejected") {
        data.status = s;
        if (s === "Approved") {
          data.approvedBy = `${actor.actorName} (${actor.actorRole})`;
          data.approvedAt = new Date();
        }
      }
    }
    if (actor.canEdit && hasEditFields) {
      if (body.studentName !== undefined) data.studentName = String(body.studentName).trim();
      if (body.fatherName !== undefined) data.fatherName = String(body.fatherName).trim();
      if (body.applyingClass !== undefined) data.applyingClass = String(body.applyingClass).trim();
      if (body.mobileNumber !== undefined) {
        data.mobileNumber = String(body.mobileNumber).replace(/\D/g, "").slice(-10);
      }
      if (body.address !== undefined) data.address = String(body.address).trim();
      if (body.transportNeeded !== undefined) data.transportNeeded = Boolean(body.transportNeeded);
    }

    const updated = await prisma.admissionEnquiry.update({
      where: { id },
      data,
    });

    invalidateAdminOverview();
    revalidatePath("/admin");
    revalidatePath("/admin/admissions");
    revalidatePath("/admin/strength");
    revalidatePath("/admin/students");
    return privateJson({
      ok: true,
      enquiry: {
        ...updated,
        approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch {
    return privateJson(
      { error: "Unable to update admission enquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid origin." }, { status: 403 });
  }

  const session = await getSession();
  const access = await getAdmissionsAccess(session);
  if (!access.ok || !access.actor.canDelete) {
    return privateJson(
      { error: "Only Admin and Principal can delete admission enquiries." },
      { status: session ? 403 : 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get("id") || "").trim();
  if (!id) {
    return privateJson({ error: "Missing enquiry id." }, { status: 400 });
  }

  try {
    if (isLocalFeeSandboxEnabled()) {
      const list = readLocalEnquiries();
      const next = list.filter((item) => item.id !== id);
      writeLocalEnquiries(next);
      return privateJson({ ok: true });
    }

    await prisma.admissionEnquiry.delete({ where: { id } });
    return privateJson({ ok: true });
  } catch {
    return privateJson(
      { error: "Unable to delete admission enquiry." },
      { status: 500 }
    );
  }
}
