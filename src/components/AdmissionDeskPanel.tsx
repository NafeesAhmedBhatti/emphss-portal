"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  IndianRupee,
  Loader2,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { DobPicker } from "@/components/DobPicker";
import {
  CLASS_ORDER,
  GENDER_OPTIONS,
  TRANSPORT_ROUTES,
  formatDateDMY,
} from "@/lib/constants";

export interface AdmissionDeskStudentOption {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName?: string;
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

interface AdmissionRecordRow {
  id: string;
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  sessionYear: string;
  isNewAdmission: boolean;
  photoPending: boolean;
  admissionTotal: number;
  concessionAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: string;
  receiptNo: string;
  paymentDate: string;
  paymentMode: string;
  monthlyTuition: number | null;
  monthlyTransport: number | null;
  effectiveMonth: string;
  createdBy: string;
  createdAt: string;
}

const FEE_SESSIONS = [
  { value: "2027-28", label: "Session 2027–28" },
  { value: "2026-27", label: "Session 2026–27" },
];

function getMonthsForSession(sessionYear: string) {
  const startYear = Number.parseInt(sessionYear.split("-")[0] || "2027", 10);
  const endYear = startYear + 1;
  return [
    { value: `${startYear}-03`, label: `March ${startYear}` },
    { value: `${startYear}-04`, label: `April ${startYear}` },
    { value: `${startYear}-05`, label: `May ${startYear}` },
    { value: `${startYear}-06`, label: `June ${startYear}` },
    { value: `${startYear}-07`, label: `July ${startYear}` },
    { value: `${startYear}-08`, label: `August ${startYear}` },
    { value: `${startYear}-09`, label: `September ${startYear}` },
    { value: `${startYear}-10`, label: `October ${startYear}` },
    { value: `${startYear}-11`, label: `November ${startYear}` },
    { value: `${startYear}-12`, label: `December ${startYear}` },
    { value: `${endYear}-01`, label: `January ${endYear}` },
    { value: `${endYear}-02`, label: `February ${endYear}` },
  ];
}

function fmt(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const INPUT_CLS =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0F2942] placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#0F2942]";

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
      <label className="block text-xs font-extrabold text-[#0F2942]">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] font-medium text-slate-500">{hint}</p>}
    </div>
  );
}

export function AdmissionDeskPanel({
  canWrite,
  students,
  onAdmissionCompleted,
}: {
  canWrite: boolean;
  students: AdmissionDeskStudentOption[];
  onAdmissionCompleted: () => Promise<void> | void;
}) {
  const [mode, setMode] = useState<"new" | "readmission">("new");
  const [records, setRecords] = useState<AdmissionRecordRow[]>([]);
  const [loadingLog, setLoadingLog] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Shared Fee & Session fields
  const [sessionYear, setSessionYear] = useState("2027-28");
  const [effectiveMonth, setEffectiveMonth] = useState("2027-03");
  const [admissionTotal, setAdmissionTotal] = useState("");
  const [admissionPaid, setAdmissionPaid] = useState("");
  const [paidEditedManually, setPaidEditedManually] = useState(false);
  const [admissionConcession, setAdmissionConcession] = useState("");
  const [concessionNote, setConcessionNote] = useState("");
  const [monthlyTuition, setMonthlyTuition] = useState("");
  const [monthlyTransport, setMonthlyTransport] = useState("");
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

  // Existing Re-Admission fields
  const [reClassFilter, setReClassFilter] = useState("ALL");
  const [reSearch, setReSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const sessionMonths = useMemo(
    () => getMonthsForSession(sessionYear),
    [sessionYear]
  );

  const loadRecords = useCallback(async () => {
    setLoadingLog(true);
    try {
      const res = await fetch("/api/fees/admission", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setRecords(Array.isArray(data.records) ? data.records : []);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingLog(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const sortedClasses = useMemo(() => {
    const present = Array.from(new Set(students.map((s) => s.currentClass).filter(Boolean)));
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
    return students.filter((s) => {
      if (reClassFilter !== "ALL" && s.currentClass !== reClassFilter) return false;
      if (q) {
        return `${s.studentName} ${s.referenceId} ${s.rollNumber || ""}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [students, reClassFilter, reSearch]);

  const selectedExisting = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  function handleSelectExistingStudent(sid: string) {
    setSelectedStudentId(sid);
    const stu = students.find((s) => s.id === sid);
    if (!stu) return;
    if (stu.effectiveRate?.tuitionFee !== null && stu.effectiveRate?.tuitionFee !== undefined) {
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
      if (!paidEditedManually) setAdmissionPaid(String(stu.admissionFee));
    }
  }

  function handleAdmissionTotalChange(val: string) {
    setAdmissionTotal(val);
    if (!paidEditedManually) {
      setAdmissionPaid(val);
    }
  }

  const previewMonthlyTotal =
    (Math.max(0, Number(monthlyTuition) || 0)) +
    (Math.max(0, Number(monthlyTransport) || 0));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const tuitionNum = Number(monthlyTuition);
    if (monthlyTuition.trim() === "" || Number.isNaN(tuitionNum) || tuitionNum < 0) {
      setError("Please enter the Monthly Tuition Fee (e.g. 1200).");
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
        setError("Please enter the student's Date of Birth.");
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
      setError("Please choose an existing student for Re-Admission.");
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
              vehicleRoute: transportMode === "School Transport" ? vehicleRoute : "",
              sessionYear,
              effectiveMonth,
              monthlyTuition: Math.round(tuitionNum),
              monthlyTransport:
                transportMode === "School Transport" && monthlyTransport.trim() !== ""
                  ? Math.max(0, Math.round(Number(monthlyTransport) || 0))
                  : null,
              admissionTotal: Math.max(0, Math.round(Number(admissionTotal) || 0)),
              admissionPaid: Math.max(0, Math.round(Number(admissionPaid) || 0)),
              admissionConcession: Math.max(
                0,
                Math.round(Number(admissionConcession) || 0)
              ),
              concessionNote: concessionNote.trim(),
              paymentMode,
              paymentDate,
              idempotencyKey: `adm_new_${Date.now()}`,
            }
          : {
              mode: "readmission",
              studentId: selectedStudentId,
              sessionYear,
              effectiveMonth,
              monthlyTuition: Math.round(tuitionNum),
              monthlyTransport:
                monthlyTransport.trim() !== ""
                  ? Math.max(0, Math.round(Number(monthlyTransport) || 0))
                  : null,
              admissionTotal: Math.max(0, Math.round(Number(admissionTotal) || 0)),
              admissionPaid: Math.max(0, Math.round(Number(admissionPaid) || 0)),
              admissionConcession: Math.max(
                0,
                Math.round(Number(admissionConcession) || 0)
              ),
              concessionNote: concessionNote.trim(),
              paymentMode,
              paymentDate,
              idempotencyKey: `adm_re_${selectedStudentId}_${Date.now()}`,
            };

      const res = await fetch("/api/fees/admission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to complete admission.");
        return;
      }

      const stu = data.student;
      const rcpt = data.payment?.receiptNo ? ` • Receipt ${data.payment.receiptNo}` : "";
      const rateTotal = data.rate?.totalFee ?? previewMonthlyTotal;
      setSuccessMsg(
        mode === "new"
          ? `New Admission Complete! ${stu.studentName} (${stu.referenceId} • Class ${stu.currentClass})${rcpt} • Monthly Fee set to ${fmt(rateTotal)}/mo. Student Strength & Budget updated — when parents upload photo at /register, it will auto-link!`
          : `Re-Admission Complete! ${stu.studentName} (${stu.referenceId})${rcpt} • New Session Monthly Fee set to ${fmt(rateTotal)}/mo.`
      );

      // Clean reset for next admission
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

      await Promise.all([loadRecords(), onAdmissionCompleted()]);
    } catch {
      setError("Network error while saving admission. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed font-bold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{error}</span>
        </div>
      )}

      {canWrite && (
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
        >
          {/* Clean 2-Mode Header: New Student Admission vs Existing Student Re-Admission */}
          <div className="border-b border-slate-100 bg-slate-50/80 p-3.5 sm:p-4">
            <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
              1-Stop Admission &amp; Monthly Fee Setup
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("new");
                  setError("");
                  setSuccessMsg("");
                }}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                  mode === "new"
                    ? "bg-emerald-700 text-white shadow-xs"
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
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                  mode === "readmission"
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>Re-Admission</span>
              </button>
            </div>
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            {mode === "new" ? (
              <div className="space-y-3.5">
                <p className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  1. New Student Details
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      ariaLabel="New Student Class"
                      value={currentClass}
                      placeholder="Select Class"
                      onChange={setCurrentClass}
                      options={[
                        { value: "", label: "Select Class" },
                        ...CLASS_ORDER.map((c) => ({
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
                  <DeskField label="10-Digit Mobile Number *">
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
                          className={`h-11 rounded-xl border text-xs font-extrabold transition-colors ${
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
                  <DeskField label="Roll No. (Optional)" hint="Leave blank for Auto next roll no.">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={rollNumber}
                      onChange={(e) =>
                        setRollNumber(e.target.value.replace(/\D/g, "").slice(0, 3))
                      }
                      placeholder="Auto"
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
                  <DeskField label="Transport Mode">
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
                          className={`flex h-11 items-center justify-center gap-1 rounded-xl border text-xs font-extrabold transition-colors ${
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
              <div className="space-y-3.5">
                <p className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  1. Choose Existing EMPHSS Student
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <DeskField label="Class">
                    <CustomSelect
                      ariaLabel="Re-Admission Class Filter"
                      value={reClassFilter}
                      onChange={(val) => {
                        setReClassFilter(val);
                        setSelectedStudentId("");
                      }}
                      options={[
                        { value: "ALL", label: "All Classes" },
                        ...sortedClasses.map((c) => ({ value: c, label: `Class ${c}` })),
                      ]}
                    />
                  </DeskField>
                  <DeskField label="Search (optional)">
                    <input
                      type="text"
                      value={reSearch}
                      onChange={(e) => setReSearch(e.target.value)}
                      placeholder="Name, ID or roll no."
                      className={INPUT_CLS}
                    />
                  </DeskField>
                </div>
                <DeskField label={`Student (${filteredExistingStudents.length}) *`}>
                  <CustomSelect
                    ariaLabel="Select Existing Student"
                    value={selectedStudentId}
                    placeholder="Choose student"
                    onChange={handleSelectExistingStudent}
                    options={filteredExistingStudents.map((s) => ({
                      value: s.id,
                      label: `${s.rollNumber ? `Roll ${s.rollNumber} — ` : ""}${s.studentName}`,
                      badge: s.referenceId,
                    }))}
                  />
                </DeskField>
                {selectedExisting && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs">
                    <span className="font-extrabold text-[#0F2942]">
                      {selectedExisting.studentName} • Class {selectedExisting.currentClass}
                    </span>
                    <span className="font-bold text-slate-600">
                      Current Monthly:{" "}
                      <strong className="text-[#0F2942]">
                        {selectedExisting.effectiveRate?.totalFee
                          ? fmt(selectedExisting.effectiveRate.totalFee)
                          : "Not Set"}
                      </strong>
                      {selectedExisting.previousBalance
                        ? ` • Old Due: ${fmt(selectedExisting.previousBalance)}`
                        : ""}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Block 2: Monthly Fee Setup (Same Page!) */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                  2. Set Monthly Fee (Automatically Synced to Set Fee &amp; Collect)
                </p>
                {previewMonthlyTotal > 0 && (
                  <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                    Total: {fmt(previewMonthlyTotal)} / mo
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DeskField label="Session *">
                  <CustomSelect
                    ariaLabel="Admission Session"
                    value={sessionYear}
                    onChange={(val) => {
                      setSessionYear(val);
                      setEffectiveMonth(getMonthsForSession(val)[0].value);
                    }}
                    options={FEE_SESSIONS}
                  />
                </DeskField>
                <DeskField label="Monthly Fee Effective From *">
                  <CustomSelect
                    ariaLabel="Effective From Month"
                    value={effectiveMonth}
                    onChange={setEffectiveMonth}
                    options={sessionMonths}
                  />
                </DeskField>
                <DeskField label="Monthly Tuition Fee (₹) *">
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    value={monthlyTuition}
                    onChange={(e) => setMonthlyTuition(e.target.value)}
                    placeholder="e.g. 1200"
                    className={INPUT_CLS}
                  />
                </DeskField>
                {(mode === "readmission" || transportMode === "School Transport") && (
                  <DeskField
                    label="Monthly Transport Fee (₹)"
                    hint="Leave empty if Local / No Van"
                  >
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={monthlyTransport}
                      onChange={(e) => setMonthlyTransport(e.target.value)}
                      placeholder="e.g. 600 (optional)"
                      className={INPUT_CLS}
                    />
                  </DeskField>
                )}
              </div>
            </div>

            {/* Block 3: Admission / Re-Admission One-Time Fee */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                3. {mode === "new" ? "Admission Fee" : "Re-Admission Fee"} (One-Time)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <DeskField label="Total Admission Fee (₹)">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={admissionTotal}
                    onChange={(e) => handleAdmissionTotalChange(e.target.value)}
                    placeholder="e.g. 2500"
                    className={INPUT_CLS}
                  />
                </DeskField>
                <DeskField label="Collected Now (₹)">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={admissionPaid}
                    onChange={(e) => {
                      setPaidEditedManually(true);
                      setAdmissionPaid(e.target.value);
                    }}
                    placeholder="e.g. 2500"
                    className="h-11 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-base font-extrabold text-[#0F2942] outline-none focus:border-[#0F2942]"
                  />
                </DeskField>
                <DeskField label="Concession (₹)" hint="Optional discount">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={admissionConcession}
                    onChange={(e) => setAdmissionConcession(e.target.value)}
                    placeholder="0"
                    className={INPUT_CLS}
                  />
                </DeskField>
              </div>

              {Number(admissionConcession) > 0 && (
                <DeskField label="Concession Reason">
                  <input
                    type="text"
                    value={concessionNote}
                    onChange={(e) => setConcessionNote(e.target.value)}
                    placeholder="e.g. Sibling / Merit Scholarship"
                    className={INPUT_CLS}
                  />
                </DeskField>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DeskField label="Payment Mode">
                  <CustomSelect
                    ariaLabel="Payment Mode"
                    value={paymentMode}
                    onChange={setPaymentMode}
                    options={[
                      { value: "Offline (Cash)", label: "Offline (Cash)" },
                      { value: "Online (UPI / Bank)", label: "Online (UPI / Bank)" },
                    ]}
                  />
                </DeskField>
                <DeskField label="Admission Date">
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className={INPUT_CLS}
                  />
                </DeskField>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold shadow-sm transition-colors disabled:opacity-60 ${
                mode === "new"
                  ? "bg-emerald-700 text-white hover:bg-emerald-800"
                  : "bg-[#0F2942] text-amber-300 hover:bg-[#163B5E]"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving Admission &amp; Monthly Fee...</span>
                </>
              ) : (
                <>
                  <IndianRupee className="h-4 w-4" />
                  <span>
                    {mode === "new"
                      ? "Complete New Admission & Set Monthly Fee"
                      : "Complete Re-Admission & Update Monthly Fee"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Recent Admissions & Re-Admissions Register (Visible to Admin, Aqib Sir & Principal Read-Only) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Recent Admissions &amp; Re-Admissions
            </h2>
            <p className="text-[11px] text-slate-500">
              {canWrite
                ? "Auto-synced with Student Strength, Set Fee & School Budget."
                : "Read-only admission & fee setup log."}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942]">
            {records.length} Total
          </span>
        </div>

        {loadingLog ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading admission log...
          </div>
        ) : records.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs font-medium text-slate-500">
            No admissions recorded from the Admission Desk yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {records.slice(0, 20).map((r) => {
              const moTotal =
                (r.monthlyTuition || 0) + (r.monthlyTransport || 0);
              return (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-heading text-sm font-extrabold text-[#0F2942]">
                        {r.studentName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          r.isNewAdmission
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-[#0F2942]"
                        }`}
                      >
                        {r.isNewAdmission ? "New Admission" : "Re-Admission"}
                      </span>
                      {r.photoPending && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          ID Photo Pending
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {r.referenceId} • Class {r.currentClass}
                      {r.fatherName ? ` • S/o ${r.fatherName}` : ""} •{" "}
                      {formatDateDMY(r.paymentDate)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-xl bg-emerald-50 px-2.5 py-1 font-extrabold text-emerald-800">
                      Adm: {fmt(r.paidAmount)}
                      {r.dueAmount > 0 ? ` (Due ${fmt(r.dueAmount)})` : ""}
                    </span>
                    {r.monthlyTuition !== null && (
                      <span className="rounded-xl bg-[#0F2942]/8 px-2.5 py-1 font-extrabold text-[#0F2942]">
                        Monthly: {fmt(moTotal)}/mo
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
