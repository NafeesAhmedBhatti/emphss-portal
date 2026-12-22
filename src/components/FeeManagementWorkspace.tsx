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
} from "lucide-react";
import { StudentFeeSetupPanel } from "@/components/StudentFeeSetupPanel";
import { ReadOnlyFeeOverview } from "@/components/ReadOnlyFeeOverview";
import { CustomSelect } from "@/components/CustomSelect";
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

function downloadReceiptHtml(
  p: PaymentRow,
  studentName: string,
  refId: string,
  cls: string
) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(p.receiptNo)}</title>
  <style>body{font-family:Arial,sans-serif;padding:24px;max-width:520px;margin:0 auto;color:#0F2942}
  .box{border:2px solid #0F2942;border-radius:12px;padding:20px}
  h1{font-size:16px;margin:0} .sub{font-size:12px;color:#475569;margin-top:4px}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
  td{padding:6px 0;border-bottom:1px solid #E2E8F0} td:last-child{text-align:right;font-weight:700}
  .badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;background:${p.status === "REVERSED" ? "#FEE2E2;color:#991B1B" : "#DCFCE7;color:#166534"}}
  </style></head><body><div class="box">
  <h1>EMPHSS Bawli — Official Fee Receipt</h1>
  <div class="sub">Receipt No: <strong>${escHtml(p.receiptNo)}</strong> &bull; <span class="badge">${escHtml(p.status)}</span></div>
  <table>
    <tr><td>Student Name</td><td>${escHtml(studentName)}</td></tr>
    <tr><td>Student ID</td><td>${escHtml(refId)}</td></tr>
    <tr><td>Class</td><td>${escHtml(cls)}</td></tr>
    <tr><td>Billing Month</td><td>${escHtml(p.billingMonth)}</td></tr>
    <tr><td>Payment Date</td><td>${escHtml(formatDateDMY(p.paymentDate))}</td></tr>
    <tr><td>Payment Mode</td><td>${escHtml(p.paymentMode)}</td></tr>
    <tr><td>Amount Paid</td><td>${fmt(p.amount)}</td></tr>
    <tr><td>Recorded By</td><td>${escHtml(p.recordedBy)}</td></tr>
    ${p.status === "REVERSED" ? `<tr><td>Reversal Reason</td><td>${escHtml(p.reversalReason || "")}</td></tr>` : ""}
  </table></div></body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.receiptNo}.html`;
  a.click();
  URL.revokeObjectURL(url);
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
  const [activeTab, setActiveTab] = useState<"setup" | "payments" | "summary">("setup");
  const [summaryClassFilter, setSummaryClassFilter] = useState("ALL");
  const [reminderBusy, setReminderBusy] = useState<string | null>(null);
  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [accessError, setAccessError] = useState("");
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
      previousBalance?: number;
      admissionFee?: number;
      effectiveRate?: { status: string; totalFee: number | null } | null;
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
  const [feeKind, setFeeKind] = useState<"current" | "admission" | "previous">("current");
  const [admissionCategory, setAdmissionCategory] = useState<"existing" | "new">("existing");
  const [payEntryMode, setPayEntryMode] = useState<"bill" | "manual">("bill");
  const [payBillId] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualFather, setManualFather] = useState("");
  const [manualClass, setManualClass] = useState("8th");
  const [manualMonth, setManualMonth] = useState("2027-03");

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
        return;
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
        fetch("/api/fees/setup?className=ALL", { cache: "no-store" }),
      ]);
      if (billsRes.ok) {
        const bd = await billsRes.json();
        setBills(bd.bills || []);
      }
      if (payRes.ok) {
        const pd = await payRes.json();
        setPayments(pd.payments || []);
      }
      if (setupRes.ok) {
        const sd = await setupRes.json();
        setSetupStudents(sd.students || []);
      }
    } catch {
      setLoading(false);
    }
  }, []);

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
    setStatusBanner("");
    setAccessError("");
    if (payEntryMode === "bill" && !selectedStudentId) {
      setAccessError("Please choose a student first.");
      return;
    }
    if (payEntryMode === "bill" && feeKind === "current" && selectedMonths.length === 0) {
      setAccessError("Please select at least one month.");
      return;
    }
    const amtNum = Math.max(0, Math.round(Number(payAmount) || 0));
    const concNum = Math.max(0, Math.round(Number(concessionAmount) || 0));
    if (amtNum <= 0 && concNum <= 0) {
      setAccessError("Please enter a positive payment or concession amount.");
      return;
    }
    if (payEntryMode === "bill") {
      const maxDue =
        feeKind === "previous"
          ? previousDue
          : feeKind === "admission"
            ? admissionDue
            : dueForSelectedMonths;
      if (maxDue <= 0) {
        setAccessError(
          feeKind === "previous"
            ? "Previous Session Balance is already ₹0 (Cleared). Cannot collect here."
            : feeKind === "admission"
              ? "Admission Fee is already ₹0 (Paid / Not Set). Cannot collect here."
              : "Selected month(s) already have ₹0 due (Paid / Cleared)."
        );
        return;
      }
      if (amtNum + concNum > maxDue) {
        setAccessError(
          `Entered amount + concession (${fmt(amtNum + concNum)}) exceeds remaining due (${fmt(maxDue)}). Please enter ${fmt(maxDue)} or less.`
        );
        return;
      }
      if (
        (feeKind === "previous" || feeKind === "admission") &&
        !confirm(
          `Are you sure you want to collect ${fmt(amtNum)}${
            concNum > 0 ? ` (+ ${fmt(concNum)} Concession)` : ""
          } towards ${
            feeKind === "previous" ? "PREVIOUS SESSION BALANCE" : "ADMISSION FEE"
          } (NOT Monthly Fee) for ${selectedSetupStudent?.studentName || "this student"}?`
        )
      ) {
        return;
      }
    }
    const payload =
      payEntryMode === "manual"
        ? {
            sessionYear: feeSession,
            isNewAdmission: feeKind === "admission" && admissionCategory === "new",
            manualStudent: {
              studentName: manualName.trim(),
              fatherName: manualFather.trim(),
              currentClass: manualClass.trim(),
              billingMonth:
                feeKind === "admission"
                  ? "ADMISSION-FEE"
                  : feeKind === "previous"
                  ? "PREVIOUS-BALANCE"
                  : manualMonth,
            },
            amount: Number(payAmount),
            paymentMode: payMode,
            paymentDate: payDate,
            idempotencyKey: `ui_manual_${Date.now()}`,
          }
        : {
            studentId: selectedStudentId,
            sessionYear: feeSession,
            isNewAdmission: feeKind === "admission" && admissionCategory === "new",
            billingMonth:
              feeKind === "previous"
                ? "PREVIOUS-BALANCE"
                : feeKind === "admission"
                ? "ADMISSION-FEE"
                : selectedMonths[0],
            billingMonths:
              feeKind === "previous"
                ? ["PREVIOUS-BALANCE"]
                : feeKind === "admission"
                ? ["ADMISSION-FEE"]
                : selectedMonths,
            billId: payBillId || undefined,
            amount: Number(payAmount) || 0,
            concessionAmount: Number(concessionAmount) || 0,
            concessionMonth: concessionMonth || undefined,
            concessionNote: concessionNote.trim(),
            paymentMode: payMode,
            paymentDate: payDate,
            idempotencyKey: `ui_${selectedStudentId || payBillId}_${
              feeKind === "previous"
                ? "PREV"
                : feeKind === "admission"
                ? "ADM"
                : selectedMonths.join("_")
            }_${Date.now()}`,
          };
    const res = await fetch("/api/fees/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setAccessError(data.error || "Payment failed.");
      return;
    }
    const count = typeof data.count === "number" ? data.count : 1;
    const concVal = Number(concessionAmount) || 0;
    setStatusBanner(
      concVal > 0 && (Number(payAmount) || 0) === 0
        ? `School Concession of ${fmt(concVal)} applied — pending balance cleared!`
        : count > 1
          ? `Payment confirmed for ${count} months (${fmt(Number(payAmount) || 0)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) — receipts & Budget updated!`
          : `Payment confirmed! Receipt ${data.payment.receiptNo} (${fmt(data.payment.amount)}${concVal > 0 ? ` + ${fmt(concVal)} Concession` : ""}) synced to Budget.`
    );
    setPayAmount("");
    setConcessionAmount("");
    setConcessionMonth("");
    setConcessionNote("");
    setAdmissionCategory("existing");
    if (payEntryMode === "manual") {
      setManualName("");
      setManualFather("");
    }
    await refreshStaffData();
  }

  async function handleDeletePayment(p: PaymentRow) {
    if (
      !window.confirm(
        `Delete payment ${p.receiptNo} (${fmt(p.amount)} for ${p.studentName}) permanently? This will also update the student's Fee Card and School Budget.`
      )
    ) {
      return;
    }
    setStatusBanner("");
    setAccessError("");
    const res = await fetch(
      `/api/fees/payments?id=${encodeURIComponent(p.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (!res.ok) {
      setAccessError(data.error || "Failed to delete payment.");
      return;
    }
    setStatusBanner(`Deleted payment ${p.receiptNo} and updated Fee Card & Budget.`);
    await refreshStaffData();
  }

  async function handleReversePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!revPaymentId) return;
    setStatusBanner("");
    setAccessError("");
    const res = await fetch(`/api/fees/payments/${revPaymentId}/reverse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: revReason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAccessError(data.error || "Reversal failed.");
      return;
    }
    setStatusBanner(`Reversed ${data.payment.receiptNo} with audit trail and updated Budget.`);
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
  const admissionDue = selectedSetupStudent?.admissionFee ?? 0;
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
    kind: "current" | "admission" | "previous",
    months: string[]
  ) {
    const stu = setupStudents.find((s) => s.id === studentId);
    if (!stu) return;
    if (kind === "previous") {
      setPayAmount(stu.previousBalance ? String(stu.previousBalance) : "");
      return;
    }
    if (kind === "admission") {
      setPayAmount(stu.admissionFee ? String(stu.admissionFee) : "");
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
                          downloadReceiptHtml(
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

            <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {[
                {
                  key: "setup" as const,
                  icon: Settings2,
                  label: actor.canWrite ? "Set Fee" : "Overview",
                },
                {
                  key: "payments" as const,
                  icon: Receipt,
                  label: actor.canWrite ? "Collect" : "Receipts",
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
                    className={`inline-flex h-10 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:h-11 sm:gap-1.5 sm:px-2 sm:text-sm ${
                      activeTab === t.key
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    <TabIcon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.label}</span>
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
                  <div className="border-b border-slate-100 bg-slate-50/70 p-3 sm:p-4">
                    <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
                      Who is paying?
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1">
                      <button
                        type="button"
                        onClick={() => setPayEntryMode("bill")}
                        className={`h-10 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                          payEntryMode === "bill"
                            ? "bg-[#0F2942] text-amber-300 shadow-xs"
                            : "text-slate-600 hover:bg-white"
                        }`}
                      >
                        School Student
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayEntryMode("manual")}
                        className={`h-10 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                          payEntryMode === "manual"
                            ? "bg-[#0F2942] text-amber-300 shadow-xs"
                            : "text-slate-600 hover:bg-white"
                        }`}
                      >
                        Not Registered
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4 p-4 sm:p-5">
                    {payEntryMode === "bill" ? (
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
                              setSelectedStudentId(val);
                              suggestAmount(val, feeKind, selectedMonths);
                            }}
                            placeholder="Choose student"
                            options={filteredPayStudents.map((s) => ({
                              value: s.id,
                              label: `${s.rollNumber ? `Roll ${s.rollNumber} — ` : ""}${s.studentName}`,
                              badge: s.referenceId,
                            }))}
                          />
                        </Field>

                        <Field label="3. Which fee?">
                          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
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
                                setFeeKind("admission");
                                suggestAmount(selectedStudentId, "admission", selectedMonths);
                              }}
                              className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                feeKind === "admission"
                                  ? "bg-emerald-700 text-white"
                                  : "text-slate-600 hover:bg-white"
                              }`}
                            >
                              Admission
                              <span className="block text-[10px] font-semibold opacity-80">
                                One-time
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
                                Arrears
                              </span>
                            </button>
                          </div>
                        </Field>

                        {feeKind === "admission" && (
                          <Field
                            label="4. Admission Type *"
                            hint="New Student Admission automatically counts in Student Strength → New"
                          >
                            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                              <button
                                type="button"
                                onClick={() => setAdmissionCategory("existing")}
                                className={`min-h-10 rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  admissionCategory === "existing"
                                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                Existing Student
                                <span className="block text-[10px] font-semibold opacity-80">
                                  Re-Admission
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdmissionCategory("new")}
                                className={`min-h-10 rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  admissionCategory === "new"
                                    ? "bg-emerald-700 text-white shadow-2xs"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                New Admission
                                <span className="block text-[10px] font-semibold opacity-80">
                                  New to EMPHSS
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
                                  setFeeSession(val);
                                  const firstMonth = getMonthsForSession(val)[0].value;
                                  setSelectedMonths([firstMonth]);
                                  setManualMonth(firstMonth);
                                  suggestAmount(selectedStudentId, "current", [firstMonth]);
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
                                      return (
                                        <button
                                          key={m.value}
                                          type="button"
                                          onClick={() => toggleMonth(m.value)}
                                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                                            active
                                              ? "bg-[#0F2942]/10 text-[#0F2942]"
                                              : "text-slate-700 hover:bg-slate-50"
                                          }`}
                                        >
                                          <span>{m.label}</span>
                                          <span
                                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                                              active
                                                ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                                                : "border-slate-300 bg-white"
                                            }`}
                                          >
                                            {active && <Check className="h-3 w-3" />}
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
                            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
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
                              <div className="rounded-xl bg-white p-2">
                                <p className="text-[10px] font-bold text-rose-700">Old Balance</p>
                                <p className="text-sm font-extrabold text-rose-700">
                                  {fmt(previousDue)}
                                </p>
                              </div>
                            </div>
                            {monthlyRate <= 0 && feeKind === "current" && (
                              <p className="mt-2 text-[11px] font-semibold text-rose-700">
                                Monthly fee is not set for this student. Set it first in the
                                &quot;Set Monthly Fee&quot; tab.
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Field label="Student Name *">
                            <input
                              type="text"
                              required
                              value={manualName}
                              onChange={(e) => setManualName(e.target.value)}
                              placeholder="Full name"
                              className={INPUT_CLS}
                            />
                          </Field>
                          <Field label="Father's Name">
                            <input
                              type="text"
                              value={manualFather}
                              onChange={(e) => setManualFather(e.target.value)}
                              placeholder="Father's name"
                              className={INPUT_CLS}
                            />
                          </Field>
                          <Field label="Class *">
                            <input
                              type="text"
                              required
                              value={manualClass}
                              onChange={(e) => setManualClass(e.target.value)}
                              placeholder="e.g. 8th"
                              className={INPUT_CLS}
                            />
                          </Field>
                          <Field label="Session *">
                            <CustomSelect
                              ariaLabel="Session"
                              value={feeSession}
                              onChange={(val) => {
                                setFeeSession(val);
                                setManualMonth(getMonthsForSession(val)[0].value);
                              }}
                              options={FEE_SESSIONS}
                            />
                          </Field>
                        </div>

                        <Field label="Which fee?">
                          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                            <button
                              type="button"
                              onClick={() => setFeeKind("current")}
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
                              onClick={() => setFeeKind("admission")}
                              className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                feeKind === "admission"
                                  ? "bg-emerald-700 text-white"
                                  : "text-slate-600 hover:bg-white"
                              }`}
                            >
                              Admission
                              <span className="block text-[10px] font-semibold opacity-80">
                                One-time
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeeKind("previous")}
                              className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                feeKind === "previous"
                                  ? "bg-amber-500 text-[#0F2942]"
                                  : "text-slate-600 hover:bg-white"
                              }`}
                            >
                              Old Balance
                              <span className="block text-[10px] font-semibold opacity-80">
                                Arrears
                              </span>
                            </button>
                          </div>
                        </Field>

                        {feeKind === "admission" && (
                          <Field
                            label="Admission Type *"
                            hint="Unregistered students can still be Existing EMPHSS students — choose New Admission only for fresh entrants"
                          >
                            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                              <button
                                type="button"
                                onClick={() => setAdmissionCategory("existing")}
                                className={`min-h-10 rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  admissionCategory === "existing"
                                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                Existing Student
                                <span className="block text-[10px] font-semibold opacity-80">
                                  Not on portal yet
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdmissionCategory("new")}
                                className={`min-h-10 rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-tight transition-colors ${
                                  admissionCategory === "new"
                                    ? "bg-emerald-700 text-white shadow-2xs"
                                    : "text-slate-600 hover:bg-white"
                                }`}
                              >
                                New Admission
                                <span className="block text-[10px] font-semibold opacity-80">
                                  New to EMPHSS
                                </span>
                              </button>
                            </div>
                          </Field>
                        )}

                        {feeKind === "current" && (
                          <Field label="Fee Month *">
                            <CustomSelect
                              ariaLabel="Fee Month"
                              value={manualMonth}
                              onChange={setManualMonth}
                              options={sessionMonths}
                            />
                          </Field>
                        )}
                      </div>
                    )}

                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <Field
                        label="Amount to collect (₹) *"
                        hint={
                          payEntryMode === "bill" && selectedSetupStudent
                            ? feeKind === "previous"
                              ? `Old balance: ${fmt(previousDue)}`
                              : feeKind === "admission"
                              ? `Admission fee: ${fmt(admissionDue)}`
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

                      {payEntryMode === "bill" && (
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
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Payment Date">
                          <input
                            type="date"
                            required
                            value={payDate}
                            onChange={(e) => setPayDate(e.target.value)}
                            className={INPUT_CLS}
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

                    <button
                      type="submit"
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E] active:scale-[0.98]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Payment{payAmount ? ` • ${fmt(Number(payAmount) || 0)}` : ""}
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

              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    {actor.canWrite ? "Recent Payments" : "Fee Receipts"}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    {payments.length}
                  </span>
                </div>
                {payments.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    No payments recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <li key={p.id} className="p-3.5 sm:p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-heading text-sm font-extrabold text-[#0F2942]">
                              {p.studentName || "Unregistered student"}
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                              {p.receiptNo}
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
                              {fmt(p.amount)}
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
                          {monthLabel(p.billingMonth)} • {formatDateDMY(p.paymentDate)} • {p.paymentMode}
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
                              downloadReceiptHtml(
                                p,
                                p.studentName || "",
                                p.referenceId || "",
                                p.currentClass || ""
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
                              onClick={() => setRevPaymentId(p.id)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900 active:bg-amber-100"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reverse
                            </button>
                          )}
                          {actor.isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleDeletePayment(p)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-rose-300 bg-rose-50 text-xs font-bold text-rose-800 active:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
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
                          const canvas = document.createElement("canvas");
                          canvas.width = 1140;
                          canvas.height = 380 + totalRows * 42;
                          const ctx = canvas.getContext("2d");
                          if (!ctx) return;

                          ctx.fillStyle = "#FAF8F4";
                          ctx.fillRect(0, 0, canvas.width, canvas.height);

                          // Royal Navy & Gold Outer Double Border
                          ctx.strokeStyle = "#0F2942";
                          ctx.lineWidth = 6;
                          ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
                          ctx.strokeStyle = "#D97706";
                          ctx.lineWidth = 2;
                          ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

                          // Royal Header Banner
                          ctx.fillStyle = "#0F2942";
                          ctx.fillRect(30, 30, canvas.width - 60, 150);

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
                              ctx.fillRect(54, y - 20, canvas.width - 108, 34);
                              ctx.strokeStyle = "#A7F3D0";
                              ctx.lineWidth = 1;
                              ctx.strokeRect(54, y - 20, canvas.width - 108, 34);
                              ctx.fillStyle = "#0F2942";
                              ctx.fillText(
                                `${s.name}${s.fatherName ? ` (${s.relationLabel} ${s.fatherName})` : ""}  •  ${s.className}  •  ${s.refId}`,
                                68,
                                y + 3
                              );
                              ctx.textAlign = "right";
                              ctx.fillStyle = "#047857";
                              ctx.fillText(`Paid upto ${s.paidUpto} ✓`, canvas.width - 68, y + 3);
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
                              ctx.fillRect(54, y - 20, canvas.width - 108, 34);
                              ctx.strokeStyle = "#FECDD3";
                              ctx.lineWidth = 1;
                              ctx.strokeRect(54, y - 20, canvas.width - 108, 34);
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
                                canvas.width - 68,
                                y + 3
                              );
                              ctx.textAlign = "left";
                              y += 40;
                            }
                          }

                          const url = canvas.toDataURL("image/jpeg", 0.94);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `EMPHSS-Fee-Status-${summaryClassFilter}.jpg`;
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
    </div>
  );
}
