"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  IndianRupee,
  Loader2,
  Receipt,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  UserPlus,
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
import {
  downloadFeeReceiptPng,
  groupPaymentsIntoReceipts,
  type GroupedFeeReceipt,
  type ReceiptMonthLine,
} from "@/lib/fee-receipt-image";
import { CLASS_ORDER, formatDateDMY } from "@/lib/constants";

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
  return `₹${n.toLocaleString("en-IN")}`;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTodayMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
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

function rateOf(
  s: { effectiveRate?: { status: string; totalFee: number | null } | null } | null
): number {
  if (!s?.effectiveRate || s.effectiveRate.status === "NOT_SET") return 0;
  return s.effectiveRate.totalFee ?? 0;
}

function monthLabel(m: string): string {
  if (m === "PREVIOUS-BALANCE") return "Previous Balance";
  if (m === "ADMISSION-FEE") return "Admission Fee";
  const match = /^(\d{4})-(\d{2})$/.exec(m);
  if (!match) return m;
  const idx = Number.parseInt(match[2], 10) - 1;
  return `${MONTH_NAMES[idx] ?? match[2]} ${match[1]}`;
}

const INPUT_CLS =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0F2942] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-xs font-bold text-slate-700">
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1 text-[11px] font-semibold text-slate-500">{hint}</p>
      )}
    </div>
  );
}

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

const FEE_SESSIONS = (() => {
  const now = new Date();
  const baseStart = now.getMonth() + 1 >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [baseStart - 1, baseStart, baseStart + 1, baseStart + 2].map((y) => {
    const val = `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
    return { value: val, label: `Session ${y}–${String((y + 1) % 100).padStart(2, "0")}` };
  });
})();

function getMonthsForSession(sessionYear: string): { value: string; label: string; shortLabel: string }[] {
  const startYear = Number.parseInt(sessionYear.slice(0, 4), 10) || 2027;
  const endYear = startYear + 1;
  return [
    { value: `${startYear}-03`, label: `March ${startYear}`, shortLabel: "Mar" },
    { value: `${startYear}-04`, label: `April ${startYear}`, shortLabel: "Apr" },
    { value: `${startYear}-05`, label: `May ${startYear}`, shortLabel: "May" },
    { value: `${startYear}-06`, label: `June ${startYear}`, shortLabel: "Jun" },
    { value: `${startYear}-07`, label: `July ${startYear}`, shortLabel: "Jul" },
    { value: `${startYear}-08`, label: `August ${startYear}`, shortLabel: "Aug" },
    { value: `${startYear}-09`, label: `September ${startYear}`, shortLabel: "Sep" },
    { value: `${startYear}-10`, label: `October ${startYear}`, shortLabel: "Oct" },
    { value: `${startYear}-11`, label: `November ${startYear}`, shortLabel: "Nov" },
    { value: `${startYear}-12`, label: `December ${startYear}`, shortLabel: "Dec" },
    { value: `${endYear}-01`, label: `January ${endYear}`, shortLabel: "Jan" },
    { value: `${endYear}-02`, label: `February ${endYear}`, shortLabel: "Feb" },
  ];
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
  const [activeTab, setActiveTab] = useState<
    "admission" | "setup" | "payments" | "summary"
  >("admission");
  const [summaryClassFilter, setSummaryClassFilter] = useState("ALL");
  const [reminderBusy, setReminderBusy] = useState<string | null>(null);
  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [accessError, setAccessError] = useState("");
  const [feeSuccessModal, setFeeSuccessModal] =
    useState<FeeSuccessModalData | null>(null);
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
  const [setupStudents, setSetupStudents] = useState<
    {
      id: string;
      referenceId: string;
      studentName: string;
      fatherName?: string;
      gender?: string;
      currentClass: string;
      rollNumber?: number;
      transportMode?: string;
      previousBalance?: number;
      admissionFee?: number;
      effectiveRate?: {
        status: string;
        tuitionFee?: number | null;
        transportFee?: number | null;
        totalFee: number | null;
      } | null;
    }[]
  >([]);
  const [payClassFilter, setPayClassFilter] = useState("ALL");
  const [payStudentSearch, setPayStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [parentCard, setParentCard] = useState<ParentCardData | null>(null);

  // Payment form state
  const [feeSession, setFeeSession] = useState("2027-28");
  const [selectedMonths, setSelectedMonths] = useState<string[]>(["2027-03"]);
  const [monthDropdownOpen, setMonthDropdownOpen] = useState(false);
  const monthDropdownRef = useRef<HTMLDivElement | null>(null);
  const [feeKind, setFeeKind] = useState<"current" | "previous">("current");
  const [payBillId] = useState("");

  useEffect(() => {
    if (!monthDropdownOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        monthDropdownRef.current &&
        !monthDropdownRef.current.contains(e.target as Node)
      ) {
        setMonthDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [monthDropdownOpen]);
  const [payAmount, setPayAmount] = useState("");
  const [concessionAmount, setConcessionAmount] = useState("");
  const [concessionMonth, setConcessionMonth] = useState("");
  const [concessionNote, setConcessionNote] = useState("");
  const [payDate, setPayDate] = useState(getTodayDate);
  const [payMode, setPayMode] = useState("Offline (Cash)");
  const [savingPayment, setSavingPayment] = useState(false);
  const [formError, setFormError] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revPaymentId, setRevPaymentId] = useState("");

  const refreshStaffData = useCallback(async () => {
    setLoading(true);
    setAccessError("");
    try {
      // 1. Fast permission check first so the Fee Desk renders immediately!
      const permRes = await fetch("/api/fees/permissions", { cache: "no-store" });
      const permData = await permRes.json();
      if (!permRes.ok) {
        setActor(null);
        setAccessError(permData.error || "Access denied.");
        setLoading(false);
        return { bills: [] as BillRow[] };
      }
      const rawSelf = permData.self || null;
      setActor(
        forceReadOnly && rawSelf ? { ...rawSelf, canWrite: false } : rawSelf
      );
      setLoading(false);

      // 2. Load bills, payments & students in background without blocking the UI
      const [billsRes, payRes, setupRes] = await Promise.all([
        fetch("/api/fees/bills", { cache: "no-store" }),
        fetch("/api/fees/payments", { cache: "no-store" }),
        fetch("/api/fees/setup?className=ALL&month=2028-02", { cache: "no-store" }),
      ]);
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
      }
      return { bills: freshBills };
    } catch {
      setLoading(false);
      return { bills: [] as BillRow[] };
    }
  }, [forceReadOnly]);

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

  async function switchDemoPersona(persona: string, nextMode: "staff" | "parent") {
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

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (savingPayment) return;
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
    const maxDue =
      feeKind === "previous" ? previousDue : dueForSelectedMonths;
    if (maxDue <= 0) {
      setFormError(
        feeKind === "previous"
          ? "Previous Session Balance is already ₹0 (Cleared). Cannot collect here."
          : "Selected month(s) already have ₹0 due (Paid / Cleared). Please choose unpaid month(s)."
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
      feeKind === "previous"
        ? ["PREVIOUS-BALANCE"]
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
      billId: payBillId || undefined,
      amount: amtNum,
      concessionAmount: concNum,
      concessionMonth: concessionMonth || undefined,
      concessionNote: concessionNote.trim(),
      paymentMode: payMode,
      paymentDate: payDate,
      idempotencyKey: `ui_${selectedStudentId.slice(-8)}_${
        feeKind === "previous" ? "PREV" : `${monthsToSend.length}m`
      }_${Date.now()}`,
    };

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
        feeKind === "previous"
          ? "PREVIOUS-BALANCE"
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
          ? `School Concession of ${fmt(concVal)} applied — pending balance cleared!`
          : count > 1
            ? `Payment confirmed for ${count} months! Combined Receipt ${masterReceiptNo || ""} (${fmt(combinedRec?.totalAmount ?? paidVal)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) synced to Budget.`
            : `Payment confirmed! Receipt ${masterReceiptNo || ""} (${fmt(paymentObj.amount ?? paidVal)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) synced to Budget.`
      );
      const totalShownAmount =
        paidVal > 0
          ? combinedRec?.totalAmount ??
            (count > 1 ? paidVal : Number(paymentObj.amount ?? paidVal))
          : 0;
      setFeeSuccessModal({
        title:
          concVal > 0 && paidVal === 0
            ? "Fee Concession Applied!"
            : "Fee Collected!",
        subtitle:
          count > 1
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
      setPayAmount("");
      setConcessionAmount("");
      setConcessionMonth("");
      setConcessionNote("");
      const refreshed = await refreshStaffData();
      if (feeKind === "current" && selectedStudentId && refreshed?.bills) {
        const nextUnpaid = sessionMonths.find((sm) => {
          const b = refreshed.bills.find(
            (row) => row.studentId === selectedStudentId && row.billingMonth === sm.value
          );
          return !b || b.dueAmount > 0;
        });
        if (nextUnpaid) {
          setSelectedMonths([nextUnpaid.value]);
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
      setSavingPayment(false);
    }
  }

  async function handleDeleteGroupedReceipt(g: GroupedFeeReceipt<PaymentRow>) {
    const label =
      g.monthBreakdown.length > 1
        ? `${g.receiptNo} (${g.summaryLabel}, ${fmt(g.totalAmount)} for ${g.primary.studentName})`
        : `${g.receiptNo} (${fmt(g.totalAmount)} for ${g.primary.studentName})`;
    if (
      !window.confirm(
        `Delete receipt ${label} permanently? This will also update the student's Fee Card and School Budget.`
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
    setStatusBanner(`Deleted receipt ${g.receiptNo} and updated Fee Card & Budget.`);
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
        ? `Reversed combined receipt (${idsToReverse.length} months) with audit trail and updated Budget.`
        : `Reversed payment with audit trail and updated Budget.`
    );
    setRevPaymentId("");
    setRevReason("");
    await refreshStaffData();
  }

  const sessionMonths = getMonthsForSession(feeSession);
  const selectedSetupStudent =
    setupStudents.find((s) => s.id === selectedStudentId) || null;
  const monthlyRate = rateOf(selectedSetupStudent);
  const dueForSelectedMonths = selectedMonths.reduce((sum, m) => {
    const bill = selectedStudentId
      ? bills.find((b) => b.studentId === selectedStudentId && b.billingMonth === m)
      : undefined;
    return sum + (bill ? bill.dueAmount : monthlyRate);
  }, 0);
  const previousDue = selectedSetupStudent?.previousBalance ?? 0;
  const filteredPayStudents = setupStudents.filter((s) => {
    if (payClassFilter !== "ALL" && s.currentClass !== payClassFilter) {
      return false;
    }
    const q = payStudentSearch.trim().toLowerCase();
    if (q) {
      return `${s.studentName} ${s.referenceId} ${s.rollNumber || ""}`
        .toLowerCase()
        .includes(q);
    }
    return true;
  });

  function suggestAmount(
    studentId: string,
    kind: "current" | "previous",
    months: string[]
  ) {
    const stu = setupStudents.find((s) => s.id === studentId);
    if (!stu) return;
    if (kind === "previous") {
      setPayAmount(stu.previousBalance ? String(stu.previousBalance) : "");
      return;
    }
    const rate = rateOf(stu);
    const totalDue = months.reduce((sum, m) => {
      const bill = bills.find((b) => b.studentId === studentId && b.billingMonth === m);
      return sum + (bill ? bill.dueAmount : rate);
    }, 0);
    setPayAmount(totalDue > 0 ? String(totalDue) : "");
  }

  function toggleMonth(monthVal: string) {
    setFormError("");
    setSelectedMonths((prev) => {
      const exists = prev.includes(monthVal);
      const next = exists
        ? prev.filter((m) => m !== monthVal)
        : [...prev, monthVal].sort();
      suggestAmount(selectedStudentId, "current", next);
      return next;
    });
  }

  return (
    <div
      className={
        embedded
          ? "space-y-4"
          : "mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6"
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
              { label: "Fee Record (Aqib)", persona: "demo_t_aqib", mode: "staff" as const },
              { label: "Principal (Read-Only)", persona: "demo_t_principal", mode: "staff" as const },
              { label: "Record Sec (Read-Only)", persona: "demo_t_record", mode: "staff" as const },
              { label: "Ordinary Teacher (403)", persona: "demo_t_teacher", mode: "staff" as const },
              { label: "Parent: Aarav (8th)", persona: "demo_stu_1", mode: "parent" as const },
              { label: "Parent: Zoya (8th)", persona: "demo_stu_2", mode: "parent" as const },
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
                {parentCard.student.referenceId} • Class {parentCard.student.currentClass} • Session {parentCard.student.academicYear}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-emerald-300 uppercase">Paid</p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(parentCard.summary.paidTotal)}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-amber-300 uppercase">Due Now</p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(parentCard.summary.dueNow)}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-sky-300 uppercase">Future Charges</p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(parentCard.summary.futureCharges)}</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-[10.5px] font-semibold text-slate-200 uppercase">Session Balance</p>
                  <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(parentCard.summary.sessionBalance)}</p>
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
                        ? Math.min(100, Math.round((b.paidAmount / b.totalAmount) * 100))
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
                            <span className="block text-[10px] font-semibold text-slate-500">Tuition</span>
                            <span className="font-bold text-[#0F2942]">{fmt(b.tuitionAmount)}</span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-slate-500">Transport</span>
                            <span className="font-bold text-[#0F2942]">
                              {b.transportAmount === null ? "None" : fmt(b.transportAmount)}
                            </span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-emerald-700">Paid</span>
                            <span className="font-extrabold text-emerald-700">{fmt(b.paidAmount)}</span>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-white px-2.5 py-1.5">
                            <span className="block text-[10px] font-semibold text-rose-700">Remaining Due</span>
                            <span className="font-extrabold text-rose-700">{fmt(b.dueAmount)}</span>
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
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">Receipts</h2>
              {parentCard.receipts.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {parentCard.receipts.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="font-bold text-[#0F2942]">
                          {r.receiptNo} • {fmt(r.amount)} ({r.status})
                        </p>
                        <p className="text-slate-500">
                          {r.billingMonth} • Paid {formatDateDMY(r.paymentDate)} via {r.paymentMode}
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
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                <IndianRupee className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                  Student Fee Desk
                </h1>
                <p className="text-[11px] leading-snug text-slate-500 sm:text-xs">
                  Set monthly fees, collect payments and print receipts.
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
                {actor.canWrite ? "Can Edit" : "View Only"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 sm:grid-cols-4">
              {[
                {
                  key: "admission" as const,
                  icon: UserPlus,
                  label: "Admission",
                },
                {
                  key: "payments" as const,
                  icon: Receipt,
                  label: actor.canWrite ? "Collect Fee" : "Receipts",
                },
                {
                  key: "setup" as const,
                  icon: Settings2,
                  label: actor.canWrite ? "Set Fee" : "Overview",
                },
                {
                  key: "summary" as const,
                  icon: BarChart3,
                  label: "Class List",
                },
              ].map((t) => {
                const TabIcon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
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

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          )}

          {activeTab === "admission" && (
            <AdmissionDeskPanel
              canWrite={actor.canWrite}
              students={setupStudents}
              onAdmissionCompleted={async () => {
                await refreshStaffData();
              }}
            />
          )}

          {activeTab === "setup" &&
            (actor.canWrite ? (
              <StudentFeeSetupPanel />
            ) : (
              <ReadOnlyFeeOverview bills={bills} />
            ))}

          {activeTab === "payments" && (
            <div className="space-y-4">
              {actor.canWrite && (
                <form
                  onSubmit={handleRecordPayment}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                    <div>
                      <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
                        Monthly Fee &amp; Old Balance Collection
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Receive regular session fees or clear previous arrears.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("admission")}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#0F2942]/20 bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#0F2942] transition-colors hover:bg-[#0F2942] hover:text-amber-300"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Admission Desk</span>
                    </button>
                  </div>

                  <div className="space-y-4 p-4 sm:p-5">
                    <>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Field label="1. Class">
                            <CustomSelect
                              ariaLabel="Filter by Class"
                              value={payClassFilter}
                              onChange={(val) => {
                                setPayClassFilter(val);
                                setSelectedStudentId("");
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
                          </Field>
                          <Field label="Search (optional)">
                            <input
                              type="text"
                              value={payStudentSearch}
                              onChange={(e) => setPayStudentSearch(e.target.value)}
                              placeholder="Name, ID or roll no."
                              className={INPUT_CLS}
                            />
                          </Field>
                        </div>

                        <Field label={`2. Student (${filteredPayStudents.length})`}>
                          <CustomSelect
                            ariaLabel="Select Student"
                            value={selectedStudentId}
                            onChange={(val) => {
                              setFormError("");
                              setSelectedStudentId(val);
                              const chosen = setupStudents.find((s) => s.id === val);
                              const nextKind =
                                (chosen?.previousBalance ?? 0) > 0 ? feeKind : "current";
                              if (nextKind !== feeKind) setFeeKind(nextKind);
                              const firstUnpaid = sessionMonths.find((sm) => {
                                const b = bills.find(
                                  (row) => row.studentId === val && row.billingMonth === sm.value
                                );
                                return !b || b.dueAmount > 0;
                              });
                              const nextMonths =
                                nextKind === "current" && firstUnpaid
                                  ? [firstUnpaid.value]
                                  : selectedMonths;
                              if (nextKind === "current" && firstUnpaid) {
                                setSelectedMonths(nextMonths);
                              }
                              suggestAmount(val, nextKind, nextMonths);
                            }}
                            placeholder="Choose student"
                            options={filteredPayStudents.map((s) => ({
                              value: s.id,
                              label: `${s.rollNumber ? `Roll ${s.rollNumber} — ` : ""}${s.studentName}`,
                              badge: s.referenceId,
                            }))}
                          />
                        </Field>

                        {previousDue > 0 && (
                          <Field label="3. Which fee?">
                            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setFeeKind("current");
                                  suggestAmount(selectedStudentId, "current", selectedMonths);
                                }}
                                className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  feeKind === "current"
                                    ? "bg-[#0F2942] text-amber-300"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                Session Fee
                                <span className="block text-[10px] font-semibold opacity-80">
                                  Monthly
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFeeKind("previous");
                                  suggestAmount(selectedStudentId, "previous", selectedMonths);
                                }}
                                className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  feeKind === "previous"
                                    ? "bg-amber-500 text-[#0F2942]"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                Old Balance
                                <span className="block text-[10px] font-semibold opacity-80">
                                  {fmt(previousDue)} Due
                                </span>
                              </button>
                            </div>
                          </Field>
                        )}

                        {feeKind === "current" && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="4. Session">
                              <CustomSelect
                                ariaLabel="Fee Session"
                                value={feeSession}
                                onChange={(val) => {
                                  setFormError("");
                                  setFeeSession(val);
                                  const nextSessionMonths = getMonthsForSession(val);
                                  const firstUnpaid = nextSessionMonths.find((sm) => {
                                    const b = bills.find(
                                      (row) =>
                                        row.studentId === selectedStudentId &&
                                        row.billingMonth === sm.value
                                    );
                                    return !b || b.dueAmount > 0;
                                  });
                                  const picked = firstUnpaid
                                    ? [firstUnpaid.value]
                                    : [nextSessionMonths[0].value];
                                  setSelectedMonths(picked);
                                  suggestAmount(selectedStudentId, "current", picked);
                                }}
                                options={FEE_SESSIONS}
                              />
                            </Field>
                            <Field label="5. Month(s)">
                              <div ref={monthDropdownRef} className="relative">
                                <button
                                  type="button"
                                  onClick={() => setMonthDropdownOpen((o) => !o)}
                                  className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 text-left text-sm font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                                >
                                  <span className="truncate">
                                    {selectedMonths.length === 0
                                      ? "Select month(s)"
                                      : selectedMonths.length <= 2
                                      ? selectedMonths.map(monthLabel).join(", ")
                                      : `${monthLabel(selectedMonths[0])} +${selectedMonths.length - 1} more`}
                                  </span>
                                  <ChevronDown
                                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                                      monthDropdownOpen ? "rotate-180" : ""
                                    }`}
                                  />
                                </button>
                                {monthDropdownOpen && (
                                  <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                    <div className="mb-1 flex items-center justify-between border-b border-slate-100 px-2 pb-1.5">
                                      <span className="text-[11px] font-bold text-slate-500">
                                        {selectedMonths.length} month(s) selected
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setMonthDropdownOpen(false)}
                                        className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-extrabold text-amber-300"
                                      >
                                        Done
                                      </button>
                                    </div>
                                    {sessionMonths.map((m) => {
                                      const active = selectedMonths.includes(m.value);
                                      const existingBill = selectedStudentId
                                        ? bills.find(
                                            (b) =>
                                              b.studentId === selectedStudentId &&
                                              b.billingMonth === m.value
                                          )
                                        : undefined;
                                      const isPaid = Boolean(
                                        existingBill && existingBill.dueAmount <= 0
                                      );
                                      const mDue = existingBill
                                        ? existingBill.dueAmount
                                        : monthlyRate;
                                      return (
                                        <button
                                          key={m.value}
                                          type="button"
                                          disabled={isPaid}
                                          onClick={() => toggleMonth(m.value)}
                                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                                            isPaid
                                              ? "cursor-not-allowed bg-emerald-50/60 text-emerald-700/80"
                                              : active
                                                ? "bg-[#0F2942]/10 text-[#0F2942]"
                                                : "text-slate-700 hover:bg-slate-50"
                                          }`}
                                        >
                                          <span className="flex items-center gap-2">
                                            <span>{m.label}</span>
                                            {isPaid ? (
                                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                                Paid
                                              </span>
                                            ) : selectedStudentId && mDue > 0 ? (
                                              <span className="text-[10px] font-semibold text-slate-400">
                                                {fmt(mDue)}
                                              </span>
                                            ) : null}
                                          </span>
                                          <span
                                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                                              isPaid
                                                ? "border-emerald-300 bg-emerald-500 text-white"
                                                : active
                                                  ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                                                  : "border-slate-300 bg-white"
                                            }`}
                                          >
                                            {(active || isPaid) && (
                                              <Check className="h-3 w-3" />
                                            )}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </Field>
                          </div>
                        )}

                        {selectedSetupStudent && (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
                            <p className="truncate text-xs font-extrabold text-[#0F2942]">
                              {selectedSetupStudent.studentName} • Class{" "}
                              {selectedSetupStudent.currentClass}
                            </p>
                            <div
                              className={`mt-2 grid gap-2 text-center ${
                                previousDue > 0 ? "grid-cols-3" : "grid-cols-2"
                              }`}
                            >
                              <div className="rounded-xl bg-white p-2">
                                <p className="text-[10px] font-bold text-slate-500">Monthly</p>
                                <p className="text-sm font-extrabold text-[#0F2942]">
                                  {fmt(monthlyRate)}
                                </p>
                              </div>
                              <div className="rounded-xl bg-white p-2">
                                <p className="text-[10px] font-bold text-emerald-700">
                                  Selected ({selectedMonths.length}m)
                                </p>
                                <p className="text-sm font-extrabold text-emerald-700">
                                  {fmt(dueForSelectedMonths)}
                                </p>
                              </div>
                              {previousDue > 0 && (
                                <div className="rounded-xl bg-white p-2">
                                  <p className="text-[10px] font-bold text-rose-700">Old Balance</p>
                                  <p className="text-sm font-extrabold text-rose-700">
                                    {fmt(previousDue)}
                                  </p>
                                </div>
                              )}
                            </div>
                            {monthlyRate <= 0 && feeKind === "current" && (
                              <p className="mt-2 text-[11px] font-semibold text-rose-700">
                                Monthly fee is not set for this student. Set it in Admission Desk or Set Fee.
                              </p>
                            )}
                          </div>
                        )}
                      </>

                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <Field
                        label="Amount to collect (₹) *"
                        hint={
                          selectedSetupStudent
                            ? feeKind === "previous"
                              ? `Old balance: ${fmt(previousDue)}`
                              : `Total for ${selectedMonths.length} selected month(s): ${fmt(dueForSelectedMonths)}`
                            : undefined
                        }
                      >
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder="e.g. 1800"
                          className="h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg font-extrabold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#0F2942]"
                        />
                      </Field>

                      <div
                        className={`grid grid-cols-1 gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 ${
                          feeKind === "current" ? "sm:grid-cols-3" : "sm:grid-cols-2"
                        }`}
                      >
                          <Field
                            label="School Concession / Discount (₹)"
                            hint="Waived amount will NOT show as pending"
                          >
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={concessionAmount}
                              onChange={(e) => setConcessionAmount(e.target.value)}
                              placeholder="e.g. 2000"
                              className={INPUT_CLS}
                            />
                          </Field>
                          {feeKind === "current" && (
                            <Field
                              label="Concession For Month (Optional)"
                              hint="Leave Auto or pick a specific month"
                            >
                              <CustomSelect
                                size="sm"
                                ariaLabel="Concession Month"
                                value={concessionMonth}
                                onChange={setConcessionMonth}
                                options={[
                                  { value: "", label: "Auto (Selected Months)" },
                                  ...sessionMonths,
                                ]}
                              />
                            </Field>
                          )}
                          <Field label="Concession Reason (Optional)">
                            <input
                              type="text"
                              value={concessionNote}
                              onChange={(e) => setConcessionNote(e.target.value)}
                              placeholder="e.g. Sibling / Fee Waived"
                              className={INPUT_CLS}
                            />
                          </Field>
                        </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Payment Date">
                          <RoyalDatePicker
                            ariaLabel="Payment Date"
                            value={payDate}
                            onChange={setPayDate}
                          />
                        </Field>
                        <Field label="Paid By">
                          <CustomSelect
                            ariaLabel="Payment Mode"
                            value={payMode}
                            onChange={setPayMode}
                            options={[
                              { value: "Offline (Cash)", label: "Cash" },
                              { value: "Online (UPI / Bank)", label: "Online (UPI / Bank)" },
                            ]}
                          />
                        </Field>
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
                      disabled={savingPayment}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      {savingPayment ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Recording Payment...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm Payment{payAmount ? ` • ${fmt(Number(payAmount) || 0)}` : ""}
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {revPaymentId && actor.canWrite && (
                <form
                  onSubmit={handleReversePayment}
                  className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs"
                >
                  <p className="font-extrabold text-rose-900">Reverse this payment</p>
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

              {(() => {
                const groupedReceipts = groupPaymentsIntoReceipts(payments);
                return (
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    {actor.canWrite ? "Recent Payments" : "Fee Receipts"}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    {groupedReceipts.length}
                  </span>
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
                            <p className="truncate font-heading text-sm font-extrabold text-[#0F2942]">
                              {p.studentName || "Unregistered student"}
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                              {g.receiptNo}
                              {p.currentClass ? ` • Class ${p.currentClass}` : ""}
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
                              {p.status === "REVERSED" ? "Reversed" : "Paid"}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                          {g.summaryLabel} • {formatDateDMY(p.paymentDate)} • {p.paymentMode}
                        </p>
                        {p.reversalReason && (
                          <p className="mt-1 text-[11px] font-semibold text-rose-700">
                            Reason: {p.reversalReason}
                          </p>
                        )}
                        <div className="mt-2.5 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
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
                              )
                            }
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F2942] active:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                          {actor.canWrite && p.status === "CONFIRMED" && (
                            <button
                              type="button"
                              onClick={() => setRevPaymentId(g.paymentIds.join(","))}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 active:bg-amber-100"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reverse
                            </button>
                          )}
                          {actor.isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteGroupedReceipt(g)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-rose-300 bg-rose-50 text-xs font-bold text-rose-800 active:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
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

          {activeTab === "summary" && (() => {
            const classStats = new Map<
              string,
              {
                className: string;
                students: Set<string>;
                expected: number;
                collected: number;
                concession: number;
                pending: number;
              }
            >();
            for (const s of setupStudents) {
              if (!classStats.has(s.currentClass)) {
                classStats.set(s.currentClass, {
                  className: s.currentClass,
                  students: new Set(),
                  expected: 0,
                  collected: 0,
                  concession: 0,
                  pending: 0,
                });
              }
              classStats.get(s.currentClass)!.students.add(s.id);
            }
            const studentPending = new Map<
              string,
              {
                studentId: string;
                name: string;
                refId: string;
                className: string;
                dueAmount: number;
                dueCount: number;
              }
            >();
            for (const b of bills) {
              const cls = b.classSnapshot || "Other";
              if (!classStats.has(cls)) {
                classStats.set(cls, {
                  className: cls,
                  students: new Set(),
                  expected: 0,
                  collected: 0,
                  concession: 0,
                  pending: 0,
                });
              }
              const cs = classStats.get(cls)!;
              cs.students.add(b.studentId);
              cs.expected += b.totalAmount || 0;
              cs.collected += b.paidAmount || 0;
              cs.concession += b.concessionAmount || 0;
              cs.pending += b.dueAmount || 0;

              if (b.dueAmount > 0) {
                const cur = studentPending.get(b.studentId) || {
                  studentId: b.studentId,
                  name: b.studentNameSnapshot,
                  refId: b.referenceIdSnapshot,
                  className: cls,
                  dueAmount: 0,
                  dueCount: 0,
                };
                cur.dueAmount += b.dueAmount;
                cur.dueCount += 1;
                studentPending.set(b.studentId, cur);
              }
            }

            const classRows = sortClassNames(
              Array.from(classStats.keys())
            ).map((k) => classStats.get(k)!);
            const pendingList = Array.from(studentPending.values())
              .filter(
                (p) =>
                  summaryClassFilter === "ALL" || p.className === summaryClassFilter
              )
              .sort((a, b) => b.dueAmount - a.dueAmount);

            async function sendReminder(studentId?: string) {
              setReminderBusy(studentId || "ALL");
              setStatusBanner("");
              setAccessError("");
              try {
                const res = await fetch("/api/cron/fee-reminders", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(studentId ? { studentId } : {}),
                });
                const data = await res.json();
                if (!res.ok) {
                  setAccessError(data.error || "Could not send fee reminder.");
                } else {
                  setStatusBanner(
                    `Fee reminder sent to ${data.sentCount} parent(s) via Push & Student Portal!`
                  );
                }
              } catch {
                setAccessError("Network error while sending fee reminder.");
              } finally {
                setReminderBusy(null);
              }
            }

            return (
              <div className="space-y-4">
                <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Class-Wise Fee Collection Summary
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Total expected, collected, concession &amp; pending balance per class
                      </p>
                    </div>
                    {actor.canWrite && pendingList.length > 0 && (
                      <button
                        type="button"
                        disabled={reminderBusy !== null}
                        onClick={() => void sendReminder()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        <span>
                          {reminderBusy === "ALL"
                            ? "Sending..."
                            : `Notify All Pending (${pendingList.length})`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {classRows.map((c) => {
                      const netExp = Math.max(0, c.expected - c.concession);
                      const pct =
                        netExp > 0
                          ? Math.min(100, Math.round((c.collected / netExp) * 100))
                          : 0;
                      return (
                        <div
                          key={c.className}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-heading text-xs font-extrabold text-[#0F2942]">
                              {c.className}
                            </span>
                            <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              {c.students.size} Students
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            <div>
                              <span className="text-slate-500">Expected: </span>
                              <strong className="text-[#0F2942]">{fmt(c.expected)}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Collected: </span>
                              <strong className="text-emerald-700">{fmt(c.collected)}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Concession: </span>
                              <strong className="text-amber-700">{fmt(c.concession)}</strong>
                            </div>
                            <div>
                              <span className="text-slate-500">Pending: </span>
                              <strong className="text-rose-700">{fmt(c.pending)}</strong>
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-0.5">
                              <span>Collection</span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Pending Defaulters List + 1-Click Reminder + Bi-Monthly WhatsApp JPG Export */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Class Fee Status &amp; Pending List ({pendingList.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Lists students with generated bills (Paid vs Pending). Download 2-section list for School WhatsApp Group!
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="w-40">
                        <CustomSelect
                          size="sm"
                          ariaLabel="Filter Class"
                          value={summaryClassFilter}
                          onChange={setSummaryClassFilter}
                          options={[
                            { value: "ALL", label: "All Classes" },
                            ...classRows.map((c) => ({
                              value: c.className,
                              label: c.className,
                            })),
                          ]}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const fatherMap = new Map(
                            setupStudents.map((s) => [s.id, s.fatherName || ""])
                          );
                          const genderMap = new Map(
                            setupStudents.map((s) => [s.id, s.gender || ""])
                          );
                          const byStu = new Map<
                            string,
                            {
                              name: string;
                              fatherName: string;
                              relationLabel: string;
                              refId: string;
                              className: string;
                              paidUpto: string;
                              dueMonths: number;
                              dueAmount: number;
                            }
                          >();
                          for (const b of bills) {
                            const cls = b.classSnapshot || "Other";
                            if (
                              summaryClassFilter !== "ALL" &&
                              cls !== summaryClassFilter
                            ) {
                              continue;
                            }
                            const cur = byStu.get(b.studentId) || {
                              name: b.studentNameSnapshot,
                              fatherName: fatherMap.get(b.studentId) || "",
                              relationLabel:
                                (genderMap.get(b.studentId) || "").toLowerCase() === "female"
                                  ? "D/o"
                                  : "S/o",
                              refId: b.referenceIdSnapshot,
                              className: cls,
                              paidUpto: "—",
                              dueMonths: 0,
                              dueAmount: 0,
                            };
                            if (b.status === "PAID" && b.billingMonth > cur.paidUpto) {
                              cur.paidUpto = b.billingMonth;
                            }
                            if (b.dueAmount > 0) {
                              cur.dueMonths += 1;
                              cur.dueAmount += b.dueAmount;
                            }
                            byStu.set(b.studentId, cur);
                          }
                          const allStu = Array.from(byStu.values());
                          const cleared = allStu.filter((s) => s.dueAmount === 0).slice(0, 24);
                          const pending = allStu
                            .filter((s) => s.dueAmount > 0)
                            .sort((a, b) => b.dueAmount - a.dueAmount)
                            .slice(0, 28);

                          const totalRows = Math.max(1, cleared.length) + Math.max(1, pending.length);
                          const HD_SCALE = 2.5;
                          const logicalW = 1140;
                          const logicalH = 380 + totalRows * 42;
                          const canvas = document.createElement("canvas");
                          canvas.width = Math.round(logicalW * HD_SCALE);
                          canvas.height = Math.round(logicalH * HD_SCALE);
                          const ctx = canvas.getContext("2d");
                          if (!ctx) return;
                          ctx.scale(HD_SCALE, HD_SCALE);
                          ctx.imageSmoothingEnabled = true;
                          ctx.imageSmoothingQuality = "high";

                          ctx.fillStyle = "#FAF8F4";
                          ctx.fillRect(0, 0, logicalW, logicalH);

                          // Royal Navy & Gold Outer Double Border
                          ctx.strokeStyle = "#0F2942";
                          ctx.lineWidth = 6;
                          ctx.strokeRect(20, 20, logicalW - 40, logicalH - 40);
                          ctx.strokeStyle = "#D97706";
                          ctx.lineWidth = 2;
                          ctx.strokeRect(30, 30, logicalW - 60, logicalH - 60);

                          // Royal Header Banner
                          ctx.fillStyle = "#0F2942";
                          ctx.fillRect(30, 30, logicalW - 60, 150);

                          try {
                            const logo = new Image();
                            logo.crossOrigin = "anonymous";
                            await new Promise<void>((res, rej) => {
                              logo.onload = () => res();
                              logo.onerror = () => rej();
                              logo.src = "/emphss-crest-v3.png?v=5";
                            });
                            ctx.drawImage(logo, 58, 44, 120, 120);
                          } catch {
                            // ignore logo error
                          }

                          ctx.fillStyle = "#FCD34D";
                          ctx.font = "bold 24px Georgia, serif";
                          ctx.textAlign = "center";
                          ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI", 625, 82);
                          ctx.fillStyle = "#FFFFFF";
                          ctx.font = "bold 18px Arial, sans-serif";
                          ctx.fillText("Official Class Fee Status List", 625, 116);
                          ctx.fillStyle = "#CBD5E1";
                          ctx.font = "600 15px Arial, sans-serif";
                          ctx.fillText(
                            `Class: ${summaryClassFilter === "ALL" ? "All Classes" : `Class ${summaryClassFilter}`}   •   Date: ${formatDateDMY(new Date())}`,
                            625,
                            148
                          );

                          let y = 224;
                          ctx.textAlign = "left";
                          ctx.fillStyle = "#047857";
                          ctx.font = "bold 19px Arial, sans-serif";
                          ctx.fillText(`SECTION 1: FEE CLEARED / UP-TO-DATE (${cleared.length})`, 54, y);
                          y += 30;
                          ctx.font = "bold 15px Arial, sans-serif";
                          if (cleared.length === 0) {
                            ctx.fillStyle = "#64748B";
                            ctx.fillText("No students in this list yet.", 64, y);
                            y += 36;
                          } else {
                            for (const s of cleared) {
                              ctx.fillStyle = "#ECFDF5";
                              ctx.fillRect(54, y - 20, logicalW - 108, 34);
                              ctx.strokeStyle = "#6EE7B7";
                              ctx.lineWidth = 1;
                              ctx.strokeRect(54, y - 20, logicalW - 108, 34);
                              ctx.fillStyle = "#0F2942";
                              ctx.fillText(
                                `${s.name}${s.fatherName ? ` (${s.relationLabel} ${s.fatherName})` : ""}  •  ${s.className}  •  ${s.refId}`,
                                68,
                                y + 3
                              );
                              ctx.textAlign = "right";
                              ctx.fillStyle = "#047857";
                              ctx.fillText(`Paid upto ${s.paidUpto} ✓`, logicalW - 68, y + 3);
                              ctx.textAlign = "left";
                              y += 40;
                            }
                          }

                          y += 24;
                          ctx.fillStyle = "#BE123C";
                          ctx.font = "bold 19px Arial, sans-serif";
                          ctx.fillText(`SECTION 2: PENDING FEE — PLEASE VISIT FEE OFFICE (${pending.length})`, 54, y);
                          y += 30;
                          ctx.font = "bold 15px Arial, sans-serif";
                          if (pending.length === 0) {
                            ctx.fillStyle = "#047857";
                            ctx.fillText("All students cleared!", 64, y);
                          } else {
                            for (const s of pending) {
                              ctx.fillStyle = "#FFF1F2";
                              ctx.fillRect(54, y - 20, logicalW - 108, 34);
                              ctx.strokeStyle = "#FDA4AF";
                              ctx.lineWidth = 1;
                              ctx.strokeRect(54, y - 20, logicalW - 108, 34);
                              ctx.fillStyle = "#0F2942";
                              ctx.fillText(
                                `${s.name}${s.fatherName ? ` (${s.relationLabel} ${s.fatherName})` : ""}  •  ${s.className}  •  ${s.refId}`,
                                68,
                                y + 3
                              );
                              ctx.textAlign = "right";
                              ctx.fillStyle = "#BE123C";
                              ctx.fillText(
                                `Paid upto ${s.paidUpto}  •  ${s.dueMonths} mo(s) due`,
                                logicalW - 68,
                                y + 3
                              );
                              ctx.textAlign = "left";
                              y += 40;
                            }
                          }

                          const url = canvas.toDataURL("image/png", 1.0);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `EMPHSS-Fee-Status-${summaryClassFilter}.png`;
                          a.click();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold text-[#0F2942] hover:bg-slate-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Class List</span>
                      </button>
                    </div>
                  </div>

                  {pendingList.length === 0 ? (
                    <p className="text-xs text-emerald-700 font-bold py-3">
                      All fees are cleared! No pending students.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingList.map((p) => {
                        const waText = encodeURIComponent(
                          `EMPHSS Bawli — Fee Reminder: ₹${p.dueAmount.toLocaleString(
                            "en-IN"
                          )} is pending for ${p.name} (${p.className}, ID: ${
                            p.refId
                          }). Please visit the School Fee Office to clear pending dues on time.`
                        );
                        return (
                          <div
                            key={p.studentId}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-extrabold text-[#0F2942]">
                                {p.name}{" "}
                                <span className="font-semibold text-slate-500">
                                  ({p.className} • {p.refId})
                                </span>
                              </p>
                              <p className="text-[11px] font-bold text-rose-700">
                                Pending: {fmt(p.dueAmount)} ({p.dueCount} month/bill)
                              </p>
                            </div>
                            {actor.canWrite && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={reminderBusy !== null}
                                  onClick={() => void sendReminder(p.studentId)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50"
                                >
                                  <Send className="h-3 w-3" />
                                  <span>
                                    {reminderBusy === p.studentId ? "..." : "Remind"}
                                  </span>
                                </button>
                                <a
                                  href={`https://wa.me/?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                                >
                                  WhatsApp
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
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
    </div>
  );
}
