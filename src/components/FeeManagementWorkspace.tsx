"use client";

import { canSendFeeUpdates } from "@/lib/fee-roles";
import SchoolOperations from "@/components/SchoolOperations";
import {
  CLASS_ORDER,
  feeChoices,
  feeMonths as getMonthsForSession,
  firstFullSession,
  formatDateDMY,
} from "@/lib/constants";
import {
  resolveEffectiveFeeRate,
  type PreviousBalanceBreakdownItem,
  type StudentFeeRateRecord,
  concessionSnapshot,
} from "@/lib/fee-setup";
import {
  computeAutoAdjustedPayAmount,
  findFamilySiblings,
  getRelationLabel,
  normalizeMobile10,
  resolveAdmissionFeeStatus,
} from "@/lib/fee-helpers";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BadgePercent,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  IndianRupee,
  Loader2,
  Receipt,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AdmissionDeskPanel } from "@/components/AdmissionDeskPanel";
import { StudentFeeSetupPanel } from "@/components/StudentFeeSetupPanel";
import { ReadOnlyFeeOverview } from "@/components/ReadOnlyFeeOverview";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import {
  FeePaymentSuccessModal,
  type FeeSuccessModalData,
} from "@/components/FeePaymentSuccessModal";
import { FamilyFeeCollectionCard } from "@/components/FamilyFeeCollectionCard";
import { FeeReportsPanel } from "@/components/FeeReportsPanel";
import {
  downloadFamilyFeeReceiptPng,
  downloadFeeReceiptPng,
  groupPaymentsIntoReceipts,
  type GroupedFeeReceipt,
  type ReceiptMonthLine,
} from "@/lib/fee-receipt-image";

function sortClassNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = (CLASS_ORDER as readonly string[]).indexOf(a);
    const ib = (CLASS_ORDER as readonly string[]).indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

interface ActorInfo {
  isAdmin: boolean;
  actorName: string;
  actorRole: string;
  permission: string;
  canRead: boolean;
  canWrite: boolean;
  canManageGrants: boolean;
}

interface BillRow {
  id: string;
  studentId: string;
  billingMonth: string;
  sessionYear: string;
  tuitionAmount: number;
  transportAmount: number | null;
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
  isFuture?: boolean;
}

interface PaymentRow {
  id: string;
  billId: string;
  studentId: string;
  billingMonth: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  receiptNo: string;
  idempotencyKey?: string | null;
  status: "CONFIRMED" | "REVERSED";
  reversalReason: string | null;
  reversedBy: string | null;
  reversedAt: string | null;
  recordedBy: string;
  studentName?: string;
  referenceId?: string;
  currentClass?: string;
}

interface SetupStudentItem {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName?: string;
  gender?: string;
  mobileNumber?: string;
  currentClass: string;
  rollNumber?: number;
  transportMode?: string;
  previousBalance?: number;
  previousBalanceBreakdown?: PreviousBalanceBreakdownItem[];
  admissionFee?: number;
  sessionRateCount?: number;
  sessionBillCount?: number;
  sessionPaymentCount?: number;
  hasSessionFeeData?: boolean;
  history?: StudentFeeRateRecord[];
  effectiveRate?: {
    status: string;
    tuitionFee?: number | null;
    transportFee?: number | null;
    totalFee: number | null;
  } | null;
}

interface ParentCardData {
  student: {
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    academicYear: string;
  };
  asOfMonth: string;
  summary: {
    paidTotal: number;
    dueNow: number;
    futureCharges: number;
    sessionBalance: number;
  };
  bills: BillRow[];
  receipts: PaymentRow[];
}

function fmt(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

function getTodayDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function rateOf(s: { history?: StudentFeeRateRecord[] } | null, month: string) {
  return resolveEffectiveFeeRate(s?.history || [], month).totalFee ?? 0;
}

function monthLabel(m: string): string {
  if (m === "PREVIOUS-BALANCE") return "Previous Balance";
  if (m === "ADMISSION-FEE") return "Admission Fee";
  const match = /^(\d{4})-(\d{2})$/.exec(m);
  if (!match) return m;
  const idx = Number.parseInt(match[2], 10) - 1;
  return `${MONTH_NAMES[idx] ?? match[2]} ${match[1]}`;
}

function shortMonthChip(label: string): string {
  const first = label.split(" ")[0] || label;
  return first.length > 3 ? first.slice(0, 3) : first;
}

const INPUT_CLS =
  "h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0F2942] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]";

function downloadReceiptPng(
  p: PaymentRow,
  studentName: string,
  refId: string,
  cls: string,
  override?: {
    receiptNo?: string;
    totalAmount?: number;
    monthBreakdown?: ReceiptMonthLine[];
  }
) {
  void downloadFeeReceiptPng({
    receiptNo: override?.receiptNo || p.receiptNo,
    studentName: studentName || p.studentName || "Student",
    referenceId: refId || p.referenceId || "",
    currentClass: cls || p.currentClass || "",
    billingMonth: p.billingMonth,
    monthBreakdown: override?.monthBreakdown,
    paymentDate: p.paymentDate,
    paymentMode: p.paymentMode,
    amount: override?.totalAmount ?? p.amount,
    status: p.status,
    recordedBy: p.recordedBy || "School Office",
    reversalReason: p.reversalReason,
  });
}

export function FeeManagementWorkspace({
  showDemoSwitcher = false,
  embedded = false,
  forceReadOnly = false,
}: {
  showDemoSwitcher?: boolean;
  /** When true, renders without its own page padding (used inside Admin shell). */
  embedded?: boolean;
  /** When true, forces View Only mode (e.g. Record Section / Principal monitoring preview). */
  forceReadOnly?: boolean;
}) {
  const [viewMode, setViewMode] = useState<"staff" | "parent">("staff");
  // Land directly on Collect Fee (for Admin/Accountant) or Reports (for Read-Only Monitoring)
  const [activeTab, setActiveTab] = useState<
    "payments" | "summary" | "setup" | "admission"
  >(forceReadOnly ? "summary" : "payments");
  const [showAdminControls, setShowAdminControls] = useState(false);
  const [feeCardOpen, setFeeCardOpen] = useState(false);
  const [feeAlertsOpen, setFeeAlertsOpen] = useState(false);
  void feeCardOpen;
  const [reminderBusy, setReminderBusy] = useState<string | null>(null);
  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [accessError, setAccessError] = useState("");
  const [feeSuccessModal, setFeeSuccessModal] =
    useState<FeeSuccessModalData | null>(null);
  const [resetTargetStudent, setResetTargetStudent] =
    useState<SetupStudentItem | null>(null);
  const [resettingStudentFee, setResettingStudentFee] = useState(false);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (accessError && errorBannerRef.current) {
      errorBannerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [accessError]);

  const [statusBanner, setStatusBanner] = useState("");
  const [loading, setLoading] = useState(false);

  const [bills, setBills] = useState<BillRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [setupStudents, setSetupStudents] = useState<SetupStudentItem[]>([]);

  // Instant Live Search state
  const [payClassFilter, setPayClassFilter] = useState("ALL");
  const [payStudentSearch, setPayStudentSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [familyMode, setFamilyMode] = useState(false);
  const [parentCard, setParentCard] = useState<ParentCardData | null>(null);

  // Payment form state
  const [defaultYear, setDefaultYear] = useState(firstFullSession);
  const [feeSession, setFeeSession] = useState("");
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [savingPayment, setSavingPayment] = useState(false);
  const paymentLock = useRef(false);
  const attempt = useRef({ signature: "", key: "" });
  const refreshId = useRef(0);
  const FEE_SESSIONS = feeChoices(defaultYear);

  const [feeKind, setFeeKind] = useState<"current" | "previous" | "admission">(
    "current"
  );
  const [payAmount, setPayAmount] = useState("");
  const [manualBase, setManualBase] = useState(0);
  const [showConcessionBox, setShowConcessionBox] = useState(false);
  const [concessionAmount, setConcessionAmount] = useState("");
  const [concessionMonth, setConcessionMonth] = useState("");
  const [concessionNote, setConcessionNote] = useState("");
  const [payDate, setPayDate] = useState(getTodayDate);
  const [payMode, setPayMode] = useState("Offline (Cash)");
  const [formError, setFormError] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revPaymentId, setRevPaymentId] = useState("");
  const [receiptSearch, setReceiptSearch] = useState("");

  useEffect(() => {
    if (!searchFocused) return;
    function handleOutside(e: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [searchFocused]);

  const refreshStaffData = useCallback(async () => {
    const current = ++refreshId.current;
    setLoading(true);
    setAccessError("");
    try {
      const permRes = await fetch("/api/fees/permissions?mode=self", {
        cache: "no-store",
      });
      const permData = await permRes.json();
      if (!permRes.ok) {
        setActor(null);
        setAccessError(permData.error || "Access denied.");
        setLoading(false);
        return { bills: [] as BillRow[] };
      }
      if (current !== refreshId.current) return;
      setFeeCardOpen(permData.feeCardOpen === true);
      setFeeAlertsOpen(permData.feeAlertsOpen === true);
      setDefaultYear(permData.feeSession);
      const year = feeSession || permData.feeSession;
      if (!feeSession) {
        setFeeSession(year);
        setSelectedMonths([getMonthsForSession(year)[0].value]);
        return;
      }
      const rawSelf = permData.self || null;
      const effectiveActor =
        forceReadOnly && rawSelf ? { ...rawSelf, canWrite: false } : rawSelf;
      setActor(effectiveActor);
      // Ensure read-only staff never sit on the write-only Admission tab
      if (effectiveActor && !effectiveActor.canWrite) {
        setActiveTab((prev) => (prev === "admission" ? "summary" : prev));
      }

      const [billsRes, payRes, setupRes] = await Promise.all([
        fetch("/api/fees/bills?session=" + year, { cache: "no-store" }),
        fetch("/api/fees/payments?session=" + year, { cache: "no-store" }),
        fetch(
          "/api/fees/setup?className=ALL&month=" +
            getMonthsForSession(year)[0].value,
          { cache: "no-store" }
        ),
      ]);
      if (current !== refreshId.current) return;
      if (!billsRes.ok || !payRes.ok || !setupRes.ok) throw Error();
      let freshBills: BillRow[] = [];
      if (billsRes.ok) {
        const bd = await billsRes.json();
        freshBills = bd.bills || [];
        setBills(freshBills);
      }
      if (payRes.ok) {
        const pd = await payRes.json();
        setPayments(pd.payments || []);
      }
      if (setupRes.ok) {
        const sd = await setupRes.json();
        setSetupStudents(sd.students || []);
        setLoading(false);
      }
      return { bills: freshBills };
    } catch {
      if (current !== refreshId.current) return;
      setLoading(false);
      setAccessError(
        "Could not refresh fee records. Reload before collecting."
      );
      setSetupStudents([]);
    }
  }, [feeSession, forceReadOnly]);

  const refreshParentCard = useCallback(async () => {
    setLoading(true);
    setAccessError("");
    try {
      const res = await fetch("/api/fees/student-card", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setParentCard(null);
        setAccessError(data.error || "Please verify student first.");
        return;
      }
      setParentCard(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      if (viewMode === "staff") {
        void refreshStaffData();
      } else {
        void refreshParentCard();
      }
    });
  }, [viewMode, refreshStaffData, refreshParentCard]);

  async function switchDemoPersona(
    persona: string,
    nextMode: "staff" | "parent"
  ) {
    setStatusBanner("");
    await fetch("/api/fees/demo-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona }),
    });
    setViewMode(nextMode);
    if (nextMode === "staff") {
      await refreshStaffData();
    } else {
      await refreshParentCard();
    }
  }

  const sessionMonths = getMonthsForSession(feeSession);
  const selectedSetupStudent =
    setupStudents.find((s) => s.id === selectedStudentId) || null;
  const familySiblings = useMemo(
    () => findFamilySiblings(setupStudents, selectedStudentId),
    [setupStudents, selectedStudentId]
  );

  // Map mobile -> sibling count so search suggestions can display a helpful "2 Siblings" badge
  const siblingCountByMobile = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of setupStudents) {
      const m = normalizeMobile10(s.mobileNumber);
      if (m) counts.set(m, (counts.get(m) || 0) + 1);
    }
    return counts;
  }, [setupStudents]);

  const dueForSelectedMonths = selectedMonths.reduce((sum, m) => {
    const bill = selectedStudentId
      ? bills.find(
          (b) => b.studentId === selectedStudentId && b.billingMonth === m
        )
      : undefined;
    return sum + (bill ? bill.dueAmount : rateOf(selectedSetupStudent, m));
  }, 0);
  const specialMonth =
    feeKind === "admission" ? "ADMISSION-FEE" : "PREVIOUS-BALANCE";
  const admissionInfo = useMemo(
    () => resolveAdmissionFeeStatus(bills, selectedStudentId),
    [bills, selectedStudentId]
  );
  const admissionPayment = useMemo(
    () =>
      selectedStudentId
        ? payments.find(
            (p) =>
              p.studentId === selectedStudentId &&
              p.billingMonth === "ADMISSION-FEE" &&
              p.status === "CONFIRMED"
          )
        : undefined,
    [payments, selectedStudentId]
  );
  const specialDue = bills
    .filter(
      (b) => b.studentId === selectedStudentId && b.billingMonth === specialMonth
    )
    .reduce((sum, b) => sum + (b.dueAmount || 0), 0);
  const previousDue = bills
    .filter(
      (b) =>
        b.studentId === selectedStudentId &&
        b.billingMonth === "PREVIOUS-BALANCE"
    )
    .reduce((sum, b) => sum + (b.dueAmount || 0), 0);
  const activeBaseDue =
    feeKind === "current" ? dueForSelectedMonths : specialDue;

  const filteredPayStudents = useMemo(() => {
    const q = payStudentSearch.trim().toLowerCase();
    return setupStudents
      .filter((s) => {
        if (payClassFilter !== "ALL" && s.currentClass !== payClassFilter) {
          return false;
        }
        if (q) {
          const hay = `${s.studentName} ${s.fatherName || ""} ${s.referenceId} ${s.rollNumber || ""} ${s.mobileNumber || ""} ${s.currentClass}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (payClassFilter !== "ALL") {
          return (a.rollNumber ?? 9999) - (b.rollNumber ?? 9999);
        }
        return a.studentName.localeCompare(b.studentName);
      });
  }, [setupStudents, payClassFilter, payStudentSearch]);

  const showInstantDropdown =
    !selectedStudentId &&
    (payStudentSearch.trim().length > 0 ||
      payClassFilter !== "ALL" ||
      searchFocused);

  const shownPayments = useMemo(() => {
    const base = payments.filter(
      (p) => !selectedStudentId || p.studentId === selectedStudentId
    );
    const rq = receiptSearch.trim().toLowerCase();
    if (!rq) return base;
    return base.filter((p) =>
      `${p.studentName || ""} ${p.receiptNo} ${p.referenceId || ""} ${p.currentClass || ""} ${p.billingMonth}`
        .toLowerCase()
        .includes(rq)
    );
  }, [payments, selectedStudentId, receiptSearch]);

  const settled = bills.filter(
    (b) =>
      b.studentId === selectedStudentId &&
      b.status === "PAID" &&
      /^\d{4}-/.test(b.billingMonth)
  );

  function selectSession(val: string) {
    if (val === feeSession) return;
    setFeeSession(val);
    setFeeKind("current");
    setFormError("");
    setFamilyMode(false);
    setSelectedMonths([getMonthsForSession(val)[0].value]);
    setBills([]);
    setPayments([]);
    setPayAmount("");
    setSetupStudents([]);
    setShowConcessionBox(false);
    setConcessionAmount("");
    setConcessionMonth("");
    setConcessionNote("");
    setSelectedStudentId("");
  }

  function suggestAmount(
    studentId: string,
    kind: "current" | "previous" | "admission",
    months: string[],
    concOverride?: number
  ) {
    const stu = setupStudents.find((s) => s.id === studentId);
    if (!stu) return;
    const concNum =
      concOverride !== undefined
        ? concOverride
        : Math.max(0, Math.round(Number(concessionAmount) || 0));

    let baseDue = 0;
    if (kind !== "current") {
      const targetKind =
        kind === "admission" ? "ADMISSION-FEE" : "PREVIOUS-BALANCE";
      baseDue = bills
        .filter((b) => b.studentId === studentId && b.billingMonth === targetKind)
        .reduce((sum, b) => sum + (b.dueAmount || 0), 0);
    } else {
      baseDue = months.reduce((sum, m) => {
        const bill = bills.find(
          (b) => b.studentId === studentId && b.billingMonth === m
        );
        return sum + (bill ? bill.dueAmount : rateOf(stu, m));
      }, 0);
    }

    const net = computeAutoAdjustedPayAmount(baseDue, concNum);
    setPayAmount(baseDue > 0 ? String(net) : "");
  }

  function handleSelectStudent(stuId: string) {
    setFormError("");
    setFamilyMode(false);
    setSelectedStudentId(stuId);
    setSearchFocused(false);
    setPayStudentSearch("");
    setShowConcessionBox(false);
    setConcessionAmount("");
    setConcessionMonth("");
    setConcessionNote("");
    setManualBase(0);

    const chosen = setupStudents.find((s) => s.id === stuId);
    const hasPrev =
      bills
        .filter(
          (b) => b.studentId === stuId && b.billingMonth === "PREVIOUS-BALANCE"
        )
        .reduce((sum, b) => sum + (b.dueAmount || 0), 0) > 0;
    const hasMonthlyRate = chosen?.effectiveRate?.status === "SET";
    const nextKind =
      hasPrev && !hasMonthlyRate
        ? "previous"
        : hasPrev
          ? feeKind
          : "current";
    if (nextKind !== feeKind) setFeeKind(nextKind);

    const firstUnpaid = sessionMonths.find((sm) => {
      const b = bills.find(
        (row) => row.studentId === stuId && row.billingMonth === sm.value
      );
      return !b || b.dueAmount > 0;
    });
    const nextMonths =
      nextKind === "current" && firstUnpaid
        ? [firstUnpaid.value]
        : nextKind === "current"
          ? []
          : selectedMonths;
    if (nextKind === "current") {
      setSelectedMonths(nextMonths);
    }
    if (chosen) {
      suggestAmount(stuId, nextKind, nextMonths, 0);
    }
  }

  function handleClearSelectedStudent() {
    setSelectedStudentId("");
    setFamilyMode(false);
    setPayAmount("");
    setManualBase(0);
    setShowConcessionBox(false);
    setConcessionAmount("");
    setConcessionMonth("");
    setConcessionNote("");
    setFormError("");
  }

  function toggleMonth(monthVal: string) {
    setConcessionMonth("");
    setFormError("");
    setManualBase(0);
    setSelectedMonths((prev) => {
      const exists = prev.includes(monthVal);
      const next = exists
        ? prev.filter((m) => m !== monthVal)
        : [...prev, monthVal].sort();
      suggestAmount(selectedStudentId, "current", next);
      return next;
    });
  }

  // Auto-deduct concession immediately from base due (or manually typed base amount) ->
  // e.g. 1000 with Concession 100 -> 900, changing Concession to 200 -> 800, clearing -> 1000!
  function handleConcessionChange(rawVal: string) {
    setConcessionAmount(rawVal);
    setFormError("");
    const concNum = Math.max(0, Math.round(Number(rawVal) || 0));
    const effectiveBase =
      activeBaseDue > 0
        ? activeBaseDue
        : manualBase > 0
          ? manualBase
          : Math.max(0, Math.round(Number(payAmount) || 0));
    if (effectiveBase > 0) {
      if (activeBaseDue <= 0 && manualBase === 0) {
        setManualBase(effectiveBase);
      }
      const nextNet = computeAutoAdjustedPayAmount(effectiveBase, concNum);
      setPayAmount(String(nextNet));
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (savingPayment || paymentLock.current) return;
    setStatusBanner("");
    setAccessError("");
    setFormError("");
    if (!selectedStudentId) {
      setFormError("Please choose a student first.");
      return;
    }
    if (feeKind === "current" && selectedMonths.length === 0) {
      setFormError("Please select at least one month.");
      return;
    }
    const amtNum = Math.max(0, Math.round(Number(payAmount) || 0));
    const concNum = Math.max(0, Math.round(Number(concessionAmount) || 0));
    if (amtNum <= 0 && concNum <= 0) {
      setFormError("Please enter a positive payment or concession amount.");
      return;
    }
    const maxDue = activeBaseDue;
    if (maxDue <= 0) {
      setFormError(
        feeKind !== "current"
          ? "No outstanding charge for this fee in the selected session."
          : "Selected month(s) already have ₹0 due (Paid / Cleared)."
      );
      return;
    }
    if (amtNum + concNum > maxDue) {
      setFormError(
        `Entered amount + concession (${fmt(amtNum + concNum)}) exceeds remaining due (${fmt(maxDue)}). Please enter ${fmt(maxDue)} or less.`
      );
      return;
    }
    if (
      feeKind === "previous" &&
      !confirm(
        `Are you sure you want to collect ${fmt(amtNum)}${
          concNum > 0 ? ` (+ ${fmt(concNum)} Concession)` : ""
        } towards PREVIOUS SESSION BALANCE (NOT Monthly Fee) for ${selectedSetupStudent?.studentName || "this student"}?`
      )
    ) {
      return;
    }

    const unpaidSelectedMonths =
      feeKind !== "current"
        ? [specialMonth]
        : selectedMonths.filter((m) => {
            const bill = bills.find(
              (b) => b.studentId === selectedStudentId && b.billingMonth === m
            );
            return bill ? bill.dueAmount > 0 : true;
          });
    const monthsToSend =
      unpaidSelectedMonths.length > 0
        ? unpaidSelectedMonths
        : feeKind === "previous"
          ? ["PREVIOUS-BALANCE"]
          : selectedMonths;

    const payload = {
      studentId: selectedStudentId,
      sessionYear: feeSession,
      billingMonth: monthsToSend[0],
      billingMonths: monthsToSend,
      amount: amtNum,
      concessionAmount: concNum,
      expectedConcessions: amtNum === 0
        ? concessionSnapshot(bills, selectedStudentId, monthsToSend) : undefined,
      concessionMonth:
        feeKind === "current" ? concessionMonth || undefined : undefined,
      concessionNote: concessionNote.trim(),
      paymentMode: payMode,
      paymentDate: payDate,
      idempotencyKey: "",
    };
    const signature = JSON.stringify(payload);
    if (attempt.current.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    payload.idempotencyKey = attempt.current.key;
    paymentLock.current = true;
    setSavingPayment(true);
    try {
      const res = await fetch("/api/fees/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = {
          error: `Server returned an unexpected response (${res.status}). Please try again.`,
        };
      }
      if (!res.ok) {
        const msg =
          typeof data.error === "string" && data.error
            ? data.error
            : `Payment failed (${res.status}). Please try again.`;
        setFormError(msg);
        return;
      }

      const count = typeof data.count === "number" ? data.count : 1;
      const concVal = concNum;
      const paidVal = amtNum;
      const combinedRec = data.combinedReceipt as
        | {
            receiptNo: string;
            totalAmount: number;
            monthBreakdown: ReceiptMonthLine[];
          }
        | null
        | undefined;
      const paymentObj = (data.payment || {}) as {
        receiptNo?: string;
        amount?: number;
        billingMonth?: string;
        studentName?: string;
        referenceId?: string;
        currentClass?: string;
      };
      const masterReceiptNo =
        combinedRec?.receiptNo || paymentObj.receiptNo || undefined;
      const billedFor =
        feeKind !== "current"
          ? specialMonth
          : monthsToSend.length > 1
            ? `${monthsToSend.length} Months (${monthLabel(monthsToSend[0])} – ${monthLabel(monthsToSend[monthsToSend.length - 1])})`
            : monthsToSend[0] || "";
      const stuName =
        selectedSetupStudent?.studentName || paymentObj.studentName || "Student";
      const stuRef =
        selectedSetupStudent?.referenceId || paymentObj.referenceId || "";
      const stuCls =
        selectedSetupStudent?.currentClass || paymentObj.currentClass || "";

      setStatusBanner(
        concVal > 0 && paidVal === 0
          ? `School concession of ${fmt(concVal)} applied. No receipt issued.`
          : count > 1
            ? `Payment confirmed for ${count} months! Receipt ${masterReceiptNo || ""} (${fmt(combinedRec?.totalAmount ?? paidVal)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) synced to Budget.`
            : `Payment confirmed! Receipt ${masterReceiptNo || ""} (${fmt(paymentObj.amount ?? paidVal)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) synced to Budget.`
      );
      const totalShownAmount =
        paidVal > 0
          ? (combinedRec?.totalAmount ??
            (count > 1 ? paidVal : Number(paymentObj.amount ?? paidVal)))
          : 0;
      setFeeSuccessModal({
        title:
          concVal > 0 && paidVal === 0
            ? "Fee Concession Applied!"
            : "Fee Collected!",
        subtitle:
          paidVal === 0
            ? "No payment collected or receipt issued"
            : count > 1
              ? `Combined receipt for ${count} months synced to Budget`
              : "Payment recorded & synced to School Budget",
        amount: totalShownAmount,
        concessionAmount: concVal,
        studentName: stuName,
        referenceId: stuRef,
        currentClass: stuCls,
        billingLabel: billedFor,
        paymentMode: payMode,
        paymentDate: payDate,
        receiptNo: masterReceiptNo,
        receiptPayload:
          paidVal > 0 && masterReceiptNo
            ? {
                receiptNo: masterReceiptNo,
                studentName: stuName,
                referenceId: stuRef,
                currentClass: stuCls,
                billingMonth: paymentObj.billingMonth || billedFor,
                monthBreakdown: combinedRec?.monthBreakdown,
                paymentDate: payDate,
                paymentMode: payMode,
                amount: totalShownAmount,
                status: "CONFIRMED",
                recordedBy: actor?.actorName || "School Office",
              }
            : null,
      });
      attempt.current = { signature: "", key: "" };
      setPayAmount("");
      setShowConcessionBox(false);
      setConcessionAmount("");
      setConcessionMonth("");
      setConcessionNote("");
      const refreshed = await refreshStaffData();
      if (feeKind === "previous") setFeeKind("current");
      if (feeKind === "current" && selectedStudentId && refreshed?.bills) {
        const nextUnpaid = sessionMonths.find((sm) => {
          const b = refreshed.bills.find(
            (row) =>
              row.studentId === selectedStudentId &&
              row.billingMonth === sm.value
          );
          return !b || b.dueAmount > 0;
        });
        if (nextUnpaid) {
          setSelectedMonths([nextUnpaid.value]);
          const nextBill = refreshed.bills.find(
            (row) =>
              row.studentId === selectedStudentId &&
              row.billingMonth === nextUnpaid.value
          );
          const nextDue = nextBill
            ? nextBill.dueAmount
            : rateOf(selectedSetupStudent, nextUnpaid.value);
          setPayAmount(nextDue > 0 ? String(nextDue) : "");
        } else {
          setSelectedMonths([]);
        }
      }
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? `Network error: ${err.message}`
          : "Could not reach server. Please check your internet connection and try again."
      );
    } finally {
      paymentLock.current = false;
      setSavingPayment(false);
    }
  }

  async function handleDeleteGroupedReceipt(g: GroupedFeeReceipt<PaymentRow>) {
    const label = g.isFamilyReceipt
      ? `${g.receiptNo} (Family Receipt • ${g.familyChildren.length} Students • ${fmt(g.totalAmount)})`
      : g.monthBreakdown.length > 1
        ? `${g.receiptNo} (${g.summaryLabel}, ${fmt(g.totalAmount)} for ${g.primary.studentName})`
        : `${g.receiptNo} (${fmt(g.totalAmount)} for ${g.primary.studentName})`;
    if (
      !window.confirm(
        `Delete receipt ${label} permanently? This will also update the student Fee Card(s) and School Budget.`
      )
    ) {
      return;
    }
    setStatusBanner("");
    setAccessError("");
    for (const pid of g.paymentIds) {
      const res = await fetch(
        `/api/fees/payments?id=${encodeURIComponent(pid)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setAccessError(data.error || "Failed to delete payment.");
        await refreshStaffData();
        return;
      }
    }
    setStatusBanner(
      `Deleted receipt ${g.receiptNo} and updated Fee Card & Budget.`
    );
    await refreshStaffData();
  }

  async function handleReversePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!revPaymentId) return;
    setStatusBanner("");
    setAccessError("");
    const idsToReverse = revPaymentId.split(",").filter(Boolean);
    for (const pid of idsToReverse) {
      const res = await fetch(`/api/fees/payments/${pid}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: revReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccessError(data.error || "Reversal failed.");
        await refreshStaffData();
        return;
      }
    }
    setStatusBanner(
      idsToReverse.length > 1
        ? `Reversed combined receipt (${idsToReverse.length} entries) with audit trail and updated Budget.`
        : `Reversed payment with audit trail and updated Budget.`
    );
    setRevPaymentId("");
    setRevReason("");
    await refreshStaffData();
  }

  async function sendReminder(
    studentIds: string[],
    single = false,
    mode: "status" | "pending" | "cleared" = "pending"
  ) {
    if (!studentIds.length || reminderBusy !== null) return;
    setReminderBusy(single ? studentIds[0] : mode === "cleared" ? "CLEARED" : "ALL");
    setStatusBanner("");
    setAccessError("");
    try {
      const res = await fetch("/api/cron/fee-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds, sessionYear: feeSession, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccessError(data.error || "Could not send fee reminder.");
      } else {
        setStatusBanner(
          `Posted to student portals · ${data.pendingCount} pending · ${data.clearCount} cleared thank-you · ${data.repeated} already notified today · ${data.skipped} skipped.`
        );
      }
    } catch {
      setAccessError("Network error while sending fee reminder.");
    } finally {
      setReminderBusy(null);
    }
  }

  // Symmetric role-tailored tabs:
  // - Write roles (Admin / Aqib Sir): 4 balanced tabs (2x2 mobile / 4x1 desktop)
  // - Read-Only Monitoring (Principal / Record): 3 clean balanced tabs (3x1 mobile & desktop)
  const navTabs = actor?.canWrite
    ? [
        { key: "payments" as const, icon: Receipt, label: "Collect Fee" },
        { key: "summary" as const, icon: BarChart3, label: "Reports" },
        { key: "setup" as const, icon: Settings2, label: "Set Fee" },
        { key: "admission" as const, icon: UserPlus, label: "Admission" },
      ]
    : [
        { key: "payments" as const, icon: Receipt, label: "Receipts" },
        { key: "summary" as const, icon: BarChart3, label: "Reports" },
        { key: "setup" as const, icon: Settings2, label: "Overview" },
      ];

  const concNumLive = Math.max(0, Math.round(Number(concessionAmount) || 0));
  const liveEquationBase =
    activeBaseDue > 0 ? activeBaseDue : manualBase;
  const netExpectedAfterConc = computeAutoAdjustedPayAmount(
    liveEquationBase,
    concNumLive
  );

  return (
    <div
      className={
        embedded
          ? "space-y-3.5"
          : "mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6"
      }
    >
      {/* Local Sandbox Demo Switcher — Automatically hidden in production */}
      {showDemoSwitcher && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 text-xs">
          <p className="font-extrabold text-[#0F2942]">
            Local Demo Switcher (Local Testing Only — Hidden in Production)
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              { label: "Admin", persona: "admin", mode: "staff" as const },
              {
                label: "Fee Record (Aqib)",
                persona: "demo_t_aqib",
                mode: "staff" as const,
              },
              {
                label: "Principal (Read-Only)",
                persona: "demo_t_principal",
                mode: "staff" as const,
              },
              {
                label: "Record Sec (Read-Only)",
                persona: "demo_t_record",
                mode: "staff" as const,
              },
              {
                label: "Ordinary Teacher (403)",
                persona: "demo_t_teacher",
                mode: "staff" as const,
              },
              {
                label: "Parent: Aarav (8th)",
                persona: "demo_stu_1",
                mode: "parent" as const,
              },
              {
                label: "Parent: Zoya (8th)",
                persona: "demo_stu_2",
                mode: "parent" as const,
              },
            ].map((b) => (
              <button
                key={b.persona}
                type="button"
                onClick={() => void switchDemoPersona(b.persona, b.mode)}
                className="rounded-lg border border-[#0F2942]/20 bg-white px-2.5 py-1.5 font-bold text-[#0F2942] hover:bg-[#0F2942] hover:text-amber-300"
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {accessError && (
        <div
          ref={errorBannerRef}
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800 shadow-xs"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{accessError}</span>
        </div>
      )}

      {viewMode === "parent" ? (
        parentCard ? (
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-[#0F2942] p-5 text-white shadow-sm">
              <p className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                Verified Digital Fee Card
              </p>
              <h1 className="font-heading mt-1 text-xl font-extrabold">
                {parentCard.student.studentName}
              </h1>
              <p className="text-xs text-slate-300">
                {parentCard.student.referenceId} • Class{" "}
                {parentCard.student.currentClass} • Session{" "}
                {parentCard.student.academicYear}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-emerald-300 uppercase">
                    Paid
                  </p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">
                    {fmt(parentCard.summary.paidTotal)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-amber-300 uppercase">
                    Due Now
                  </p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">
                    {fmt(parentCard.summary.dueNow)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-sky-300 uppercase">
                    Future Charges
                  </p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">
                    {fmt(parentCard.summary.futureCharges)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-slate-200 uppercase">
                    Session Balance
                  </p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">
                    {fmt(parentCard.summary.sessionBalance)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Monthly Fee Breakdown
                </h2>
                <span className="text-[11px] font-bold text-slate-500">
                  As of {parentCard.asOfMonth}
                </span>
              </div>
              {parentCard.bills.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No monthly bills generated yet.
                </p>
              ) : (
                <div className="mt-3 space-y-3 text-xs">
                  {parentCard.bills.map((b) => {
                    const pct =
                      b.totalAmount > 0
                        ? Math.min(
                            100,
                            Math.round((b.paidAmount / b.totalAmount) * 100)
                          )
                        : 100;
                    return (
                      <div
                        key={b.id}
                        className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-heading text-sm font-extrabold text-[#0F2942]">
                              {b.billingMonth}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                b.isFuture
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {b.isFuture ? "Future Charge" : "Due Now"}
                            </span>
                          </div>
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                              b.status === "PAID"
                                ? "bg-emerald-100 text-emerald-800"
                                : b.status === "PARTIAL"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {b.status}
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-slate-500">
                              Tuition
                            </span>
                            <span className="font-bold text-[#0F2942]">
                              {fmt(b.tuitionAmount)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-slate-500">
                              Transport
                            </span>
                            <span className="font-bold text-[#0F2942]">
                              {b.transportAmount === null
                                ? "None"
                                : fmt(b.transportAmount)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-emerald-700">
                              Paid
                            </span>
                            <span className="font-extrabold text-emerald-700">
                              {fmt(b.paidAmount)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-rose-700">
                              Remaining Due
                            </span>
                            <span className="font-extrabold text-rose-700">
                              {fmt(b.dueAmount)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5">
                          <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                            <span>
                              Total Bill: {fmt(b.totalAmount)}
                              {(b.concessionAmount || 0) > 0
                                ? ` • Concession: -${fmt(b.concessionAmount || 0)}`
                                : ""}
                            </span>
                            <span>{pct}% Paid</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-emerald-600 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Receipts
              </h2>
              {parentCard.receipts.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {parentCard.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#0F2942]">
                          {r.receiptNo} • {fmt(r.amount)} ({r.status})
                        </p>
                        <p className="text-slate-500">
                          {r.billingMonth} • Paid {formatDateDMY(r.paymentDate)}{" "}
                          via {r.paymentMode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadReceiptPng(
                            r,
                            parentCard.student.studentName,
                            parentCard.student.referenceId,
                            parentCard.student.currentClass
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-3 py-1.5 font-bold text-amber-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Receipt</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Select a demo parent above to preview the verified Digital Fee Card.
          </div>
        )
      ) : actor ? (
        <div className="space-y-3.5">
          {/* Clean Compact Navigation Card (Symmetric on Mobile & Desktop!) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs sm:p-3">
            {!embedded && (
              <div className="mb-2.5 flex items-center gap-3 px-0.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                  <IndianRupee className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    {actor.canWrite ? "Student Fee Desk" : "Fee Monitoring"}
                  </h1>
                  <p className="text-[11px] leading-snug text-slate-500">
                    {actor.canWrite
                      ? "Collect fees, manage concessions & download class fee lists."
                      : "View receipts, class collection reports & concessions."}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${
                    actor.canWrite
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {actor.canWrite ? "Accountant" : canSendFeeUpdates(actor.permission) ? "Record Section" : "View Only"}
                </span>
              </div>
            )}

            <div
              className={`grid gap-1.5 rounded-xl bg-slate-100 p-1 ${
                navTabs.length === 4
                  ? "grid-cols-2 sm:grid-cols-4"
                  : "grid-cols-3"
              }`}
            >
              {navTabs.map((t) => {
                const TabIcon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      if (t.key === "payments" && activeTab !== "payments") {
                        void refreshStaffData();
                      }
                      setActiveTab(t.key);
                    }}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold whitespace-nowrap transition-colors sm:h-10 ${
                      activeTab === t.key
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    <TabIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Collapsible 1-Line Admin Fee Staff Access Controls (Zero Clutter on Load!) */}
          {actor.canManageGrants && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <button
                type="button"
                onClick={() => setShowAdminControls((o) => !o)}
                className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-extrabold text-[#0F2942] hover:bg-slate-50"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                  <span>Fee Staff Access &amp; Session Controls</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    showAdminControls ? "rotate-180" : ""
                  }`}
                />
              </button>
              {showAdminControls && (
                <div className="border-t border-slate-100 p-3">
                  <SchoolOperations feesOnly />
                </div>
              )}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 px-1 text-xs font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
              <span>Syncing fee records...</span>
            </div>
          )}

          {/* TAB: ADMISSION */}
          {activeTab === "admission" && actor.canWrite && (
            <AdmissionDeskPanel
              bills={bills}
              initialSession={defaultYear}
              selectedYear={feeSession}
              onYearChange={selectSession}
              canWrite={actor.canWrite}
              students={setupStudents}
              onAdmissionCompleted={async () => {
                await refreshStaffData();
              }}
            />
          )}

          {/* TAB: SET FEE (Write) / OVERVIEW (Monitoring Read-Only) */}
          {activeTab === "setup" &&
            (actor.canWrite ? (
              <StudentFeeSetupPanel
                initialSession={defaultYear}
                selectedYear={feeSession}
                onYearChange={selectSession}
                onFeeDataChanged={async () => {
                  await refreshStaffData();
                }}
              />
            ) : (
              <ReadOnlyFeeOverview bills={bills} />
            ))}

          {/* TAB: COLLECT FEE (Write) / RECEIPTS (Monitoring Read-Only) */}
          {activeTab === "payments" && (
            <div className="space-y-4">
              {actor.canWrite && (
                <>
                  {/* 1. Calm Smart Instant Student Search Bar (Shows Results Directly Underneath!) */}
                  <div
                    ref={searchBoxRef}
                    className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
                          Collect Student Fee
                        </p>
                        <p className="text-xs text-slate-500">
                          Search student by name, roll no., father&apos;s name or parent mobile.
                        </p>
                      </div>
                      <div className="w-44 shrink-0">
                        <CustomSelect
                          size="sm"
                          ariaLabel="Fee Session"
                          value={feeSession}
                          onChange={selectSession}
                          options={FEE_SESSIONS}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={payStudentSearch}
                          onFocus={() => setSearchFocused(true)}
                          onChange={(e) => {
                            setPayStudentSearch(e.target.value);
                            setSearchFocused(true);
                            if (selectedStudentId) {
                              handleClearSelectedStudent();
                            }
                          }}
                          placeholder="Search name, roll no., ID, father or parent mobile..."
                          className="h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 pr-9 pl-10 text-sm font-semibold text-[#0F2942] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white"
                        />
                        {payStudentSearch && (
                          <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setPayStudentSearch("")}
                            className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="sm:w-44">
                        <CustomSelect
                          ariaLabel="Filter by Class"
                          value={payClassFilter}
                          onChange={(val) => {
                            setPayClassFilter(val);
                            handleClearSelectedStudent();
                            setSearchFocused(true);
                          }}
                          options={[
                            { value: "ALL", label: "All Classes" },
                            ...sortClassNames(
                              Array.from(
                                new Set(setupStudents.map((s) => s.currentClass))
                              )
                            ).map((c) => ({ value: c, label: `Class ${c}` })),
                          ]}
                        />
                      </div>
                    </div>

                    {/* Instant Live Student Results Directly Below Search Bar! */}
                    {showInstantDropdown && (
                      <div className="mt-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] font-bold text-slate-500">
                          <span>
                            {filteredPayStudents.length} matching student
                            {filteredPayStudents.length === 1 ? "" : "s"} — tap
                            to collect
                          </span>
                          <button
                            type="button"
                            onClick={() => setSearchFocused(false)}
                            className="text-slate-400 hover:text-slate-700"
                          >
                            Close
                          </button>
                        </div>
                        {filteredPayStudents.length === 0 ? (
                          <p className="p-4 text-center text-xs font-semibold text-slate-500">
                            No active student matched &ldquo;{payStudentSearch}
                            &rdquo;.
                          </p>
                        ) : (
                          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                            {filteredPayStudents.slice(0, 25).map((s) => {
                              const sibCount =
                                siblingCountByMobile.get(
                                  normalizeMobile10(s.mobileNumber)
                                ) || 0;
                              const rel = getRelationLabel(s.gender);
                              return (
                                <li key={s.id}>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectStudent(s.id)}
                                    className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-50/60 active:bg-amber-50"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                                        {s.rollNumber
                                          ? `Roll ${s.rollNumber} • `
                                          : ""}
                                        {s.studentName}
                                      </p>
                                      <p className="truncate text-[11px] font-medium text-slate-500">
                                        Class {s.currentClass}
                                        {s.fatherName
                                          ? ` • ${rel} ${s.fatherName}`
                                          : ""}{" "}
                                        • {s.referenceId}
                                      </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                      {sibCount >= 2 && (
                                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                          {sibCount} Siblings
                                        </span>
                                      )}
                                      <span className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300">
                                        Select
                                      </span>
                                    </div>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2. Combined Family Fee Mode (when 2+ Siblings selected) */}
                  {selectedSetupStudent &&
                  familyMode &&
                  familySiblings.length >= 2 ? (
                    <FamilyFeeCollectionCard
                      siblings={familySiblings}
                      bills={bills}
                      sessionYear={feeSession}
                      sessionMonths={sessionMonths}
                      initialDate={payDate}
                      initialMode={payMode}
                      onClose={() => setFamilyMode(false)}
                      onSuccess={async ({
                        familyReceipt,
                        totalAmount,
                        totalConcession,
                        childCount,
                      }) => {
                        setStatusBanner(
                          `Combined Family Fee of ${fmt(totalAmount)} recorded for ${childCount} siblings${
                            familyReceipt?.receiptNo
                              ? ` (Master Receipt ${familyReceipt.receiptNo})`
                              : ""
                          } — individual Student Fee Cards & Daily Budget updated!`
                        );
                        setFeeSuccessModal({
                          title: "Combined Family Fee Collected!",
                          subtitle: `${childCount} siblings updated atomically & synced to Budget`,
                          amount: totalAmount,
                          concessionAmount: totalConcession,
                          studentName: `${familyReceipt?.parentName || selectedSetupStudent.fatherName || "Family"} (${childCount} Siblings)`,
                          billingLabel: `Combined Family Payment (${childCount} Students)`,
                          paymentMode: payMode,
                          paymentDate: payDate,
                          receiptNo: familyReceipt?.receiptNo,
                          familyReceiptPayload: familyReceipt,
                        });
                        setFamilyMode(false);
                        await refreshStaffData();
                      }}
                    />
                  ) : (
                    /* 3. Clean Single-Student Payment Card (Opens ONLY after selecting a student!) */
                    selectedSetupStudent && (
                      <form
                        onSubmit={handleRecordPayment}
                        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
                      >
                        {/* Focused Selected Student Strip */}
                        <div className="flex items-center justify-between gap-3 bg-[#0F2942] px-4 py-3 text-white sm:px-5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-heading text-sm font-extrabold sm:text-base">
                                {selectedSetupStudent.studentName}
                              </p>
                              {admissionInfo.state === "CLEARED" ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200 ring-1 ring-emerald-400/40">
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                  Admission Cleared
                                </span>
                              ) : admissionInfo.state === "PENDING" ? (
                                <span className="inline-flex shrink-0 items-center rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200 ring-1 ring-amber-300/40">
                                  Adm. Due {fmt(admissionInfo.dueAmount)}
                                </span>
                              ) : null}
                            </div>
                            <p className="truncate text-[11px] text-slate-300">
                              Class {selectedSetupStudent.currentClass}
                              {selectedSetupStudent.rollNumber
                                ? ` • Roll ${selectedSetupStudent.rollNumber}`
                                : ""}{" "}
                              • {selectedSetupStudent.referenceId}
                              {selectedSetupStudent.fatherName
                                ? ` • ${getRelationLabel(selectedSetupStudent.gender)} ${selectedSetupStudent.fatherName}`
                                : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearSelectedStudent}
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/20"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Change</span>
                          </button>
                        </div>

                        {/* Auto Sibling Family Strip (Only when 2+ Siblings Found on Same Mobile) */}
                        {familySiblings.length >= 2 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 px-4 py-2.5 sm:px-5">
                            <div className="flex min-w-0 items-center gap-2 text-xs">
                              <Users className="h-4 w-4 shrink-0 text-amber-700" />
                              <span className="truncate font-bold text-[#0F2942]">
                                {familySiblings.length} Siblings in this family
                                (
                                {familySiblings
                                  .map((sib) => sib.studentName.split(" ")[0])
                                  .join(", ")}
                                )
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setFamilyMode(true)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
                            >
                              <Users className="h-3.5 w-3.5" />
                              <span>Collect Combined Family Fee</span>
                            </button>
                          </div>
                        )}

                        <div className="space-y-4 p-4 sm:p-5">
                          {/* Fee Type Pills */}
                          <div className="grid grid-flow-col auto-cols-fr gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                            {(["current", "admission", "previous"] as const)
                              .filter(
                                (k) => k !== "previous" || previousDue > 0
                              )
                              .map((kind) => (
                                <button
                                  type="button"
                                  key={kind}
                                  aria-pressed={feeKind === kind}
                                  onClick={() => {
                                    setFormError("");
                                    setFeeKind(kind);
                                    setConcessionMonth("");
                                    setConcessionAmount("");
                                    setConcessionNote("");
                                    setShowConcessionBox(false);
                                    suggestAmount(
                                      selectedStudentId,
                                      kind,
                                      selectedMonths,
                                      0
                                    );
                                  }}
                                  className={`min-h-10 rounded-lg px-2 py-1.5 text-[11px] leading-tight font-extrabold transition-colors sm:text-xs ${
                                    feeKind === kind
                                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                      : "text-slate-600 hover:bg-white"
                                  }`}
                                >
                                  {kind === "current" ? (
                                    "Monthly Fee"
                                  ) : kind === "admission" ? (
                                    <span className="inline-flex items-center justify-center gap-1">
                                      <span>
                                        {admissionInfo.state === "CLEARED"
                                          ? "Admission Cleared"
                                          : admissionInfo.state === "PENDING"
                                            ? `Admission (${fmt(admissionInfo.dueAmount)})`
                                            : "Admission Fee"}
                                      </span>
                                      {admissionInfo.state === "CLEARED" && (
                                        <Check
                                          className={`h-3.5 w-3.5 shrink-0 stroke-[3] ${
                                            feeKind === "admission"
                                              ? "text-emerald-300"
                                              : "text-emerald-600"
                                          }`}
                                        />
                                      )}
                                    </span>
                                  ) : (
                                    `Old Balance (${fmt(previousDue)})`
                                  )}
                                </button>
                              ))}
                          </div>

                          {/* Previous Balance Session-Wise Summary Strip */}
                          {feeKind === "previous" && previousDue > 0 && (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-extrabold text-[#0F2942]">
                                  Combined Previous Balance Due
                                </span>
                                <span className="rounded-full bg-amber-200/90 px-2.5 py-0.5 text-xs font-black text-amber-950">
                                  {fmt(previousDue)}
                                </span>
                              </div>
                              {(selectedSetupStudent.previousBalanceBreakdown
                                ?.length ?? 0) > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {selectedSetupStudent.previousBalanceBreakdown!
                                    .filter((item) => item.remaining > 0)
                                    .map((item) => (
                                      <span
                                        key={item.billId}
                                        className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942]"
                                      >
                                        {item.label}:{" "}
                                        <strong className="text-amber-800">
                                          {fmt(item.remaining)}
                                        </strong>
                                      </span>
                                    ))}
                                </div>
                              )}
                              <p className="mt-1.5 text-[11px] text-amber-900/80">
                                Partial or full payment clears the oldest session first automatically.
                              </p>
                            </div>
                          )}

                          {/* Admission Fee Status Card (Cleared ✓ / Pending Balance / Not Recorded Yet) */}
                          {feeKind === "admission" && (
                            admissionInfo.state === "CLEARED" ? (
                              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                                      <CheckCircle2 className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-heading text-sm font-extrabold text-emerald-950">
                                        Admission Fee Cleared
                                      </p>
                                      <p className="mt-0.5 text-xs font-medium text-emerald-800">
                                        Session {feeSession} admission is complete — ₹0 balance remaining.
                                      </p>
                                    </div>
                                  </div>
                                  <span className="shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-700">
                                    PAID ✓
                                  </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2 rounded-xl border border-emerald-200/80 bg-white px-3 py-2.5 text-center text-xs">
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                                      Admission Fee
                                    </p>
                                    <p className="mt-0.5 font-extrabold text-[#0F2942] tabular-nums">
                                      {fmt(admissionInfo.totalAmount)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                                      {admissionInfo.concessionAmount > 0 &&
                                      admissionInfo.paidAmount === 0
                                        ? "Concession"
                                        : "Paid"}
                                    </p>
                                    <p className="mt-0.5 font-extrabold text-emerald-700 tabular-nums">
                                      {admissionInfo.concessionAmount > 0 &&
                                      admissionInfo.paidAmount === 0
                                        ? fmt(admissionInfo.concessionAmount)
                                        : fmt(admissionInfo.paidAmount)}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                                      Balance Due
                                    </p>
                                    <p className="mt-0.5 font-extrabold text-emerald-700 tabular-nums">
                                      ₹0
                                    </p>
                                  </div>
                                </div>

                                {(admissionInfo.concessionAmount > 0 &&
                                  admissionInfo.paidAmount > 0) ||
                                admissionPayment ? (
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-emerald-900">
                                    {admissionPayment && (
                                      <span>
                                        Receipt: <strong>{admissionPayment.receiptNo}</strong> •{" "}
                                        {formatDateDMY(admissionPayment.paymentDate)} •{" "}
                                        {admissionPayment.paymentMode}
                                      </span>
                                    )}
                                    {admissionInfo.concessionAmount > 0 &&
                                      admissionInfo.paidAmount > 0 && (
                                        <span>
                                          Concession: {fmt(admissionInfo.concessionAmount)}
                                        </span>
                                      )}
                                  </div>
                                ) : null}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormError("");
                                    setFeeKind("current");
                                    suggestAmount(
                                      selectedStudentId,
                                      "current",
                                      selectedMonths,
                                      0
                                    );
                                  }}
                                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
                                >
                                  <span>Collect Monthly Fee →</span>
                                </button>
                              </div>
                            ) : admissionInfo.state === "PENDING" ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs">
                                <div>
                                  <p className="font-extrabold text-[#0F2942]">
                                    Admission Balance Pending: {fmt(admissionInfo.dueAmount)}
                                  </p>
                                  <p className="text-[11px] font-semibold text-amber-900">
                                    Total {fmt(admissionInfo.totalAmount)} • Paid{" "}
                                    {fmt(admissionInfo.paidAmount)}
                                    {admissionInfo.concessionAmount > 0
                                      ? ` • Concession ${fmt(admissionInfo.concessionAmount)}`
                                      : ""}
                                  </p>
                                </div>
                                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-950">
                                  Due {fmt(admissionInfo.dueAmount)}
                                </span>
                              </div>
                            ) : (
                              <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                                <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                                  Admission Not Recorded Yet ({feeSession})
                                </p>
                                <p className="text-xs text-slate-600">
                                  Record this student&apos;s New Admission or Re-Admission from the Admission tab first to create their Admission Fee &amp; Monthly Fee setup.
                                </p>
                                {actor.canWrite && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab("admission")}
                                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" />
                                    <span>Open Admission Tab →</span>
                                  </button>
                                )}
                              </div>
                            )
                          )}

                          {/* Clean Interactive Month Chips (Zero Hidden Dropdown Friction!) */}
                          {feeKind === "current" && (
                            <div>
                              <div className="mb-1.5 flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-700">
                                  Select Month(s) • Session {feeSession}
                                </span>
                                <span className="font-extrabold text-emerald-700">
                                  Selected Due: {fmt(dueForSelectedMonths)}
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                                {sessionMonths.map((m) => {
                                  const existingBill = bills.find(
                                    (b) =>
                                      b.studentId === selectedStudentId &&
                                      b.billingMonth === m.value
                                  );
                                  const isPaid = Boolean(
                                    existingBill && existingBill.dueAmount <= 0
                                  );
                                  const active = selectedMonths.includes(
                                    m.value
                                  );
                                  const mDue = existingBill
                                    ? existingBill.dueAmount
                                    : rateOf(selectedSetupStudent, m.value);
                                  const rateInfo = resolveEffectiveFeeRate(
                                    selectedSetupStudent.history || [],
                                    m.value
                                  );
                                  const noRate =
                                    !isPaid &&
                                    mDue <= 0 &&
                                    rateInfo.status === "NOT_SET";
                                  return (
                                    <button
                                      key={m.value}
                                      type="button"
                                      disabled={isPaid}
                                      onClick={() => toggleMonth(m.value)}
                                      className={`flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition-all ${
                                        isPaid
                                          ? "cursor-default border-blue-300 bg-blue-50 text-blue-800 shadow-2xs"
                                          : active
                                            ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-xs"
                                            : noRate
                                              ? "border-dashed border-slate-200 bg-slate-50/70 text-slate-500 hover:border-slate-300"
                                              : "border-slate-200 bg-white text-slate-700 hover:border-[#0F2942]/40"
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                                        {isPaid && (
                                          <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-blue-600 text-white">
                                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                                          </span>
                                        )}
                                        {shortMonthChip(m.label)}
                                      </span>
                                      <span
                                        className={`mt-0.5 text-[10px] font-bold ${
                                          isPaid
                                            ? "text-blue-700"
                                            : active
                                              ? "text-white/85"
                                              : "text-slate-400"
                                        }`}
                                      >
                                        {isPaid
                                          ? "Paid"
                                          : mDue > 0
                                            ? fmt(mDue)
                                            : "No Rate"}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              {selectedMonths.some(
                                (m) =>
                                  resolveEffectiveFeeRate(
                                    selectedSetupStudent.history || [],
                                    m
                                  ).status === "NOT_SET"
                              ) && (
                                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-semibold text-amber-950">
                                  <span>
                                    Monthly fee rate is not configured for one or
                                    more selected months yet (&ldquo;No Rate&rdquo;).
                                  </span>
                                  {actor.canWrite && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab("setup")}
                                      className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                                    >
                                      Set Fee →
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Amount to Collect + Collapsible Auto-Deduct Concession (Hidden when Admission is already Cleared or Not Recorded!) */}
                          {!(feeKind === "admission" && admissionInfo.state !== "PENDING") && (
                          <>
                          <div className="space-y-2.5 border-t border-slate-100 pt-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="text-xs font-extrabold text-[#0F2942]">
                                Amount to Collect (₹) *
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !showConcessionBox;
                                  setShowConcessionBox(next);
                                  if (!next && concessionAmount) {
                                    handleConcessionChange("");
                                    setConcessionMonth("");
                                    setConcessionNote("");
                                  }
                                }}
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                  showConcessionBox || concNumLive > 0
                                    ? "border-amber-300 bg-amber-100 text-amber-950"
                                    : "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                }`}
                              >
                                <BadgePercent className="h-3.5 w-3.5" />
                                <span>
                                  {showConcessionBox
                                    ? "Hide Concession"
                                    : "+ Add Concession"}
                                </span>
                              </button>
                            </div>

                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={payAmount}
                              onChange={(e) => {
                                setPayAmount(e.target.value);
                                if (activeBaseDue <= 0) {
                                  const typed = Math.max(
                                    0,
                                    Math.round(Number(e.target.value) || 0)
                                  );
                                  setManualBase(typed + concNumLive);
                                }
                              }}
                              placeholder={
                                activeBaseDue > 0
                                  ? `Due: ${activeBaseDue}`
                                  : "Enter amount"
                              }
                              className="h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-lg font-extrabold text-[#0F2942] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]"
                            />

                            {/* Live Equation Clarity Pill When Concession Applied */}
                            {concNumLive > 0 && liveEquationBase > 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11.5px] font-bold text-[#0F2942]">
                                <span>
                                  Fee {fmt(liveEquationBase)} − Concession{" "}
                                  {fmt(concNumLive)}
                                </span>
                                <span className="font-extrabold text-emerald-700">
                                  = Net {fmt(netExpectedAfterConc)}
                                </span>
                              </div>
                            )}

                            {/* Collapsible Concession Drawer (Hidden by Default -> Zero Rush!) */}
                            {showConcessionBox && (
                              <div
                                className={`grid grid-cols-1 gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 ${
                                  feeKind === "current" &&
                                  selectedMonths.length > 1
                                    ? "sm:grid-cols-3"
                                    : "sm:grid-cols-2"
                                }`}
                              >
                                <div>
                                  <label className="mb-1 block text-[11px] font-extrabold text-amber-950">
                                    Concession / Discount (₹)
                                  </label>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    value={concessionAmount}
                                    onChange={(e) =>
                                      handleConcessionChange(e.target.value)
                                    }
                                    placeholder="e.g. 200"
                                    className={INPUT_CLS}
                                  />
                                  <p className="mt-0.5 text-[10px] font-semibold text-amber-800">
                                    Auto-deducts from Amount above
                                  </p>
                                </div>
                                {feeKind === "current" &&
                                  selectedMonths.length > 1 && (
                                    <div>
                                      <label className="mb-1 block text-[11px] font-extrabold text-amber-950">
                                        For Month (Optional)
                                      </label>
                                      <CustomSelect
                                        size="sm"
                                        ariaLabel="Concession Month"
                                        value={concessionMonth}
                                        onChange={setConcessionMonth}
                                        options={[
                                          { value: "", label: "Auto" },
                                          ...sessionMonths.filter((m) =>
                                            selectedMonths.includes(m.value)
                                          ),
                                        ]}
                                      />
                                    </div>
                                  )}
                                <div>
                                  <label className="mb-1 block text-[11px] font-extrabold text-amber-950">
                                    Reason (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={concessionNote}
                                    onChange={(e) =>
                                      setConcessionNote(e.target.value)
                                    }
                                    placeholder="e.g. Sibling / Principal Waiver"
                                    className={INPUT_CLS}
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Compact 1-Row Date + Cash/UPI Pills */}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-bold text-slate-700">
                                Payment Date
                              </label>
                              <RoyalDatePicker
                                ariaLabel="Payment Date"
                                value={payDate}
                                onChange={setPayDate}
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-bold text-slate-700">
                                Paid By
                              </label>
                              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                                {[
                                  { val: "Offline (Cash)", label: "Cash" },
                                  {
                                    val: "Online (UPI / Bank)",
                                    label: "UPI / Bank",
                                  },
                                ].map((m) => (
                                  <button
                                    key={m.val}
                                    type="button"
                                    onClick={() => setPayMode(m.val)}
                                    className={`h-9 rounded-lg text-xs font-extrabold transition-colors ${
                                      payMode === m.val
                                        ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                        : "text-slate-600 hover:bg-white"
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {formError && (
                            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                              <span>{formError}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={savingPayment || loading}
                            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E] active:scale-[0.98] disabled:opacity-60"
                          >
                            {savingPayment ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Recording Payment...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                Confirm &amp; Collect
                                {payAmount
                                  ? ` • ${fmt(Number(payAmount) || 0)}`
                                  : ""}
                              </>
                            )}
                          </button>
                          </>
                          )}
                          {(selectedSetupStudent.hasSessionFeeData ||
                            selectedSetupStudent.effectiveRate?.status ===
                              "SET" ||
                            admissionInfo.state !== "NOT_RECORDED" ||
                            bills.some(
                              (b) => b.studentId === selectedSetupStudent.id
                            ) ||
                            payments.some(
                              (p) => p.studentId === selectedSetupStudent.id
                            )) && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                              <span className="text-[11px] font-medium text-slate-500">
                                Wrong or test entry for Session {feeSession}?
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setFormError("");
                                  setResetTargetStudent(selectedSetupStudent);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete &amp; Clear Student Fee</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </form>
                    )
                  )}
                </>
              )}

              {/* Payment Reversal Box (when Reverse clicked) */}
              {revPaymentId && actor.canWrite && (
                <form
                  onSubmit={handleReversePayment}
                  className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs"
                >
                  <p className="font-extrabold text-rose-900">
                    Reverse this payment
                  </p>
                  <input
                    type="text"
                    required
                    value={revReason}
                    onChange={(e) => setRevReason(e.target.value)}
                    placeholder="Reason (required)"
                    className="h-11 w-full rounded-xl border border-rose-300 bg-white px-3 text-sm font-medium text-slate-800 outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRevPaymentId("");
                        setRevReason("");
                      }}
                      className="h-11 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-11 rounded-xl bg-rose-700 text-xs font-extrabold text-white"
                    >
                      Confirm Reversal
                    </button>
                  </div>
                </form>
              )}

              {/* Clean Receipts List (Supports Individual + Combined Family Receipts!) */}
              {(() => {
                const groupedReceipts = groupPaymentsIntoReceipts(shownPayments);
                return (
                  <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                      <div className="min-w-0">
                        <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                          {selectedSetupStudent
                            ? `${selectedSetupStudent.studentName} • Receipts`
                            : `Fee Receipts • ${feeSession}`}
                        </h2>
                        {selectedSetupStudent && (
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                            {settled.length} month(s) cleared
                            {settled.length > 0
                              ? ` • ${settled
                                  .map((b) => monthLabel(b.billingMonth))
                                  .reverse()
                                  .join(", ")}`
                              : ""}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {!selectedSetupStudent && (
                          <div className="relative w-40 sm:w-52">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={receiptSearch}
                              onChange={(e) => setReceiptSearch(e.target.value)}
                              placeholder="Filter receipts..."
                              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-2 pl-7.5 text-[11.5px] font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
                            />
                          </div>
                        )}
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          {groupedReceipts.length}
                        </span>
                      </div>
                    </div>

                    {groupedReceipts.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        No payments recorded yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {groupedReceipts.map((g) => {
                          const p = g.primary;
                          return (
                            <li key={g.id} className="p-3.5 sm:p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p className="truncate font-heading text-sm font-extrabold text-[#0F2942]">
                                      {g.isFamilyReceipt
                                        ? g.familyChildren
                                            .map((c) => c.studentName)
                                            .join(" + ")
                                        : p.studentName ||
                                          "Unregistered student"}
                                    </p>
                                    {g.isFamilyReceipt && (
                                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                        Family • {g.familyChildren.length}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                                    {g.receiptNo}
                                    {!g.isFamilyReceipt && p.currentClass
                                      ? ` • Class ${p.currentClass}`
                                      : ""}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p
                                    className={`font-heading text-base font-extrabold ${
                                      p.status === "REVERSED"
                                        ? "text-rose-700 line-through"
                                        : "text-emerald-700"
                                    }`}
                                  >
                                    {fmt(g.totalAmount)}
                                  </p>
                                  <span
                                    className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                                      p.status === "REVERSED"
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-emerald-100 text-emerald-800"
                                    }`}
                                  >
                                    {p.status === "REVERSED"
                                      ? "Reversed"
                                      : "Paid"}
                                  </span>
                                </div>
                              </div>
                              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                                {g.summaryLabel} •{" "}
                                {formatDateDMY(p.paymentDate)} • {p.paymentMode}
                              </p>
                              {p.reversalReason && (
                                <p className="mt-1 text-[11px] font-semibold text-rose-700">
                                  Reason: {p.reversalReason}
                                </p>
                              )}
                              <div className="mt-2.5 flex gap-1.5">
                                {p.status === "CONFIRMED" && g.totalAmount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (g.isFamilyReceipt) {
                                        const firstStu = setupStudents.find(
                                          (s) => s.id === p.studentId
                                        );
                                        void downloadFamilyFeeReceiptPng({
                                          receiptNo: g.receiptNo,
                                          parentName:
                                            firstStu?.fatherName ||
                                            "Respected Parent",
                                          totalAmount: g.totalAmount,
                                          paymentDate: p.paymentDate,
                                          paymentMode: p.paymentMode,
                                          recordedBy:
                                            p.recordedBy || "School Office",
                                          status: p.status,
                                          children: g.familyChildren,
                                        });
                                      } else {
                                        downloadReceiptPng(
                                          p,
                                          p.studentName || "",
                                          p.referenceId || "",
                                          p.currentClass || "",
                                          {
                                            receiptNo: g.receiptNo,
                                            totalAmount: g.totalAmount,
                                            monthBreakdown: g.monthBreakdown,
                                          }
                                        );
                                      }
                                    }}
                                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F2942] active:bg-slate-50"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>
                                      {g.isFamilyReceipt
                                        ? "Family Receipt"
                                        : "Receipt"}
                                    </span>
                                  </button>
                                )}
                                {actor.canWrite && p.status === "CONFIRMED" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevPaymentId(g.paymentIds.join(","))
                                    }
                                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 active:bg-amber-100"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reverse</span>
                                  </button>
                                )}
                                {actor.isAdmin && p.status === "CONFIRMED" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeleteGroupedReceipt(g)
                                    }
                                    className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-rose-300 bg-rose-50 text-xs font-bold text-rose-800 active:bg-rose-100"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Delete</span>
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: REPORTS (Class Fee List + Download Class Fee List Photo + Concessions Register) */}
          {activeTab === "summary" && (
            <FeeReportsPanel
              students={setupStudents}
              bills={bills}
              feeSession={feeSession}
              sessionMonths={sessionMonths}
              canWrite={actor.canWrite}
              canUpdateParents={canSendFeeUpdates(actor.permission)}
              messagingOpen={feeAlertsOpen && feeSession === defaultYear}
              feedback={statusBanner}
              onSendReminder={sendReminder}
              reminderBusy={reminderBusy}
            />
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          <IndianRupee className="mx-auto mb-2 h-6 w-6 text-slate-400" />
          {loading
            ? "Loading fee desk..."
            : "Select a demo staff or parent role above to test the Fee Management System locally."}
        </div>
      )}
      <FeePaymentSuccessModal
        data={feeSuccessModal}
        onClose={() => setFeeSuccessModal(null)}
      />
      {resetTargetStudent && actor?.canWrite && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-clear-fee-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F33]/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="bg-rose-600 px-5 py-4 text-white">
              <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-wide text-rose-100 uppercase">
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Student Fee Records</span>
              </div>
              <h3
                id="workspace-clear-fee-title"
                className="font-heading mt-1 text-base font-extrabold"
              >
                {resetTargetStudent.studentName}
              </h3>
              <p className="text-xs text-rose-100">
                {resetTargetStudent.referenceId} • Class{" "}
                {resetTargetStudent.currentClass} • Session {feeSession}
              </p>
            </div>
            <div className="space-y-3 p-5 text-xs text-slate-700">
              <p className="font-semibold text-slate-800">
                This will completely clear all Session{" "}
                <strong>{feeSession}</strong> fee setup, admission fee, bills,
                receipts, and synced Daily Budget entries for this student.
                Their Student ID Fee Card will reset to{" "}
                <strong>Not set / ₹0</strong>.
              </p>
              <p className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] font-semibold text-emerald-900">
                Student&apos;s profile, attendance, and exam records stay 100%
                safe.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={resettingStudentFee}
                  onClick={() => setResetTargetStudent(null)}
                  className="h-11 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resettingStudentFee}
                  onClick={async () => {
                    const target = resetTargetStudent;
                    if (!target) return;
                    setResettingStudentFee(true);
                    setFormError("");
                    setAccessError("");
                    try {
                      const params = new URLSearchParams({
                        studentId: target.id,
                        session: feeSession,
                      });
                      const res = await fetch(
                        `/api/fees/setup?${params.toString()}`,
                        { method: "DELETE" }
                      );
                      const data = await res.json();
                      if (!res.ok) {
                        setFormError(
                          data.error || "Unable to clear student fee records."
                        );
                        setResetTargetStudent(null);
                        return;
                      }
                      setResetTargetStudent(null);
                      setStatusBanner(
                        `Cleared all Session ${feeSession} fee records for ${target.studentName} (${target.referenceId}). Student ID fee card is now completely reset.`
                      );
                      await refreshStaffData();
                    } catch {
                      setFormError(
                        "Network error while clearing student fee records."
                      );
                      setResetTargetStudent(null);
                    } finally {
                      setResettingStudentFee(false);
                    }
                  }}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {resettingStudentFee ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Clearing...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Yes, Delete All</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
