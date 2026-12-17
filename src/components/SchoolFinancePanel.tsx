"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Download,
  Eye,
  IndianRupee,
  Loader2,
  Pencil,
  PlusCircle,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";

interface FinanceEntryRecord {
  id: string;
  entryType: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  paymentMode: string;
  entryDate: string;
  billingMonth: string;
  sessionYear: string;
  studentId: string | null;
  studentRefId: string | null;
  studentName: string | null;
  studentClass: string | null;
  description: string;
  recordedBy: string;
  recordedByRole: string;
  createdAt: string;
}

interface StudentOption {
  id: string;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
}

const FEE_CATEGORIES = [
  "Monthly Tuition + Transport Fee",
  "Monthly Tuition Fee",
  "Transport / Bus Fee",
  "Previous Balance / Arrears",
  "Admission Fee",
  "Examination Fee",
  "Annual Charges",
  "Other Fee",
];

const EXPENSE_CATEGORIES = [
  "Vehicle Fuel (Diesel / Petrol)",
  "Vehicle Maintenance & Repair",
  "Tea & Refreshments",
  "School Supplies & Stationery",
  "Campus Maintenance & Equipment",
  "Staff Salary & Advance",
  "Electricity & Utility Bills",
  "Miscellaneous Expense",
];

const PAYMENT_MODES = ["Offline (Cash)", "Online (UPI / Bank)"];

const ACADEMIC_SESSIONS = [
  "2026-27",
  "2025-26",
  "2024-25",
  "2023-24",
  "2022-23",
  "2021-22",
  "2020-21",
  "2019-20",
];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDisplay(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

function formatINR(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function buildMonthOptions(count = 24): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  // Start from March 2027 (Session 2027-28 onwards, no 2026 months)
  for (let i = 0; i < count; i++) {
    const d = new Date(2027, 2 + i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const val = `${y}-${String(m + 1).padStart(2, "0")}`;
    options.push({
      value: val,
      label: `${MONTH_NAMES[m]} ${y}`,
    });
  }
  return options;
}

export function SchoolFinancePanel({
  readOnly = false,
  embedded = false,
}: {
  readOnly?: boolean;
  embedded?: boolean;
}) {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);
  const monthOptions = useMemo(() => buildMonthOptions(24), []);

  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [entries, setEntries] = useState<FinanceEntryRecord[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);

  // Global Filters
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [sessionFilter, setSessionFilter] = useState<string>("ALL");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<
    "ALL" | "INCOME" | "EXPENSE" | "PREVIOUS"
  >("ALL");
  const [ledgerClassFilter, setLedgerClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Entry Form State (Only visible when canManage is true)
  const [showEntryForm, setShowEntryForm] = useState<boolean>(false);
  const [showExpenseBreakdown, setShowExpenseBreakdown] = useState<boolean>(false);
  const [formTab, setFormTab] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [selectedClass, setSelectedClass] = useState<string>(CLASS_ORDER[0]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [manualStudentName, setManualStudentName] = useState<string>("");
  const [feeCategory, setFeeCategory] = useState<string>(FEE_CATEGORIES[0]);
  const [expenseCategory, setExpenseCategory] = useState<string>(
    EXPENSE_CATEGORIES[0]
  );
  const [amountInput, setAmountInput] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<string>(PAYMENT_MODES[0]);
  const [entryDate, setEntryDate] = useState<string>(today);
  const [billingMonth, setBillingMonth] = useState<string>(currentMonth);
  const [sessionYear, setSessionYear] = useState<string>("2026-27");
  const [description, setDescription] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<FinanceEntryRecord | null>(
    null
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function fetchFinanceData(includeStudents = false) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (monthFilter && monthFilter !== "ALL") params.set("month", monthFilter);
      if (sessionFilter && sessionFilter !== "ALL")
        params.set("session", sessionFilter);
      if (includeStudents) params.set("includeStudents", "1");

      const res = await fetch(`/api/finance?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setCanManage(!readOnly && Boolean(data.canManage));
      setEntries(data.entries || []);
      if (includeStudents && Array.isArray(data.students)) {
        setStudents(data.students);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchFinanceData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchFinanceData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthFilter, sessionFilter]);

  const studentsInSelectedClass = useMemo(
    () => students.filter((s) => s.currentClass === selectedClass),
    [students, selectedClass]
  );

  // Summary calculations
  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let onlineIncome = 0;
    let offlineIncome = 0;
    let previousBalanceTotal = 0;
    let todayIncome = 0;
    let todayExpense = 0;
    const expenseByCategory = new Map<string, number>();
    const incomeByCategory = new Map<string, number>();

    for (const e of entries) {
      if (e.entryType === "INCOME") {
        totalIncome += e.amount;
        incomeByCategory.set(
          e.category,
          (incomeByCategory.get(e.category) ?? 0) + e.amount
        );
        if (e.paymentMode.toLowerCase().includes("online")) {
          onlineIncome += e.amount;
        } else {
          offlineIncome += e.amount;
        }
        if (e.category.toLowerCase().includes("previous")) {
          previousBalanceTotal += e.amount;
        }
        if (e.entryDate === today) {
          todayIncome += e.amount;
        }
      } else {
        totalExpense += e.amount;
        expenseByCategory.set(
          e.category,
          (expenseByCategory.get(e.category) ?? 0) + e.amount
        );
        if (e.entryDate === today) {
          todayExpense += e.amount;
        }
      }
    }

    const categoryBreakdown = Array.from(expenseByCategory.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const incomeBreakdown = Array.from(incomeByCategory.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      onlineIncome,
      offlineIncome,
      previousBalanceTotal,
      todayIncome,
      todayExpense,
      todayNet: todayIncome - todayExpense,
      categoryBreakdown,
      incomeBreakdown,
    };
  }, [entries, today]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (ledgerTypeFilter === "INCOME" && e.entryType !== "INCOME") return false;
      if (ledgerTypeFilter === "EXPENSE" && e.entryType !== "EXPENSE") return false;
      if (
        ledgerTypeFilter === "PREVIOUS" &&
        !(
          e.entryType === "INCOME" &&
          e.category.toLowerCase().includes("previous")
        )
      ) {
        return false;
      }
      if (ledgerClassFilter !== "ALL" && e.studentClass !== ledgerClassFilter)
        return false;
      if (q) {
        const hay = [
          e.category,
          e.studentName || "",
          e.studentRefId || "",
          e.studentClass || "",
          e.description,
          e.paymentMode,
          e.sessionYear,
          e.entryDate,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, ledgerTypeFilter, ledgerClassFilter, searchQuery]);

  const groupedLedgerByDate = useMemo(() => {
    const map = new Map<
      string,
      { date: string; dayIncome: number; dayExpense: number; items: FinanceEntryRecord[] }
    >();
    for (const item of filteredLedger) {
      const existing = map.get(item.entryDate) || {
        date: item.entryDate,
        dayIncome: 0,
        dayExpense: 0,
        items: [],
      };
      if (item.entryType === "INCOME") existing.dayIncome += item.amount;
      else existing.dayExpense += item.amount;
      existing.items.push(item);
      map.set(item.entryDate, existing);
    }
    return Array.from(map.values());
  }, [filteredLedger]);

  async function handleSubmitEntry(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const numericAmount = Number(amountInput);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFeedback({ type: "err", text: "Please enter a valid amount greater than 0." });
      return;
    }

    const isManualStudent = formTab === "INCOME" && selectedStudentId === "MANUAL";
    const chosenStudent =
      formTab === "INCOME" && !isManualStudent
        ? studentsInSelectedClass.find((s) => s.id === selectedStudentId) || null
        : null;

    if (formTab === "INCOME" && isManualStudent && manualStudentName.trim().length < 2) {
      setFeedback({
        type: "err",
        text: "Please enter the unregistered student's full name.",
      });
      return;
    }

    if (formTab === "INCOME" && !isManualStudent && !chosenStudent) {
      setFeedback({
        type: "err",
        text: "Please select a student or choose manual entry for an unregistered student.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType: formTab,
          category: formTab === "INCOME" ? feeCategory : expenseCategory,
          amount: numericAmount,
          paymentMode,
          entryDate,
          billingMonth,
          sessionYear,
          studentId: chosenStudent?.id || null,
          studentRefId: isManualStudent
            ? "Unregistered"
            : chosenStudent?.referenceId || null,
          studentName: isManualStudent
            ? manualStudentName.trim()
            : chosenStudent?.studentName || null,
          studentClass:
            formTab === "INCOME"
              ? isManualStudent
                ? selectedClass
                : chosenStudent?.currentClass || null
              : null,
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to save entry." });
        return;
      }
      setAmountInput("");
      setDescription("");
      setManualStudentName("");
      setFeedback({
        type: "ok",
        text:
          formTab === "INCOME"
            ? `Fee entry of ${formatINR(numericAmount)} recorded successfully.`
            : `Expense entry of ${formatINR(numericAmount)} recorded successfully.`,
      });
      await fetchFinanceData(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteEntry(id: string) {
    if (!window.confirm("Delete this financial entry permanently?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/finance/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchFinanceData(false);
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEntry) return;
    setEditError("");
    if (!Number.isFinite(editingEntry.amount) || editingEntry.amount <= 0) {
      setEditError("Amount must be greater than 0.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/finance/${editingEntry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: editingEntry.category,
          amount: editingEntry.amount,
          paymentMode: editingEntry.paymentMode,
          entryDate: editingEntry.entryDate,
          billingMonth: editingEntry.billingMonth,
          sessionYear: editingEntry.sessionYear,
          studentName: editingEntry.studentName || "",
          description: editingEntry.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Could not update entry.");
        return;
      }
      setEditingEntry(null);
      await fetchFinanceData(false);
    } finally {
      setSavingEdit(false);
    }
  }

  function handleExportCSV() {
    const headers = [
      "Date",
      "Type",
      "Category",
      "Amount (INR)",
      "Payment Mode",
      "Billing Month",
      "Session",
      "Student Name",
      "Student Class",
      "Reference ID",
      "Description",
      "Recorded By",
    ];
    const rows = filteredLedger.map((e) => [
      e.entryDate,
      e.entryType,
      e.category,
      String(e.amount),
      e.paymentMode,
      e.billingMonth,
      e.sessionYear,
      e.studentName || "",
      e.studentClass || "",
      e.studentRefId || "",
      e.description.replace(/"/g, '""'),
      e.recordedBy,
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((r) => r.map((v) => `"${v}"`).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `EMPHSS-Finance-${monthFilter || "ALL"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4 pb-6 sm:space-y-5">
      {/* Header Banner (Hidden when embedded under AdminFeesBudgetHub Hero) */}
      {embedded ? (
        <div className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:flex sm:justify-between sm:p-4">
          <div className="min-w-0 sm:w-52">
            <CustomSelect
              ariaLabel="Filter by Month"
              value={monthFilter}
              onChange={setMonthFilter}
              size="sm"
              options={[
                { value: "ALL", label: "All Months" },
                ...monthOptions,
              ]}
            />
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-[#0F2942] shadow-xs transition-colors hover:bg-amber-400"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      ) : (
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                <Wallet className="h-3.5 w-3.5" />
                Accounts &amp; Budget Desk
              </span>
              {!canManage && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <Eye className="h-3.5 w-3.5 text-amber-300" />
                  Read-Only Monitoring
                </span>
              )}
            </div>
            <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              School Accounts, Fees &amp; Daily Budget
            </h1>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Track daily fee income, school expenses and monthly profit &amp; loss. Fees collected in the Fee Desk appear here automatically.
            </p>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
            <div className="min-w-0 sm:w-52">
              <CustomSelect
                ariaLabel="Filter by Month"
                value={monthFilter}
                onChange={setMonthFilter}
                size="sm"
                align="right"
                options={[
                  { value: "ALL", label: "All Months" },
                  ...monthOptions,
                ]}
              />
            </div>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-[#0F2942] shadow-xs transition-colors hover:bg-amber-400"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Quick 1-Tap Expense Button at Top (Fee Income Syncs Automatically from Student Fees) */}
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFormTab("EXPENSE");
              setShowEntryForm((prev) => !prev);
              setFeedback(null);
            }}
            className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 text-xs font-extrabold shadow-xs transition-all active:scale-95 sm:w-auto sm:text-sm ${
              showEntryForm
                ? "bg-rose-600 text-white ring-2 ring-rose-300"
                : "bg-[#0F2942] text-amber-300 hover:bg-[#163B5E]"
            }`}
          >
            <PlusCircle className="h-4 w-4 shrink-0" />
            {showEntryForm ? "Hide Expense Form" : "Add School Expense"}
          </button>
          <p className="text-[11px] font-medium text-slate-500">
            Student fees collected in <strong>Student Fees</strong> sync into Budget automatically.
          </p>
        </div>
      )}

      {/* Entry Form (Right at top for 0-scroll mobile entry by Fee Section & Admin) */}
      {canManage && showEntryForm && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              {formTab === "INCOME"
                ? "New Student Fee Collection"
                : "New School Expense Entry"}
            </h2>
            <button
              type="button"
              onClick={() => setShowEntryForm(false)}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
            >
              Hide Form
            </button>
          </div>

          {feedback && (
            <div
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleSubmitEntry} className="mt-4 space-y-4">
            {formTab === "INCOME" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Student Class
                  </label>
                  <CustomSelect
                    ariaLabel="Select Student Class"
                    value={selectedClass}
                    onChange={(val) => {
                      setSelectedClass(val);
                      setSelectedStudentId("");
                    }}
                    options={CLASS_ORDER.map((c) => ({ value: c, label: c }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Select Student ({studentsInSelectedClass.length})
                  </label>
                  <CustomSelect
                    ariaLabel="Select Student"
                    value={selectedStudentId}
                    onChange={setSelectedStudentId}
                    options={[
                      { value: "", label: "-- Choose Student --" },
                      {
                        value: "MANUAL",
                        label: "+ Enter Unregistered Student Manually",
                        badge: "Manual",
                      },
                      ...studentsInSelectedClass.map((s) => ({
                        value: s.id,
                        label: `Roll ${s.rollNumber} — ${s.studentName}`,
                        badge: s.referenceId,
                      })),
                    ]}
                  />
                  {selectedStudentId === "MANUAL" && (
                    <input
                      type="text"
                      required
                      value={manualStudentName}
                      onChange={(e) => setManualStudentName(e.target.value)}
                      placeholder="Enter Student Full Name"
                      className="mt-2 h-11 w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 text-sm font-semibold text-[#0F2942] placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Fee Category
                  </label>
                  <CustomSelect
                    ariaLabel="Select Fee Category"
                    value={feeCategory}
                    onChange={setFeeCategory}
                    options={FEE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Expense Category
                </label>
                <CustomSelect
                  ariaLabel="Select Expense Category"
                  value={expenseCategory}
                  onChange={setExpenseCategory}
                  options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="e.g., 1500"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Payment Mode
                </label>
                <CustomSelect
                  ariaLabel="Select Payment Mode"
                  value={paymentMode}
                  onChange={setPaymentMode}
                  options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Academic Session
                </label>
                <CustomSelect
                  ariaLabel="Select Academic Session"
                  value={sessionYear}
                  onChange={setSessionYear}
                  options={ACADEMIC_SESSIONS.map((s) => ({ value: s, label: s }))}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Entry Date
                </label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => {
                    setEntryDate(e.target.value);
                    setBillingMonth(e.target.value.slice(0, 7));
                  }}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Billing Month
                </label>
                <CustomSelect
                  ariaLabel="Select Billing Month"
                  value={billingMonth}
                  onChange={setBillingMonth}
                  options={monthOptions}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Description / Remarks (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  formTab === "INCOME"
                    ? "e.g., Receipt #104, Previous balance for 2021-22 cleared"
                    : "e.g., Diesel for Bus Route HASYOTE / Tea & biscuits for staff"
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0F2942] placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-extrabold text-white shadow-sm transition-all active:scale-95 disabled:opacity-60 sm:w-auto ${
                formTab === "INCOME"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="h-4 w-4" />
              )}
              {formTab === "INCOME" ? "Save Fee Entry" : "Save Expense Entry"}
            </button>
          </form>
        </div>
      )}

      {/* Today's Live Snapshot */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-[#0F2942] uppercase">
            <Calendar className="h-4 w-4 text-amber-600" />
            Today&apos;s Summary ({formatDateDisplay(today)})
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl bg-emerald-50/80 p-2.5 sm:p-3">
            <p className="text-[10px] font-bold text-emerald-700 uppercase sm:text-xs">
              Today Fees
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-emerald-800 sm:text-xl">
              {formatINR(summary.todayIncome)}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/80 p-2.5 sm:p-3">
            <p className="text-[10px] font-bold text-rose-700 uppercase sm:text-xs">
              Today Expense
            </p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-rose-800 sm:text-xl">
              {formatINR(summary.todayExpense)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-100 p-2.5 sm:p-3">
            <p className="text-[10px] font-bold text-slate-600 uppercase sm:text-xs">
              Today Net
            </p>
            <p
              className={`font-heading mt-0.5 text-base font-extrabold sm:text-xl ${
                summary.todayNet >= 0 ? "text-[#0F2942]" : "text-rose-700"
              }`}
            >
              {formatINR(summary.todayNet)}
            </p>
          </div>
        </div>
      </div>

      {/* Monthly / Period KPI Cards (All 4 Clickable — Filters & Scrolls to Ledger) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setLedgerTypeFilter("INCOME");
            document
              .getElementById("finance-ledger-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 sm:p-5 ${
            ledgerTypeFilter === "INCOME"
              ? "border-emerald-500 ring-2 ring-emerald-200"
              : "border-slate-200 hover:border-emerald-400 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Total Fee Income
            </span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="font-heading mt-1.5 text-xl font-extrabold text-emerald-700 sm:text-2xl">
            {formatINR(summary.totalIncome)}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500 sm:text-[11px]">
            Cash: {formatINR(summary.offlineIncome)} • Online:{" "}
            {formatINR(summary.onlineIncome)}
          </p>
          <p className="mt-1.5 text-[10px] font-extrabold text-emerald-700">
            Tap to view fees →
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setLedgerTypeFilter("EXPENSE");
            document
              .getElementById("finance-ledger-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 sm:p-5 ${
            ledgerTypeFilter === "EXPENSE"
              ? "border-rose-500 ring-2 ring-rose-200"
              : "border-slate-200 hover:border-rose-400 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Total Expenses
            </span>
            <ArrowUpRight className="h-4 w-4 text-rose-600" />
          </div>
          <p className="font-heading mt-1.5 text-xl font-extrabold text-rose-700 sm:text-2xl">
            {formatINR(summary.totalExpense)}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500 sm:text-[11px]">
            {summary.categoryBreakdown.length} active expense categories
          </p>
          <p className="mt-1.5 text-[10px] font-extrabold text-rose-700">
            Tap to view expenses →
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setLedgerTypeFilter("ALL");
            document
              .getElementById("finance-ledger-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 sm:p-5 ${
            ledgerTypeFilter === "ALL"
              ? "border-[#0F2942] ring-2 ring-slate-200"
              : "border-slate-200 hover:border-[#0F2942]/40 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              {summary.netProfit >= 0 ? "Net Profit" : "Net Loss"}
            </span>
            {summary.netProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <p
            className={`font-heading mt-1.5 text-xl font-extrabold sm:text-2xl ${
              summary.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatINR(summary.netProfit)}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500 sm:text-[11px]">
            {monthFilter === "ALL" ? "All Months Combined" : `Month: ${monthFilter}`}
          </p>
          <p className="mt-1.5 text-[10px] font-extrabold text-[#0F2942]">
            Tap to view all →
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setLedgerTypeFilter("PREVIOUS");
            document
              .getElementById("finance-ledger-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className={`rounded-2xl border bg-white p-3.5 text-left shadow-xs transition-all active:scale-95 sm:p-5 ${
            ledgerTypeFilter === "PREVIOUS"
              ? "border-amber-500 ring-2 ring-amber-200"
              : "border-slate-200 hover:border-amber-400 hover:shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 sm:text-xs">
              Previous Arrears
            </span>
            <IndianRupee className="h-4 w-4 text-amber-600" />
          </div>
          <p className="font-heading mt-1.5 text-xl font-extrabold text-[#0F2942] sm:text-2xl">
            {formatINR(summary.previousBalanceTotal)}
          </p>
          <p className="mt-1 text-[10px] font-semibold text-slate-500 sm:text-[11px]">
            Past session balance recovered
          </p>
          <p className="mt-1.5 text-[10px] font-extrabold text-amber-700">
            Tap to view arrears →
          </p>
        </button>
      </div>

      {/* Collapsible Expense Breakdown by Category (Compact, Zero Clutter) */}
      {summary.categoryBreakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <button
            type="button"
            onClick={() => setShowExpenseBreakdown((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
          >
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Expense Breakdown by Category ({summary.categoryBreakdown.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Tap to see category-wise spending (Fuel, Maintenance, Refreshments, etc.)
              </p>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942]">
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  showExpenseBreakdown ? "rotate-180" : ""
                }`}
              />
            </span>
          </button>

          {showExpenseBreakdown && (
            <div className="grid grid-cols-1 gap-2 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5">
              {summary.categoryBreakdown.map((item) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
                >
                  <span className="font-semibold text-slate-700">
                    {item.category}
                  </span>
                  <span className="font-extrabold text-rose-700">
                    -{formatINR(item.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transaction Ledger */}
      <div
        id="finance-ledger-section"
        className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Complete Financial Ledger ({filteredLedger.length})
            </h2>
            <p className="text-xs text-slate-500">
              Filter by Fees, Expenses, Previous Arrears, Class, Session, or search by name.
            </p>
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:flex">
            {(["ALL", "INCOME", "EXPENSE", "PREVIOUS"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLedgerTypeFilter(t)}
                className={`h-10 rounded-xl px-2.5 text-[11px] font-bold transition-colors sm:px-3 sm:text-xs ${
                  ledgerTypeFilter === t
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t === "ALL"
                  ? "All"
                  : t === "INCOME"
                    ? "Fees"
                    : t === "EXPENSE"
                      ? "Expenses"
                      : "Arrears"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, category, note..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-medium text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />
          </div>
          <CustomSelect
            ariaLabel="Filter Ledger by Class"
            value={ledgerClassFilter}
            onChange={setLedgerClassFilter}
            size="sm"
            options={[
              { value: "ALL", label: "All Classes" },
              ...CLASS_ORDER.map((c) => ({ value: c, label: `Class ${c}` })),
            ]}
          />
          <CustomSelect
            ariaLabel="Filter Ledger by Session"
            value={sessionFilter}
            onChange={setSessionFilter}
            size="sm"
            options={[
              { value: "ALL", label: "All Sessions" },
              ...ACADEMIC_SESSIONS.map((s) => ({ value: s, label: `Session ${s}` })),
            ]}
          />
        </div>

        {loading ? (
          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading financial records...
          </div>
        ) : filteredLedger.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-xs font-semibold text-slate-500">
            No financial entries found for the selected filters.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {groupedLedgerByDate.map((group) => (
              <div key={group.date} className="space-y-2.5">
                {/* Date Group Header (CashBook Style) */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/90 px-3 py-2 text-xs">
                  <span className="font-extrabold text-[#0F2942]">
                    {group.date === today
                      ? `Today (${formatDateDisplay(group.date)})`
                      : formatDateDisplay(group.date)}
                  </span>
                  <div className="flex items-center gap-3 text-[11px] font-extrabold">
                    {group.dayIncome > 0 && (
                      <span className="text-emerald-700">
                        In: +{formatINR(group.dayIncome)}
                      </span>
                    )}
                    {group.dayExpense > 0 && (
                      <span className="text-rose-700">
                        Out: -{formatINR(group.dayExpense)}
                      </span>
                    )}
                  </div>
                </div>

                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition-colors sm:p-4 ${
                      item.entryType === "INCOME"
                        ? "border-emerald-200/80 bg-emerald-50/20"
                        : "border-rose-200/80 bg-rose-50/20"
                    }`}
                  >
                    {/* Top Header: Primary Title + Clear Amount */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              item.entryType === "INCOME"
                                ? "bg-emerald-600 text-white"
                                : "bg-rose-600 text-white"
                            }`}
                          >
                            {item.entryType === "INCOME" ? "Fee Received" : "Expense"}
                          </span>
                          {item.studentRefId === "Unregistered" && (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              Unregistered
                            </span>
                          )}
                        </div>
                        <h3 className="font-heading mt-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                          {item.entryType === "INCOME" && item.studentName
                            ? item.studentName
                            : item.category}
                        </h3>
                      </div>

                      <span
                        className={`font-heading shrink-0 rounded-xl px-3 py-1.5 text-base font-extrabold sm:text-lg ${
                          item.entryType === "INCOME"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {item.entryType === "INCOME" ? "+" : "-"}
                        {formatINR(item.amount)}
                      </span>
                    </div>

                    {/* Structured 2x2 Details Grid */}
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      {item.entryType === "INCOME" && item.studentClass && (
                        <div className="rounded-xl bg-white px-2.5 py-2 shadow-2xs">
                          <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            Class
                          </p>
                          <p className="mt-0.5 font-bold text-[#0F2942]">
                            {item.studentClass}
                          </p>
                        </div>
                      )}

                      <div className="rounded-xl bg-white px-2.5 py-2 shadow-2xs">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          {item.entryType === "INCOME" ? "Fee Type" : "Category"}
                        </p>
                        <p className="mt-0.5 font-bold text-[#0F2942]">
                          {item.category}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white px-2.5 py-2 shadow-2xs">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Payment &amp; Session
                        </p>
                        <p className="mt-0.5 font-bold text-[#0F2942]">
                          {item.paymentMode} • {item.sessionYear}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white px-2.5 py-2 shadow-2xs">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Date
                        </p>
                        <p className="mt-0.5 font-bold text-[#0F2942]">
                          {formatDateDisplay(item.entryDate)}
                        </p>
                      </div>
                    </div>

                    {item.description && (
                      <div className="mt-2 rounded-xl bg-white px-3 py-2 text-xs text-slate-700 shadow-2xs">
                        <span className="mr-1.5 text-[10px] font-bold text-slate-400 uppercase">
                          Note:
                        </span>
                        {item.description}
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                      <p className="text-[11px] font-medium text-slate-500">
                        Recorded by <strong className="text-[#0F2942]">{item.recordedBy}</strong>
                      </p>
                      {canManage && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry({ ...item });
                              setEditError("");
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-[#0F2942] transition-colors hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5 text-amber-600" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDeleteEntry(item.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
                Edit {editingEntry.entryType === "INCOME" ? "Fee" : "Expense"} Entry
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                {editError}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {editingEntry.entryType === "INCOME" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Student Name
                  </label>
                  <input
                    type="text"
                    value={editingEntry.studentName || ""}
                    onChange={(e) =>
                      setEditingEntry((prev) =>
                        prev ? { ...prev, studentName: e.target.value } : null
                      )
                    }
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Category
                </label>
                <CustomSelect
                  ariaLabel="Edit Category"
                  value={editingEntry.category}
                  onChange={(val) =>
                    setEditingEntry((prev) =>
                      prev ? { ...prev, category: val } : null
                    )
                  }
                  options={(editingEntry.entryType === "INCOME"
                    ? FEE_CATEGORIES
                    : EXPENSE_CATEGORIES
                  ).map((c) => ({ value: c, label: c }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Amount (INR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={editingEntry.amount}
                    onChange={(e) =>
                      setEditingEntry((prev) =>
                        prev ? { ...prev, amount: Number(e.target.value) } : null
                      )
                    }
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Payment Mode
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Payment Mode"
                    value={editingEntry.paymentMode}
                    onChange={(val) =>
                      setEditingEntry((prev) =>
                        prev ? { ...prev, paymentMode: val } : null
                      )
                    }
                    options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Entry Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editingEntry.entryDate}
                    onChange={(e) =>
                      setEditingEntry((prev) =>
                        prev
                          ? {
                              ...prev,
                              entryDate: e.target.value,
                              billingMonth: e.target.value.slice(0, 7),
                            }
                          : null
                      )
                    }
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Academic Session
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Academic Session"
                    value={editingEntry.sessionYear}
                    onChange={(val) =>
                      setEditingEntry((prev) =>
                        prev ? { ...prev, sessionYear: val } : null
                      )
                    }
                    options={ACADEMIC_SESSIONS.map((s) => ({ value: s, label: s }))}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Description / Note
                </label>
                <input
                  type="text"
                  value={editingEntry.description}
                  onChange={(e) =>
                    setEditingEntry((prev) =>
                      prev ? { ...prev, description: e.target.value } : null
                    )
                  }
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="h-11 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
              >
                {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
