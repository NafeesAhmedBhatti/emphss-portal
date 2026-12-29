"use client";

import { concessionSnapshot } from "@/lib/fee-setup";

import {feeMonths as getMonthsForSession,feeChoices} from "@/lib/constants";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bus,
  Check,
  CheckCircle2,
  IndianRupee,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import {
  computeAutoAdjustedPayAmount,
  getRelationLabel,
} from "@/lib/fee-helpers";
import { CustomSelect } from "@/components/CustomSelect";
import { DobPicker } from "@/components/DobPicker";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import {
  FeePaymentSuccessModal,
  type FeeSuccessModalData,
} from "@/components/FeePaymentSuccessModal";
import {
  CLASS_ORDER,
  GENDER_OPTIONS,
  TRANSPORT_ROUTES,
} from "@/lib/constants";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";

export interface AdmissionDeskStudentOption {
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
  admissionFee?: number;
  effectiveRate?: {
    status: string;
    tuitionFee?: number | null;
    transportFee?: number | null;
    totalFee: number | null;
  } | null;
}

function fmt(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const INPUT_CLS =
  "h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#0F2942] sm:h-10 sm:text-sm";

function DeskField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[11.5px] font-bold text-[#0F2942]">
        {label}
      </label>
      {children}
      {hint && <p className="text-[10.5px] font-medium text-slate-500">{hint}</p>}
    </div>
  );
}

function SectionBanner({
  step,
  title,
  rightBadge,
}: {
  step: string;
  title: string;
  accent?: "navy" | "amber" | "emerald";
  rightBadge?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2 text-[#0F2942]">
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0F2942] text-[10px] font-extrabold text-amber-300">
          {step}
        </span>
        <span className="font-heading text-xs font-extrabold tracking-tight sm:text-[13.5px]">
          {title}
        </span>
      </div>
      {rightBadge && (
        <span className="shrink-0 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
          {rightBadge}
        </span>
      )}
    </div>
  );
}

export function AdmissionDeskPanel({
  bills,
  initialSession,selectedYear,onYearChange,
  canWrite,
  students,
  onAdmissionCompleted,
}: {
  initialSession:string;selectedYear:string;onYearChange:(value:string)=>void;
  canWrite: boolean;
  students: AdmissionDeskStudentOption[];
  bills: Parameters<typeof concessionSnapshot>[0];
  onAdmissionCompleted: () => Promise<void> | void;
}) {
  const [mode, setMode] = useState<"new" | "readmission">("new");
  const visibleClasses = useVisibleClassOptions(
    students.map((s) => s.currentClass)
  );
  const attempt=useRef({signature:"",key:""});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [admissionSuccessModal, setAdmissionSuccessModal] =
    useState<FeeSuccessModalData | null>(null);

  // Shared Fee & Session fields
  const FEE_SESSIONS=feeChoices(initialSession);
  const sessionYear=selectedYear || initialSession;
  const [effectiveMonth, setEffectiveMonth] = useState(getMonthsForSession(sessionYear)[0].value);
  const [admissionTotal, setAdmissionTotal] = useState("");
  const [admissionPaid, setAdmissionPaid] = useState("");
  const [paidEditedManually, setPaidEditedManually] = useState(false);
  const [admissionConcession, setAdmissionConcession] = useState("");
  const [concessionNote, setConcessionNote] = useState("");
  const [monthlyTuition, setMonthlyTuition] = useState("");
  const [monthlyTransport, setMonthlyTransport] = useState("");
  const [collectFirstMonth, setCollectFirstMonth] = useState(false);
  const [paymentMode, setPaymentMode] = useState("Offline (Cash)");
  const [paymentDate, setPaymentDate] = useState(getTodayIso);

  // New Student fields
  const [studentName, setStudentName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [gender, setGender] = useState("Male");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [currentClass, setCurrentClass] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [address, setAddress] = useState("");
  const [transportMode, setTransportMode] = useState<"Local" | "School Transport">("Local");
  const [vehicleRoute, setVehicleRoute] = useState("");

  // Existing Re-Admission fields (with Instant Live Search)
  const [reClassFilter, setReClassFilter] = useState("ALL");
  const [reSearch, setReSearch] = useState("");
  const [reSearchFocused, setReSearchFocused] = useState(false);
  const reSearchBoxRef = useRef<HTMLDivElement | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState("");

  useEffect(() => {
    if (!reSearchFocused) return;
    function handleOutside(e: MouseEvent) {
      if (
        reSearchBoxRef.current &&
        !reSearchBoxRef.current.contains(e.target as Node)
      ) {
        setReSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [reSearchFocused]);

  const sessionMonths = useMemo(
    () => getMonthsForSession(sessionYear),
    [sessionYear]
  );

  const selectedStartMonthLabel = useMemo(
    () =>
      sessionMonths.find((m) => m.value === effectiveMonth)?.label ||
      effectiveMonth,
    [sessionMonths, effectiveMonth]
  );

  const sortedClasses = useMemo(() => {
    const present = Array.from(
      new Set(students.map((s) => s.currentClass).filter(Boolean))
    );
    return present.sort((a, b) => {
      const ia = (CLASS_ORDER as readonly string[]).indexOf(a);
      const ib = (CLASS_ORDER as readonly string[]).indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, undefined, { numeric: true });
    });
  }, [students]);

  const filteredExistingStudents = useMemo(() => {
    const q = reSearch.trim().toLowerCase();
    return students
      .filter((s) => {
        if (reClassFilter !== "ALL" && s.currentClass !== reClassFilter) return false;
        if (q) {
          return `${s.studentName} ${s.fatherName || ""} ${s.referenceId} ${s.rollNumber || ""} ${s.mobileNumber || ""} ${s.currentClass}`
            .toLowerCase()
            .includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (reClassFilter !== "ALL") {
          return (a.rollNumber ?? 9999) - (b.rollNumber ?? 9999);
        }
        return a.studentName.localeCompare(b.studentName);
      });
  }, [students, reClassFilter, reSearch]);

  const showReInstantList =
    !selectedStudentId &&
    (reSearch.trim().length > 0 || reClassFilter !== "ALL" || reSearchFocused);

  const selectedExisting = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  function handleSelectExistingStudent(sid: string) {
    setSelectedStudentId(sid);
    setReSearch("");
    setReSearchFocused(false);
    const stu = students.find((s) => s.id === sid);
    if (!stu) return;
    if (
      stu.effectiveRate?.tuitionFee !== null &&
      stu.effectiveRate?.tuitionFee !== undefined
    ) {
      setMonthlyTuition(String(stu.effectiveRate.tuitionFee));
    } else {
      setMonthlyTuition("");
    }
    if (
      stu.effectiveRate?.transportFee !== null &&
      stu.effectiveRate?.transportFee !== undefined
    ) {
      setMonthlyTransport(String(stu.effectiveRate.transportFee));
    } else {
      setMonthlyTransport("");
    }
    if (stu.admissionFee && stu.admissionFee > 0) {
      setAdmissionTotal(String(stu.admissionFee));
      if (!paidEditedManually) {
        const concNum = Math.max(0, Math.round(Number(admissionConcession) || 0));
        setAdmissionPaid(
          String(computeAutoAdjustedPayAmount(stu.admissionFee, concNum))
        );
      }
    }
  }

  function handleAdmissionTotalChange(val: string) {
    setAdmissionTotal(val);
    if (!paidEditedManually) {
      const totalNum = Math.max(0, Math.round(Number(val) || 0));
      const concNum = Math.max(0, Math.round(Number(admissionConcession) || 0));
      setAdmissionPaid(
        val.trim() === ""
          ? ""
          : String(computeAutoAdjustedPayAmount(totalNum, concNum))
      );
    }
  }

  function handleAdmissionConcessionChange(val: string) {
    setAdmissionConcession(val);
    const totalNum = Math.max(0, Math.round(Number(admissionTotal) || 0));
    if (totalNum > 0) {
      const concNum = Math.max(0, Math.round(Number(val) || 0));
      setPaidEditedManually(false);
      setAdmissionPaid(String(computeAutoAdjustedPayAmount(totalNum, concNum)));
    }
  }

  const previewMonthlyTotal =
    Math.max(0, Number(monthlyTuition) || 0) +
    Math.max(0, Number(monthlyTransport) || 0);
  const admPaidNum = Math.max(0, Number(admissionPaid) || 0);
  const grandTotalToday =
    admPaidNum + (collectFirstMonth ? previewMonthlyTotal : 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const tuitionNum = Number(monthlyTuition);
    if (
      monthlyTuition.trim() === "" ||
      Number.isNaN(tuitionNum) ||
      tuitionNum < 0
    ) {
      setError("Please enter Monthly Tuition Fee (e.g. 1200).");
      return;
    }

    if (mode === "new") {
      if (!studentName.trim() || !fatherName.trim() || !motherName.trim()) {
        setError("Please enter Student Name, Father's Name, and Mother's Name.");
        return;
      }
      if (!currentClass) {
        setError("Please select the student's Class.");
        return;
      }
      if (!dateOfBirth) {
        setError("Please enter Date of Birth.");
        return;
      }
      if (mobileNumber.replace(/\D/g, "").length !== 10) {
        setError("Please enter a valid 10-digit Mobile Number.");
        return;
      }
      if (!address.trim()) {
        setError("Please enter Village / Address.");
        return;
      }
      if (transportMode === "School Transport" && !vehicleRoute) {
        setError("Please select a School Transport Route.");
        return;
      }
    } else if (!selectedStudentId) {
      setError("Please select an existing student for Re-Admission.");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === "new"
          ? {
              mode: "new",
              studentName: studentName.trim(),
              fatherName: fatherName.trim(),
              motherName: motherName.trim(),
              gender,
              dateOfBirth,
              mobileNumber: mobileNumber.replace(/\D/g, ""),
              currentClass,
              rollNumber: rollNumber.trim(),
              address: address.trim(),
              transportMode,
              vehicleRoute:
                transportMode === "School Transport" ? vehicleRoute : "",
              sessionYear,
              effectiveMonth,
              monthlyTuition: Math.round(tuitionNum),
              monthlyTransport:
                transportMode === "School Transport" &&
                monthlyTransport.trim() !== ""
                  ? Math.max(0, Math.round(Number(monthlyTransport) || 0))
                  : null,
              admissionTotal: Math.max(
                0,
                Math.round(Number(admissionTotal) || 0)
              ),
              admissionPaid: Math.max(0, Math.round(Number(admissionPaid) || 0)),
              admissionConcession: Math.max(
                0,
                Math.round(Number(admissionConcession) || 0)
              ),
              concessionNote: concessionNote.trim(),
              collectFirstMonth,
              paymentMode,
              paymentDate,
              idempotencyKey: "",
            }
          : {
              mode: "readmission",
              studentId: selectedStudentId,
              expectedConcessions: concessionSnapshot(bills, selectedStudentId, ["ADMISSION-FEE"]),
              sessionYear,
              effectiveMonth,
              monthlyTuition: Math.round(tuitionNum),
              monthlyTransport:
                monthlyTransport.trim() !== ""
                  ? Math.max(0, Math.round(Number(monthlyTransport) || 0))
                  : null,
              admissionTotal: Math.max(
                0,
                Math.round(Number(admissionTotal) || 0)
              ),
              admissionPaid: Math.max(0, Math.round(Number(admissionPaid) || 0)),
              admissionConcession: Math.max(
                0,
                Math.round(Number(admissionConcession) || 0)
              ),
              concessionNote: concessionNote.trim(),
              collectFirstMonth,
              paymentMode,
              paymentDate,
              idempotencyKey: "",
            };

      const signature=JSON.stringify(payload);
      if(signature!==attempt.current.signature)attempt.current={signature,key:crypto.randomUUID()};
      payload.idempotencyKey=attempt.current.key;
      const res = await fetch("/api/fees/admission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save admission.");
        return;
      }

      attempt.current={signature:"",key:""};
      const stu = data.student;
      const rcpt = data.payment?.receiptNo
        ? ` • Receipt ${data.payment.receiptNo}`
        : "";
      const m1Note = data.firstMonthPayment
        ? ` + ${selectedStartMonthLabel} Paid (${fmt(data.firstMonthPayment.amount)})`
        : "";
      const rateTotal = data.rate?.totalFee ?? previewMonthlyTotal;
      setSuccessMsg(
        mode === "new"
          ? `New Admission Saved! ${stu.studentName} (${stu.referenceId} • Class ${stu.currentClass})${rcpt}${m1Note} • Monthly Fee: ${fmt(rateTotal)}/mo. View all records in Admissions.`
          : `Re-Admission Saved! ${stu.studentName} (${stu.referenceId})${rcpt}${m1Note} • Monthly Fee: ${fmt(rateTotal)}/mo.`
      );
      const totalCollectedNow =
        (Number(data.payment?.amount) || 0) +
        (Number(data.firstMonthPayment?.amount) || 0);
      const primaryPayment = data.payment || data.firstMonthPayment || null;
      setAdmissionSuccessModal({
        title:
          mode === "new"
            ? "Admission & Fee Saved!"
            : "Re-Admission & Fee Saved!",
        subtitle: `Monthly fee ${fmt(rateTotal)}/mo • ${totalCollectedNow>0 ? data.payment && data.firstMonthPayment ? "Two receipts in Collect Fee. Admission receipt below." : "Synced to budget" : "No payment or receipt"}`,
        amount: totalCollectedNow,
        concessionAmount: Math.max(0, Math.round(Number(admissionConcession) || 0)),
        studentName: stu.studentName,
        referenceId: stu.referenceId,
        currentClass: stu.currentClass,
        billingLabel:
          data.payment && data.firstMonthPayment
            ? `Admission + ${selectedStartMonthLabel}`
            : primaryPayment?.billingMonth || "ADMISSION-FEE",
        paymentMode,
        paymentDate,
        receiptNo: primaryPayment?.receiptNo || undefined,
        receiptPayload:
          primaryPayment && primaryPayment.amount > 0
            ? {
                receiptNo: primaryPayment.receiptNo,
                studentName: stu.studentName,
                referenceId: stu.referenceId,
                currentClass: stu.currentClass,
                billingMonth: primaryPayment.billingMonth || "ADMISSION-FEE",
                paymentDate,
                paymentMode,
                amount: Number(primaryPayment.amount),
                status: "CONFIRMED",
                recordedBy: primaryPayment.recordedBy || "School Office",
              }
            : null,
      });

      setStudentName("");
      setFatherName("");
      setMotherName("");
      setDateOfBirth("");
      setMobileNumber("");
      setRollNumber("");
      setAddress("");
      setTransportMode("Local");
      setVehicleRoute("");
      setSelectedStudentId("");
      setAdmissionTotal("");
      setAdmissionPaid("");
      setPaidEditedManually(false);
      setAdmissionConcession("");
      setConcessionNote("");
      setMonthlyTuition("");
      setMonthlyTransport("");
      setCollectFirstMonth(false);

      await onAdmissionCompleted();
    } catch {
      setError("Network error while saving admission. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!canWrite) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-600 shadow-xs">
        <p className="font-heading text-sm font-extrabold text-[#0F2942]">
          Read-Only Access
        </p>
        <p className="mt-1">
          Only Admin and Accountant (Fee Section) can record new admissions or
          re-admissions. View all completed admissions in the{" "}
          <strong className="text-[#0F2942]">Admissions</strong> section.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed font-bold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
      >
        {/* Slim 2-Mode Header */}
        <div className="border-b border-slate-100 bg-slate-50/80 p-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/75 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("new");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                mode === "new"
                  ? "bg-emerald-700 text-white shadow-2xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span>New Admission</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("readmission");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors ${
                mode === "readmission"
                  ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>Re-Admission</span>
            </button>
          </div>
        </div>

        <div className="space-y-4 p-3.5 sm:p-5">
          {/* SECTION 1: STUDENT DETAILS */}
          {mode === "new" ? (
            <div className="space-y-3">
              <SectionBanner step="1" title="New Student Details" accent="navy" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <DeskField label="Student's Full Name *">
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Full name in English"
                    className={`${INPUT_CLS} uppercase`}
                  />
                </DeskField>
                <DeskField label="Class *">
                  <CustomSelect
                    size="sm"
                    ariaLabel="New Student Class"
                    value={currentClass}
                    placeholder="Select Class"
                    onChange={setCurrentClass}
                    options={[
                      { value: "", label: "Select Class" },
                      ...visibleClasses.map((c) => ({
                        value: c,
                        label:
                          c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                            ? c
                            : `Class ${c}`,
                      })),
                    ]}
                  />
                </DeskField>
                <DeskField label="Father's Name *">
                  <input
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="Father's full name"
                    className={`${INPUT_CLS} uppercase`}
                  />
                </DeskField>
                <DeskField label="Mother's Name *">
                  <input
                    type="text"
                    required
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    placeholder="Mother's full name"
                    className={`${INPUT_CLS} uppercase`}
                  />
                </DeskField>
                <DeskField label="Date of Birth *">
                  <DobPicker value={dateOfBirth} onChange={setDateOfBirth} />
                </DeskField>
                <DeskField label="10-Digit Mobile *">
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) =>
                      setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="e.g. 9103214843"
                    className={INPUT_CLS}
                  />
                </DeskField>
                <DeskField label="Gender *">
                  <div className="grid grid-cols-2 gap-1.5">
                    {GENDER_OPTIONS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`h-9 rounded-xl border text-xs font-extrabold transition-colors ${
                          gender === g
                            ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </DeskField>
                <DeskField label="Roll No. (Optional)">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={3}
                    value={rollNumber}
                    onChange={(e) =>
                      setRollNumber(e.target.value.replace(/\D/g, "").slice(0, 3))
                    }
                    placeholder="Auto next"
                    className={INPUT_CLS}
                  />
                </DeskField>
                <div className="sm:col-span-2">
                  <DeskField label="Village / Address *">
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Bawli, Saaj, Thana Mandi"
                      className={`${INPUT_CLS} uppercase`}
                    />
                  </DeskField>
                </div>
                <DeskField label="Transport">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["Local", "School Transport"] as const).map((tm) => (
                      <button
                        key={tm}
                        type="button"
                        onClick={() => {
                          setTransportMode(tm);
                          if (tm === "Local") {
                            setVehicleRoute("");
                            setMonthlyTransport("");
                          }
                        }}
                        className={`flex h-9 items-center justify-center gap-1 rounded-xl border text-xs font-extrabold transition-colors ${
                          transportMode === tm
                            ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {tm === "School Transport" && <Bus className="h-3.5 w-3.5" />}
                        <span>{tm === "School Transport" ? "School Van" : "Local"}</span>
                      </button>
                    ))}
                  </div>
                </DeskField>
                {transportMode === "School Transport" && (
                  <DeskField label="Vehicle Route *">
                    <CustomSelect
                      size="sm"
                      ariaLabel="Vehicle Route"
                      value={vehicleRoute}
                      placeholder="Select Route"
                      onChange={setVehicleRoute}
                      options={[
                        { value: "", label: "Select Route" },
                        ...TRANSPORT_ROUTES.map((r) => ({ value: r, label: r })),
                      ]}
                    />
                  </DeskField>
                )}
              </div>
            </div>
          ) : (
            <div ref={reSearchBoxRef} className="space-y-3">
              <SectionBanner step="1" title="Select Existing Student" accent="navy" />
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={reSearch}
                    onFocus={() => setReSearchFocused(true)}
                    onChange={(e) => {
                      setReSearch(e.target.value);
                      setReSearchFocused(true);
                      if (selectedStudentId) setSelectedStudentId("");
                    }}
                    placeholder="Search student by name, roll no., ID, father or mobile..."
                    className="h-10.5 w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 pr-9 pl-9.5 text-xs font-semibold text-[#0F2942] outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white sm:text-sm"
                  />
                  {reSearch && (
                    <button
                      type="button"
                      aria-label="Clear re-admission search"
                      onClick={() => setReSearch("")}
                      className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="sm:w-44">
                  <CustomSelect
                    size="sm"
                    ariaLabel="Re-Admission Class Filter"
                    value={reClassFilter}
                    onChange={(val) => {
                      setReClassFilter(val);
                      setSelectedStudentId("");
                      setReSearchFocused(true);
                    }}
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...sortedClasses.map((c) => ({ value: c, label: `Class ${c}` })),
                    ]}
                  />
                </div>
              </div>

              {/* Instant Live Student Results Directly Below Search Bar! */}
              {showReInstantList && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] font-bold text-slate-500">
                    <span>
                      {filteredExistingStudents.length} matching student
                      {filteredExistingStudents.length === 1 ? "" : "s"} — tap
                      to select
                    </span>
                    <button
                      type="button"
                      onClick={() => setReSearchFocused(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      Close
                    </button>
                  </div>
                  {filteredExistingStudents.length === 0 ? (
                    <p className="p-4 text-center text-xs font-semibold text-slate-500">
                      No active student matched &ldquo;{reSearch}&rdquo;.
                    </p>
                  ) : (
                    <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                      {filteredExistingStudents.slice(0, 25).map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectExistingStudent(s.id)}
                            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-50/60 active:bg-amber-50"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                                {s.rollNumber ? `Roll ${s.rollNumber} • ` : ""}
                                {s.studentName}
                              </p>
                              <p className="truncate text-[11px] font-medium text-slate-500">
                                Class {s.currentClass}
                                {s.fatherName
                                  ? ` • ${getRelationLabel(s.gender)} ${s.fatherName}`
                                  : ""}{" "}
                                • {s.referenceId}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300">
                              Select
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {selectedExisting && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-[#0F2942]">
                      {selectedExisting.studentName} • Class{" "}
                      {selectedExisting.currentClass}
                      {selectedExisting.rollNumber
                        ? ` (Roll ${selectedExisting.rollNumber})`
                        : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                      {selectedExisting.referenceId} • Current Fee:{" "}
                      <strong className="text-[#0F2942]">
                        {selectedExisting.effectiveRate?.totalFee
                          ? `${fmt(selectedExisting.effectiveRate.totalFee)}/mo`
                          : "Not Set"}
                      </strong>
                      {selectedExisting.previousBalance
                        ? ` • Old Due: ${fmt(selectedExisting.previousBalance)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentId("");
                      setReSearchFocused(true);
                    }}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-[#0F2942]/20 bg-white px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Change</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: MONTHLY FEE SETUP */}
          <div className="space-y-3">
            <SectionBanner
              step="2"
              title="Monthly Fee Setup"
              accent="amber"
              rightBadge={
                previewMonthlyTotal > 0 ? `${fmt(previewMonthlyTotal)} / mo` : undefined
              }
            />

            <div className="grid grid-cols-2 gap-2.5">
              <DeskField label="Session *">
                <CustomSelect
                  size="sm"
                  ariaLabel="Admission Session"
                  value={sessionYear}
                  onChange={(val) => {
                    onYearChange(val);setSelectedStudentId("");
                    setEffectiveMonth(getMonthsForSession(val)[0].value);
                  }}
                  options={FEE_SESSIONS}
                />
              </DeskField>
              <DeskField label="Start Month *">
                <CustomSelect
                  size="sm"
                  ariaLabel="Start Month"
                  value={effectiveMonth}
                  onChange={setEffectiveMonth}
                  options={sessionMonths}
                />
              </DeskField>
              <DeskField label="Monthly Tuition (₹) *">
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={0}
                  value={monthlyTuition}
                  onChange={(e) => setMonthlyTuition(e.target.value)}
                  placeholder="e.g. 1000"
                  className={INPUT_CLS}
                />
              </DeskField>
              {(mode === "readmission" || transportMode === "School Transport") && (
                <DeskField label="Transport Fee (₹)">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={monthlyTransport}
                    onChange={(e) => setMonthlyTransport(e.target.value)}
                    placeholder="Optional"
                    className={INPUT_CLS}
                  />
                </DeskField>
              )}
            </div>
          </div>

          {/* SECTION 3: ADMISSION FEE (ONE-TIME) + OPTIONAL 1ST MONTH BUNDLE */}
          <div className="space-y-3">
            <SectionBanner
              step="3"
              title={
                mode === "new"
                  ? "Admission Fee (One-Time)"
                  : "Re-Admission Fee (One-Time)"
              }
              accent="emerald"
            />

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <DeskField label="Admission Fee (₹)">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={admissionTotal}
                  onChange={(e) => handleAdmissionTotalChange(e.target.value)}
                  placeholder="e.g. 2000"
                  className={INPUT_CLS}
                />
              </DeskField>
              <DeskField label="Paid for Admission (₹)">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={admissionPaid}
                  onChange={(e) => {
                    setPaidEditedManually(true);
                    setAdmissionPaid(e.target.value);
                  }}
                  placeholder="e.g. 2000"
                  className="h-9.5 w-full rounded-xl border-2 border-[#0F2942]/40 bg-white px-3 text-sm font-extrabold text-[#0F2942] outline-none focus:border-[#0F2942] sm:h-10"
                />
              </DeskField>
              <div className="col-span-2 sm:col-span-1">
                <DeskField label="Concession (₹)">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={admissionConcession}
                    onChange={(e) =>
                      handleAdmissionConcessionChange(e.target.value)
                    }
                    placeholder="0 (auto-deducts)"
                    className={INPUT_CLS}
                  />
                </DeskField>
              </div>
            </div>

            {Number(admissionConcession) > 0 && (
              <DeskField label="Concession Reason">
                <input
                  type="text"
                  value={concessionNote}
                  onChange={(e) => setConcessionNote(e.target.value)}
                  placeholder="e.g. Sibling / Scholarship"
                  className={INPUT_CLS}
                />
              </DeskField>
            )}

            {/* 1-Tap Bundle Toggle: Also Collect 1st Month Fee Today! */}
            {previewMonthlyTotal > 0 && (
              <button
                type="button"
                onClick={() => setCollectFirstMonth((v) => !v)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  collectFirstMonth
                    ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      collectFirstMonth
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {collectFirstMonth && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0F2942]">
                      Also collect {selectedStartMonthLabel} fee today
                    </p>
                    <p className="text-[10.5px] font-medium text-slate-500">
                      Marks {selectedStartMonthLabel} ({fmt(previewMonthlyTotal)}) as PAID automatically
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-emerald-700">
                  +{fmt(previewMonthlyTotal)}
                </span>
              </button>
            )}

            {/* Live Grand Total Pill when Collecting Admission + 1st Month Together */}
            {grandTotalToday > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0F2942] px-3.5 py-2.5 text-white">
                <div className="text-[11px] font-semibold text-slate-200">
                  {collectFirstMonth && previewMonthlyTotal > 0
                    ? `Admission ${fmt(admPaidNum)} + ${selectedStartMonthLabel} ${fmt(previewMonthlyTotal)}`
                    : "Total Receiving Today"}
                </div>
                <div className="font-heading text-sm font-extrabold text-amber-300">
                  Total: {fmt(grandTotalToday)}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <DeskField label="Payment Mode">
                <CustomSelect
                  size="sm"
                  ariaLabel="Payment Mode"
                  value={paymentMode}
                  onChange={setPaymentMode}
                  options={[
                    { value: "Offline (Cash)", label: "Cash" },
                    { value: "Online (UPI / Bank)", label: "UPI / Bank" },
                  ]}
                />
              </DeskField>
              <DeskField label="Date">
                <RoyalDatePicker
                  size="sm"
                  align="right"
                  ariaLabel="Admission Payment Date"
                  value={paymentDate}
                  onChange={setPaymentDate}
                />
              </DeskField>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`flex h-10.5 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold shadow-xs transition-colors disabled:opacity-60 sm:h-11 sm:text-sm ${
              mode === "new"
                ? "bg-emerald-700 text-white hover:bg-emerald-800"
                : "bg-[#0F2942] text-amber-300 hover:bg-[#163B5E]"
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <IndianRupee className="h-4 w-4" />
                <span>
                  {grandTotalToday > 0
                    ? mode === "new"
                      ? `Collect ${fmt(grandTotalToday)} & Confirm New Admission`
                      : `Collect ${fmt(grandTotalToday)} & Confirm Re-Admission`
                    : mode === "new"
                      ? "Confirm New Admission"
                      : "Confirm Re-Admission"}
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      <FeePaymentSuccessModal
        data={admissionSuccessModal}
        onClose={() => setAdmissionSuccessModal(null)}
      />
    </div>
  );
}
