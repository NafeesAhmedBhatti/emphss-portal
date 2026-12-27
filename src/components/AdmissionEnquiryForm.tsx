"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/IntentLink";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  Info,
  Loader2,
  Lock,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { DobPicker } from "@/components/DobPicker";
import { PrintableAdmissionFormCard } from "@/components/PrintableAdmissionFormCard";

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
  initialTracked = null,
}: {
  admissionSession: string;
  admissionsOpen?: boolean;
  initialTracked?: TrackedEnquiry | null;
}) {
  const [mode, setMode] = useState<"apply" | "track">(
    admissionsOpen ? "apply" : "track"
  );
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
  const [tracked, setTracked] = useState<TrackedEnquiry | null>(initialTracked);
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
          setError(
            data.error ||
              "Respected Parent, we could not find an enquiry with those details. Kindly verify the Enquiry Number and mobile number."
          );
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
      setError("Network error while checking status. Kindly try again.");
      return false;
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  // Auto-restore last submitted enquiry on page load / refresh (only when admissions are open)
  useEffect(() => {
    if (initialTracked || !admissionsOpen) return;
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        enquiryNo?: string;
        mobileNumber?: string;
      };
      if (parsed.enquiryNo && parsed.mobileNumber) {
        const { enquiryNo, mobileNumber } = parsed;
        const timer = window.setTimeout(() => {
          setLookupNo(enquiryNo);
          setLookupMobile(mobileNumber);
          void fetchLiveStatus(enquiryNo, mobileNumber);
        }, 0);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore malformed cache
    }
  }, [fetchLiveStatus, admissionsOpen, initialTracked]);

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
        setError(
          data.error || "Unable to submit your enquiry right now. Kindly try again."
        );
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
      setError("Network error. Kindly check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleManualLookup(e: React.FormEvent) {
    e.preventDefault();
    await fetchLiveStatus(
      lookupNo.trim(),
      lookupMobile.replace(/\D/g, "").slice(-10)
    );
  }

  function handleStartFreshForm() {
    setTracked(null);
    setMode(admissionsOpen ? "apply" : "track");
    setError("");
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }

  // =========================================================================
  // ROYAL EMPHSS LIVE ENQUIRY STATUS CARD (Persists cleanly across refresh)
  // =========================================================================
  if (tracked) {
    const isApproved = tracked.status === "Approved";
    const isRejected = tracked.status === "Rejected";
    const isContacted = tracked.status === "Contacted";
    const classLabel =
      tracked.applyingClass.startsWith("Class ") ||
      tracked.applyingClass === "Nursery" ||
      tracked.applyingClass === "LKG" ||
      tracked.applyingClass === "UKG"
        ? tracked.applyingClass
        : `Class ${tracked.applyingClass}`;

    return (
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-[0_18px_45px_-22px_rgba(15,41,66,0.35)]">
        {/* Royal Navy & Gold Official Slip Header */}
        <div className="relative bg-gradient-to-br from-[#08192B] via-[#0F2942] to-[#163B5E] px-5 py-5 text-white sm:px-7 sm:py-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 left-0 h-[2.5px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
          />

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  <Sparkles className="h-3 w-3" />
                  Session {tracked.sessionYear}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${
                    isApproved
                      ? "bg-emerald-400/20 text-emerald-200 border border-emerald-400/35"
                      : isRejected
                        ? "bg-rose-400/20 text-rose-200 border border-rose-400/35"
                        : "bg-white/12 text-amber-200 border border-white/20"
                  }`}
                >
                  {isApproved
                    ? "Approved"
                    : isRejected
                      ? "Reviewed"
                      : isContacted
                        ? "Office Connected"
                        : "Under Review"}
                </span>
              </div>

              <p className="mt-2 text-[11px] font-semibold tracking-wide text-slate-300 uppercase">
                Official Enquiry Reference
              </p>
              <h2 className="font-heading mt-0.5 text-xl font-extrabold tracking-tight text-amber-300 sm:text-2xl">
                {tracked.enquiryNo}
              </h2>
            </div>

            <button
              type="button"
              disabled={checkingStatus}
              onClick={() => void fetchLiveStatus(tracked.enquiryNo, savedMobile)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-xs transition-all hover:border-amber-300/50 hover:bg-white/15 active:scale-95 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-amber-300 ${
                  checkingStatus ? "animate-spin" : ""
                }`}
              />
              <span>Refresh Status</span>
            </button>
          </div>

          {/* Compact Student Summary Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs">
            <span className="font-extrabold text-white">
              {tracked.studentName}
            </span>
            <span className="text-slate-300">
              S/o / D/o <strong className="text-white">{tracked.fatherName}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
              <GraduationCap className="h-3 w-3" />
              {classLabel}
            </span>
          </div>
        </div>

        {/* Body: Connected 3-Step Visual Timeline + Respectful Status Message */}
        <div className="space-y-5 p-5 sm:p-7">
          {/* Connected 3-Step Timeline */}
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute top-5 right-[16%] left-[16%] h-[2.5px] rounded-full bg-slate-200"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isApproved
                    ? "w-full bg-emerald-500"
                    : isRejected
                      ? "w-full bg-rose-400"
                      : "w-1/2 bg-amber-400"
                }`}
              />
            </div>

            <div className="relative grid grid-cols-3 gap-2 text-center">
              {/* Step 1 */}
              <div className="flex flex-col items-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-emerald-500 bg-emerald-50 text-emerald-600 shadow-2xs">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <p className="font-heading mt-2 text-[11px] font-extrabold text-[#0F2942] sm:text-xs">
                  1. Received
                </p>
                <p className="text-[10px] font-medium text-emerald-700">
                  Safely logged
                </p>
              </div>

              {/* Step 2 */}
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl border-2 shadow-2xs ${
                    isApproved
                      ? "border-emerald-500 bg-emerald-50 text-emerald-600"
                      : isRejected
                        ? "border-rose-400 bg-rose-50 text-rose-600"
                        : "border-amber-400 bg-amber-50 text-amber-600 ring-4 ring-amber-400/15"
                  }`}
                >
                  {isApproved ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Clock className="h-5 w-5" />
                  )}
                </span>
                <p className="font-heading mt-2 text-[11px] font-extrabold text-[#0F2942] sm:text-xs">
                  2. Office Review
                </p>
                <p
                  className={`text-[10px] font-medium ${
                    isApproved
                      ? "text-emerald-700"
                      : isRejected
                        ? "text-rose-600"
                        : "text-amber-700"
                  }`}
                >
                  {isApproved
                    ? "Verified"
                    : isContacted
                      ? "Connected"
                      : "In progress"}
                </p>
              </div>

              {/* Step 3 */}
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl border-2 shadow-2xs ${
                    isApproved
                      ? "border-emerald-600 bg-emerald-600 text-white ring-4 ring-emerald-500/20"
                      : isRejected
                        ? "border-rose-500 bg-rose-50 text-rose-600"
                        : "border-slate-200 bg-slate-50 text-slate-400"
                  }`}
                >
                  {isRejected ? (
                    <XCircle className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </span>
                <p
                  className={`font-heading mt-2 text-[11px] font-extrabold sm:text-xs ${
                    isApproved || isRejected
                      ? "text-[#0F2942]"
                      : "text-slate-400"
                  }`}
                >
                  3. {isRejected ? "Update" : "Approved"}
                </p>
                <p
                  className={`text-[10px] font-medium ${
                    isApproved
                      ? "text-emerald-700"
                      : isRejected
                        ? "text-rose-600"
                        : "text-slate-400"
                  }`}
                >
                  {isApproved
                    ? "Welcome!"
                    : isRejected
                      ? "Contact office"
                      : "Awaiting"}
                </p>
              </div>
            </div>
          </div>

          {/* Warm, Respectful Parent Message Card */}
          {isApproved ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                    <HeartHandshake className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-heading text-sm font-extrabold text-emerald-900 sm:text-base">
                      Respected Parent, Warm Congratulations!
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-950/85 sm:text-sm">
                      We are delighted to inform you that your admission enquiry (
                      <strong>{tracked.enquiryNo}</strong>) for{" "}
                      <strong>{tracked.studentName}</strong> ({classLabel},
                      Session {tracked.sessionYear}) has been{" "}
                      <strong>Approved</strong>. Kindly download and fill the
                      Official Admission Form below, and visit the EMPHSS Bawli
                      School Office along with the required documents to complete
                      enrollment.
                    </p>
                  </div>
                </div>
              </div>

              {/* Official Printable Admission Form Download */}
              <PrintableAdmissionFormCard admissionSession={tracked.sessionYear} />

              {/* Required Documents Checklist */}
              <div className="rounded-2xl border border-[#0F2942]/12 bg-slate-50/80 p-4">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-[#0F2942]" />
                  <p className="font-heading text-xs font-extrabold tracking-wide text-[#0F2942] uppercase">
                    Documents to Bring with Filled Form
                  </p>
                </div>
                <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs font-medium text-slate-700 sm:grid-cols-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>2 Recent Passport-Size Photographs of the Student</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Student &amp; Parent Aadhaar Card Copy</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Date of Birth Certificate</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>
                      Transfer Certificate (TC) &amp; Previous Marks Card{" "}
                      <span className="text-slate-500">(Class 1st &amp; above)</span>
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          ) : isRejected ? (
            <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50/70 to-white p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <HeartHandshake className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    Respected Parent, Thank You for Your Interest
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
                    We sincerely appreciate you considering EMPHSS Bawli for{" "}
                    <strong>{tracked.studentName}</strong>. We are unable to
                    proceed with enquiry <strong>{tracked.enquiryNo}</strong>{" "}
                    online at this time. You are warmly welcome to call or visit
                    our school office for personal guidance and assistance.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/80 via-[#FFFDF7] to-white p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 shadow-2xs">
                  <HeartHandshake className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    {isContacted
                      ? "Respected Parent, Thank You for Connecting With Us"
                      : "Respected Parent, Thank You for Trusting EMPHSS Bawli"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
                    {isContacted ? (
                      <>
                        Our school office has connected with you regarding
                        enquiry <strong>{tracked.enquiryNo}</strong> for{" "}
                        <strong>{tracked.studentName}</strong>. You are always
                        warmly welcome to visit our campus or call us anytime
                        for further assistance.
                      </>
                    ) : (
                      <>
                        We have safely received your enquiry (
                        <strong>{tracked.enquiryNo}</strong>) for{" "}
                        <strong>{tracked.studentName}</strong>. Our Admissions
                        Office is reviewing your details with care and will
                        respectfully reach out to you shortly. Kindly keep your
                        Enquiry Number saved to check live updates anytime.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Royal-Themed Footer Action Buttons */}
          <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleStartFreshForm}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#0F2942] bg-white px-4 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-all hover:bg-[#0F2942] hover:text-amber-300 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>
                {admissionsOpen
                  ? "Submit Another Enquiry"
                  : "Track Another Enquiry"}
              </span>
            </button>

            <a
              href="tel:+919103214843"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-all hover:bg-amber-300 active:scale-[0.98]"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>Call School Office</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // When Admissions are Closed by Admin/Principal: Show ONLY the Dignified Closed Notice Card
  if (!admissionsOpen) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-[0_14px_38px_-22px_rgba(15,41,66,0.3)]">
          <div className="relative bg-gradient-to-r from-[#091B2E] via-[#0F2942] to-[#15395B] px-5 py-4 text-white sm:px-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-400/15 text-amber-300">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-base font-extrabold text-white sm:text-lg">
                  Online Admissions Currently Closed
                </h2>
                <p className="text-xs text-slate-300">
                  Session {admissionSession} • EMPHSS Bawli School Office
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-4 p-5 sm:p-6">
            <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
              Respected Parents, online new admissions for Session{" "}
              <strong>{admissionSession}</strong> are currently closed by the
              school administration. For upcoming admission dates or any query,
              you are always warmly welcome to call or visit our school office.
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href="tel:+919103214843"
                className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-colors hover:bg-amber-300"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>Call School Office (+91 91032 14843)</span>
              </a>
              <Link
                href="/student"
                className="inline-flex h-10.5 items-center justify-center gap-2 rounded-xl border border-[#0F2942]/20 bg-slate-50 px-4 text-xs font-extrabold text-[#0F2942] transition-colors hover:bg-slate-100"
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Existing Student? Open Student Corner</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Royal-Themed Mode Switcher: New Admission vs Track Status */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#0F2942]/15 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setMode("apply");
            setError("");
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-sm ${
            mode === "apply"
              ? "bg-gradient-to-r from-[#0A1D32] to-[#15395B] text-amber-300 shadow-xs"
              : "bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          <Send className="h-3.5 w-3.5 shrink-0" />
          <span>New Admission</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("track");
            setError("");
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all sm:text-sm ${
            mode === "track"
              ? "bg-gradient-to-r from-[#0A1D32] to-[#15395B] text-amber-300 shadow-xs"
              : "bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span>Track Status</span>
        </button>
      </div>

      {mode === "track" ? (
        <form
          onSubmit={handleManualLookup}
          className="overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-[0_14px_38px_-22px_rgba(15,41,66,0.35)]"
        >
          <div className="relative bg-gradient-to-r from-[#091B2E] via-[#0F2942] to-[#15395B] px-5 py-4 text-white sm:px-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <h2 className="font-heading text-base font-extrabold text-white sm:text-lg">
              Track Your Admission Enquiry
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Respected Parent, kindly enter your Enquiry Number and registered
              mobile number to view live updates.
            </p>
          </div>

          <div className="space-y-4 p-5 sm:p-7">
            {/* Polite Notice: New Admissions Only (Prevents existing students from filling it) */}
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-3.5 py-3 text-xs text-[#0F2942]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                <strong>For New Admissions Only:</strong> Respected Parents of
                students already studying at EMPHSS Bawli do not need to submit
                this form. Kindly open{" "}
                <Link
                  href="/student"
                  className="font-extrabold text-[#0F2942] underline decoration-amber-500 underline-offset-2 hover:text-amber-700"
                >
                  Student Corner
                </Link>{" "}
                for existing student ID cards, results &amp; updates.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Enquiry Number *
                </label>
                <input
                  type="text"
                  required
                  value={lookupNo}
                  onChange={(e) => setLookupNo(e.target.value.toUpperCase())}
                  placeholder="e.g. ADM-2027-001"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-[#0F2942] uppercase outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-[#0F2942] outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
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
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-[0_14px_38px_-22px_rgba(15,41,66,0.35)]"
        >
          {/* Royal Navy & Gold Card Header */}
          <div className="relative bg-gradient-to-r from-[#091B2E] via-[#0F2942] to-[#15395B] px-5 py-4 text-white sm:px-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-extrabold text-white sm:text-lg">
                  {admissionsOpen
                    ? "New Admission Form"
                    : "Admission & Campus Enquiry"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Respected Parent, kindly share your child&apos;s details — our
                  school office will warmly assist you.
                </p>
              </div>
              <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold whitespace-nowrap text-amber-300">
                Session {admissionSession}
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5 sm:p-7">
            {/* Polite Notice: New Admissions Only (Prevents existing students from filling it) */}
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-3.5 py-3 text-xs text-[#0F2942]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                <strong>For New Admissions Only:</strong> Respected Parents of
                students already studying at EMPHSS Bawli do not need to submit
                this form. Kindly open{" "}
                <Link
                  href="/student"
                  className="font-extrabold text-[#0F2942] underline decoration-amber-500 underline-offset-2 hover:text-amber-700"
                >
                  Student Corner
                </Link>{" "}
                for existing student ID cards, results &amp; updates.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Full name of student"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Father&apos;s / Guardian&apos;s Name *
                </label>
                <input
                  type="text"
                  required
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  placeholder="Father's or Guardian's full name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Class Applying For *
                </label>
                <CustomSelect
                  ariaLabel="Class Applying For"
                  value={applyingClass}
                  onChange={setApplyingClass}
                  options={ADMISSION_CLASSES.map((c) => ({
                    value: c,
                    label:
                      c === "Nursery" || c === "LKG" || c === "UKG"
                        ? c
                        : `Class ${c}`,
                  }))}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Date of Birth (Optional)
                </label>
                <DobPicker value={dateOfBirth} onChange={setDateOfBirth} />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  School Transport Required?
                </label>
                <CustomSelect
                  ariaLabel="School Transport Required"
                  value={transportNeeded}
                  onChange={setTransportNeeded}
                  options={[
                    { value: "no", label: "No (Local / Self)" },
                    { value: "yes", label: "Yes (School Van Needed)" },
                  ]}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-[#0F2942]">
                  Village / Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Village / Mohalla name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-[#0F2942] outline-none transition-all focus:border-[#0F2942] focus:bg-white focus:ring-2 focus:ring-amber-400/25"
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
                {admissionsOpen
                  ? "Submit Admission Application"
                  : "Submit Admission Enquiry"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Your family details remain strictly private with the EMPHSS Bawli
                Admissions Office.
              </span>
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
