"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Loader2,
  Send,
  XCircle,
} from "lucide-react";
import { StudentCertificateModal } from "@/components/StudentCertificateModal";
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
  certType: "bonafide" | "character" | "tc";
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
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [previewItem, setPreviewItem] = useState<CertRequestRow | null>(null);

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
    setMsg(null);
    try {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certType, purpose }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Could not submit request." });
      } else {
        setMsg({
          type: "ok",
          text: "Request sent to Record Office (Mr. Khalid Latief)! You will be notified once issued.",
        });
        setPurpose("");
        await load();
      }
    } catch {
      setMsg({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="certificates"
      className="no-print scroll-mt-20 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
          <FileCheck2 className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
            Official Certificates (Record Office)
          </h2>
          <p className="text-[11px] text-slate-500">
            Request Bonafide, Character, TC, Provisional, DOB, or No-Dues Certificate from Mr. Khalid Latief (Record Section)
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-4 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0F2942]" />
        </div>
      ) : !loggedIn ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center">
          <p className="text-xs font-bold text-[#0F2942]">
            Log in with your Student ID to request or download official certificates.
          </p>
          <Link
            href="/student"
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
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-slate-600 uppercase">
                    Certificate Required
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
                    placeholder="e.g., NSP Scholarship, Bank Account, College Admission"
                    className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">
                  Sent directly to Record Section (Mr. Khalid Latief) for verification &amp; Ref. No.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Send Request</span>
                </button>
              </div>

              {msg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-bold ${
                    msg.type === "ok"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  {msg.text}
                </div>
              )}
            </form>
          )}

          {/* Student's Certificate Requests & Issued Downloads */}
          {items.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
                My Certificate Status ({items.length})
              </p>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-extrabold text-[#0F2942]">
                        {certLabel(item.certType)}
                      </span>
                      {item.status === "Issued" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Issued
                        </span>
                      ) : item.status === "Rejected" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                          <XCircle className="h-3 w-3" />
                          Action Needed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                          <Clock className="h-3 w-3" />
                          Pending at Record Office
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Purpose: {item.purpose}
                      {item.refNumber ? ` • Ref: ${item.refNumber}` : ""}
                    </p>
                    {item.status === "Rejected" && item.remarks && (
                      <p className="mt-1 text-[11px] font-semibold text-rose-600">
                        Record Office Note: {item.remarks}
                      </p>
                    )}
                  </div>

                  {item.status === "Issued" && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download / Print</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {previewItem && (
        <StudentCertificateModal
          student={{
            id: previewItem.studentId,
            referenceId: previewItem.referenceId,
            studentName: previewItem.studentName,
            fatherName: previewItem.fatherName,
            motherName: previewItem.motherName,
            gender: previewItem.gender,
            dateOfBirth: previewItem.dateOfBirth,
            currentClass: previewItem.currentClass,
            rollNumber: previewItem.rollNumber,
            academicYear: previewItem.academicYear,
            address: previewItem.address,
            photoData: previewItem.photoData,
          }}
          initialCertType={previewItem.certType}
          initialRefNumber={previewItem.refNumber}
          initialPurpose={previewItem.purpose}
          initialIssueDate={previewItem.issueDate}
          readOnlyMode={true}
          onClose={() => setPreviewItem(null)}
        />
      )}
    </section>
  );
}
