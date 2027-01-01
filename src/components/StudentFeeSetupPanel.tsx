"use client";

import {feeChoices,feeMonths} from "@/lib/constants";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import {
  getPastBalanceSessions,
  type EffectiveFeeSummary,
  type PreviousBalanceBreakdownItem,
} from "@/lib/fee-setup";

interface FeeHistoryItem {
  id: string;
  studentId: string;
  effectiveMonth: string;
  tuitionFee: number;
  transportFee: number | null;
  totalFee: number;
  note: string;
  createdBy: string;
  createdByRole: string;
  createdAt: string;
}

interface StudentFeeRow {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  transportMode: string;
  vehicleRoute: string | null;
  openingPreviousBalance?: number;
  admissionFee?: number;
  previousBalance?: number;
  previousBalanceBreakdown?: PreviousBalanceBreakdownItem[];
  sessionRateCount?: number;
  sessionBillCount?: number;
  sessionPaymentCount?: number;
  hasSessionFeeData?: boolean;
  effectiveRate: EffectiveFeeSummary;
  history: FeeHistoryItem[];
}

interface ManualStudentRow {
  studentId: string;
  studentName: string;
  fatherName: string;
  openingTotal: number;
  paidTotal: number;
  concessionTotal: number;
  remainingTotal: number;
  breakdown: PreviousBalanceBreakdownItem[];
  createdAt: string;
}

function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function StudentFeeSetupPanel({
  initialSession,
  selectedYear,
  onYearChange,
  onFeeDataChanged,
}: {
  initialSession: string;
  selectedYear?: string;
  onYearChange?: (year: string) => void;
  onFeeDataChanged?: () => void | Promise<void>;
}) {
  const FEE_SESSION_OPTIONS = feeChoices(initialSession);
  const visibleClasses = useVisibleClassOptions();
  const [selectedClass, setSelectedClass] = useState<string>(CLASS_ORDER[0]);
  const [selectedSession, setSelectedSession] = useState(
    selectedYear || initialSession
  );
  const [chosenMonth, chooseMonth] = useState("");
  const targetMonth = chosenMonth || feeMonths(selectedSession)[0].value;
  const effectiveMonth = targetMonth;
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [canWrite, setCanWrite] = useState(false);
  const [students, setStudents] = useState<StudentFeeRow[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");

  // Form state for setting a session fee rate
  const [tuitionInput, setTuitionInput] = useState<string>("");
  const [hasTransport, setHasTransport] = useState<boolean>(false);
  const [transportInput, setTransportInput] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const pastSessionOptions = useMemo(
    () => getPastBalanceSessions(selectedSession),
    [selectedSession]
  );
  const defaultPastSession = useMemo(
    () =>
      pastSessionOptions.find((o) => o.isDefault)?.key ||
      pastSessionOptions[1]?.key ||
      pastSessionOptions[0]?.key ||
      "",
    [pastSessionOptions]
  );
  const [prevSourceSession, setPrevSourceSession] =
    useState<string>(defaultPastSession);
  const [prevBalanceInput, setPrevBalanceInput] = useState<string>("");
  const [admFeeInput, setAdmFeeInput] = useState<string>("0");
  const [saving, setSaving] = useState(false);
  const [savingPrevOnly, setSavingPrevOnly] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteStudent, setPendingDeleteStudent] =
    useState<StudentFeeRow | null>(null);
  const [listTab, setListTab] = useState<"pending" | "completed" | "unregistered">(
    "pending"
  );
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Separate Unregistered / Manual Students state
  const [manualStudents, setManualStudents] = useState<ManualStudentRow[]>([]);
  const [manualLoading, setManualLoading] = useState(false);
  const [manualTargetId, setManualTargetId] = useState<string>("");
  const [manualName, setManualName] = useState<string>("");
  const [manualFather, setManualFather] = useState<string>("");
  const [manualSourceSession, setManualSourceSession] =
    useState<string>(defaultPastSession);
  const [manualAmount, setManualAmount] = useState<string>("");
  const [manualSaving, setManualSaving] = useState(false);
  const [manualDeletingId, setManualDeletingId] = useState<string | null>(null);
  const [collectManualId, setCollectManualId] = useState<string>("");
  const [collectManualAmount, setCollectManualAmount] = useState<string>("");
  const [collectManualMode, setCollectManualMode] = useState<string>(
    "Offline (Cash)"
  );
  const [collectManualBusy, setCollectManualBusy] = useState(false);

  useEffect(() => {
    if (selectedYear && selectedYear !== selectedSession) {
      setSelectedSession(selectedYear);
      chooseMonth("");
      setSelectedStudentId("");
    }
  }, [selectedYear, selectedSession]);

  useEffect(() => {
    setPrevSourceSession(defaultPastSession);
    setManualSourceSession(defaultPastSession);
  }, [defaultPastSession]);

  const loadManualStudents = useCallback(async () => {
    setManualLoading(true);
    try {
      const res = await fetch(
        `/api/fees/unregistered?session=${encodeURIComponent(selectedSession)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.records)) {
        setManualStudents(data.records);
      }
    } catch {
      // Non-blocking
    } finally {
      setManualLoading(false);
    }
  }, [selectedSession]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadManualStudents();
    });
  }, [loadManualStudents]);

  async function handleSaveManualStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!canWrite || manualSaving) return;
    const cleanAmt = /^\d+$/.test(manualAmount.trim())
      ? Number.parseInt(manualAmount.trim(), 10)
      : null;
    if (!manualTargetId && manualName.trim().length < 2) {
      setError("Please enter Student Name.");
      return;
    }
    if (!manualTargetId && manualFather.trim().length < 2) {
      setError("Please enter Parentage (Father's Name).");
      return;
    }
    if (cleanAmt === null || (!manualTargetId && cleanAmt <= 0)) {
      setError("Please enter a valid Previous Balance amount.");
      return;
    }
    setManualSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/fees/unregistered", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: manualTargetId || undefined,
          studentName: manualName.trim(),
          fatherName: manualFather.trim(),
          sessionYear: selectedSession,
          sourceSession: manualSourceSession,
          amount: cleanAmt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save unregistered student balance.");
        return;
      }
      const optLabel =
        pastSessionOptions.find((o) => o.key === manualSourceSession)?.label ||
        manualSourceSession;
      setSuccessMsg(
        `Saved ${formatRupees(cleanAmt)} (${optLabel}) for ${manualName.trim().toUpperCase()}.`
      );
      setManualTargetId("");
      setManualName("");
      setManualFather("");
      setManualAmount("");
      setManualSourceSession(defaultPastSession);
      await loadManualStudents();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while saving unregistered student.");
    } finally {
      setManualSaving(false);
    }
  }

  async function handleClearOrDeleteManual(
    rec: ManualStudentRow,
    sourceSession?: string
  ) {
    if (!canWrite) return;
    const msg = sourceSession
      ? `Clear ${sourceSession} balance to ₹0 for ${rec.studentName}?`
      : `Delete unregistered student "${rec.studentName}" (S/o ${rec.fatherName}) and all their Session ${selectedSession} manual dues & receipts?`;
    if (typeof window !== "undefined" && !window.confirm(msg)) return;
    setManualDeletingId(rec.studentId);
    setError("");
    setSuccessMsg("");
    try {
      const params = new URLSearchParams({
        studentId: rec.studentId,
        session: selectedSession,
      });
      if (sourceSession) params.set("sourceSession", sourceSession);
      const res = await fetch(`/api/fees/unregistered?${params.toString()}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to remove manual balance.");
        return;
      }
      if (manualTargetId === rec.studentId) {
        setManualTargetId("");
        setManualName("");
        setManualFather("");
        setManualAmount("");
      }
      if (collectManualId === rec.studentId) {
        setCollectManualId("");
        setCollectManualAmount("");
      }
      setSuccessMsg(
        sourceSession
          ? `Cleared ${sourceSession} balance for ${rec.studentName}.`
          : `Deleted unregistered student record for ${rec.studentName}.`
      );
      await loadManualStudents();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while removing manual student.");
    } finally {
      setManualDeletingId(null);
    }
  }

  async function handleCollectManualPayment(rec: ManualStudentRow) {
    if (!canWrite || collectManualBusy) return;
    const amt = /^\d+$/.test(collectManualAmount.trim())
      ? Number.parseInt(collectManualAmount.trim(), 10)
      : 0;
    if (amt <= 0 || amt > rec.remainingTotal) {
      setError(
        `Enter a valid amount between ₹1 and ${formatRupees(rec.remainingTotal)}.`
      );
      return;
    }
    setCollectManualBusy(true);
    setError("");
    setSuccessMsg("");
    try {
      const todayIso = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
      }).format(new Date());
      const res = await fetch("/api/fees/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: rec.studentId,
          sessionYear: selectedSession,
          billingMonths: ["PREVIOUS-BALANCE"],
          amount: amt,
          paymentMode: collectManualMode,
          paymentDate: todayIso,
          idempotencyKey: `man_${rec.studentId}_${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to record payment.");
        return;
      }
      setCollectManualId("");
      setCollectManualAmount("");
      setSuccessMsg(
        `Collected ${formatRupees(amt)} from ${rec.studentName} (${data.payment?.receiptNo || "Receipt saved"} & synced to Daily Budget).`
      );
      await loadManualStudents();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while collecting payment.");
    } finally {
      setCollectManualBusy(false);
    }
  }

  function requestDeleteFee(stu: StudentFeeRow) {
    if (!canWrite || deletingId) return;
    setError("");
    setSuccessMsg("");
    setPendingDeleteStudent(stu);
  }

  async function confirmDeleteSessionFees() {
    const stu = pendingDeleteStudent;
    if (!stu || !canWrite) return;
    setDeletingId(stu.id);
    setError("");
    setSuccessMsg("");
    try {
      const params = new URLSearchParams({
        studentId: stu.id,
        session: selectedSession,
        month: targetMonth,
      });
      const res = await fetch(`/api/fees/setup?${params.toString()}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to delete fee setup.");
        return;
      }
      setPendingDeleteStudent(null);
      if (selectedStudentId === stu.id) setSelectedStudentId("");
      const clearedParts: string[] = [];
      if (data.deletedRates > 0) {
        clearedParts.push(
          `${data.deletedRates} fee rate${data.deletedRates === 1 ? "" : "s"}`
        );
      }
      if (data.deletedBills > 0) {
        clearedParts.push(
          `${data.deletedBills} bill${data.deletedBills === 1 ? "" : "s"}`
        );
      }
      if (data.deletedPayments > 0) {
        clearedParts.push(
          `${data.deletedPayments} receipt${data.deletedPayments === 1 ? "" : "s"}`
        );
      }
      const summary =
        clearedParts.length > 0 ? ` (${clearedParts.join(", ")} removed)` : "";
      setSuccessMsg(
        `Cleared all Session ${selectedSession} fee records for ${stu.studentName}${summary}. Student's ID fee card is now completely reset.`
      );
      await loadSetup();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while clearing student fee records.");
    } finally {
      setDeletingId(null);
    }
  }

  const loadSetup = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        className: selectedClass,
        month: targetMonth,
      });
      const res = await fetch(`/api/fees/setup?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load fee setup.");
        setStudents([]);
        return;
      }
      setCanWrite(Boolean(data.self?.canWrite));
      setStudents(Array.isArray(data.students) ? data.students : []);
    } catch {
      setError("Network error while loading fee setup.");
    } finally {
      setLoading(false);
    }
  }, [selectedClass, targetMonth]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadSetup();
    });
  }, [loadSetup]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
    );
  }, [students, search]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  function selectStudent(stu: StudentFeeRow) {
    setSelectedStudentId(stu.id);
    setError("");
    setSuccessMsg("");
    if (stu.effectiveRate.status === "SET") {
      setTuitionInput(String(stu.effectiveRate.tuitionFee ?? 0));
      const usesTransport = stu.effectiveRate.transportFee !== null;
      setHasTransport(usesTransport);
      setTransportInput(
        usesTransport ? String(stu.effectiveRate.transportFee ?? 0) : ""
      );
    } else {
      setTuitionInput("");
      const defaultTransport = stu.transportMode === "School Transport";
      setHasTransport(defaultTransport);
      setTransportInput("");
    }
    setNoteInput("");
    const activePrevKey = defaultPastSession;
    setPrevSourceSession(activePrevKey);
    const matchedPrev = (stu.previousBalanceBreakdown || []).find(
      (item) => item.sourceSession === activePrevKey
    );
    setPrevBalanceInput(matchedPrev ? String(matchedPrev.opening) : "");
    setAdmFeeInput(
      String((stu as { admissionFee?: number }).admissionFee ?? 0)
    );
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleSelectPastSession(sessionKey: string) {
    setPrevSourceSession(sessionKey);
    const existing = (selectedStudent?.previousBalanceBreakdown || []).find(
      (item) => item.sourceSession === sessionKey
    );
    setPrevBalanceInput(existing ? String(existing.opening) : "");
    setError("");
  }

  const parsedTuition =
    /^\d+$/.test(tuitionInput.trim())
      ? Number.parseInt(tuitionInput.trim(), 10)
      : null;
  const parsedTransport = !hasTransport
    ? 0
    : /^\d+$/.test(transportInput.trim())
    ? Number.parseInt(transportInput.trim(), 10)
    : null;
  const previewTotal =
    parsedTuition !== null && parsedTransport !== null
      ? parsedTuition + parsedTransport
      : null;

  const parsedPrevBalance = /^\d+$/.test(prevBalanceInput.trim())
    ? Number.parseInt(prevBalanceInput.trim(), 10)
    : null;

  async function handleSavePreviousBalance(options?: {
    sourceSession?: string;
    amount?: number;
    clearAll?: boolean;
  }) {
    if (!selectedStudent || !canWrite) return;
    const isClearAll = options?.clearAll === true;
    const targetSource =
      options?.sourceSession !== undefined
        ? options.sourceSession
        : prevSourceSession;
    const nextAmount = isClearAll
      ? 0
      : options?.amount !== undefined
        ? options.amount
        : parsedPrevBalance;

    if (nextAmount === null || nextAmount < 0) {
      setError("Enter a valid Previous Balance amount (0 or more).");
      return;
    }

    const sourceLabel = isClearAll
      ? "ALL past sessions"
      : pastSessionOptions.find((o) => o.key === targetSource)?.label ||
        (targetSource ? `Session ${targetSource}` : "Previous Balance");

    if (
      nextAmount === 0 &&
      typeof window !== "undefined" &&
      !window.confirm(
        `Clear ${sourceLabel} Previous Balance for ${selectedStudent.studentName} (${selectedStudent.referenceId}) to ₹0?\n\nMonthly Fee & Admission Fee (if set) stay 100% safe.`
      )
    ) {
      return;
    }

    setSavingPrevOnly(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/fees/setup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          sessionYear: selectedSession,
          sourceSession: isClearAll ? "" : targetSource,
          clearAllPrevious: isClearAll,
          previousBalance: nextAmount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update previous balance.");
        return;
      }
      if (isClearAll || targetSource === prevSourceSession) {
        setPrevBalanceInput(nextAmount === 0 ? "" : String(nextAmount));
      }
      setSuccessMsg(
        nextAmount === 0
          ? `Cleared ${sourceLabel} to ₹0 for ${selectedStudent.studentName}.`
          : `Saved ${formatRupees(nextAmount)} (${sourceLabel}) for ${selectedStudent.studentName}.`
      );
      await loadSetup();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while updating previous balance.");
    } finally {
      setSavingPrevOnly(false);
    }
  }

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent || !canWrite) return;
    if (parsedTuition === null) {
      setError("Enter a valid monthly tuition fee (0 or more).");
      return;
    }
    if (hasTransport && parsedTransport === null) {
      setError("Enter a valid monthly transport fee, or uncheck transport.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/fees/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          effectiveMonth,
          tuitionFee: parsedTuition,
          transportFee: hasTransport ? parsedTransport : null,
          admissionFee: /^\d+$/.test(admFeeInput.trim())
            ? Number.parseInt(admFeeInput.trim(), 10)
            : 0,
          note: noteInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save fee rate.");
        return;
      }
      setSuccessMsg(
        `Saved ${formatRupees(data.rate.totalFee)}/month for ${selectedStudent.studentName} (${selectedStudent.referenceId}) effective ${effectiveMonth}.`
      );
      await loadSetup();
      void onFeeDataChanged?.();
    } catch {
      setError("Network error while saving fee rate.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {(successMsg || error) && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-50 flex w-[92vw] max-w-md -translate-x-1/2 items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-xl sm:bottom-6 ${
            error
              ? "border-rose-400 bg-rose-950 text-rose-100"
              : "border-emerald-400 bg-emerald-950 text-emerald-100"
          }`}
        >
          <span className="leading-snug">{error || successMsg}</span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccessMsg("");
            }}
            className="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-[10px] hover:bg-white/20"
          >
            OK
          </button>
        </div>
      )}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-0.5 text-[11px] font-bold text-amber-800">
              <IndianRupee className="h-3 w-3" />
              Student-Wise Monthly Fee Setup
            </span>
            <h1 className="font-heading mt-1 text-xl font-extrabold text-[#0F2942] sm:text-2xl">
              Student Fee Setup
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {canWrite
                ? "Pick a class, tap a student, then set their monthly fee."
                : "View-only list of student fees."}
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 lg:w-auto lg:min-w-[480px]">
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                Class
              </label>
              <CustomSelect
                ariaLabel="Filter by Class"
                value={selectedClass}
                onChange={(val) => {
                  setSelectedClass(val);
                  setSelectedStudentId("");
                }}
                size="sm"
                options={visibleClasses.map((c) => ({
                  value: c,
                  label: `Class ${c}`,
                }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                Session
              </label>
              <CustomSelect
                ariaLabel="Fee Session"
                value={selectedSession}
                onChange={(year) => {
                  setSelectedStudentId("");
                  chooseMonth("");
                  setSelectedSession(year);
                  onYearChange?.(year);
                }}
                size="sm"
                options={FEE_SESSION_OPTIONS}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                Month
              </label>
              <CustomSelect
                ariaLabel="Fee effective month"
                value={targetMonth}
                size="sm"
                options={feeMonths(selectedSession)}
                onChange={(m) => {
                  setSelectedStudentId("");
                  chooseMonth(m);
                }}
              />
            </div>
          </div>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID or roll no."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3 pl-9 text-sm font-medium text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#0F2942] focus:bg-white"
          />
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Selected Student Setup Form (Admin & Fee Record Only) */}
      {selectedStudent && canWrite && (
        <form
          onSubmit={handleSaveRate}
          className="rounded-3xl border-2 border-[#0F2942]/20 bg-white p-4 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[11px] font-bold tracking-wide text-amber-700 uppercase">
                Selected Student
              </p>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                {selectedStudent.studentName}
              </h2>
              <p className="text-xs font-semibold text-slate-600">
                Student ID:{" "}
                <strong className="text-[#0F2942]">
                  {selectedStudent.referenceId}
                </strong>{" "}
                • Class{" "}
                <strong className="text-[#0F2942]">
                  {selectedStudent.currentClass}
                </strong>
              </p>
            </div>

            {previewTotal !== null && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-right">
                <p className="text-[10px] font-extrabold tracking-wide text-amber-800 uppercase">
                  Monthly Total
                </p>
                <p className="font-heading text-lg font-extrabold text-[#0F2942]">
                  {formatRupees(previewTotal)}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Monthly Tuition (₹) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={tuitionInput}
                onChange={(e) =>
                  setTuitionInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="e.g. 1200"
                className="w-full rounded-xl border border-slate-300 h-11 px-3 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={hasTransport}
                  onChange={(e) => {
                    setHasTransport(e.target.checked);
                    if (!e.target.checked) setTransportInput("");
                  }}
                />
                <span>Transport Charge (Optional)</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                disabled={!hasTransport}
                value={transportInput}
                onChange={(e) =>
                  setTransportInput(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                placeholder={hasTransport ? "e.g. 600" : "No transport"}
                className="w-full rounded-xl border border-slate-300 h-11 px-3 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Admission Fee (₹)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={admFeeInput}
                onChange={(e) =>
                  setAdmFeeInput(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                placeholder="e.g. 0"
                className="w-full rounded-xl border border-slate-300 h-11 px-3 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Optional note (e.g. Sibling concession)"
              className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-700 placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 sm:flex-1"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="submit"
                disabled={saving || previewTotal === null}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50 sm:w-auto"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  Save Fee Rate
                  {previewTotal !== null ? ` (${formatRupees(previewTotal)})` : ""}
                </span>
              </button>
              {(selectedStudent.effectiveRate.status === "SET" ||
                selectedStudent.hasSessionFeeData) && (
                <button
                  type="button"
                  disabled={saving || deletingId === selectedStudent.id}
                  onClick={() => requestDeleteFee(selectedStudent)}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50 sm:w-auto"
                >
                  {deletingId === selectedStudent.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Delete &amp; Clear All</span>
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Session-Wise Previous Balance Box (3 Past Sessions • Works Without Monthly Fee!) */}
          {(() => {
            const breakdown = selectedStudent.previousBalanceBreakdown || [];
            const activeItem = breakdown.find(
              (b) => b.sourceSession === prevSourceSession
            );
            const activeOpt = pastSessionOptions.find(
              (o) => o.key === prevSourceSession
            );
            const totalOldRemaining = selectedStudent.previousBalance ?? 0;
            const totalOldOpening = selectedStudent.openingPreviousBalance ?? 0;
            return (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#0F2942]">
                      Previous / Old Balance (Optional)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Add session-wise arrears — combined total shows automatically everywhere.
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      totalOldRemaining > 0
                        ? "bg-amber-200/90 text-amber-950"
                        : totalOldOpening > 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    {totalOldRemaining > 0
                      ? `Total Due: ${formatRupees(totalOldRemaining)}`
                      : totalOldOpening > 0
                        ? "All Cleared ✓"
                        : "Total: ₹0"}
                  </span>
                </div>

                {/* 3 Symmetrical Past-Session Pills (Perfectly aligned on 360px+ Mobile!) */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-amber-200/80 bg-white p-1">
                  {pastSessionOptions.map((opt) => {
                    const saved = breakdown.find(
                      (b) => b.sourceSession === opt.key
                    );
                    const isSelected = prevSourceSession === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectPastSession(opt.key)}
                        className={`flex min-h-10 flex-col items-center justify-center rounded-lg px-1.5 py-1 text-center transition ${
                          isSelected
                            ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                            : "text-slate-700 hover:bg-amber-50"
                        }`}
                      >
                        <span className="text-[11px] leading-tight font-extrabold sm:text-xs">
                          {opt.shortLabel}
                        </span>
                        {saved && (
                          <span
                            className={`text-[9.5px] leading-tight font-bold ${
                              isSelected ? "text-amber-100" : "text-amber-700"
                            }`}
                          >
                            {formatRupees(saved.remaining)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Clean Full-Width Mobile Input + Aligned Action Button */}
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-extrabold text-slate-400">
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={prevBalanceInput}
                      onChange={(e) =>
                        setPrevBalanceInput(
                          e.target.value.replace(/\D/g, "").slice(0, 7)
                        )
                      }
                      placeholder={`Enter ${activeOpt?.label || "Previous"} amount (e.g. 2500)`}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-7 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={
                      savingPrevOnly || saving || parsedPrevBalance === null
                    }
                    onClick={() => void handleSavePreviousBalance()}
                    className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-amber-400 disabled:opacity-50 sm:w-auto"
                  >
                    {savingPrevOnly && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>
                      {activeItem
                        ? `Update ${activeOpt?.shortLabel || ""}`
                        : `Save ${activeOpt?.shortLabel || ""} Balance`}
                    </span>
                  </button>
                </div>

                {/* Saved Past-Session Entries List */}
                {breakdown.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-amber-200/70 pt-2.5">
                    {breakdown.map((item) => (
                      <div
                        key={item.billId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[#0F2942]">
                              {item.label}
                            </span>
                            <span className="text-xs font-black text-amber-800">
                              {formatRupees(item.opening)}
                            </span>
                          </div>
                          {(item.paid > 0 || item.concession > 0) && (
                            <p className="text-[10.5px] font-semibold text-slate-500">
                              {item.remaining === 0
                                ? "Cleared ✓"
                                : `Paid ${formatRupees(item.paid)} • Left ${formatRupees(item.remaining)}`}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.sourceSession && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectPastSession(item.sourceSession)
                              }
                              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={savingPrevOnly || saving}
                            onClick={() =>
                              void handleSavePreviousBalance({
                                sourceSession: item.sourceSession,
                                amount: 0,
                              })
                            }
                            className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            Clear ₹0
                          </button>
                        </div>
                      </div>
                    ))}
                    {breakdown.length >= 2 && (
                      <button
                        type="button"
                        disabled={savingPrevOnly || saving}
                        onClick={() =>
                          void handleSavePreviousBalance({ clearAll: true })
                        }
                        className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/90 text-[11px] font-extrabold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Clear All Previous Balance to ₹0</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </form>
      )}

      {/* Student List Split into Pending vs Completed vs Separate Unregistered Manual Tab */}
      {loading && listTab !== "unregistered" ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading Class {selectedClass} students...
        </div>
      ) : (
        <div className="space-y-4">
          {(() => {
            const pendingList = filteredStudents.filter(
              (s) => s.effectiveRate.status === "NOT_SET"
            );
            const completedList = filteredStudents.filter(
              (s) => s.effectiveRate.status !== "NOT_SET"
            );
            const qLower = search.trim().toLowerCase();
            const filteredManual = qLower
              ? manualStudents.filter(
                  (m) =>
                    m.studentName.toLowerCase().includes(qLower) ||
                    m.fatherName.toLowerCase().includes(qLower)
                )
              : manualStudents;
            const totalManualDue = manualStudents.reduce(
              (s, m) => s + m.remainingTotal,
              0
            );
            return (
              <>
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setListTab("pending")}
                    className={`rounded-xl px-2 py-2.5 text-[11px] font-extrabold transition sm:px-3 sm:text-xs ${
                      listTab === "pending"
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Pending ({pendingList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setListTab("completed")}
                    className={`rounded-xl px-2 py-2.5 text-[11px] font-extrabold transition sm:px-3 sm:text-xs ${
                      listTab === "completed"
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Fee Set ({completedList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setListTab("unregistered");
                      setSelectedStudentId("");
                    }}
                    className={`rounded-xl px-2 py-2.5 text-[11px] font-extrabold transition sm:px-3 sm:text-xs ${
                      listTab === "unregistered"
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="sm:hidden">
                      Manual ({manualStudents.length})
                    </span>
                    <span className="hidden sm:inline">
                      Unregistered ({manualStudents.length})
                    </span>
                  </button>
                </div>

                {listTab === "unregistered" ? (
                  <div className="space-y-4">
                    {/* Dedicated Add / Update Manual Unregistered Student Form */}
                    {canWrite && (
                      <form
                        onSubmit={handleSaveManualStudent}
                        className="rounded-3xl border border-amber-200 bg-white p-4 shadow-xs sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
                              <UserPlus className="h-4 w-4" />
                            </span>
                            <div>
                              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                                {manualTargetId
                                  ? `Add / Edit Session — ${manualName}`
                                  : "Add Unregistered Student (Manual)"}
                              </h2>
                              <p className="text-[11px] text-slate-500">
                                Only Student Name &amp; Parentage needed — stored separately from active classes.
                              </p>
                            </div>
                          </div>
                          {manualTargetId && (
                            <button
                              type="button"
                              onClick={() => {
                                setManualTargetId("");
                                setManualName("");
                                setManualFather("");
                                setManualAmount("");
                              }}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                            >
                              Cancel Edit
                            </button>
                          )}
                        </div>

                        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                              Student Name *
                            </label>
                            <input
                              type="text"
                              required
                              disabled={Boolean(manualTargetId)}
                              value={manualName}
                              onChange={(e) => setManualName(e.target.value)}
                              placeholder="e.g. Irfan Ahmed"
                              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 disabled:bg-slate-100"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                              Parentage (Father&apos;s Name) *
                            </label>
                            <input
                              type="text"
                              required
                              disabled={Boolean(manualTargetId)}
                              value={manualFather}
                              onChange={(e) => setManualFather(e.target.value)}
                              placeholder="e.g. Mohd Rashid"
                              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 disabled:bg-slate-100"
                            />
                          </div>
                        </div>

                        <div className="mt-3">
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            Previous Fee Session
                          </label>
                          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-amber-200/90 bg-amber-50/50 p-1">
                            {pastSessionOptions.map((opt) => {
                              const active = manualSourceSession === opt.key;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setManualSourceSession(opt.key)}
                                  className={`h-10 rounded-lg px-1.5 text-[11px] font-extrabold transition sm:text-xs ${
                                    active
                                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                      : "text-slate-700 hover:bg-white"
                                  }`}
                                >
                                  {opt.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <div className="relative flex-1">
                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-extrabold text-slate-400">
                              ₹
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              required
                              value={manualAmount}
                              onChange={(e) =>
                                setManualAmount(
                                  e.target.value.replace(/\D/g, "").slice(0, 7)
                                )
                              }
                              placeholder={`Enter ${pastSessionOptions.find((o) => o.key === manualSourceSession)?.label || "Previous"} amount (e.g. 2500)`}
                              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-7 text-sm font-bold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={manualSaving}
                            className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E] disabled:opacity-50 sm:w-auto"
                          >
                            {manualSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {manualTargetId
                                ? "Save Session Balance"
                                : "Add Manual Student"}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Separate Maintained Unregistered / Manual Students Ledger */}
                    <div className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 bg-amber-50/70 px-4 py-3">
                        <div>
                          <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                            Unregistered / Manual Students ({filteredManual.length})
                          </h2>
                          <p className="text-[11px] text-slate-600">
                            Separate ledger for non-registered students • Session {selectedSession}
                          </p>
                        </div>
                        <span className="rounded-full bg-amber-200/90 px-2.5 py-1 text-[11px] font-extrabold text-amber-950">
                          Total Due: {formatRupees(totalManualDue)}
                        </span>
                      </div>

                      {manualLoading ? (
                        <div className="flex items-center justify-center p-8 text-xs font-semibold text-slate-500">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
                          Loading unregistered students...
                        </div>
                      ) : filteredManual.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          {manualStudents.length === 0
                            ? `No unregistered / manual students added yet for Session ${selectedSession}.`
                            : "No unregistered students match your search."}
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {filteredManual.map((rec) => {
                            const isCollecting = collectManualId === rec.studentId;
                            return (
                              <div key={rec.studentId} className="space-y-2.5 p-4">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                                        {rec.studentName}
                                      </p>
                                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                        Unregistered
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                                      Parentage: <strong>{rec.fatherName || "—"}</strong>
                                    </p>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                                      rec.remainingTotal === 0
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-rose-50 text-rose-800 border border-rose-200"
                                    }`}
                                  >
                                    {rec.remainingTotal === 0
                                      ? "Cleared ✓"
                                      : `Due ${formatRupees(rec.remainingTotal)}`}
                                  </span>
                                </div>

                                {/* Session-wise rows */}
                                <div className="space-y-1.5">
                                  {rec.breakdown.map((item) => (
                                    <div
                                      key={item.billId}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2"
                                    >
                                      <div className="min-w-0">
                                        <span className="text-xs font-extrabold text-[#0F2942]">
                                          {item.label}
                                        </span>
                                        <span className="ml-2 text-xs font-black text-amber-800">
                                          {formatRupees(item.opening)}
                                        </span>
                                        {item.paid > 0 && (
                                          <p className="text-[10.5px] font-semibold text-slate-500">
                                            Paid {formatRupees(item.paid)} • Left{" "}
                                            {formatRupees(item.remaining)}
                                          </p>
                                        )}
                                      </div>
                                      {canWrite && (
                                        <div className="flex shrink-0 items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setManualTargetId(rec.studentId);
                                              setManualName(rec.studentName);
                                              setManualFather(rec.fatherName);
                                              setManualSourceSession(
                                                item.sourceSession ||
                                                  defaultPastSession
                                              );
                                              setManualAmount(String(item.opening));
                                              if (typeof window !== "undefined") {
                                                window.scrollTo({
                                                  top: 0,
                                                  behavior: "smooth",
                                                });
                                              }
                                            }}
                                            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100"
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            disabled={
                                              manualDeletingId === rec.studentId
                                            }
                                            onClick={() =>
                                              void handleClearOrDeleteManual(
                                                rec,
                                                item.sourceSession
                                              )
                                            }
                                            className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                                          >
                                            Clear ₹0
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>

                                {/* Inline Collect Box */}
                                {isCollecting && canWrite && (
                                  <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                                    <p className="text-[11px] font-extrabold text-emerald-950">
                                      Collect Old Balance ({rec.studentName}) — Due{" "}
                                      {formatRupees(rec.remainingTotal)}
                                    </p>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={collectManualAmount}
                                        onChange={(e) =>
                                          setCollectManualAmount(
                                            e.target.value
                                              .replace(/\D/g, "")
                                              .slice(0, 7)
                                          )
                                        }
                                        placeholder="Enter amount ₹"
                                        className="h-10 w-full rounded-xl border border-emerald-300 bg-white px-3 text-sm font-bold text-[#0F2942]"
                                      />
                                      <div className="grid grid-cols-2 gap-1 rounded-xl border border-emerald-200 bg-white p-1">
                                        {[
                                          { val: "Offline (Cash)", lbl: "Cash" },
                                          { val: "Online (UPI / Bank)", lbl: "UPI" },
                                        ].map((m) => (
                                          <button
                                            key={m.val}
                                            type="button"
                                            onClick={() =>
                                              setCollectManualMode(m.val)
                                            }
                                            className={`h-8 rounded-lg text-[11px] font-extrabold ${
                                              collectManualMode === m.val
                                                ? "bg-[#0F2942] text-amber-300"
                                                : "text-slate-600"
                                            }`}
                                          >
                                            {m.lbl}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCollectManualId("");
                                          setCollectManualAmount("");
                                        }}
                                        className="h-9 rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-slate-700"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={collectManualBusy}
                                        onClick={() =>
                                          void handleCollectManualPayment(rec)
                                        }
                                        className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-emerald-700 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-50"
                                      >
                                        {collectManualBusy && (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        )}
                                        <span>Confirm Collect</span>
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Uniform Symmetrical Action Buttons */}
                                {canWrite && (
                                  <div
                                    className={`grid gap-2 ${
                                      rec.remainingTotal > 0
                                        ? "grid-cols-3"
                                        : "grid-cols-2"
                                    } sm:flex sm:items-center`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setManualTargetId(rec.studentId);
                                        setManualName(rec.studentName);
                                        setManualFather(rec.fatherName);
                                        setManualAmount("");
                                        if (typeof window !== "undefined") {
                                          window.scrollTo({
                                            top: 0,
                                            behavior: "smooth",
                                          });
                                        }
                                      }}
                                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-50"
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                      <span>Session</span>
                                    </button>
                                    {rec.remainingTotal > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCollectManualId(rec.studentId);
                                          setCollectManualAmount(
                                            String(rec.remainingTotal)
                                          );
                                        }}
                                        className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#0F2942] px-3 text-[11px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                                      >
                                        <IndianRupee className="h-3 w-3" />
                                        <span>Collect</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={manualDeletingId === rec.studentId}
                                      onClick={() =>
                                        void handleClearOrDeleteManual(rec)
                                      }
                                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                    >
                                      {manualDeletingId === rec.studentId ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : listTab === "pending" ? (
                <div className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/70 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-700" />
                      <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Pending Fee Setup — Class {selectedClass}
                      </h2>
                    </div>
                    <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                      {pendingList.length} Left
                    </span>
                  </div>
                  {pendingList.length === 0 ? (
                    <div className="flex items-center gap-2 p-5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      All students in Class {selectedClass} have their fees set for Session {selectedSession}!
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingList.map((stu) => {
                        const isSelected = stu.id === selectedStudentId;
                        return (
                          <div
                            key={stu.id}
                            className={`p-4 transition-colors ${
                              isSelected ? "bg-amber-50/60" : "bg-white"
                            }`}
                          >
                            <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                                    {stu.studentName}
                                  </p>
                                  {(stu.previousBalance ?? 0) > 0 ? (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                      Old Bal: {formatRupees(stu.previousBalance ?? 0)}
                                    </span>
                                  ) : (stu.openingPreviousBalance ?? 0) > 0 ? (
                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                      Old Bal Cleared ✓
                                    </span>
                                  ) : stu.hasSessionFeeData ? (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                      Session fee data
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-xs font-medium text-slate-500">
                                  {stu.referenceId} • Roll #{stu.rollNumber}
                                </p>
                              </div>
                              {canWrite && (
                                <div
                                  className={
                                    stu.hasSessionFeeData
                                      ? "grid w-full grid-cols-[1fr_auto] gap-2 sm:flex sm:w-auto sm:items-center"
                                      : "w-full sm:w-auto"
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() => selectStudent(stu)}
                                    className="h-10 w-full rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] active:scale-[0.98] sm:h-9 sm:w-auto"
                                  >
                                    {(stu.previousBalance ?? 0) > 0
                                      ? "Manage / Set Fee"
                                      : "Not set · Set Fee"}
                                  </button>
                                  {stu.hasSessionFeeData && (
                                    <button
                                      type="button"
                                      disabled={deletingId === stu.id}
                                      onClick={() => requestDeleteFee(stu)}
                                      title="Clear all session fee records"
                                      className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50 sm:h-9"
                                    >
                                      {deletingId === stu.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                      <span>Clear</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                ) : (
                <div className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Fee Set (Completed) — Class {selectedClass}
                      </h2>
                    </div>
                    <span className="rounded-full bg-emerald-200/80 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-950">
                      {completedList.length} Done
                    </span>
                  </div>
                  {completedList.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500">
                      No student fees set yet in Class {selectedClass}.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {completedList.map((stu) => {
                        const eff = stu.effectiveRate;
                        const isSelected = stu.id === selectedStudentId;
                        return (
                          <div
                            key={stu.id}
                            className={`p-4 transition-colors ${
                              isSelected ? "bg-amber-50/40" : "bg-white"
                            }`}
                          >
                            <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                              <div className="min-w-0">
                                <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                                  {stu.studentName}
                                </p>
                                <p className="text-xs font-medium text-slate-500">
                                  {stu.referenceId} • Roll #{stu.rollNumber}
                                </p>
                              </div>
                              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700">
                                    Tuition: {formatRupees(eff.tuitionFee ?? 0)}
                                  </span>
                                  <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700">
                                    Bus:{" "}
                                    {eff.transportFee === null
                                      ? "None"
                                      : formatRupees(eff.transportFee)}
                                  </span>
                                  <span className="rounded-lg bg-emerald-700 px-2.5 py-1 font-extrabold text-white">
                                    Total: {formatRupees(eff.totalFee ?? 0)}/mo
                                  </span>
                                  {(stu.previousBalance ?? 0) > 0 && (
                                    <span className="rounded-lg bg-amber-100 px-2 py-1 font-extrabold text-amber-900">
                                      Old Bal: {formatRupees(stu.previousBalance ?? 0)}
                                    </span>
                                  )}
                                </div>
                                {canWrite && (
                                  <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                                    <button
                                      type="button"
                                      onClick={() => selectStudent(stu)}
                                      className="h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50 sm:h-9"
                                    >
                                      Edit Fee
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === stu.id}
                                      onClick={() => requestDeleteFee(stu)}
                                      title="Delete fee setup & clear all session records"
                                      className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50 sm:h-9"
                                    >
                                      {deletingId === stu.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Confirmation Modal for Full Session Student Fee Clear */}
      {pendingDeleteStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-fee-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F33]/60 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="bg-rose-600 px-5 py-4 text-white">
              <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-wide text-rose-100 uppercase">
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Student Fee Records</span>
              </div>
              <h3
                id="clear-fee-modal-title"
                className="font-heading mt-1 text-base font-extrabold"
              >
                {pendingDeleteStudent.studentName}
              </h3>
              <p className="text-xs text-rose-100">
                {pendingDeleteStudent.referenceId} • Class{" "}
                {pendingDeleteStudent.currentClass} • Session {selectedSession}
              </p>
            </div>

            <div className="space-y-3 p-5 text-xs text-slate-700">
              <p className="font-semibold text-slate-800">
                This will completely delete all Session{" "}
                <strong>{selectedSession}</strong> fee records for this student
                and clear their Student ID Fee Card:
              </p>
              <ul className="space-y-1.5 rounded-2xl border border-rose-100 bg-rose-50/70 p-3 text-[11.5px] font-semibold text-rose-900">
                <li>
                  • Monthly fee setup (
                  {pendingDeleteStudent.sessionRateCount ??
                    (pendingDeleteStudent.effectiveRate.status === "SET" ? 1 : 0)}{" "}
                  rate entry)
                </li>
                <li>
                  • Admission fee, previous balance &amp; monthly bills (
                  {pendingDeleteStudent.sessionBillCount ?? 0} bill
                  {(pendingDeleteStudent.sessionBillCount ?? 0) === 1 ? "" : "s"})
                </li>
                <li>
                  • Collected fee receipts (
                  {pendingDeleteStudent.sessionPaymentCount ?? 0}) &amp; synced
                  Daily Budget entries
                </li>
                <li>
                  • Fee alerts on the student&apos;s portal (Digital Fee Card
                  resets to <strong>Not set / ₹0</strong>)
                </li>
              </ul>
              <p className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] font-semibold text-emerald-900">
                Student&apos;s profile, attendance, and exam records stay 100%
                safe.
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingId === pendingDeleteStudent.id}
                  onClick={() => setPendingDeleteStudent(null)}
                  className="h-11 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingId === pendingDeleteStudent.id}
                  onClick={() => void confirmDeleteSessionFees()}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {deletingId === pendingDeleteStudent.id ? (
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
