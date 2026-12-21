"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bus,
  Loader2,
  Phone,
  User,
  Wallet,
  X,
} from "lucide-react";

interface Student360Data {
  student: {
    id: string;
    referenceId: string;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    motherName: string;
    gender: string;
    dateOfBirth: string;
    mobileNumber: string;
    currentClass: string;
    academicYear: string;
    subjects: string;
    address: string;
    transportMode: string;
    vehicleRoute: string | null;
    status: string;
    photoData: string | null;
  };
  admission?: {
    status: string;
    admissionPaid: number;
    admissionDue: number;
    previousBalance: number;
  };
  feeSummary: {
    totalBilled: number;
    totalConcession: number;
    totalPaid: number;
    totalDue: number;
    bills: {
      id: string;
      billingMonth: string;
      totalAmount: number;
      concessionAmount: number;
      status: string;
    }[];
    payments: {
      id: string;
      receiptNo: string;
      billingMonth: string;
      amount: number;
      paymentMode: string;
      paymentDate: string;
    }[];
  };
  canViewResults: boolean;
  exams: {
    id: string;
    examName: string;
    session: string;
    isPublished: boolean;
    obtained: number;
    maxTotal: number;
    pct: number;
    subjects: { subject: string; marks: string }[];
  }[];
}

interface DrawerProps {
  studentId: string | null;
  onClose: () => void;
  readOnly?: boolean;
}

export function AdminStudent360Drawer(props: DrawerProps) {
  if (!props.studentId) return null;
  return <StudentDetails key={props.studentId} {...props} studentId={props.studentId} />;
}

function StudentDetails({
  studentId,
  onClose,
  readOnly = false,
}: DrawerProps & { studentId: string }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Student360Data | null>(null);
  const [tab, setTab] = useState<"profile" | "fees" | "results">("profile");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/students/${studentId}/summary`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);


  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {!loading && !data ? (
          <div className="p-6 text-sm" role="alert">
            Student record unavailable.
            <button type="button" className="ml-3 underline" onClick={onClose}>Close</button>
          </div>
        ) : !data ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#0F2942]" />
            <span>Loading full student record...</span>
          </div>
        ) : (
          <div>
            {/* Executive Navy Hero Header */}
            <div className="flex items-start justify-between gap-3 bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white sm:p-6">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-white/10 text-amber-300">
                  {data.student.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={data.student.photoData}
                      alt={data.student.studentName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-7 w-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                      {data.student.referenceId}
                    </span>
                    <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                      {data.student.status}
                    </span>
                    {data.admission && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                          data.admission.admissionDue > 0 || data.student.status !== "Active"
                            ? "bg-amber-400/25 text-amber-200"
                            : "bg-emerald-400/25 text-emerald-200"
                        }`}
                      >
                        {data.admission.status}
                      </span>
                    )}
                  </div>
                  <h3 className="font-heading mt-1 truncate text-lg font-extrabold text-white sm:text-xl">
                    {data.student.studentName}
                  </h3>
                  <p className="truncate text-xs text-slate-300">
                    Class {data.student.currentClass} • Roll #{data.student.rollNumber} • Session {data.student.academicYear}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Student Record"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">

            {/* 3 Tabs */}
            <div className={`grid ${data.canViewResults ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl bg-slate-100 p-1 text-xs font-extrabold`}>
              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`rounded-lg py-2 transition-colors ${
                  tab === "profile"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() => setTab("fees")}
                className={`rounded-lg py-2 transition-colors ${
                  tab === "fees"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                Fee Card
              </button>
              {data.canViewResults && (
                <button
                  type="button"
                  onClick={() => setTab("results")}
                  className={`rounded-lg py-2 transition-colors ${
                    tab === "results"
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  Award Rolls ({data.exams.length})
                </button>
              )}
            </div>

            {/* TAB 1: PROFILE */}
            {tab === "profile" && (
              <div className="space-y-3 text-xs">
                {data.admission && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                      data.admission.admissionDue > 0 || data.student.status !== "Active"
                        ? "border-amber-200 bg-amber-50/70"
                        : "border-emerald-200 bg-emerald-50/70"
                    }`}
                  >
                    <div>
                      <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                        Admission Status
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-[#0F2942]">
                        {data.admission.status}
                      </p>
                    </div>
                    <div className="text-right">
                      {data.admission.admissionDue > 0 ? (
                        <span className="rounded-full bg-amber-200/80 px-2.5 py-1 text-[11px] font-extrabold text-amber-950">
                          Admission Due: ₹{data.admission.admissionDue.toLocaleString("en-IN")}
                        </span>
                      ) : data.admission.admissionPaid > 0 ? (
                        <span className="rounded-full bg-emerald-200/80 px-2.5 py-1 text-[11px] font-extrabold text-emerald-950">
                          Paid: ₹{data.admission.admissionPaid.toLocaleString("en-IN")} ✓
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-200/80 px-2.5 py-1 text-[11px] font-extrabold text-emerald-950">
                          Portal Enrolled ✓
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Father&apos;s Name</p>
                    <p className="mt-0.5 font-bold text-[#0F2942]">{data.student.fatherName}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Mother&apos;s Name</p>
                    <p className="mt-0.5 font-bold text-[#0F2942]">{data.student.motherName}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Date of Birth</p>
                    <p className="mt-0.5 font-bold text-[#0F2942]">{data.student.dateOfBirth}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Mobile</p>
                    <a
                      href={`tel:${data.student.mobileNumber}`}
                      className="mt-0.5 inline-flex items-center gap-1 font-extrabold text-emerald-700 hover:underline"
                    >
                      <Phone className="h-3 w-3" />
                      {data.student.mobileNumber}
                    </a>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Transport</p>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-[#0F2942]">
                    <Bus className="h-3.5 w-3.5 text-amber-600" />
                    {data.student.transportMode === "School Transport"
                      ? `School Van • ${data.student.vehicleRoute}`
                      : "Local"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Address</p>
                  <p className="mt-0.5 font-semibold text-slate-700">{data.student.address || "—"}</p>
                </div>
              </div>
            )}

            {/* TAB 2: FEES & RECEIPTS */}
            {tab === "fees" && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Billed</p>
                    <p className="mt-1 font-heading text-sm font-extrabold text-[#0F2942]">
                      ₹{data.feeSummary.totalBilled.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase">Paid</p>
                    <p className="mt-1 font-heading text-sm font-extrabold text-emerald-800">
                      ₹{data.feeSummary.totalPaid.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                    <p className="text-[10px] font-bold text-rose-700 uppercase">Due</p>
                    <p className="mt-1 font-heading text-sm font-extrabold text-rose-800">
                      ₹{data.feeSummary.totalDue.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {data.feeSummary.totalBilled > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold">
                      <span className="text-slate-500 uppercase">Fee Progress</span>
                      <span className="text-[#0F2942]">{Math.min(100, Math.round((data.feeSummary.totalPaid / data.feeSummary.totalBilled) * 100))}% paid</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((data.feeSummary.totalPaid / data.feeSummary.totalBilled) * 100))}%` }} />
                    </div>
                  </div>
                )}
                {data.feeSummary.payments.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                      Recent Payments
                    </p>
                    {data.feeSummary.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                      >
                        <div>
                          <p className="font-bold text-[#0F2942]">
                            {p.billingMonth} • {p.receiptNo}
                          </p>
                          <p className="text-[10.5px] text-slate-500">
                            {p.paymentMode} • {p.paymentDate}
                          </p>
                        </div>
                        <span className="font-extrabold text-emerald-700">
                          ₹{p.amount.toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-2xl bg-slate-50 p-3 text-slate-500">
                    No fee payments recorded yet.
                  </p>
                )}
              </div>
            )}

            {/* TAB 3: RESULTS & MARKS */}
            {data.canViewResults && tab === "results" && (
              <div className="space-y-3 text-xs">
                {data.exams.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-4 text-slate-500">
                    No exam marks entered for Class {data.student.currentClass} yet.
                  </p>
                ) : (
                  data.exams.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#0F2942]">
                          {ex.examName} ({ex.session})
                        </span>
                        <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                          {ex.obtained}/{ex.maxTotal} ({ex.pct}%)
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-extrabold">
                          <span className="text-slate-500 uppercase">Progress</span>
                          <span className="text-[#0F2942]">{ex.pct}%</span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200/70">
                          <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, ex.pct)}%` }} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ex.subjects.map((sub) => (
                          <div
                            key={sub.subject}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="truncate text-slate-600">{sub.subject}</span>
                            <span className="font-extrabold text-[#0F2942]">{sub.marks}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Quick Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <a
                href={`tel:${data.student.mobileNumber}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
              >
                <Phone className="h-3.5 w-3.5" />
                Call Parent
              </a>
              <div className="flex items-center gap-2">
                {!readOnly && (
                  <Link
                    href="/admin/finance?hub=fees"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Fee Desk
                  </Link>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
                >
                  Close
                </button>
              </div>
            </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
