"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  Info,
  Loader2,
  Send,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";

interface CertRequestRow {
  id: string;
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  currentClass: string;
  rollNumber: number;
  academicYear: string;
  address: string;
  photoData: string | null;
  certType: "bonafide" | "character" | "tc" | "provisional" | "dob" | "nodues";
  purpose: string;
  status: "Pending" | "Issued" | "Rejected";
  refNumber: string;
  issueDate: string;
  remarks: string;
  createdAt: string;
}

function certLabel(type: string): string {
  if (type === "character") return "Character Certificate";
  if (type === "tc") return "Transfer Certificate (TC)";
  if (type === "provisional") return "Provisional / Pass Certificate";
  if (type === "dob") return "Date of Birth (DOB) Certificate";
  if (type === "nodues") return "Fee Clearance / No-Dues Certificate";
  return "Bonafide Certificate";
}

/**
 * Computes the official school office collection date:
 * 2 working days after the application date in IST (skipping Sundays).
 * Example: Mon -> Wed, Fri -> Mon (skipping Sun), Sat -> Tue (skipping Sun).
 */
function getCollectionDateLabel(appliedIso?: string): string {
  const baseMs = appliedIso ? Date.parse(appliedIso) : Date.now();
  const safeMs = Number.isFinite(baseMs) ? baseMs : Date.now();
  // Shift to IST calendar date
  const ist = new Date(safeMs + 5.5 * 3600 * 1000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  const cursor = new Date(Date.UTC(y, m, d));

  let addedWorkingDays = 0;
  while (addedWorkingDays < 2) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    // Skip Sunday (0)
    if (cursor.getUTCDay() !== 0) {
      addedWorkingDays += 1;
    }
  }

  const weekdays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const months = [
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

  const dayName = weekdays[cursor.getUTCDay()];
  const dayNum = String(cursor.getUTCDate()).padStart(2, "0");
  const monthName = months[cursor.getUTCMonth()];
  const yearNum = cursor.getUTCFullYear();
  return `${dayName}, ${dayNum} ${monthName} ${yearNum}`;
}

export default function StudentCertificatesSection({
  showRequestForm = true,
}: {
  showRequestForm?: boolean;
}) {
  const [items, setItems] = useState<CertRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(true);

  const [certType, setCertType] = useState<
    "bonafide" | "character" | "tc" | "provisional" | "dob" | "nodues"
  >("bonafide");
  const [purpose, setPurpose] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<{
    certName: string;
    pickupDate: string;
  } | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/certificates", { cache: "no-store" });
      if (res.status === 401) {
        setLoggedIn(false);
        setItems([]);
      } else if (res.ok) {
        const data = await res.json();
        setLoggedIn(true);
        setItems(Array.isArray(data.items) ? data.items : []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSubmittedNotice(null);
    try {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certType, purpose }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit your application.");
      } else {
        const createdAt = data?.request?.createdAt || new Date().toISOString();
        setSubmittedNotice({
          certName: certLabel(certType),
          pickupDate: getCollectionDateLabel(createdAt),
        });
        setPurpose("");
        await load();
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="certificates"
      className="no-print scroll-mt-20 space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-2xs">
          <FileCheck2 className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
            Apply for Official Certificate
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Record Section (Mr. Khalid Latief) • Bonafide, Character, TC, Provisional, DOB &amp; No-Dues
          </p>
        </div>
      </div>

      {/* Important Policy Strip: Physical School Collection Only */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/75 px-3.5 py-3 text-xs text-[#0F2942]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p className="leading-relaxed">
          <span className="font-extrabold">Offline School Collection Only:</span>{" "}
          Official certificates are{" "}
          <span className="font-bold underline decoration-amber-400 decoration-2 underline-offset-2">
            not issued or downloaded online
          </span>
          . After applying here, please visit the{" "}
          <span className="font-bold">EMPHSS School Office</span> on the assigned
          collection date (after 2 working days, excluding Sundays) to receive
          your officially signed &amp; stamped copy.
        </p>
      </div>

      {loading ? (
        <div className="py-6 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0F2942]" />
        </div>
      ) : !loggedIn ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center">
          <p className="text-xs font-bold text-[#0F2942]">
            Log in with your Student ID to apply for official school certificates.
          </p>
          <Link
            href="/student?tab=certificates"
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
          >
            Open Student Corner →
          </Link>
        </div>
      ) : (
        <>
          {showRequestForm && (
            <form
              onSubmit={handleRequest}
              className="space-y-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-slate-600 uppercase">
                    Select Certificate
                  </label>
                  <CustomSelect
                    ariaLabel="Certificate Type"
                    value={certType}
                    onChange={(v) =>
                      setCertType(
                        v as
                          | "bonafide"
                          | "character"
                          | "tc"
                          | "provisional"
                          | "dob"
                          | "nodues"
                      )
                    }
                    options={[
                      { value: "bonafide", label: "Bonafide Student Certificate" },
                      { value: "character", label: "Character Certificate" },
                      { value: "tc", label: "Transfer Certificate (TC)" },
                      { value: "provisional", label: "Provisional / Pass Certificate" },
                      { value: "dob", label: "Date of Birth (DOB) Certificate" },
                      { value: "nodues", label: "Fee Clearance / No-Dues Certificate" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-slate-600 uppercase">
                    Purpose / Reason
                  </label>
                  <input
                    type="text"
                    required
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g., Scholarship, Bank Account, Admission"
                    className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Estimated collection date:{" "}
                  <span className="font-bold text-[#0F2942]">
                    {getCollectionDateLabel()}
                  </span>
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Apply for Certificate</span>
                </button>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                  {errorMsg}
                </div>
              )}

              {submittedNotice && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-[#0F2942] shadow-2xs sm:p-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <div className="min-w-0 space-y-1.5">
                      <p className="font-heading text-sm font-extrabold text-emerald-900">
                        Application Submitted Successfully
                      </p>
                      <p className="text-xs leading-relaxed text-slate-700">
                        Your application for{" "}
                        <span className="font-bold text-[#0F2942]">
                          {submittedNotice.certName}
                        </span>{" "}
                        has been received by the EMPHSS Record Office.
                      </p>
                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs">
                        <CalendarClock className="h-4 w-4 shrink-0 text-emerald-700" />
                        <span className="font-medium text-slate-600">
                          Visit School Office on or after:
                        </span>
                        <span className="font-extrabold text-[#0F2942]">
                          {submittedNotice.pickupDate}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-600">
                        Please visit the school office during working hours to
                        collect your signed &amp; stamped original certificate
                        (certificates are not provided online).
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Student's Certificate Application Status */}
          {items.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <p className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
                My Certificate Applications ({items.length})
              </p>
              {items.map((item) => {
                const pickupDate = getCollectionDateLabel(item.createdAt);
                return (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {certLabel(item.certType)}
                      </span>
                      {item.status === "Issued" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready for School Pickup
                        </span>
                      ) : item.status === "Rejected" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-700">
                          <XCircle className="h-3 w-3" />
                          Action Needed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900">
                          <Clock className="h-3 w-3" />
                          Applied • Processing
                        </span>
                      )}
                    </div>

                    <p className="text-[11.5px] text-slate-500">
                      Purpose: <span className="font-semibold text-slate-700">{item.purpose}</span>
                      {item.refNumber ? ` • Ref: ${item.refNumber}` : ""}
                    </p>

                    {item.status === "Pending" && (
                      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] text-slate-700">
                        <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2942]" />
                        <span>
                          Visit the <span className="font-bold text-[#0F2942]">EMPHSS School Office</span> on or after{" "}
                          <span className="font-extrabold text-[#0F2942]">{pickupDate}</span>{" "}
                          to collect your certificate. (Not issued online)
                        </span>
                      </div>
                    )}

                    {item.status === "Issued" && (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11.5px] text-emerald-950">
                        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                        <span>
                          Your signed &amp; stamped certificate is ready at the{" "}
                          <span className="font-bold">EMPHSS School Office (Record Section)</span>.
                          Please visit during school hours to receive it.
                        </span>
                      </div>
                    )}

                    {item.status === "Rejected" && item.remarks && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] font-semibold text-rose-700">
                        Record Office Note: {item.remarks}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
