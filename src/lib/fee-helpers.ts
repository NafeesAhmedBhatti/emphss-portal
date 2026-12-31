/**
 * Pure, framework-free helpers for EMPHSS Fee Portal enhancements:
 * - Auto-deduct concession calculation (Fee 1000 - Concession 200 = Net 800)
 * - Sibling / family detection by normalized 10-digit parent mobile
 * - Lump-sum smart allocation across siblings (e.g. Rs 10,000 across 2-3 children)
 * - Monthly Class Fee List classification across ALL active students (no truncation)
 * - School-wide & class-wise Concessions Register aggregation
 */

export interface FeeStudentLite {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName?: string | null;
  gender?: string | null;
  mobileNumber?: string | null;
  currentClass: string;
  rollNumber?: number | null;
}

export interface FeeBillLite {
  id: string;
  studentId: string;
  billingMonth: string;
  sessionYear?: string;
  totalAmount: number;
  concessionAmount?: number;
  concessionNote?: string | null;
  paidAmount: number;
  dueAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  studentNameSnapshot: string;
  referenceIdSnapshot: string;
  classSnapshot: string;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export function normalizeMobile10(raw?: string | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length < 10) return "";
  return digits.slice(-10);
}

/**
 * Finds all active students in the same family (matching 10-digit parent mobile number).
 * Returns [] if the student has no valid 10-digit mobile or has no siblings.
 */
export function findFamilySiblings<T extends FeeStudentLite>(
  students: T[],
  selectedStudentId: string
): T[] {
  const primary = students.find((s) => s.id === selectedStudentId);
  if (!primary) return [];
  const phone = normalizeMobile10(primary.mobileNumber);
  if (!phone) return [];

  const family = students.filter(
    (s) => normalizeMobile10(s.mobileNumber) === phone
  );
  if (family.length < 2) return [];

  // Put selected student first, then remaining siblings alphabetically / by roll
  return [...family].sort((a, b) => {
    if (a.id === selectedStudentId) return -1;
    if (b.id === selectedStudentId) return 1;
    const clsCmp = a.currentClass.localeCompare(b.currentClass, undefined, {
      numeric: true,
    });
    if (clsCmp !== 0) return clsCmp;
    return (a.rollNumber ?? 9999) - (b.rollNumber ?? 9999);
  });
}

/**
 * Computes net payable amount when Concession is entered or changed.
 * Always derives from baseDue so editing 100 -> 200 produces 800 (never 700),
 * and clearing concession back to 0 cleanly restores baseDue (1000).
 */
export function computeAutoAdjustedPayAmount(
  baseDue: number,
  concession: number
): number {
  const safeBase = Math.max(0, Math.round(Number(baseDue) || 0));
  const safeConc = Math.max(0, Math.round(Number(concession) || 0));
  return Math.max(0, safeBase - Math.min(safeBase, safeConc));
}

/**
 * Allocates a parent's lump-sum family payment (e.g. Rs 10,000) cleanly across
 * selected siblings in order, never exceeding any sibling's remaining due.
 */
export function allocateFamilyLumpSum(
  totalRupees: number,
  items: Array<{ studentId: string; maxDue: number }>
): {
  allocations: Array<{ studentId: string; amount: number }>;
  unallocated: number;
} {
  let remaining = Math.max(0, Math.round(Number(totalRupees) || 0));
  const allocations: Array<{ studentId: string; amount: number }> = [];

  for (const item of items) {
    const cap = Math.max(0, Math.round(Number(item.maxDue) || 0));
    const take = Math.min(remaining, cap);
    allocations.push({ studentId: item.studentId, amount: take });
    remaining -= take;
  }

  return { allocations, unallocated: remaining };
}

export function getRelationLabel(gender?: string | null): "S/o" | "D/o" | "S/o / D/o" {
  const g = String(gender || "").trim().toLowerCase();
  if (g === "female" || g === "f" || g === "girl") return "D/o";
  if (g === "male" || g === "m" || g === "boy") return "S/o";
  return "S/o / D/o";
}

export interface MonthlyClassStudentRow {
  studentId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  relationLabel: "S/o" | "D/o" | "S/o / D/o";
  referenceId: string;
  className: string;
  isCleared: boolean;
}

/**
 * Builds the complete, untruncated Class Fee Status List for a chosen class & month.
 * Evaluates EVERY active student in that class (including those whose monthly bill
 * hasn't been generated yet -> cleanly listed under Pending), sorted by Roll Number.
 * Zero rupee amounts are exposed so the generated PNG is 100% respectful for parent WhatsApp groups.
 */
export function buildMonthlyClassFeeStatus(
  students: FeeStudentLite[],
  bills: FeeBillLite[],
  className: string,
  targetMonth: string
): {
  cleared: MonthlyClassStudentRow[];
  pending: MonthlyClassStudentRow[];
  totalStudents: number;
} {
  const classStudents = students
    .filter((s) => className === "ALL" || s.currentClass === className)
    .sort((a, b) => {
      if (className === "ALL") {
        const cc = a.currentClass.localeCompare(b.currentClass, undefined, {
          numeric: true,
        });
        if (cc !== 0) return cc;
      }
      const ra = a.rollNumber ?? 9999;
      const rb = b.rollNumber ?? 9999;
      if (ra !== rb) return ra - rb;
      return a.studentName.localeCompare(b.studentName);
    });

  const billByStudentForMonth = new Map<string, FeeBillLite>();
  for (const b of bills) {
    if (b.billingMonth === targetMonth) {
      billByStudentForMonth.set(b.studentId, b);
    }
  }

  const cleared: MonthlyClassStudentRow[] = [];
  const pending: MonthlyClassStudentRow[] = [];

  for (const s of classStudents) {
    const b = billByStudentForMonth.get(s.id);
    const isCleared = Boolean(
      b &&
        (b.status === "PAID" ||
          (b.dueAmount <= 0 && (b.paidAmount > 0 || (b.concessionAmount || 0) > 0)))
    );

    const row: MonthlyClassStudentRow = {
      studentId: s.id,
      rollNumber: s.rollNumber ?? 0,
      studentName: s.studentName,
      fatherName: (s.fatherName || "").trim(),
      relationLabel: getRelationLabel(s.gender),
      referenceId: s.referenceId,
      className: s.currentClass,
      isCleared,
    };

    if (isCleared) cleared.push(row);
    else pending.push(row);
  }

  return {
    cleared,
    pending,
    totalStudents: classStudents.length,
  };
}

export interface ConcessionLedgerEntry {
  billId: string;
  studentId: string;
  studentName: string;
  referenceId: string;
  className: string;
  billingMonth: string;
  originalFee: number;
  concessionAmount: number;
  note: string;
  recordedBy: string;
  dateIso: string;
}

export interface ConcessionsSummaryResult {
  sessionTotal: number;
  currentMonthTotal: number;
  filteredTotal: number;
  uniqueStudentsSession: number;
  uniqueStudentsFiltered: number;
  byClass: Array<{
    className: string;
    totalConcession: number;
    studentCount: number;
  }>;
  entries: ConcessionLedgerEntry[];
}

/**
 * Builds the School-Wide & Filtered Concessions Register from session FeeBills.
 * Tracks This Month Total, Session Grand Total, Class-Wise Totals, and Student-Wise Ledger.
 */
export function buildConcessionsSummary(
  bills: FeeBillLite[],
  options: {
    currentYm: string;
    monthFilter?: string;
    classFilter?: string;
    searchQuery?: string;
  }
): ConcessionsSummaryResult {
  const monthFilter = (options.monthFilter || "ALL").trim();
  const classFilter = (options.classFilter || "ALL").trim();
  const q = (options.searchQuery || "").trim().toLowerCase();

  const allWithConcession = bills.filter(
    (b) => Number(b.concessionAmount || 0) > 0
  );

  let sessionTotal = 0;
  let currentMonthTotal = 0;
  const sessionStudents = new Set<string>();

  for (const b of allWithConcession) {
    const conc = Math.round(Number(b.concessionAmount || 0));
    sessionTotal += conc;
    sessionStudents.add(b.studentId);
    if (b.billingMonth === options.currentYm) {
      currentMonthTotal += conc;
    }
  }

  const filteredBills = allWithConcession.filter((b) => {
    if (monthFilter !== "ALL" && b.billingMonth !== monthFilter) return false;
    if (classFilter !== "ALL" && (b.classSnapshot || "Other") !== classFilter) {
      return false;
    }
    if (q) {
      const hay = `${b.studentNameSnapshot} ${b.referenceIdSnapshot} ${b.classSnapshot} ${b.concessionNote || ""} ${b.billingMonth}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const classMap = new Map<
    string,
    { className: string; totalConcession: number; students: Set<string> }
  >();
  const filteredStudents = new Set<string>();
  let filteredTotal = 0;

  const entries: ConcessionLedgerEntry[] = filteredBills
    .map((b) => {
      const conc = Math.round(Number(b.concessionAmount || 0));
      const cls = b.classSnapshot || "Other";
      filteredTotal += conc;
      filteredStudents.add(b.studentId);

      const cur = classMap.get(cls) || {
        className: cls,
        totalConcession: 0,
        students: new Set<string>(),
      };
      cur.totalConcession += conc;
      cur.students.add(b.studentId);
      classMap.set(cls, cur);

      return {
        billId: b.id,
        studentId: b.studentId,
        studentName: b.studentNameSnapshot || "Student",
        referenceId: b.referenceIdSnapshot || "",
        className: cls,
        billingMonth: b.billingMonth,
        originalFee: Math.round(Number(b.totalAmount || 0)),
        concessionAmount: conc,
        note: (b.concessionNote || "School Concession").trim(),
        recordedBy: (b.createdBy || "School Office").trim(),
        dateIso: String(b.updatedAt || b.createdAt || ""),
      };
    })
    .sort((a, b) => {
      if (b.billingMonth !== a.billingMonth) {
        return b.billingMonth.localeCompare(a.billingMonth);
      }
      return b.concessionAmount - a.concessionAmount;
    });

  const byClass = Array.from(classMap.values())
    .map((c) => ({
      className: c.className,
      totalConcession: c.totalConcession,
      studentCount: c.students.size,
    }))
    .sort((a, b) => b.totalConcession - a.totalConcession);

  return {
    sessionTotal,
    currentMonthTotal,
    filteredTotal,
    uniqueStudentsSession: sessionStudents.size,
    uniqueStudentsFiltered: filteredStudents.size,
    byClass,
    entries,
  };
}

export type AdmissionFeeState = "CLEARED" | "PENDING" | "NOT_RECORDED";

export interface AdmissionFeeStatusSummary {
  state: AdmissionFeeState;
  totalAmount: number;
  paidAmount: number;
  concessionAmount: number;
  dueAmount: number;
  billId: string | null;
}

/**
 * Resolves a student's Admission Fee status for the active session inside Collect Fee:
 * - CLEARED: an ADMISSION-FEE bill exists with ₹0 remaining due (paid in full, 100% waived, or ₹0 admission fee).
 * - PENDING: an ADMISSION-FEE bill exists with remaining dueAmount > 0.
 * - NOT_RECORDED: no ADMISSION-FEE bill has been created for this student in the active session yet.
 */
export function resolveAdmissionFeeStatus(
  bills: ReadonlyArray<
    Pick<
      FeeBillLite,
      | "id"
      | "studentId"
      | "billingMonth"
      | "totalAmount"
      | "concessionAmount"
      | "paidAmount"
      | "dueAmount"
      | "status"
    >
  >,
  studentId: string
): AdmissionFeeStatusSummary {
  if (!studentId) {
    return {
      state: "NOT_RECORDED",
      totalAmount: 0,
      paidAmount: 0,
      concessionAmount: 0,
      dueAmount: 0,
      billId: null,
    };
  }
  const admBill = bills.find(
    (b) =>
      b.studentId === studentId &&
      (b.billingMonth === "ADMISSION-FEE" ||
        b.billingMonth.startsWith("ADMISSION-FEE@"))
  );
  if (!admBill) {
    return {
      state: "NOT_RECORDED",
      totalAmount: 0,
      paidAmount: 0,
      concessionAmount: 0,
      dueAmount: 0,
      billId: null,
    };
  }
  const totalAmount = Math.max(0, Math.round(admBill.totalAmount || 0));
  const paidAmount = Math.max(0, Math.round(admBill.paidAmount || 0));
  const concessionAmount = Math.max(
    0,
    Math.round(admBill.concessionAmount || 0)
  );
  const dueAmount = Math.max(0, Math.round(admBill.dueAmount || 0));

  return {
    state: dueAmount <= 0 ? "CLEARED" : "PENDING",
    totalAmount,
    paidAmount,
    concessionAmount,
    dueAmount,
    billId: admBill.id,
  };
}
