import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { FeeRegisterPermission } from "@/lib/fee-register-authz";

export function isLocalFeeSandboxEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.FEE_LOCAL_SANDBOX === "1"
  );
}

export interface SandboxStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  dateOfBirth: string;
  mobileNumber: string;
  currentClass: string;
  rollNumber: number;
  academicYear: string;
  transportMode: string;
  vehicleRoute: string | null;
  status: string;
}

export interface SandboxTeacher {
  id: string;
  teacherCode: string;
  fullName: string;
  roleSummary: string;
  pinVersion: number;
  isActive: boolean;
}

export interface SandboxGrant {
  id: string;
  teacherId: string;
  permission: FeeRegisterPermission;
  grantedBy: string;
  grantedByRole: string;
  updatedAt: string;
}

export interface SandboxFeeRate {
  id: string;
  studentId: string;
  effectiveMonth: string;
  tuitionFee: number;
  transportFee: number | null;
  note: string;
  createdBy: string;
  createdByRole: string;
  createdAt: string;
}

export interface SandboxFeeBill {
  id: string;
  studentId: string;
  billingMonth: string;
  sessionYear: string;
  tuitionAmount: number;
  transportAmount: number | null;
  totalAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  studentNameSnapshot: string;
  referenceIdSnapshot: string;
  classSnapshot: string;
  createdBy: string;
  createdAt: string;
}

export interface SandboxFeePayment {
  id: string;
  billId: string;
  studentId: string;
  billingMonth: string;
  sessionYear: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  receiptNo: string;
  idempotencyKey: string;
  status: "CONFIRMED" | "REVERSED";
  reversalReason: string | null;
  reversedBy: string | null;
  reversedAt: string | null;
  recordedBy: string;
  recordedByRole: string;
  createdAt: string;
}

export interface SandboxBudgetEntry {
  id: string;
  entryType: "INCOME" | "EXPENSE";
  source: "MANUAL" | "FEE_PAYMENT" | "FEE_REVERSAL";
  feePaymentId: string | null;
  category: string;
  amount: number;
  paymentMode: string;
  entryDate: string;
  billingMonth: string;
  sessionYear: string;
  studentRefId: string | null;
  studentName: string | null;
  studentClass: string | null;
  description: string;
  recordedBy: string;
  createdAt: string;
}

export interface LocalFeeSandboxState {
  cutoverMonth: string;
  receiptSeq: number;
  students: SandboxStudent[];
  teachers: SandboxTeacher[];
  grants: SandboxGrant[];
  rates: SandboxFeeRate[];
  bills: SandboxFeeBill[];
  payments: SandboxFeePayment[];
  budgetEntries: SandboxBudgetEntry[];
}

const SANDBOX_FILE = path.join(os.tmpdir(), "emphss-local-fee-sandbox-v1.json");

export function createInitialSandboxState(): LocalFeeSandboxState {
  const now = new Date().toISOString();
  return {
    cutoverMonth: "2026-12",
    receiptSeq: 1,
    students: [
      {
        id: "demo_stu_1",
        referenceId: "EMPHSS-DEMO-1",
        studentName: "Aarav Sharma",
        fatherName: "Rajesh Sharma",
        motherName: "Sunita Devi",
        dateOfBirth: "10-05-2012",
        mobileNumber: "9876543210",
        currentClass: "8th",
        rollNumber: 1,
        academicYear: "2026-27",
        transportMode: "School Transport",
        vehicleRoute: "Route 1 (Bawli)",
        status: "Active",
      },
      {
        id: "demo_stu_2",
        referenceId: "EMPHSS-DEMO-2",
        studentName: "Zoya Khan",
        fatherName: "Tariq Khan",
        motherName: "Shabnam Kouser",
        dateOfBirth: "12-08-2011",
        mobileNumber: "9876543211",
        currentClass: "8th",
        rollNumber: 2,
        academicYear: "2026-27",
        transportMode: "Local",
        vehicleRoute: null,
        status: "Active",
      },
      {
        id: "demo_stu_3",
        referenceId: "EMPHSS-DEMO-3",
        studentName: "Kabir Singh",
        fatherName: "Harpreet Singh",
        motherName: "Simran Kaur",
        dateOfBirth: "22-03-2010",
        mobileNumber: "9876543212",
        currentClass: "9th",
        rollNumber: 1,
        academicYear: "2026-27",
        transportMode: "Local",
        vehicleRoute: null,
        status: "Active",
      },
    ],
    teachers: [
      {
        id: "demo_t_aqib",
        teacherCode: "EMPHSS-T01",
        fullName: "Mr. Aqib Abbas (Fee Record)",
        roleSummary: "Accountant (Fee Section)",
        pinVersion: 1,
        isActive: true,
      },
      {
        id: "demo_t_principal",
        teacherCode: "EMPHSS-T02",
        fullName: "Mr. Kafayat Hussain (Principal)",
        roleSummary: "Principal",
        pinVersion: 1,
        isActive: true,
      },
      {
        id: "demo_t_record",
        teacherCode: "EMPHSS-T03",
        fullName: "Mr. Khalid Latif (Record Section)",
        roleSummary: "Office / Record Section",
        pinVersion: 1,
        isActive: true,
      },
      {
        id: "demo_t_teacher",
        teacherCode: "EMPHSS-T04",
        fullName: "Ms. Sana Mir (Ordinary Teacher)",
        roleSummary: "Teaching Faculty",
        pinVersion: 1,
        isActive: true,
      },
    ],
    grants: [
      {
        id: "g_aqib",
        teacherId: "demo_t_aqib",
        permission: "FEE_RECORD",
        grantedBy: "admin@emphss.edu.in",
        grantedByRole: "Admin",
        updatedAt: now,
      },
      {
        id: "g_principal",
        teacherId: "demo_t_principal",
        permission: "PRINCIPAL_READ",
        grantedBy: "admin@emphss.edu.in",
        grantedByRole: "Admin",
        updatedAt: now,
      },
      {
        id: "g_record",
        teacherId: "demo_t_record",
        permission: "RECORD_SECTION_READ",
        grantedBy: "admin@emphss.edu.in",
        grantedByRole: "Admin",
        updatedAt: now,
      },
    ],
    rates: [],
    bills: [],
    payments: [],
    budgetEntries: [
      {
        id: "manual_hist_1",
        entryType: "INCOME",
        source: "MANUAL",
        feePaymentId: null,
        category: "Monthly Tuition Fee",
        amount: 25000,
        paymentMode: "Offline (Cash)",
        entryDate: "2026-11-28",
        billingMonth: "2026-11",
        sessionYear: "2026-27",
        studentRefId: null,
        studentName: "Historical Nov Manual Collection",
        studentClass: null,
        description: "Pre-cutover manual fee register income",
        recordedBy: "Mr. Aqib Abbas",
        createdAt: now,
      },
      {
        id: "manual_exp_1",
        entryType: "EXPENSE",
        source: "MANUAL",
        feePaymentId: null,
        category: "Vehicle Fuel (Diesel / Petrol)",
        amount: 4500,
        paymentMode: "Offline (Cash)",
        entryDate: "2026-12-02",
        billingMonth: "2026-12",
        sessionYear: "2026-27",
        studentRefId: null,
        studentName: null,
        studentClass: null,
        description: "Existing school bus diesel expense (untouched)",
        recordedBy: "Mr. Aqib Abbas",
        createdAt: now,
      },
    ],
  };
}

export function readSandbox(): LocalFeeSandboxState {
  try {
    if (fs.existsSync(SANDBOX_FILE)) {
      const raw = fs.readFileSync(SANDBOX_FILE, "utf8");
      const parsed = JSON.parse(raw) as LocalFeeSandboxState;
      if (parsed && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch {
    // fall through to re-seed
  }
  const initial = createInitialSandboxState();
  writeSandbox(initial);
  return initial;
}

export function writeSandbox(state: LocalFeeSandboxState): void {
  fs.writeFileSync(SANDBOX_FILE, JSON.stringify(state, null, 2), "utf8");
}

export function resetSandbox(): LocalFeeSandboxState {
  const initial = createInitialSandboxState();
  writeSandbox(initial);
  return initial;
}

export function recomputeBillStatus(
  bill: SandboxFeeBill,
  payments: SandboxFeePayment[]
): { paidAmount: number; dueAmount: number; status: "UNPAID" | "PARTIAL" | "PAID" } {
  const paidAmount = payments
    .filter((p) => p.billId === bill.id && p.status === "CONFIRMED")
    .reduce((sum, p) => sum + p.amount, 0);
  const dueAmount = Math.max(0, bill.totalAmount - paidAmount);
  const status: "UNPAID" | "PARTIAL" | "PAID" =
    bill.totalAmount === 0 || paidAmount >= bill.totalAmount
      ? "PAID"
      : paidAmount > 0
      ? "PARTIAL"
      : "UNPAID";
  return { paidAmount, dueAmount, status };
}
