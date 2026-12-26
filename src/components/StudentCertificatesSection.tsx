"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {savedStudentToken} from "@/lib/student-device";
import {
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FileCheck2,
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
 */
function getCollectionDateLabel(appliedIso?: string): string {
  const baseMs = appliedIso ? Date.parse(appliedIso) : Date.now();
  const safeMs = Number.isFinite(baseMs) ? baseMs : Date.now();
  const ist = new Date(safeMs + 5.5 * 3600 * 1000);
  const cursor = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
  );

  let addedWorkingDays = 0;
  while (addedWorkingDays < 2) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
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

  return `${weekdays[cursor.getUTCDay()]}, ${String(cursor.getUTCDate()).padStart(2, "0")} ${months[cursor.getUTCMonth()]} ${cursor.getUTCFullYear()}`;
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

  async function load(){
    try{
      const token=savedStudentToken();
      const res=await fetch("/api/certificates?scope=mine",{cache:"no-store",headers:token?{"x-emphss-student-token":token}:undefined});
      setLoggedIn(res.ok);
      setItems(res.ok?(await res.json()).items||[]:[]);
    } finally{setLoading(false)}
  }
  useEffect(()=>{
    const refresh=()=>{if(document.visibilityState==="visible")void load()};
    void load();
    window.addEventListener("focus",refresh);
    const timer=setInterval(refresh,60000);
    return ()=>{window.removeEventListener("focus",refresh);clearInterval(timer)};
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
      className="no-print scroll-mt-20 space-y-5 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      {/* Clean Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-2xs">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
              School Certificates
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Record Office (Mr. Khalid Latief) • Bonafide, Character, TC &amp; More
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-bold text-[#0F2942]">
          <Building2 className="h-3.5 w-3.5 text-amber-600" />
          School Office Pickup Only
        </span>
      </div>

      {/* Neat 3-Step Collection Guide (Only when online applications are open) */}
      {showRequestForm && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <span className="inline-flex h-6 items-center rounded-md bg-[#0F2942] px-2 text-[10px] font-extrabold text-amber-300">
              STEP 1
            </span>
            <p className="mt-2 text-xs font-extrabold text-[#0F2942]">
              Apply Here
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600">
              Select your certificate and mention the purpose.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <span className="inline-flex h-6 items-center rounded-md bg-[#0F2942] px-2 text-[10px] font-extrabold text-amber-300">
              STEP 2
            </span>
            <p className="mt-2 text-xs font-extrabold text-[#0F2942]">
              2 Working Days
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-slate-600">
              Record Office verifies &amp; signs your copy (Sundays off).
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/60 p-3.5">
            <span className="inline-flex h-6 items-center rounded-md bg-amber-600 px-2 text-[10px] font-extrabold text-white">
              STEP 3
            </span>
            <p className="mt-2 text-xs font-extrabold text-[#0F2942]">
              Collect at School
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-slate-700">
              Visit EMPHSS Office on your given date. Not issued online.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-6 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0F2942]" />
        </div>
      ) : !loggedIn ? (
        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-xs font-extrabold text-[#0F2942] sm:text-sm">
              Sign in to apply for a certificate
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Open Student Corner with your Class &amp; Roll No. or Student ID.
            </p>
          </div>
          <Link
            href="/student?tab=certificates"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-[#163B5E]"
          >
            Open Student Corner →
          </Link>
        </div>
      ) : (
        <>
          {!showRequestForm && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-600 sm:p-5 sm:text-sm">
              <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                Online Certificate Applications Currently Closed
              </p>
              <p className="mt-1">
                Respected Parents &amp; Students, online certificate requests
                are currently closed by the school administration. Kindly visit
                or contact the EMPHSS Record Office (Mr. Khalid Latief,{" "}
                <a
                  href="tel:+917006278350"
                  className="font-bold text-[#0F2942] underline underline-offset-2"
                >
                  +91 70062 78350
                </a>
                ) during school hours for Bonafide, Character, or TC assistance.
              </p>
            </div>
          )}
          {showRequestForm && (
            <form
              onSubmit={handleRequest}
              className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Certificate Type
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
                  <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                    Purpose / Reason
                  </label>
                  <input
                    type="text"
                    required
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g., Scholarship, Bank, Admission"
                    className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <CalendarCheck2 className="h-4 w-4 shrink-0 text-[#0F2942]" />
                  <span>
                    Pickup date:{" "}
                    <strong className="text-[#0F2942]">
                      {getCollectionDateLabel()}
                    </strong>
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-all hover:bg-[#163B5E] active:scale-[0.98] disabled:opacity-60"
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
                <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xs">
                  <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-4 py-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <p className="font-heading text-xs font-extrabold text-emerald-900 sm:text-sm">
                      Application Submitted Successfully
                    </p>
                  </div>
                  <div className="space-y-2.5 p-4 text-xs">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 px-3 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Certificate
                        </p>
                        <p className="mt-0.5 font-extrabold text-[#0F2942]">
                          {submittedNotice.certName}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
                          School Collection Date
                        </p>
                        <p className="mt-0.5 font-extrabold text-[#0F2942]">
                          {submittedNotice.pickupDate}
                        </p>
                      </div>
                    </div>
                    <p className="leading-relaxed text-slate-600">
                      Please visit the{" "}
                      <strong className="text-[#0F2942]">
                        EMPHSS School Office (Record Section)
                      </strong>{" "}
                      on or after{" "}
                      <strong className="text-[#0F2942]">
                        {submittedNotice.pickupDate}
                      </strong>{" "}
                      between 9:00 AM – 2:00 PM to collect your signed &amp;
                      stamped copy. Certificates are not delivered online.
                    </p>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Student's Certificate Applications */}
          {items.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                My Applications ({items.length})
              </p>
              {items.map((item) => {
                const pickupDate = getCollectionDateLabel(item.createdAt);
                return (
                  <div
                    key={item.id}
                    className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-[#0F2942] sm:text-sm">
                          {certLabel(item.certType)}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-slate-500">
                          Purpose:{" "}
                          <span className="font-semibold text-slate-700">
                            {item.purpose}
                          </span>
                          {item.refNumber ? ` • Ref: ${item.refNumber}` : ""}
                        </p>
                      </div>
                      {item.status === "Issued" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Ready at Office
                        </span>
                      ) : item.status === "Rejected" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[10.5px] font-extrabold text-rose-700">
                          <XCircle className="h-3.5 w-3.5" />
                          Action Needed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-900">
                          <Clock className="h-3.5 w-3.5" />
                          Processing
                        </span>
                      )}
                    </div>

                    {item.status === "Pending" && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                        <span className="text-slate-600">
                          Collect from School Office on or after:
                        </span>
                        <span className="shrink-0 font-extrabold text-[#0F2942]">
                          {pickupDate}
                        </span>
                      </div>
                    )}

                    {item.status === "Issued" && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-950">
                        Ready for pickup at the{" "}
                        <strong>EMPHSS School Office</strong> (Mon–Sat, 9:00 AM
                        – 2:00 PM).
                      </div>
                    )}

                    {item.status === "Rejected" && item.remarks && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                        Office Note: {item.remarks}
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
