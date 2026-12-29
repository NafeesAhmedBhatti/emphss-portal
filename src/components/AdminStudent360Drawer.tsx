"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatDateDMY } from "@/lib/constants";
import { StudentDisciplineProgressCard } from "@/components/StudentDisciplineProgressCard";
import { compressStudentPhotoFile } from "@/lib/compress-photo";
import {
  AlertCircle,
  Award,
  BarChart3,
  Bus,
  Camera,
  CheckCircle2,
  Loader2,
  Phone,
  TrendingUp,
  User,
  Wallet,
  X,
} from "lucide-react";

interface Student360Exam {
  id: string;
  examName: string;
  session: string;
  isPublished: boolean;
  maxMarksPerSubject?: number;
  obtained: number;
  maxTotal: number;
  pct: number;
  subjects: {
    subject: string;
    marks: string;
    numericMark?: number | null;
    maxMarks?: number;
  }[];
}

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
  exams: Student360Exam[];
  attendanceSummary?: {
    present: number;
    absent: number;
    leave: number;
    workingDays: number;
    pct: number | null;
    consecutiveAbsent: number;
  };
}

interface DrawerProps {
  studentId: string | null;
  onClose: () => void;
  readOnly?: boolean;
  canEditPhoto?: boolean;
  onPhotoUpdated?: (studentId: string, photoData: string) => void;
  initialTab?: "profile" | "fees" | "progress" | "results";
}

import { isBoardClass } from "@/lib/constants";

const EXAM_ORDER = ["U1", "U2", "T1", "U3", "T2"] as const;

function pctColor(pct: number): { bar: string; badge: string } {
  if (pct >= 80) {
    return {
      bar: "bg-emerald-500",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (pct >= 60) {
    return {
      bar: "bg-blue-500",
      badge: "bg-blue-50 text-blue-700 border-blue-200",
    };
  }
  if (pct >= 40) {
    return {
      bar: "bg-amber-500",
      badge: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
  };
}

function gradeFromPct(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 33) return "D";
  return "E";
}

export function AdminStudent360Drawer(props: DrawerProps) {
  if (!props.studentId) return null;
  return (
    <StudentDetails
      key={props.studentId}
      {...props}
      studentId={props.studentId}
    />
  );
}

function StudentDetails({
  studentId,
  onClose,
  readOnly = false,
  canEditPhoto = false,
  onPhotoUpdated,
  initialTab = "profile",
}: DrawerProps & { studentId: string }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Student360Data | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [tab, setTab] = useState<"profile" | "fees" | "progress" | "results">(
    initialTab
  );

  async function handleUpdatePhoto(file: File) {
    if (!data) return;
    setPhotoBusy(true);
    setPhotoFeedback(null);
    try {
      const dataUrl = await compressStudentPhotoFile(file);
      const res = await fetch(`/api/admin/students/${data.student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_photo", photoData: dataUrl }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPhotoFeedback({
          type: "err",
          text: json.error || "Unable to update student photo.",
        });
        return;
      }
      const nextPhoto: string = json.student?.photoData || dataUrl;
      setData((prev) =>
        prev
          ? { ...prev, student: { ...prev.student, photoData: nextPhoto } }
          : prev
      );
      onPhotoUpdated?.(data.student.id, nextPhoto);
      setPhotoFeedback({
        type: "ok",
        text: "Student photo updated.",
      });
    } catch (err) {
      setPhotoFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Unable to process selected photo.",
      });
    } finally {
      setPhotoBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch(`/api/admin/students/${studentId}/summary`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(timer);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [studentId]);

  const progressMetrics = useMemo(() => {
    const activeExamOrder = isBoardClass(data?.student?.currentClass)
      ? EXAM_ORDER.filter((s) => s !== "T2")
      : EXAM_ORDER;
    if (!data || !data.exams.length) {
      return {
        avgPct: null as number | null,
        examSlots: activeExamOrder.map((slot) => ({
          slot,
          exam: null as Student360Exam | null,
        })),
        subjectBars: [] as {
          subject: string;
          obtained: number;
          max: number;
          pct: number;
          grade: string;
        }[],
      };
    }

    const scored = data.exams.filter((e) => e.maxTotal > 0);
    const totalObt = scored.reduce((acc, e) => acc + e.obtained, 0);
    const totalMax = scored.reduce((acc, e) => acc + e.maxTotal, 0);
    const avgPct = totalMax > 0 ? Math.round((totalObt / totalMax) * 100) : null;

    const byName = new Map<string, Student360Exam>();
    for (const ex of data.exams) {
      byName.set(ex.examName.toUpperCase(), ex);
    }
    const examSlots = activeExamOrder.map((slot) => ({
      slot,
      exam: byName.get(slot) ?? null,
    }));

    const subMap = new Map<string, { obtained: number; max: number }>();
    for (const ex of scored) {
      const fallbackMax = ex.maxMarksPerSubject || 20;
      for (const s of ex.subjects) {
        const val =
          typeof s.numericMark === "number"
            ? s.numericMark
            : s.marks && s.marks !== "—" && !Number.isNaN(Number(s.marks))
              ? Number(s.marks)
              : null;
        if (val === null) continue;
        const max = s.maxMarks || fallbackMax;
        const prev = subMap.get(s.subject) || { obtained: 0, max: 0 };
        prev.obtained += val;
        prev.max += max;
        subMap.set(s.subject, prev);
      }
    }

    const subjectBars = Array.from(subMap.entries())
      .map(([subject, { obtained, max }]) => {
        const pct = max > 0 ? Math.round((obtained / max) * 100) : 0;
        return {
          subject,
          obtained,
          max,
          pct,
          grade: gradeFromPct(pct),
        };
      })
      .sort((a, b) => b.pct - a.pct);

    return { avgPct, examSlots, subjectBars };
  }, [data]);

  const activeTab =
    !data?.canViewResults && (tab === "progress" || tab === "results")
      ? "profile"
      : tab;

  const totalPendingDues = data
    ? data.feeSummary.totalDue + (data.admission?.admissionDue || 0)
    : 0;
  const hasFeePlan = Boolean(
    data &&
      (data.feeSummary.totalBilled > 0 ||
        data.feeSummary.totalPaid > 0 ||
        data.feeSummary.payments.length > 0 ||
        (data.admission?.admissionDue || 0) > 0)
  );
  const feesCleared = hasFeePlan && totalPendingDues === 0;
  const feePaidPct =
    data && data.feeSummary.totalBilled > 0
      ? Math.min(
          100,
          Math.round((data.feeSummary.totalPaid / data.feeSummary.totalBilled) * 100)
        )
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {!loading && !data ? (
          <div className="p-6 text-center text-sm" role="alert">
            <p className="font-bold text-slate-700">Student record unavailable.</p>
            <button
              type="button"
              className="mt-3 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-amber-300"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        ) : !data ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#0F2942]" />
            <span>Loading Student 360° Record...</span>
          </div>
        ) : (
          <div>
            {/* Executive Navy Hero Header */}
            <div className="bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  {canEditPhoto ? (
                    <label
                      title={`Upload or change photo for ${data.student.studentName}`}
                      aria-label={`Upload photo for ${data.student.studentName}`}
                      className="group relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-amber-400/70 bg-white/10 text-amber-300 transition hover:border-amber-300 sm:h-16 sm:w-16"
                    >
                      <input
                        type="file"
                        accept="image/*"
                        disabled={photoBusy}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) {
                            void handleUpdatePhoto(file);
                          }
                        }}
                      />
                      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[14px]">
                        {photoBusy ? (
                          <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
                        ) : data.student.photoData ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={data.student.photoData}
                            alt={data.student.studentName}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="font-heading text-base font-extrabold text-amber-300">
                            {data.student.studentName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span className="pointer-events-none absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-sm ring-2 ring-[#0F2942] transition group-hover:scale-105">
                        <Camera className="h-3 w-3" />
                      </span>
                    </label>
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-white/10 text-amber-300 sm:h-16 sm:w-16">
                      {data.student.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={data.student.photoData}
                          alt={data.student.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-heading text-base font-extrabold text-amber-300">
                          {data.student.studentName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                        {data.student.referenceId}
                      </span>
                      <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-100">
                        Class {data.student.currentClass}
                        {data.student.rollNumber ? ` • Roll ${data.student.rollNumber}` : ""}
                      </span>
                    </div>
                    <h3 className="font-heading mt-1 text-base leading-snug font-extrabold text-white sm:text-lg">
                      {data.student.studentName}
                    </h3>
                    <p className="text-[11px] font-medium text-slate-200">
                      S/D of {data.student.fatherName} •{" "}
                      {data.student.transportMode === "School Transport" ||
                      data.student.transportMode === "School Bus"
                        ? `Van${data.student.vehicleRoute ? ` (${data.student.vehicleRoute})` : ""}`
                        : "Local"}
                    </p>
                    <p className="text-[10.5px] font-medium text-slate-300">
                      Session {data.student.academicYear} • {data.student.status}
                    </p>
                    {photoFeedback && (
                      <p
                        className={`mt-1 text-[11px] font-bold ${
                          photoFeedback.type === "ok"
                            ? "text-emerald-300"
                            : "text-rose-300"
                        }`}
                      >
                        {photoFeedback.text}
                      </p>
                    )}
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

              {/* At-a-Glance Status Pills: Fee Clearance + Academic Average */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3">
                <button
                  type="button"
                  onClick={() => setTab("fees")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    !hasFeePlan
                      ? "bg-white/15 text-slate-200 hover:bg-white/25"
                      : feesCleared
                        ? "bg-emerald-400/20 text-emerald-200 hover:bg-emerald-400/30"
                        : "bg-rose-500/25 text-rose-200 hover:bg-rose-500/35"
                  }`}
                >
                  {!hasFeePlan ? (
                    <Wallet className="h-3.5 w-3.5 text-amber-300" />
                  ) : feesCleared ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-rose-300" />
                  )}
                  <span>
                    {!hasFeePlan
                      ? "Fee Plan Not Set"
                      : feesCleared
                        ? "Fees Cleared (₹0 Due)"
                        : `Pending Dues: ₹${totalPendingDues.toLocaleString("en-IN")}`}
                  </span>
                </button>

                {data.canViewResults && (
                  <button
                    type="button"
                    onClick={() => setTab("progress")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 transition-colors hover:bg-amber-400/30"
                  >
                    <TrendingUp className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      {progressMetrics.avgPct !== null
                        ? `Academic Progress: ${progressMetrics.avgPct}% (${gradeFromPct(progressMetrics.avgPct)})`
                        : "Academic Progress: Awaiting Exam"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              {/* Clean 4-Tab Bar (or 2-Tab Bar if results restricted) */}
              <div
                className={`grid gap-1 rounded-xl bg-slate-100 p-1 text-[11.5px] font-extrabold sm:text-xs ${
                  data.canViewResults ? "grid-cols-4" : "grid-cols-2"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTab("profile")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-2 transition-colors ${
                    activeTab === "profile"
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  <User className="hidden h-3.5 w-3.5 sm:inline" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("fees")}
                  className={`flex items-center justify-center gap-1 rounded-lg py-2 transition-colors ${
                    activeTab === "fees"
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  <Wallet className="hidden h-3.5 w-3.5 sm:inline" />
                  <span>Fees</span>
                </button>
                {data.canViewResults && (
                  <>
                    <button
                      type="button"
                      onClick={() => setTab("progress")}
                      className={`flex items-center justify-center gap-1 rounded-lg py-2 transition-colors ${
                        activeTab === "progress"
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-600 hover:text-[#0F2942]"
                      }`}
                    >
                      <BarChart3 className="hidden h-3.5 w-3.5 sm:inline" />
                      <span>Progress</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("results")}
                      className={`flex items-center justify-center gap-1 rounded-lg py-2 transition-colors ${
                        activeTab === "results"
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-600 hover:text-[#0F2942]"
                      }`}
                    >
                      <Award className="hidden h-3.5 w-3.5 sm:inline" />
                      <span>Marks ({data.exams.length})</span>
                    </button>
                  </>
                )}
              </div>

              {/* TAB 1: PROFILE */}
              {activeTab === "profile" && (
                <div className="space-y-2.5 text-xs">
                  {data.admission && (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                        data.admission.admissionDue > 0 ||
                        data.student.status !== "Active"
                          ? "border-amber-200 bg-amber-50/70"
                          : "border-emerald-200 bg-emerald-50/70"
                      }`}
                    >
                      <div>
                        <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          Enrollment &amp; Clearance
                        </p>
                        <p className="mt-0.5 text-sm font-extrabold text-[#0F2942]">
                          {data.admission.status}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          !hasFeePlan
                            ? "bg-slate-200 text-slate-700"
                            : feesCleared
                              ? "bg-emerald-200/80 text-emerald-950"
                              : "bg-rose-200/80 text-rose-950"
                        }`}
                      >
                        {!hasFeePlan
                          ? "Fee Plan Not Set"
                          : feesCleared
                            ? "No Pending Dues ✓"
                            : `Due: ₹${totalPendingDues.toLocaleString("en-IN")}`}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Father&apos;s Name
                      </p>
                      <p className="mt-0.5 font-bold text-[#0F2942]">
                        {data.student.fatherName}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Mother&apos;s Name
                      </p>
                      <p className="mt-0.5 font-bold text-[#0F2942]">
                        {data.student.motherName}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Date of Birth
                      </p>
                      <p className="mt-0.5 font-bold text-[#0F2942]">
                        {formatDateDMY(data.student.dateOfBirth)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Parent Mobile
                      </p>
                      <a
                        href={`tel:${data.student.mobileNumber}`}
                        className="mt-0.5 inline-flex items-center gap-1 font-extrabold text-emerald-700 hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {data.student.mobileNumber}
                      </a>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Transport
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-[#0F2942]">
                        <Bus className="h-3.5 w-3.5 text-amber-600" />
                        {data.student.transportMode === "School Transport"
                          ? `School Van • ${data.student.vehicleRoute}`
                          : "Local (Self)"}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Address
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-700">
                        {data.student.address || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FEES & CLEARANCE */}
              {activeTab === "fees" && (
                <div className="space-y-3.5 text-xs">
                  <div
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                      !hasFeePlan
                        ? "border-slate-200 bg-slate-50"
                        : feesCleared
                          ? "border-emerald-200 bg-emerald-50/75"
                          : "border-rose-200 bg-rose-50/75"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {!hasFeePlan ? (
                        <Wallet className="h-5 w-5 shrink-0 text-slate-500" />
                      ) : feesCleared ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                      )}
                      <div>
                        <p className="font-extrabold text-[#0F2942]">
                          {!hasFeePlan
                            ? "Fee Plan Not Set Yet"
                            : feesCleared
                              ? "All Fee Dues Cleared"
                              : "Fee Dues Pending"}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {!hasFeePlan
                            ? "No monthly fee plan or bills have been configured for this student yet."
                            : feesCleared
                              ? "Eligible for certificates & official clearance."
                              : `Outstanding balance: ₹${totalPendingDues.toLocaleString("en-IN")}`}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">
                        Billed
                      </p>
                      <p className="font-heading mt-1 text-sm font-extrabold text-[#0F2942]">
                        ₹{data.feeSummary.totalBilled.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-[10px] font-bold text-emerald-700 uppercase">
                        Paid
                      </p>
                      <p className="font-heading mt-1 text-sm font-extrabold text-emerald-800">
                        ₹{data.feeSummary.totalPaid.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                      <p className="text-[10px] font-bold text-rose-700 uppercase">
                        Due
                      </p>
                      <p className="font-heading mt-1 text-sm font-extrabold text-rose-800">
                        ₹{data.feeSummary.totalDue.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  {data.feeSummary.totalBilled > 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span className="text-slate-500 uppercase">
                          Fee Payment Progress
                        </span>
                        <span className="text-[#0F2942]">{feePaidPct}% Paid</span>
                      </div>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${feePaidPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {data.feeSummary.payments.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-[10.5px] font-extrabold text-slate-500 uppercase">
                        Recent Receipts ({data.feeSummary.payments.length})
                      </p>
                      {data.feeSummary.payments.slice(0, 6).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                        >
                          <div>
                            <p className="font-bold text-[#0F2942]">
                              {p.billingMonth} • {p.receiptNo}
                            </p>
                            <p className="text-[10.5px] text-slate-500">
                              {p.paymentMode} • {formatDateDMY(p.paymentDate)}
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

              {/* TAB 3: ACADEMIC & DISCIPLINE PROGRESS (Instant!) */}
              {data.canViewResults && activeTab === "progress" && (
                <div className="space-y-4 text-xs">
                  {data.attendanceSummary && (
                    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[10.5px] font-extrabold tracking-wider text-emerald-900 uppercase">
                            Session Attendance ({data.student.academicYear})
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                            {data.attendanceSummary.workingDays > 0
                              ? `${data.attendanceSummary.present} Present • ${data.attendanceSummary.absent} Absent • ${data.attendanceSummary.leave} Leave (${data.attendanceSummary.workingDays} days)`
                              : "No daily roll-call entries recorded yet this session."}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-xl bg-white px-2.5 py-1 font-heading text-sm font-black text-emerald-800 shadow-2xs">
                          {data.attendanceSummary.pct !== null
                            ? `${data.attendanceSummary.pct}%`
                            : "—"}
                        </span>
                      </div>
                      {data.attendanceSummary.pct !== null && (
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-200/70">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{
                              width: `${Math.min(100, data.attendanceSummary.pct)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                  <StudentDisciplineProgressCard
                    referenceId={data.student.referenceId}
                    compact
                  />
                  {progressMetrics.avgPct === null ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                      <BarChart3 className="mx-auto h-7 w-7 text-slate-400" />
                      <p className="mt-2 font-extrabold text-[#0F2942]">
                        No Exam Progress Yet
                      </p>
                      <p className="mt-1 text-slate-500">
                        Once U1–T2 Award Roll marks are entered for Class{" "}
                        {data.student.currentClass}, exam &amp; subject progress
                        bars will appear here automatically.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Overall Academic Progress Bar */}
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Overall Academic Progress
                            </p>
                            <p className="font-heading mt-0.5 text-xl font-extrabold text-[#0F2942]">
                              {progressMetrics.avgPct}%{" "}
                              <span className="text-xs font-bold text-slate-500">
                                (Grade {gradeFromPct(progressMetrics.avgPct)})
                              </span>
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${
                              pctColor(progressMetrics.avgPct).badge
                            }`}
                          >
                            {data.exams.length} Exam
                            {data.exams.length === 1 ? "" : "s"} Evaluated
                          </span>
                        </div>
                        <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              pctColor(progressMetrics.avgPct).bar
                            }`}
                            style={{
                              width: `${Math.min(100, progressMetrics.avgPct)}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* U1 -> T2 Vertical Exam Bar Graph */}
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <p className="text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                          Exam-Wise Progress (U1 → T2)
                        </p>
                        <div className="mt-4 grid grid-cols-5 items-end gap-2.5 pt-2">
                          {progressMetrics.examSlots.map(({ slot, exam }) => {
                            const pct = exam ? exam.pct : 0;
                            const hasVal = Boolean(exam && exam.maxTotal > 0);
                            return (
                              <div
                                key={slot}
                                className="flex flex-col items-center gap-1.5"
                              >
                                <span
                                  className={`text-[10.5px] font-extrabold ${
                                    hasVal ? "text-[#0F2942]" : "text-slate-300"
                                  }`}
                                >
                                  {hasVal ? `${pct}%` : "—"}
                                </span>
                                <div className="flex h-28 w-full max-w-[44px] items-end overflow-hidden rounded-xl bg-slate-100 p-1">
                                  <div
                                    className={`w-full rounded-lg transition-all duration-500 ${
                                      hasVal
                                        ? pctColor(pct).bar
                                        : "bg-slate-200/60"
                                    }`}
                                    style={{
                                      height: hasVal
                                        ? `${Math.max(12, Math.min(100, pct))}%`
                                        : "8%",
                                    }}
                                  />
                                </div>
                                <span className="text-[11px] font-extrabold text-slate-600">
                                  {slot}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Subject-Wise Horizontal Progress Bars */}
                      {progressMetrics.subjectBars.length > 0 && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                          <p className="text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                            Subject-Wise Progress Bars
                          </p>
                          <div className="space-y-2.5">
                            {progressMetrics.subjectBars.map((sb) => (
                              <div key={sb.subject}>
                                <div className="flex items-center justify-between text-[11.5px]">
                                  <span className="font-bold text-[#0F2942]">
                                    {sb.subject}
                                  </span>
                                  <span className="font-extrabold text-slate-700">
                                    {sb.obtained}/{sb.max}{" "}
                                    <span className="text-[#0F2942]">
                                      ({sb.pct}%)
                                    </span>
                                  </span>
                                </div>
                                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className={`h-full rounded-full ${pctColor(sb.pct).bar}`}
                                    style={{ width: `${Math.min(100, sb.pct)}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 4: EXAM MARKS */}
              {data.canViewResults && activeTab === "results" && (
                <div className="space-y-3 text-xs">
                  {data.exams.length === 0 ? (
                    <p className="rounded-2xl bg-slate-50 p-4 text-slate-500">
                      No exam marks entered for Class {data.student.currentClass}{" "}
                      yet.
                    </p>
                  ) : (
                    data.exams.map((ex) => (
                      <div
                        key={ex.id}
                        className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-[#0F2942]">
                            {ex.examName} ({ex.session})
                          </span>
                          <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                            {ex.obtained}/{ex.maxTotal} ({ex.pct}%)
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ex.subjects.map((sub) => (
                            <div
                              key={sub.subject}
                              className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="truncate text-slate-600">
                                {sub.subject}
                              </span>
                              <span className="font-extrabold text-[#0F2942]">
                                {sub.marks}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                <a
                  href={`tel:${data.student.mobileNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call Parent
                </a>
                <div className="flex items-center gap-2">
                  {!readOnly && (
                    <Link
                      href="/admin/finance?hub=fees"
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Fee Desk
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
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
