import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { getFeeRegisterAccess } from "@/lib/fee-register-authz";
import { isLocalFeeSandboxEnabled } from "@/lib/local-fee-sandbox";
import { invalidateAdminOverview } from "@/lib/admin-cache";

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
  if (session.role === "admin") {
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

  // Check active teacher record for Principal role OR explicit Fee Register grant
  if (session.teacherId) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: session.teacherId },
      select: { fullName: true, roleSummary: true, isActive: true },
    });
    if (
      teacher?.isActive &&
      /principal|record|office|administrative|accountant|fee/i.test(
        teacher.roleSummary || ""
      )
    ) {
      const isPrincipal = /principal/i.test(teacher.roleSummary || "");
      return {
        ok: true as const,
        actor: {
          isAdmin: false,
          isPrincipal,
          canApprove: true,
          canEdit: true,
          canDelete: isPrincipal,
          actorName: teacher.fullName,
          actorRole: teacher.roleSummary || "Staff",
        },
      };
    }
  }

  const feeAccess = await getFeeRegisterAccess(session);
  if (feeAccess.ok && feeAccess.actor.canRead) {
    const isPrincipalGrant = feeAccess.actor.permission === "PRINCIPAL_READ";
    return {
      ok: true as const,
      actor: {
        isAdmin: feeAccess.actor.isAdmin,
        isPrincipal: isPrincipalGrant,
        canApprove: true,
        canEdit: feeAccess.actor.isAdmin || isPrincipalGrant,
        canDelete: feeAccess.actor.isAdmin || isPrincipalGrant,
        actorName: feeAccess.actor.actorName,
        actorRole: feeAccess.actor.actorRole,
      },
    };
  }

  return { ok: false as const, status: 403 };
}

export async function GET() {
  const session = await getSession();
  const access = await getAdmissionsAccess(session);
  if (!access.ok) {
    return privateJson(
      {
        error:
          "Access denied. Only Admin, Principal, Record Section, or Fee Section can view admissions.",
      },
      { status: access.status }
    );
  }

  const actorPayload = {
    isAdmin: access.actor.isAdmin,
    canApprove: access.actor.canApprove,
    canEdit: access.actor.canEdit,
    actorName: access.actor.actorName,
    actorRole: access.actor.actorRole,
  };

  if (isLocalFeeSandboxEnabled()) {
    return privateJson({ enquiries: readLocalEnquiries(), actor: actorPayload });
  }

  const rows = await prisma.admissionEnquiry.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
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

  return privateJson({ enquiries, actor: actorPayload });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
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
    const sessionYear = String(body.sessionYear || "2027-28").trim();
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

    // Check if admissions are open in production
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { admissionsOpen: true },
    });
    if (!settings?.admissionsOpen) {
      return NextResponse.json(
        { error: "Admissions are currently closed." },
        { status: 403 }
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
