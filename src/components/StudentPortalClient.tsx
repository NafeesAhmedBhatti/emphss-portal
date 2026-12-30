"use client";
import SchoolTimetable from "@/components/SchoolTimetable";
import { enabled } from "@/lib/timetable";

import { useEffect, useState, useEffectEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  clearDeviceStudent,
  isIosInAppBrowser,
  resolveStudentToken,
  savedStudentToken,
  saveDeviceStudent,
} from "@/lib/student-device";
import { cachedFetchJson, invalidateClientFetchCache } from "@/lib/client-fetch";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileCheck2,
  GraduationCap,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
  Wallet,
} from "lucide-react";
import { IdCardPreview } from "@/components/IdCardPreview";
import { StudentReportCard } from "@/components/StudentReportCard";
import { StudentDigitalFeeCard } from "@/components/StudentDigitalFeeCard";
import StudentProgressGraph from "@/components/StudentProgressGraph";
import { StudentWeeklyTestProgress } from "@/components/StudentWeeklyTestProgress";
import StudentHomeworkPanel from "@/components/StudentHomeworkPanel";
import StudentCertificatesSection from "@/components/StudentCertificatesSection";
import { StudentAttendancePanel } from "@/components/StudentAttendancePanel";
import { StudentLiveVotingBanner } from "@/components/HallOfFameVotingArena";
import { StudentStreamUpgradeCard } from "@/components/StudentStreamUpgradeCard";
import { StudentImportantDatesCard } from "@/components/StudentImportantDatesCard";

const DailyLearningCorner = dynamic(
  () =>
    import("@/components/DailyLearningCorner").then(
      (m) => m.DailyLearningCorner
    ),
  {
    loading: () => (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading Daily Quiz &amp; Live Leaderboard...
      </div>
    ),
  }
);
import { DobPicker } from "@/components/DobPicker";
import { CustomSelect } from "@/components/CustomSelect";
import { compressStudentPhotoFile } from "@/lib/compress-photo";
import {
  BASE_CLASS_ORDER,
  CLASS_SECTIONS,
  HIGHER_SECONDARY_STREAMS,
  formatDobDisplay,
  formatFullClassName,
  getSubjectsForClass,
  parseClassSelection,
} from "@/lib/constants";

interface StudentProfile {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  mobileNumber: string;
  currentClass: string;
  academicYear: string;
  subjects?: string;
  address: string;
  transportMode: string;
  vehicleRoute: string | null;
  photoData: string | null;
  status: string;
}

interface CorrectionReqItem {
  id: string;
  fieldToCorrect: string;
  requestedValue: string;
  reason: string;
  status: string;
  createdAt: string;
}

interface DeletedNoticeInfo {
  id: string;
  referenceId: string;
  studentName: string;
  currentClass: string;
  rollNumber: number;
  reason: string;
  deletedBy: string;
  deletedAt: string;
}

const CORRECTION_FIELDS = [
  { value: "studentName", label: "Student Name" },
  { value: "rollNumber", label: "Class Roll Number" },
  { value: "fatherName", label: "Father's Name" },
  { value: "motherName", label: "Mother's Name" },
  { value: "dateOfBirth", label: "Date of Birth (DD-MM-YYYY)" },
  { value: "mobileNumber", label: "Mobile Number" },
  { value: "address", label: "Village / Address" },
  { value: "subjects", label: "Subjects (Update My Subjects)" },
  { value: "photoData", label: "Student Photo (Upload New Photo)" },
  { value: "Other", label: "Other Detail" },
];

export function StudentPortalClient({
  fixedMode,
  feeCardOpen = false,
  correctionsOpen = true,
  certificatesOpen = true,
  streamUpgradeOpen = false,
  attendanceOpen = true,
  calendarParentDatesOpen = false,
}: {
  fixedMode?: "idcard" | "result" | "fees";
  feeCardOpen?: boolean;
  correctionsOpen?: boolean;
  certificatesOpen?: boolean;
  streamUpgradeOpen?: boolean;
  attendanceOpen?: boolean;
  calendarParentDatesOpen?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeStudentTab, setActiveStudentTab] = useState<
    "idcard" | "attendance" | "homework" | "result" | "quiz" | "fees" | "certificates" | "timetable"
  >(() => {
    if (fixedMode) return fixedMode;
    const t = searchParams.get("tab");
    if (t === "attendance") return "attendance";
    if (t === "homework") return "homework";
    if (t === "result") return "result";
    if (t === "quiz") return "quiz";
    if (t === "timetable") return "timetable";
    if (t === "fees") return "fees";
    if (t === "certificates") return "certificates";
    return "idcard";
  });
  const [resultSubTab, setResultSubTab] = useState<
    "marks" | "weekly" | "progress"
  >("marks");

  function handleSelectStudentTab(
    next: "idcard" | "attendance" | "homework" | "result" | "quiz" | "fees" | "certificates" | "timetable"
  ) {
    setActiveStudentTab(next);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", next);
        window.history.replaceState(null, "", url);
      } catch {
        // ignore URL errors
      }
    }
  }
  const [initializing, setInitializing] = useState(true);
  const [lookupMode, setLookupMode] = useState<"class_roll" | "reference_id">(
    "class_roll"
  );
  const [referenceId, setReferenceId] = useState("");
  const [currentClass, setCurrentClass] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [motherName, setMotherName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [connectionLost, setConnectionLost] = useState(false);
  const [iosInAppTip, setIosInAppTip] = useState(false);
  const [sessionSettings, setSessionSettings] = useState<{
    currentSession: string;
    feeCardOpen: boolean;
    calendarParentDatesOpen?: boolean;
  } | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIosInAppTip(isIosInAppBrowser()));
    return () => cancelAnimationFrame(frame);
  }, []);

  function persistStudentLocally(profile: StudentProfile, token?: string | null) {
    saveDeviceStudent(profile, token);
    if (profile.status === "Active" && profile.referenceId) {
      try {
        window.localStorage.setItem(
          `emphss_id_approved_dismissed_${profile.referenceId.toUpperCase()}`,
          "1"
        );
      } catch {
        // ignore storage errors
      }
    }
    window.dispatchEvent(new Event("emphss-student-auth"));
  }

  // Correction Request state
  const [showCorrection, setShowCorrection] = useState(false);
  const [fieldToCorrect, setFieldToCorrect] = useState("studentName");
  const [requestedValue, setRequestedValue] = useState("");
  const [reason, setReason] = useState("");
  const [submittingCorr, setSubmittingCorr] = useState(false);
  const [corrMsg, setCorrMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [, setCorrections] = useState<CorrectionReqItem[]>([]);
  const [deletedNotice, setDeletedNotice] = useState<DeletedNoticeInfo | null>(
    null
  );
  const [graduatedNotice, setGraduatedNotice] = useState<{
    studentName: string;
    batch: string;
    stream: string;
    originalId: string;
  } | null>(null);

  const [checkingApproval, setCheckingApproval] = useState(false);

  function getStudentAuthHeaders(): Record<string, string> {
    if (typeof window === "undefined") return {};
    const tok = savedStudentToken();
    return tok ? { "x-emphss-student-token": tok } : {};
  }

  async function refreshStudentStatus(silent = false) {
    if (!silent) setCheckingApproval(true);
    try {
      const tok = await resolveStudentToken();
      const headers: Record<string, string> = tok
        ? { "x-emphss-student-token": tok }
        : {};
      const res = await fetch("/api/students/me", {
        cache: "no-store",
        credentials: "include",
        headers,
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.student && !data.deletedNotice && !data.graduatedNotice) {
        // NEVER kick out an already signed-in student during a silent iOS background wake-up!
        // Only clear when there is no active in-memory student AND no token recovered.
        if (!silent && !tok) {
          clearDeviceStudent();
          setStudent(null);
        }
        return;
      }
      if (data.settings) setSessionSettings(data.settings);
      if (data.student) {
        persistStudentLocally(data.student, data.studentToken);
        setStudent(data.student);
        setDeletedNotice(null);
        setGraduatedNotice(null);
        if (Array.isArray(data.corrections)) {
          setCorrections(data.corrections);
        }
      } else if (data.graduatedNotice) {
        setStudent(null);
        setGraduatedNotice(data.graduatedNotice);
        clearDeviceStudent();
      } else if (data.deletedNotice) {
        setStudent(null);
        setDeletedNotice(data.deletedNotice);
        clearDeviceStudent();
      }
    } catch {
      // ignore transient network errors during background poll
    } finally {
      if (!silent) setCheckingApproval(false);
    }
  }

  useEffect(() => {
    const timer=window.setTimeout(()=>{
    if (fixedMode) {
      setActiveStudentTab(fixedMode);
      return;
    }
    const tabParam = searchParams.get("tab");
    if (tabParam === "attendance") {
      setActiveStudentTab("attendance");
    } else if (tabParam === "homework") {
      setActiveStudentTab("homework");
    } else if (tabParam === "result") {
      setActiveStudentTab("result");
    } else if (tabParam === "quiz") {
      setActiveStudentTab("quiz");
    } else if (tabParam === "timetable") {
      setActiveStudentTab("timetable");
    } else if (tabParam === "fees") {
      setActiveStudentTab("fees");
    } else if (tabParam === "certificates") {
      setActiveStudentTab("certificates");
    } else if (tabParam === "idcard" || tabParam === "stream") {
      setActiveStudentTab("idcard");
    }
    },0);
    return ()=>window.clearTimeout(timer);
  }, [searchParams, fixedMode]);

  // Instant notification "View" tab switch even when student is ALREADY on /student!
  useEffect(() => {
    if (fixedMode || typeof window === "undefined") return;
    function handleDirectTabSwitch(e: Event) {
      const tab = (e as CustomEvent)?.detail?.tab;
      if (
        tab === "attendance" ||
        tab === "homework" ||
        tab === "result" ||
        tab === "quiz" ||
        tab === "fees" ||
        tab === "certificates" ||
        tab === "idcard"
      ) {
        setActiveStudentTab(tab);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (tab === "stream") {
        setActiveStudentTab("idcard");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
    window.addEventListener("emphss-student-tab-change", handleDirectTabSwitch);
    return () => {
      window.removeEventListener(
        "emphss-student-tab-change",
        handleDirectTabSwitch
      );
    };
  }, [fixedMode]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const tok = await resolveStudentToken();
        const headers: Record<string, string> = tok
          ? { "x-emphss-student-token": tok }
          : {};
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let data = await cachedFetchJson<any>("/api/students/me", {
          ttlMs: 0,
          force: true,
          headers,
        });
        // If we had a saved token but got an empty response (e.g. iOS wake-up race), retry once directly
        if (active && tok && data && !data.student && !data.graduatedNotice && !data.deletedNotice) {
          const retryRes = await fetch("/api/students/me", {
            cache: "no-store",
            credentials: "include",
            headers,
          }).catch(() => null);
          if (retryRes?.ok) {
            data = await retryRes.json().catch(() => data);
          }
        }
        if (!active) return;
        if (!data) {
          setConnectionLost(true);
          return;
        }
        if (data.settings) setSessionSettings(data.settings);
        if (!data.student && !data.graduatedNotice && !data.deletedNotice) {
          clearDeviceStudent();
        }
        if (data.student) {
          persistStudentLocally(data.student, data.studentToken);
          setStudent(data.student);
          setDeletedNotice(null);
          setGraduatedNotice(null);
          if (Array.isArray(data.corrections)) {
            setCorrections(data.corrections);
          }
        } else if (data.graduatedNotice) {
          setStudent(null);
          setGraduatedNotice(data.graduatedNotice);
          clearDeviceStudent();
        } else if (data.deletedNotice) {
          setStudent(null);
          setDeletedNotice(data.deletedNotice);
          clearDeviceStudent();
        }
      } catch {
        if (active) setConnectionLost(true);
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const refreshOnReturn=useEffectEvent(()=>void refreshStudentStatus(true));
  // Auto-check approval status every 60 seconds while a student's ID card is
  // Pending. Hidden tabs stay paused; returning to the tab checks immediately.
  useEffect(() => {
    if (!student) return;
    const timer = window.setInterval(() => {
      if (student.status === "Pending" && document.visibilityState === "visible") {
        refreshOnReturn();
      }
    }, 60_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshOnReturn();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [student]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/students/lookup", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lookupMode,
          referenceId,
          currentClass,
          rollNumber,
          dateOfBirth,
          motherName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.graduatedNotice) {
          setGraduatedNotice(data.graduatedNotice);
        }
        if (data.deletedNotice) {
          setDeletedNotice(data.deletedNotice);
        }
        setError(data.error || "Unable to find your student profile.");
        setLoading(false);
        return;
      }

      invalidateClientFetchCache();
      setSessionSettings(data.settings || null);
      setDeletedNotice(null);
      persistStudentLocally(data.student, data.studentToken);
      setStudent(data.student);
      router.refresh();
      const cRes = await fetch("/api/students/correction", {
        headers: getStudentAuthHeaders(),
      });
      if (cRes.ok) {
        const cData = await cRes.json();
        setCorrections(cData.requests || []);
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogoutStudent() {
    const response = await fetch("/api/students/lookup", {
      method: "DELETE",
      credentials: "include",
    }).catch(() => null);
    if (!response?.ok) { window.alert("Could not sign out. Please reconnect and retry."); return; }
    clearDeviceStudent();
    setStudent(null);
    setCorrections([]);
    setReferenceId("");
    setDateOfBirth("");
    setMotherName("");
    router.refresh();
  }

  async function handleCorrectionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingCorr(true);
    setCorrMsg(null);
    try {
      const res = await fetch("/api/students/correction", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getStudentAuthHeaders(),
        },
        body: JSON.stringify({ fieldToCorrect, requestedValue, reason }),
      });
      const data = await res.json();
      if (res.ok) {
        setCorrections((prev) => [data.request, ...prev]);
        setRequestedValue("");
        setReason("");
        setShowCorrection(false);
        setCorrMsg({ text: "Correction request submitted to School Admin.", ok: true });
      } else {
        setCorrMsg({ text: data.error || "Unable to submit request.", ok: false });
      }
    } catch {
      setCorrMsg({
        text: "Network error. Please check your connection and try again.",
        ok: false,
      });
    } finally {
      setSubmittingCorr(false);
    }
  }

  useEffect(() => {
    const reset = () => { setStudent(null); setCorrections([]); };
    const sync = (e: StorageEvent) => {
      if (e.key === "emphss_student_token" && !e.newValue && !savedStudentToken()) reset();
      if (e.key === "emphss_student_profile" && e.newValue && student && JSON.parse(e.newValue).referenceId !== student.referenceId) location.reload();
    };
    window.addEventListener("emphss-student-signed-out", reset);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("emphss-student-signed-out", reset);
      window.removeEventListener("storage", sync);
    };
  }, [student]);
  if (connectionLost) return <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center">
    <p>Unable to check your saved login. Please check your connection.</p>
    <button className="mt-3 rounded-xl bg-[#0F2942] px-5 py-2 text-white" onClick={() => location.reload()}>Retry</button>
  </div>;
  if (initializing) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
        Loading Student Portal...
      </div>
    );
  }

  if (!student && graduatedNotice) {
    return (
      <div className="mx-auto max-w-xl py-4">
        <div className="overflow-hidden rounded-3xl border-2 border-amber-400 bg-white shadow-lg">
          <div className="bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-6 text-center text-white">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-md">
              <GraduationCap className="h-7 w-7" />
            </div>
            <span className="mt-3 inline-block rounded-full bg-amber-400/20 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase">
              Batch {graduatedNotice.batch} Graduate
            </span>
            <h2 className="font-heading mt-1.5 text-xl font-extrabold text-white">
              Congratulations, {graduatedNotice.studentName}!
            </h2>
            <p className="mt-1 text-xs text-slate-200">
              {graduatedNotice.stream} • Alumni Record ID: {graduatedNotice.originalId}
            </p>
          </div>
          <div className="space-y-4 p-5 text-center sm:p-6">
            <p className="text-sm leading-relaxed text-slate-700">
              Your active EMPHSS Student Portal ID has been permanently closed &amp;
              archived after completing Class 12th. Your official school records
              remain safely preserved with EMPHSS Bawli.
            </p>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
              For <strong>TC, Character Certificate, Provisional Certificate, or
              Marks Verification</strong>, please contact the{" "}
              <strong>EMPHSS Bawli Record Office</strong>.
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link
                href="/hall-of-fame"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                <Award className="h-4 w-4" />
                <span>View Board Hall of Fame</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setGraduatedNotice(null);
                  handleLogoutStudent();
                }}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-4 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Check Another Student ID
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!student && deletedNotice) {
    return (
      <div className="mx-auto max-w-lg">
        <div className="overflow-hidden rounded-3xl border-2 border-rose-300 bg-white shadow-xl">
          <div className="bg-gradient-to-r from-rose-700 via-rose-600 to-rose-800 px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-amber-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
                  ID Removed • Action Required
                </span>
                <h1 className="font-heading mt-0.5 text-lg font-extrabold sm:text-xl">
                  Your Student ID ({deletedNotice.referenceId}) Was Deleted
                </h1>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-bold text-[#0F2942]">
                Student: {deletedNotice.studentName} (Class{" "}
                {deletedNotice.currentClass} • Roll No.{" "}
                {deletedNotice.rollNumber})
              </p>
              <p className="mt-0.5 text-slate-500">
                Removed by: <strong>{deletedNotice.deletedBy}</strong>
              </p>
            </div>

            <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/80 p-4">
              <p className="text-[11px] font-extrabold tracking-wider text-rose-800 uppercase">
                Reason Why Your ID Was Deleted:
              </p>
              <p className="font-heading mt-1 text-sm leading-relaxed font-extrabold text-rose-950 sm:text-base">
                &ldquo;{deletedNotice.reason}&rdquo;
              </p>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              Please fill the <strong>Student Registration Form</strong> again
              carefully and make sure you fix the issue mentioned above so your
              Class Form Teacher can approve your official ID Card.
            </p>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <Link
                href="/register"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.localStorage.removeItem("emphss_student_token");
                  }
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-extrabold text-white shadow-md transition-all hover:bg-[#163B5E]"
              >
                <span>Fill Student Form Again</span>
                <ArrowRight className="h-4 w-4 text-amber-400" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDeletedNotice(null);
                  handleLogoutStudent();
                }}
                className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Check Another ID
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (student) {
    const visible = enabled(sessionSettings?.currentSession || "");
    const STUDENT_TABS = [
      {
        id: "idcard" as const,
        label: "ID Card",
        hint: "Official digital card",
        icon: CreditCard,
      },
      ...(attendanceOpen && visible
        ? [
            {
              id: "attendance" as const,
              label: "Attendance",
              hint: "Daily calendar & %",
              icon: CalendarCheck2,
            },
          ]
        : []),
      {
        id: "homework" as const,
        label: "Homework",
        hint: "Daily class work",
        icon: BookOpen,
      },
      {
        id: "result" as const,
        label: "Results",
        hint: "Marks & progress",
        icon: Award,
      },
      {
        id: "quiz" as const,
        label: "Daily Quiz",
        hint: "Quiz & leaderboard",
        icon: Trophy,
      },
      {
        id: "fees" as const,
        label: "Fees",
        hint: "Fee card & receipts",
        icon: Wallet,
      },
      {
        id: "certificates" as const,
        label: "Certificates",
        hint: "Bonafide, TC & more",
        icon: FileCheck2,
      },
      ...(visible ? [{id:"timetable" as const, label:"Timetable",hint:"Class schedule",icon:Clock}] : []),
    ];

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Class 10th -> 11th Stream & Subject Self-Update Card (Only when Admin opens switch) */}
        {streamUpgradeOpen &&
          student.status === "Active" &&
          ["10th","10th (Section A)","10th (Section B)"].includes(student.currentClass) && (
            <StudentStreamUpgradeCard
              studentName={student.studentName}
              studentAuthHeaders={getStudentAuthHeaders()}
            />
          )}

        {/* Compact Royal Navy Student Profile Banner */}
        <div className="no-print overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1E30] via-[#0F2942] to-[#173B5E] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-amber-400/80 bg-white/10 shadow-xs">
                {student.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={student.photoData}
                    alt={student.studentName}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <span className="font-heading text-sm font-extrabold text-amber-300">
                    {student.studentName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                    {student.referenceId}
                  </span>
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                    Class {student.currentClass}
                    {student.rollNumber ? ` • Roll ${student.rollNumber}` : ""}
                  </span>
                </div>
                <h1 className="font-heading mt-0.5 truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                  {student.studentName}
                </h1>
                <p className="text-[11px] font-medium text-slate-300">
                  Session {sessionSettings?.currentSession || student.academicYear}
                  {student.transportMode === "School Transport" && student.vehicleRoute
                    ? ` • Bus: ${student.vehicleRoute}`
                    : " • Local"}
                </p>
              </div>
            </div>

            <div
              className={`grid gap-2 sm:flex sm:shrink-0 ${
                correctionsOpen ? "grid-cols-2" : "grid-cols-1"
              }`}
            >
              {correctionsOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCorrection((prev) => !prev);
                    setCorrMsg(null);
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-400/25 active:scale-[0.98]"
                >
                  <Edit3 className="h-3.5 w-3.5 shrink-0" />
                  <span>Correction</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLogoutStudent}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 active:scale-[0.98]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Student of the Year Voting Banner (0px when closed) */}
        <StudentLiveVotingBanner />

        {/* Admin-Controlled Class-Specific Important School Dates & PTM Card (0px when Admin has switch OFF) */}
        <StudentImportantDatesCard
          enabled={
            sessionSettings?.calendarParentDatesOpen ?? calendarParentDatesOpen
          }
          studentAuthHeaders={getStudentAuthHeaders()}
        />

        {/* Sleek, Compact, Uniform Student Navigation Pills */}
        {!fixedMode && (
          <div
            role="tablist"
            aria-label="Student Corner Sections"
            className="no-print rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xs"
          >
            {/* Mobile: Uniform Sleek Horizontal Pills (Clean 3-Col Grid) */}
            <div className="grid grid-cols-3 gap-1.5 sm:hidden">
              {STUDENT_TABS.map((t) => {
                const Icon = t.icon;
                const active = activeStudentTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectStudentTab(t.id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-bold whitespace-nowrap transition-all active:scale-[0.97] ${
                      active
                        ? "bg-[#0F2942] text-white shadow-xs"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-amber-400" : "text-[#0F2942]/70"
                      }`}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tablet & Desktop: Sleek Balanced Pill Bar */}
            <div
              className={
                "hidden gap-1.5 sm:grid " +
                (STUDENT_TABS.length <= 6
                  ? "grid-cols-3 md:grid-cols-6"
                  : "grid-cols-4")
              }
            >
              {STUDENT_TABS.map((t) => {
                const Icon = t.icon;
                const active = activeStudentTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectStudentTab(t.id)}
                    className={`flex h-9.5 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold whitespace-nowrap transition-all active:scale-[0.98] ${
                      active
                        ? "bg-[#0F2942] text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-amber-400" : "text-slate-400"
                      }`}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {corrMsg && (
          <div
            className={`no-print flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
              corrMsg.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {corrMsg.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{corrMsg.text}</span>
          </div>
        )}

        {showCorrection && (
          <form
            onSubmit={handleCorrectionSubmit}
            className="no-print space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h2 className="font-heading text-base font-bold text-[#0F2942]">
              Request Profile Correction
            </h2>
            <p className="text-xs text-slate-500">
              Your request will be sent to the School Admin for review and
              approval.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Field to Correct *
                </label>
                <CustomSelect
                  ariaLabel="Field to Correct"
                  value={fieldToCorrect}
                  onChange={(val) => {
                    setFieldToCorrect(val);
                    if (val === "subjects" && student) {
                      const existingSubs = (student.subjects || "")
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const validList = getSubjectsForClass(student.currentClass);
                      const preselected = validList.filter((s) =>
                        existingSubs.some(
                          (e) => e.toLowerCase() === s.toLowerCase()
                        )
                      );
                      setRequestedValue(preselected.join(", "));
                    } else {
                      setRequestedValue("");
                    }
                  }}
                  options={CORRECTION_FIELDS}
                  size="sm"
                />
              </div>
              {fieldToCorrect === "photoData" ? (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Upload Your New Passport Photo *
                  </label>
                  <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-300 bg-white">
                      {requestedValue && requestedValue.startsWith("data:image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={requestedValue}
                          alt="New photo preview"
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-400">
                          Preview
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const dataUrl = await compressStudentPhotoFile(file);
                              setRequestedValue(dataUrl);
                              setCorrMsg(null);
                            } catch (err) {
                              setCorrMsg({
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : "Unable to process photo.",
                                ok: false,
                              });
                            }
                          }}
                        />
                        <span>
                          {requestedValue.startsWith("data:image/")
                            ? "Change Selected Photo"
                            : "Choose New Photo"}
                        </span>
                      </label>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Admin will review and approve your new photo for your ID Card.
                      </p>
                    </div>
                  </div>
                </div>
              ) : fieldToCorrect === "subjects" ? (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Tap to Select Your Exact Subjects *
                  </label>
                  <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    {getSubjectsForClass(student.currentClass).map((sub) => {
                      const selectedArr = requestedValue
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const isChecked = selectedArr.some(
                        (s) => s.toLowerCase() === sub.toLowerCase()
                      );
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            const next = isChecked
                              ? selectedArr.filter(
                                  (s) => s.toLowerCase() !== sub.toLowerCase()
                                )
                              : [...selectedArr, sub];
                            setRequestedValue(next.join(", "));
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                            isChecked
                              ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span>{isChecked ? "✓" : "+"}</span>
                          <span>{sub}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    Selected ({requestedValue ? requestedValue.split(",").filter((s) => s.trim()).length : 0}):{" "}
                    <strong className="text-[#0F2942]">
                      {requestedValue || "None selected yet"}
                    </strong>
                  </p>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Correct Detail *
                  </label>
                  <input
                    type="text"
                    required
                    value={requestedValue}
                    onChange={(e) => setRequestedValue(e.target.value)}
                    placeholder={
                      fieldToCorrect === "dateOfBirth"
                        ? "e.g. 14-05-2012"
                        : "Enter the exact correct value"
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-[#0F2942]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Reason / Note (Optional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief note for school office"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-[#0F2942]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1 sm:flex sm:justify-end">
              <button
                type="button"
                onClick={() => setShowCorrection(false)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCorr}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E]"
              >
                {submittingCorr && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Request
              </button>
            </div>
          </form>
        )}

        {student.status === "Pending" ? (
          <div className="rounded-3xl border border-amber-200 bg-white p-5 shadow-xs sm:p-7">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Clock className="h-6 w-6" />
              </div>
              <span className="mt-3 inline-flex items-center rounded-full bg-amber-100 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wide text-amber-900 uppercase">
                Pending Approval
              </span>
              <h2 className="font-heading mt-2 text-lg font-extrabold text-[#0F2942] sm:text-xl">
                Waiting for class teacher approval
              </h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                Your registration (<strong>{student.referenceId}</strong>) has
                been received. Once your Class {student.currentClass} teacher
                approves your registration, your ID card will be ready to
                download here.
              </p>
              <button
                type="button"
                disabled={checkingApproval}
                onClick={() => refreshStudentStatus(false)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-amber-400 ${
                    checkingApproval ? "animate-spin" : ""
                  }`}
                />
                {checkingApproval
                  ? "Checking Status..."
                  : "Check Approval Status (Auto-updates every 60s)"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeStudentTab === "timetable" && visible ? <SchoolTimetable key={student.referenceId+"-"+sessionSettings?.currentSession} student/> : activeStudentTab === "attendance" ? (
              <StudentAttendancePanel key={student.referenceId+"-"+sessionSettings?.currentSession} />
            ) : activeStudentTab === "homework" ? (
              <StudentHomeworkPanel />
            ) : activeStudentTab === "quiz" ? (
              <DailyLearningCorner embedded />
            ) : activeStudentTab === "result" ? (
              <div className="space-y-4">
                {/* Clean 3-Option Toggle: Marks Card | Weekly Tests | Progress Graph */}
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setResultSubTab("marks")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold whitespace-nowrap transition-all sm:gap-2 sm:px-3 sm:text-sm ${
                      resultSubTab === "marks"
                        ? "bg-[#0F2942] text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Award
                      className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                        resultSubTab === "marks" ? "text-amber-400" : "text-slate-400"
                      }`}
                    />
                    <span>Marks Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultSubTab("weekly")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold whitespace-nowrap transition-all sm:gap-2 sm:px-3 sm:text-sm ${
                      resultSubTab === "weekly"
                        ? "bg-[#0F2942] text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <BookOpen
                      className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                        resultSubTab === "weekly" ? "text-amber-300" : "text-slate-400"
                      }`}
                    />
                    <span>Weekly Tests</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultSubTab("progress")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold whitespace-nowrap transition-all sm:gap-2 sm:px-3 sm:text-sm ${
                      resultSubTab === "progress"
                        ? "bg-[#0F2942] text-white shadow-sm"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <BarChart3
                      className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                        resultSubTab === "progress" ? "text-emerald-400" : "text-slate-400"
                      }`}
                    />
                    <span>Progress</span>
                  </button>
                </div>

                {resultSubTab === "marks" ? (
                  <StudentReportCard studentView key={student.referenceId+"-"+sessionSettings?.currentSession} referenceId={student.referenceId} />
                ) : resultSubTab === "weekly" ? (
                  <StudentWeeklyTestProgress key={`wt-${student.referenceId}-${sessionSettings?.currentSession}`} />
                ) : (
                  <StudentProgressGraph studentView key={student.referenceId+"-"+sessionSettings?.currentSession}
                    referenceId={student.referenceId}
                    studentName={student.studentName}
                    studentClass={student.currentClass}
                    rollNumber={student.rollNumber}
                  />
                )}
              </div>
            ) : activeStudentTab === "fees" ? (
              (sessionSettings?.feeCardOpen ?? feeCardOpen) ? (
                <StudentDigitalFeeCard key={student.referenceId+"-"+sessionSettings?.currentSession} />
              ) : (
                <div className="rounded-3xl border border-amber-200 bg-white p-6 text-center shadow-xs sm:p-8">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <Wallet className="h-6 w-6" />
                  </div>
                  <span className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-0.5 text-[10.5px] font-extrabold text-amber-900 uppercase">
                    Currently Closed
                  </span>
                  <h2 className="font-heading mt-2 text-lg font-extrabold text-[#0F2942]">
                    Digital Fee Card is Currently Closed
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                    The school administration has not opened online Digital Fee
                    Cards yet. Once enabled, your monthly fee status and
                    receipts will appear right here automatically.
                  </p>
                </div>
              )
            ) : activeStudentTab === "certificates" ? (
              <StudentCertificatesSection showRequestForm={certificatesOpen} />
            ) : (
              <div className="space-y-5">
                <IdCardPreview
                  showReadyStatusPanel={true}
                  card={{
                    type: "student",
                    idNumber: student.referenceId,
                    name: student.studentName,
                    photoData: student.photoData,
                    primaryBadge: `Class: ${student.currentClass}${
                      student.rollNumber ? ` • Roll No: ${student.rollNumber}` : ""
                    }`,
                    sessionOrRole: `Session ${sessionSettings?.currentSession || student.academicYear}`,
                    fields: [
                      { label: "Father's Name", value: student.fatherName },
                      { label: "Mother's Name", value: student.motherName },
                      {
                        label: "Date of Birth",
                        value: `${formatDobDisplay(student.dateOfBirth)} (${student.gender})`,
                      },
                      { label: "Mobile Number", value: student.mobileNumber },
                      { label: "Address", value: student.address },
                      {
                        label: "Transport",
                        value:
                          student.transportMode === "School Transport"
                            ? `${student.vehicleRoute}`
                            : "Local",
                      },
                    ],
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-[#0F2942] to-[#173E63] px-6 py-6 text-center text-white">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-md">
            {activeStudentTab === "homework" ? (
              <BookOpen className="h-7 w-7" />
            ) : activeStudentTab === "result" ? (
              <Award className="h-7 w-7" />
            ) : activeStudentTab === "certificates" ? (
              <FileCheck2 className="h-7 w-7" />
            ) : (
              <CreditCard className="h-7 w-7" />
            )}
          </div>
          <h1 className="font-heading mt-3 text-xl font-bold">
            {activeStudentTab === "result"
              ? "Student Exam Result & Marks Card"
              : activeStudentTab === "certificates"
              ? "Official School Certificates"
              : "Student Profile & ID Card"}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            {activeStudentTab === "result"
              ? "Enter your Class & Roll No. (or Student ID) and verify your details to view & download your official EMPHSS Marks Card."
              : activeStudentTab === "certificates"
              ? "Verify your identity to apply for official school certificates for collection from the EMPHSS School Office."
              : "Verify your identity using Class & Roll No., Date of Birth, and Mother's Name to view your official EMPHSS ID Card."}
          </p>
        </div>

        <form onSubmit={handleLookup} className="space-y-3.5 p-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {iosInAppTip && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-snug font-semibold text-amber-950">
              <strong>iPhone Tip:</strong> Tap the Safari / Compass icon to open in{" "}
              <strong>Safari</strong> (not WhatsApp/Instagram) so your Student ID stays
              permanently signed in.
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            Protected by 3-Factor Student Privacy Verification
          </div>

          {/* Toggle: Login by Class & Roll No. OR by Student ID */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => {
                setLookupMode("class_roll");
                setError("");
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-all ${
                lookupMode === "class_roll"
                  ? "bg-[#0F2942] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-white hover:text-[#0F2942]"
              }`}
            >
              Class &amp; Roll No.
            </button>
            <button
              type="button"
              onClick={() => {
                setLookupMode("reference_id");
                setError("");
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-all ${
                lookupMode === "reference_id"
                  ? "bg-[#0F2942] text-white shadow-2xs"
                  : "text-slate-600 hover:bg-white hover:text-[#0F2942]"
              }`}
            >
              Student ID
            </button>
          </div>

          {lookupMode === "class_roll" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Class *
                  </label>
                  <CustomSelect
                    ariaLabel="Select Class"
                    value={parseClassSelection(currentClass).baseClass}
                    placeholder="Select Class"
                    options={[
                      { value: "", label: "Select Class" },
                      ...BASE_CLASS_ORDER.map((cls) => ({
                        value: cls,
                        label:
                          cls === "Nursery" || cls === "LKG" || cls === "UKG"
                            ? cls
                            : `Class ${cls}`,
                        badge:
                          cls === "UKG" || cls === "2nd" || cls === "3rd"
                            ? "Sec A/B"
                            : cls === "11th" || cls === "12th"
                            ? "Stream"
                            : undefined,
                      })),
                    ]}
                    onChange={(base) => {
                      if (base === "UKG" || base === "2nd" || base === "3rd") {
                        setCurrentClass(formatFullClassName(base, "Section A"));
                      } else if (base === "11th" || base === "12th") {
                        setCurrentClass(formatFullClassName(base, "Medical"));
                      } else {
                        setCurrentClass(base);
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Roll No. *
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={500}
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. 1"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F2942] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]"
                  />
                </div>
              </div>

              {(parseClassSelection(currentClass).baseClass === "UKG" ||
                parseClassSelection(currentClass).baseClass === "2nd" ||
                parseClassSelection(currentClass).baseClass === "3rd" || /^([4-9]|10)th/.test(currentClass)) && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-1.5">
                  <span className="pl-2 text-xs font-extrabold text-amber-900">
                    Section:
                  </span>
                  <div className="grid flex-1 grid-cols-2 gap-1.5">
                    {(/^([4-9]|10)th/.test(currentClass)?["Unsectioned",...CLASS_SECTIONS]:CLASS_SECTIONS).map((sec) => {
                      const base = parseClassSelection(currentClass).baseClass;
                      const full = formatFullClassName(base, sec);
                      const active = currentClass === full;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setCurrentClass(full)}
                          className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                            active
                              ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                              : "bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {sec}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(parseClassSelection(currentClass).baseClass === "11th" ||
                parseClassSelection(currentClass).baseClass === "12th") && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-1.5">
                  <span className="pl-2 text-xs font-extrabold text-amber-900">
                    Stream:
                  </span>
                  <div className="grid flex-1 grid-cols-2 gap-1.5">
                    {HIGHER_SECONDARY_STREAMS.map((stream) => {
                      const base = parseClassSelection(currentClass).baseClass;
                      const full = formatFullClassName(base, stream);
                      const active = currentClass === full;
                      return (
                        <button
                          key={stream}
                          type="button"
                          onClick={() => setCurrentClass(full)}
                          className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                            active
                              ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                              : "bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {stream}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Student ID *
              </label>
              <input
                type="text"
                required
                value={referenceId}
                onChange={(e) => setReferenceId(e.target.value.toUpperCase())}
                placeholder="e.g. EMPHSS-001"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-[#0F2942] uppercase outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0F2942]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Date of Birth (DD / MM / YYYY) *
            </label>
            <DobPicker
              value={dateOfBirth}
              onChange={(val) => setDateOfBirth(val)}
              compact
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mother&apos;s Full Name *
            </label>
            <input
              type="text"
              required
              autoCorrect="off"
              spellCheck={false}
              value={motherName}
              onChange={(e) => setMotherName(e.target.value)}
              onBlur={() => setMotherName((m) => m.toUpperCase())}
              placeholder="Enter mother's full name as registered"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase text-slate-900 outline-none placeholder:normal-case focus:border-[#0F2942]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-md hover:bg-[#163B5E] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : activeStudentTab === "result" ? (
              <>
                <Award className="h-4 w-4 text-amber-400" />
                Check My Exam Result &amp; Marks Card
              </>
            ) : activeStudentTab === "certificates" ? (
              <>
                <FileCheck2 className="h-4 w-4 text-amber-400" />
                Continue to Certificates
              </>
            ) : (
              <>
                <Search className="h-4 w-4 text-amber-400" />
                View My Profile &amp; ID Card
              </>
            )}
          </button>

          <div className="border-t border-slate-100 pt-3 text-center text-xs text-slate-500">
            Haven&apos;t registered yet?{" "}
            <Link
              href="/register"
              className="inline-flex items-center gap-1 font-bold text-[#0F2942] hover:underline"
            >
              Fill Student Form
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
