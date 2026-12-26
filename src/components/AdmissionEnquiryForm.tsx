"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { DobPicker } from "@/components/DobPicker";

const ADMISSION_CLASSES = [
  "Nursery",
  "LKG",
  "UKG",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
  "10th",
  "11th",
  "12th",
];

interface TrackedEnquiry {
  enquiryNo: string;
  sessionYear: string;
  studentName: string;
  fatherName: string;
  applyingClass: string;
  status: "New" | "Contacted" | "Approved" | "Rejected";
  approvedAt?: string | null;
  createdAt: string;
}

const STORAGE_KEY = "emphss_last_admission";

export function AdmissionEnquiryForm({
  admissionSession,
  admissionsOpen = true,
}: {
  admissionSession: string;
  admissionsOpen?: boolean;
}) {
  const [mode, setMode] = useState<"apply" | "track">("apply");
  const [studentName, setStudentName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [applyingClass, setApplyingClass] = useState("Nursery");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [address, setAddress] = useState("");
  const [transportNeeded, setTransportNeeded] = useState("no");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Live tracked status state (persists across refresh via localStorage)
  const [tracked, setTracked] = useState<TrackedEnquiry | null>(null);
  const [savedMobile, setSavedMobile] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Manual status lookup inputs
  const [lookupNo, setLookupNo] = useState("");
  const [lookupMobile, setLookupMobile] = useState("");

  const fetchLiveStatus = useCallback(async (enqNo: string, mob: string) => {
    setCheckingStatus(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admissions/status?enquiryNo=${encodeURIComponent(
          enqNo
        )}&mobile=${encodeURIComponent(mob)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 404) {
          setError(data.error || "No admission enquiry found.");
        }
        return false;
      }
      setTracked(data.enquiry);
      setSavedMobile(mob);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ enquiryNo: data.enquiry.enquiryNo, mobileNumber: mob })
        );
      }
      return true;
    } catch {
      setError("Network error while checking status.");
      return false;
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  // Auto-restore last submitted enquiry on page load / refresh
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        enquiryNo?: string;
        mobileNumber?: string;
      };
      if (parsed.enquiryNo && parsed.mobileNumber) {
        setLookupNo(parsed.enquiryNo);
        setLookupMobile(parsed.mobileNumber);
        void fetchLiveStatus(parsed.enquiryNo, parsed.mobileNumber);
      }
    } catch {
      // ignore malformed cache
    }
  }, [fetchLiveStatus]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const cleanMobile = mobileNumber.replace(/\D/g, "").slice(-10);
      const res = await fetch("/api/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionYear: admissionSession,
          studentName,
          fatherName,
          applyingClass,
          dateOfBirth,
          mobileNumber: cleanMobile,
          address,
          transportNeeded: transportNeeded === "yes",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit enquiry.");
        return;
      }
      const enq = data.enquiry as TrackedEnquiry;
      setTracked(enq);
      setSavedMobile(cleanMobile);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ enquiryNo: enq.enquiryNo, mobileNumber: cleanMobile })
        );
      }
      setStudentName("");
      setFatherName("");
      setDateOfBirth("");
      setMobileNumber("");
      setAddress("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleManualLookup(e: React.FormEvent) {
    e.preventDefault();
    await fetchLiveStatus(lookupNo.trim(), lookupMobile.replace(/\D/g, "").slice(-10));
  }

  function handleStartFreshForm() {
    setTracked(null);
    setMode("apply");
    setError("");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }

  // Live Status Tracker View (persists across refresh!)
  if (tracked) {
    const isApproved = tracked.status === "Approved";
    const isRejected = tracked.status === "Rejected";

    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-extrabold text-amber-900 uppercase">
              Session {tracked.sessionYear}
            </span>
            <h2 className="font-heading mt-1.5 text-xl font-extrabold text-[#0F2942]">
              Enquiry No: {tracked.enquiryNo}
            </h2>
            <p className="text-xs font-semibold text-slate-600">
              {tracked.studentName} • S/o {tracked.fatherName} • Class{" "}
              {tracked.applyingClass}
            </p>
          </div>

          <button
            type="button"
            disabled={checkingStatus}
            onClick={() => void fetchLiveStatus(tracked.enquiryNo, savedMobile)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${checkingStatus ? "animate-spin" : ""}`}
            />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* 3-Step Visual Status Bar */}
        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
            <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" />
            <p className="mt-1 text-[11px] font-extrabold text-emerald-900">
              1. Submitted
            </p>
          </div>
          <div
            className={`rounded-2xl border p-3 ${
              isApproved
                ? "border-emerald-200 bg-emerald-50"
                : isRejected
                ? "border-rose-200 bg-rose-50"
                : "border-amber-300 bg-amber-50"
            }`}
          >
            <Clock
              className={`mx-auto h-5 w-5 ${
                isApproved
                  ? "text-emerald-600"
                  : isRejected
                  ? "text-rose-600"
                  : "text-amber-600"
              }`}
            />
            <p
              className={`mt-1 text-[11px] font-extrabold ${
                isApproved
                  ? "text-emerald-900"
                  : isRejected
                  ? "text-rose-900"
                  : "text-amber-900"
              }`}
            >
              2. Under Review
            </p>
          </div>
          <div
            className={`rounded-2xl border p-3 ${
              isApproved
                ? "border-emerald-300 bg-emerald-100/80"
                : isRejected
                ? "border-rose-300 bg-rose-100/80"
                : "border-slate-200 bg-slate-50 opacity-60"
            }`}
          >
            {isRejected ? (
              <XCircle className="mx-auto h-5 w-5 text-rose-600" />
            ) : (
              <CheckCircle2
                className={`mx-auto h-5 w-5 ${
                  isApproved ? "text-emerald-700" : "text-slate-400"
                }`}
              />
            )}
            <p
              className={`mt-1 text-[11px] font-extrabold ${
                isApproved
                  ? "text-emerald-900"
                  : isRejected
                  ? "text-rose-900"
                  : "text-slate-500"
              }`}
            >
              {isRejected ? "3. Not Approved" : "3. Approved"}
            </p>
          </div>
        </div>

        {/* Clear Status Message Box */}
        {isApproved ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <p className="font-heading font-extrabold text-emerald-800">
              Congratulations! Your Admission is Approved.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-900">
              Your admission enquiry (<strong>{tracked.enquiryNo}</strong>) for
              Class <strong>{tracked.applyingClass}</strong> (Session{" "}
              {tracked.sessionYear}) has been approved. Please visit the EMPHSS
              Bawli school office with required documents to complete enrollment.
            </p>
          </div>
        ) : isRejected ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950">
            <p className="font-heading font-extrabold text-rose-800">
              Admission Enquiry Not Approved
            </p>
            <p className="mt-1 text-xs leading-relaxed text-rose-900">
              Please contact the EMPHSS Bawli school office for more details
              regarding enquiry <strong>{tracked.enquiryNo}</strong>.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950">
            <p className="font-heading font-extrabold text-amber-900">
              Status: Pending Office Review
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900">
              Please save your Enquiry Number{" "}
              <strong>{tracked.enquiryNo}</strong>. The EMPHSS school office
              will review your application shortly. You can refresh this page
              anytime to check live approval status.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleStartFreshForm}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Submit Another Admission Form
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Mode Switcher: New Form vs Check Existing Status */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setMode("apply");
            setError("");
          }}
          className={`rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-sm ${
            mode === "apply"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          {admissionsOpen ? "New Admission" : "New Enquiry"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("track");
            setError("");
          }}
          className={`rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-sm ${
            mode === "track"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          Track Status
        </button>
      </div>

      {mode === "track" ? (
        <form
          onSubmit={handleManualLookup}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Check Your Admission Status
            </h2>
            <p className="text-xs text-slate-500">
              Enter your Enquiry Number (e.g. ADM-2027-001) and registered mobile number.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Enquiry Number *
              </label>
              <input
                type="text"
                required
                value={lookupNo}
                onChange={(e) => setLookupNo(e.target.value.toUpperCase())}
                placeholder="e.g. ADM-2027-001"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-[#0F2942] uppercase outline-none focus:border-[#0F2942]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Parent Mobile Number *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={lookupMobile}
                onChange={(e) =>
                  setLookupMobile(e.target.value.replace(/\D/g, ""))
                }
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={checkingStatus}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A1D32] via-[#0F2942] to-[#173D61] px-6 text-sm font-extrabold text-amber-300 shadow-md ring-1 ring-amber-400/25 transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] disabled:opacity-60"
          >
            {checkingStatus ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span>Check Live Status</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                {admissionsOpen ? "New Admission Form" : "Admission & Campus Enquiry"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {admissionsOpen
                  ? "Fill student & parent details to apply for admission."
                  : "Fill your details — our school office will call you back."}
              </p>
            </div>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-extrabold whitespace-nowrap text-[#0F2942]">
              Session {admissionSession}
            </span>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Full name of student"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Father&apos;s Name *
              </label>
              <input
                type="text"
                required
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="Father's full name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Class Applying For *
              </label>
              <CustomSelect
                value={applyingClass}
                onChange={setApplyingClass}
                options={ADMISSION_CLASSES.map((c) => ({
                  value: c,
                  label: `Class ${c}`,
                }))}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Parent Mobile Number *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={mobileNumber}
                onChange={(e) =>
                  setMobileNumber(e.target.value.replace(/\D/g, ""))
                }
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Date of Birth (Optional)
              </label>
              <DobPicker value={dateOfBirth} onChange={setDateOfBirth} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                School Transport Required?
              </label>
              <CustomSelect
                value={transportNeeded}
                onChange={setTransportNeeded}
                options={[
                  { value: "no", label: "No (Local / Self)" },
                  { value: "yes", label: "Yes (School Van Needed)" },
                ]}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Village / Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Village / Mohalla name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A1D32] via-[#0F2942] to-[#173D61] px-6 text-sm font-extrabold text-amber-300 shadow-md ring-1 ring-amber-400/25 transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>
              {admissionsOpen ? "Submit Admission Application" : "Submit Admission Enquiry"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
}
