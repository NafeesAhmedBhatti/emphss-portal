"use client";
import TimetablePreferences from "./TimetablePreferences";
import SchoolTimetable from "@/components/SchoolTimetable";
import {enabled} from "@/lib/timetable";

import { TeachingFields } from "@/components/TeacherAwards";
import type { Assignment } from "@/lib/teacher-awards";
import { useDirectoryBatch } from "./useDirectoryBatch";

import { useEffect, useMemo, useRef, useState } from "react";
import { isCalendarPrincipal } from "@/lib/academic-calendar";
import { awardAccess } from "@/lib/award-access";
import { parseTeacherAllowedClasses } from "@/lib/weekly-tests";
import { useRouter } from "next/navigation";
import Link from "@/components/IntentLink";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Banknote,
  BarChart3,
  BellRing,
  BookOpen,
  CalendarCheck2,
  CalendarDays, Clock,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Hash,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Pencil,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  BASE_CLASS_ORDER,
  CLASS_ORDER,
  CLASS_SECTIONS,
  HIGHER_SECONDARY_STREAMS,
  TEACHER_SUBJECT_OPTIONS,
  formatDobDisplay,
  formatFullClassName,
  getVisibleClassOptions,
  hasSectionSplitForClass,
  parseClassSelection,
} from "@/lib/constants";
import dynamic from "next/dynamic";
import { compressStudentPhotoFile } from "@/lib/compress-photo";
import { ActiveClassesProvider } from "@/components/ActiveClassesContext";
import type { CertificateStudent } from "@/components/StudentCertificateModal";
import { TeacherStaffNoticesBoard } from "@/components/TeacherStaffNoticesBoard";
import { CustomSelect } from "@/components/CustomSelect";
import { NotificationBellButton } from "@/components/NotificationCenter";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";

const PanelLoader = () => (
  <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500 shadow-xs">
    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
    Loading module...
  </div>
);

const TeacherDisciplineDesk = dynamic(
  () =>
    import("@/components/TeacherDisciplineDesk").then(
      (m) => m.TeacherDisciplineDesk
    ),
  { ssr: false, loading: PanelLoader }
);

const AcademicCalendar = dynamic(() => import("@/components/AcademicCalendar"), {
  ssr: false, loading: PanelLoader,
});

const AdminAwardsCenterClient = dynamic(
  () =>
    import("@/components/AdminAwardsCenterClient").then(
      (m) => m.AdminAwardsCenterClient
    ),
  { ssr: false, loading: PanelLoader }
);

const HallOfFameClient = dynamic(
  () =>
    import("@/components/HallOfFameClient").then((m) => m.HallOfFameClient),
  { ssr: false, loading: PanelLoader }
);

const StudentStrengthClient = dynamic(
  () =>
    import("@/components/StudentStrengthClient").then(
      (m) => m.StudentStrengthClient
    ),
  { ssr: false, loading: PanelLoader }
);

const RollNumberManagerPanel = dynamic(
  () =>
    import("@/components/RollNumberManagerPanel").then(
      (m) => m.RollNumberManagerPanel
    ),
  { ssr: false, loading: PanelLoader }
);

const IdCardPreview = dynamic(
  () => import("@/components/IdCardPreview").then((m) => m.IdCardPreview),
  { ssr: false, loading: PanelLoader }
);
const StudentReportCard = dynamic(
  () => import("@/components/StudentReportCard").then((m) => m.StudentReportCard),
  { ssr: false, loading: PanelLoader }
);
const StudentProgressModal = dynamic(
  () =>
    import("@/components/StudentProgressGraph").then(
      (m) => m.StudentProgressModal
    ),
  { ssr: false }
);
const TeacherHomeworkPanel = dynamic(
  () => import("@/components/TeacherHomeworkPanel"),
  { ssr: false, loading: PanelLoader }
);
const TeacherWeeklyTestPanel = dynamic(
  () =>
    import("@/components/TeacherWeeklyTestPanel").then(
      (m) => m.TeacherWeeklyTestPanel
    ),
  { ssr: false, loading: PanelLoader }
);
const StudentCertificateModal = dynamic(
  () =>
    import("@/components/StudentCertificateModal").then(
      (m) => m.StudentCertificateModal
    ),
  { ssr: false }
);
const RecordCertificateQueuePanel = dynamic(
  () => import("@/components/RecordCertificateQueuePanel"),
  { ssr: false, loading: PanelLoader }
);
const TeacherSalaryPanel = dynamic(
  () => import("@/components/TeacherSalaryPanel"),
  { ssr: false, loading: PanelLoader }
);
const TeacherPerformanceDashboard = dynamic(
  () =>
    import("@/components/TeacherPerformanceDashboard").then(
      (m) => m.TeacherPerformanceDashboard
    ),
  { ssr: false, loading: PanelLoader }
);
const ClassAttendanceDesk = dynamic(
  () =>
    import("@/components/ClassAttendanceDesk").then(
      (m) => m.ClassAttendanceDesk
    ),
  { ssr: false, loading: PanelLoader }
);
const AdminAttendanceCommandDesk = dynamic(
  () =>
    import("@/components/AdminAttendanceCommandDesk").then(
      (m) => m.AdminAttendanceCommandDesk
    ),
  { ssr: false, loading: PanelLoader }
);
const AwardRollClient = dynamic(
  () => import("@/components/AwardRollClient").then((m) => m.AwardRollClient),
  { ssr: false, loading: PanelLoader }
);
const ClassMarksCardsPanel = dynamic(
  () =>
    import("@/components/ClassMarksCardsPanel").then(
      (m) => m.ClassMarksCardsPanel
    ),
  { ssr: false, loading: PanelLoader }
);
const DeveloperProfileContent = dynamic(
  () =>
    import("@/components/DeveloperProfileContent").then(
      (m) => m.DeveloperProfileContent
    ),
  { ssr: false, loading: PanelLoader }
);
const SchoolMonitoringTab = dynamic(
  () =>
    import("@/components/SchoolMonitoringTab").then(
      (m) => m.SchoolMonitoringTab
    ),
  { ssr: false, loading: PanelLoader }
);
const TeacherLeavePanel = dynamic(
  () =>
    import("@/components/TeacherLeavePanel").then((m) => m.TeacherLeavePanel),
  { ssr: false, loading: PanelLoader }
);
const AdmissionsManagerClient = dynamic(
  () =>
    import("@/components/AdmissionsManagerClient").then(
      (m) => m.AdmissionsManagerClient
    ),
  { ssr: false, loading: PanelLoader }
);
const AdminFeesBudgetHub = dynamic(
  () =>
    import("@/components/AdminFeesBudgetHub").then((m) => m.AdminFeesBudgetHub),
  { ssr: false, loading: PanelLoader }
);

export interface TeacherRecord {
  id: string;
  teacherCode: string;
  fullName: string;
  fatherName: string;
  motherName: string;
  address: string;
  mobileNumber: string;
  qualification: string;
  classesTaught: string;
  formTeacherClass: string | null;
  subjects: string;
  roleSummary: string;
  photoData: string | null;
  hasPin?: boolean;
  hasEnrollmentCode?: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface PendingStudentItem {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  currentClass: string;
  gender: string;
  dateOfBirth: string;
  mobileNumber: string;
  subjects?: string;
  address: string;
  transportMode: string;
  vehicleRoute: string | null;
  photoData: string | null;
}

export interface TeacherStudentLookupItem {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  currentClass: string;
  academicYear?: string;
  gender: string;
  dateOfBirth?: string;
  mobileNumber: string;
  subjects?: string;
  address: string;
  transportMode: string;
  vehicleRoute: string | null;
  photoData: string | null;
}

interface TeacherFormState {
  fullName: string;
  fatherName: string;
  motherName: string;
  address: string;
  mobileNumber: string;
  qualification: string;
  selectedClasses: string[];
  formTeacherClass: string;
  subjects: string;
  roleSummary: string;
  photoData: string;
  pin: string;
}

const STAFF_ROLE_OPTIONS = [
  {
    value: "Teaching Faculty",
    label: "Teaching Faculty (Subject / Class Teacher)",
    badge: "Teacher",
  },
  {
    value: "Principal",
    label: "Principal (Head of Institution)",
    badge: "Executive ID",
  },
  {
    value: "Vice Principal",
    label: "Vice Principal",
    badge: "Admin",
  },
  {
    value: "Accountant (Fee Section)",
    label: "Accountant (Fee & Finance Section)",
    badge: "Accounts",
  },
  {
    value: "Office & Administrative Staff",
    label: "Office & Administrative Staff",
    badge: "Office",
  },
];

const EMPTY_FORM: TeacherFormState = {
  fullName: "",
  fatherName: "",
  motherName: "",
  address: "",
  mobileNumber: "",
  qualification: "",
  selectedClasses: [],
  formTeacherClass: "None",
  subjects: "",
  roleSummary: "Teaching Faculty",
  photoData: "",
  pin: "",
};

export function TeacherPortalClient({
  schoolSession="",
  initialTeachers,
  students: initialActiveStudents = [],
  initialPendingStudents = [],
  activeClasses: initialSchoolActiveClasses = [],
  teacherProfileSubjectsOpen = true,
  role,
  initialVerifiedTeacherId = "",
  initialTab = "",
  pendingMobile = "",
  hasPendingPin = false,
}: {
  schoolSession?: string;
  initialTeachers: TeacherRecord[];
  students?: TeacherStudentLookupItem[];
  initialPendingStudents?: PendingStudentItem[];
  activeClasses?: string[];
  teacherProfileSubjectsOpen?: boolean;
  role: "teacher" | "admin";
  initialVerifiedTeacherId?: string;
  initialTab?: string;
  pendingMobile?: string;
  hasPendingPin?: boolean;
}) {
  const visibleClasses = useMemo(
    () =>
      getVisibleClassOptions(
        initialSchoolActiveClasses.length > 0
          ? initialSchoolActiveClasses
          : initialActiveStudents.map((s) => s.currentClass)
      ),
    [initialSchoolActiveClasses, initialActiveStudents]
  );
  const router = useRouter();
  useEffect(() => {
    if (role !== "teacher" || !initialVerifiedTeacherId) return;
    let active = true;
    const sync = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/timetable?view=session", { cache: "no-store" });
        if (res.ok && (await res.json()).session !== schoolSession && active) router.refresh();
      } catch {
        // Keep the current form intact during a temporary connection loss.
      }
    };
    const id = setInterval(sync, 120000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [role, initialVerifiedTeacherId, router, schoolSession]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  // Automatically close mobile burger menu when tapping anywhere outside the header
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleOutsideTap(e: MouseEvent | TouchEvent) {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("[data-more-toggle='true']")) return;
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideTap);
    document.addEventListener("touchstart", handleOutsideTap);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideTap);
      document.removeEventListener("touchstart", handleOutsideTap);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);
  const [activeTab, setActiveTab] = useState<
    | "profile"
    | "monitoring"
    | "approvals"
    | "students"
    | "award-roll"
    | "marks-cards"
    | "hall-of-fame"
    | "strength"
    | "attendance"
    | "discipline"
    | "timetable"
    | "calendar"
    | "awards"
    | "homework"
    | "weekly-tests"
    | "certificates"
    | "salary"
    | "payroll"
    | "performance"
    | "staff-performance"
    | "leave"
    | "admissions"
    | "finance"
    | "developer"
  >(() => {
    const normalized =
      initialTab === "fees"
        ? "finance"
        : initialTab === "weekly"
          ? "weekly-tests"
          : initialTab === "results" || initialTab === "award-rolls"
            ? "award-roll"
            : initialTab === "monitor"
              ? "monitoring"
              : initialTab;
    return normalized === "monitoring" ||
      normalized === "approvals" ||
      normalized === "students" ||
      normalized === "award-roll" ||
      normalized === "marks-cards" ||
      normalized === "hall-of-fame" ||
      normalized === "strength" ||
      normalized === "attendance" ||
      normalized === "discipline" ||
      (normalized === "timetable" && enabled(schoolSession)) ||
      normalized === "calendar" ||
      normalized === "awards" ||
      normalized === "homework" ||
      normalized === "weekly-tests" ||
      normalized === "certificates" ||
      normalized === "salary" ||
      normalized === "payroll" ||
      normalized === "performance" ||
      normalized === "staff-performance" ||
      normalized === "leave" ||
      normalized === "admissions" ||
      normalized === "finance" ||
      normalized === "developer"
      ? normalized
      : "profile";
  });
  const [pendingLeavesCount, setPendingLeavesCount] = useState<number>(0);
  const [leaveInitialSubTab, setLeaveInitialSubTab] = useState<"apply" | "approvals">("apply");
  const [leavePanelKey, setLeavePanelKey] = useState(0);
  const [staffPerfInitialView, setStaffPerfInitialView] = useState<"overview" | "rate">("overview");
  const [students, setStudents] = useState<TeacherStudentLookupItem[]>(
    initialActiveStudents
  );
  const [pendingStudents, setPendingStudents] = useState<PendingStudentItem[]>(
    initialPendingStudents
  );
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<TeacherRecord[]>(initialTeachers);
  const [form, setForm] = useState<TeacherFormState>(() => ({
    ...EMPTY_FORM,
    mobileNumber: pendingMobile,
  }));
  const [mapping, setMapping] = useState<{rows:Assignment[];session?:string}>();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState<boolean>(false);
  const [classesDropdownOpen, setClassesDropdownOpen] = useState(false);

  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [officeMenuOpen, setOfficeMenuOpen] = useState(false);
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [stu360SearchOpen, setStu360SearchOpen] = useState(false);
  const [stu360Query, setStu360Query] = useState("");
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const officeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.get("tab") !== activeTab) {
      url.searchParams.set("tab", activeTab);
      changed = true;
    }
    if (activeTab !== "finance" && url.searchParams.has("hub")) {
      url.searchParams.delete("hub");
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, "", url.toString());
    }
  }, [activeTab]);

  useEffect(() => {
    if (!officeMenuOpen) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (
        officeMenuRef.current &&
        !officeMenuRef.current.contains(e.target as Node)
      ) {
        setOfficeMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOfficeMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [officeMenuOpen]);
  const [idCardTeacher, setIdCardTeacher] = useState<TeacherRecord | null>(
    null
  );
  const [reportCardStudent, setReportCardStudent] = useState<{
    referenceId: string;
    studentName: string;
  } | null>(null);
  const [progressStudent, setProgressStudent] = useState<{
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber?: number;
  } | null>(null);
  const [certStudent, setCertStudent] = useState<CertificateStudent | null>(null);
  const [deleteStudentModal, setDeleteStudentModal] = useState<{
    id: string;
    referenceId: string;
    studentName: string;
    currentClass: string;
    mode: "reject_pending" | "delete_active";
    reason: string;
    busy: boolean;
  } | null>(null);

  const [verifiedTeacherId, setVerifiedTeacherId] = useState<string>(
    initialVerifiedTeacherId
  );
  const [pinPrompt, setPinPrompt] = useState<{
    teacher: TeacherRecord;
    pinInput: string;
    enrollmentCodeInput: string;
    error: string;
    busy: boolean;
  } | null>(null);

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    initialVerifiedTeacherId || ""
  );

  // Restore last viewed teacher strictly on client mount (prevents React hydration mismatch #418!)
  useEffect(() => {
    if (initialVerifiedTeacherId) return;
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem("emphss_active_teacher_id");
        if (saved) setSelectedTeacherId(saved);
      } catch {
        // Ignore storage errors.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialVerifiedTeacherId]);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState<string>(() => {
    const initT =
      teachers.find((t) => t.id === (initialVerifiedTeacherId || "")) ??
      teachers[0];
    return initT?.formTeacherClass && initT.formTeacherClass !== "None"
      ? initT.formTeacherClass
      : "MyClasses";
  });
  const [showRollManager, setShowRollManager] = useState(false);

  // Teacher Notification Sender Modal State (Send to Specific Student or Assigned Class)
  const [notifyModal, setNotifyModal] = useState<{
    targetType: "STUDENT" | "CLASS";
    targetValue: string;
    recipientLabel: string;
    title: string;
    message: string;
    sending: boolean;
    feedback: string;
  } | null>(null);

  async function handleSendTeacherNotification(e: React.FormEvent) {
    e.preventDefault();
    if (!notifyModal) return;
    if (
      notifyModal.title.trim().length < 3 ||
      notifyModal.message.trim().length < 4
    ) {
      return;
    }
    setNotifyModal((prev) => (prev ? { ...prev, sending: true, feedback: "" } : null));
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: notifyModal.title.trim(),
          message: notifyModal.message.trim(),
          targetType: notifyModal.targetType,
          targetValue: notifyModal.targetValue,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotifyModal((prev) =>
          prev
            ? {
                ...prev,
                sending: false,
                title: "",
                message: "",
                feedback: `Notification sent to ${prev.recipientLabel}!`,
              }
            : null
        );
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("emphss-trigger-notif-refresh"));
        }
        window.setTimeout(() => {
          setNotifyModal(null);
        }, 1200);
      } else {
        setNotifyModal((prev) =>
          prev
            ? {
                ...prev,
                sending: false,
                feedback: data.error || "Unable to send notification.",
              }
            : null
        );
      }
    } catch {
      setNotifyModal((prev) =>
        prev
          ? {
              ...prev,
              sending: false,
              feedback: "Network error while sending notification.",
            }
          : null
      );
    }
  }

  const activeTeacher = useMemo(() => {
    if (role === "teacher") {
      if (!verifiedTeacherId) return null;
      return teachers.find((t) => t.id === verifiedTeacherId) ?? null;
    }
    return (
      teachers.find((t) => t.id === selectedTeacherId) ?? teachers[0] ?? null
    );
  }, [role, teachers, selectedTeacherId, verifiedTeacherId]);

  const canSeeCalendar = Boolean(activeTeacher);
  const isPrincipalProfile = useMemo(() => {
    if (!activeTeacher) return false;
    return /\bprincipal\b/i.test(activeTeacher.roleSummary || "");
  }, [activeTeacher]);

  const canManageFinance = useMemo(() => {
    if (!activeTeacher) return false;
    return /accountant|fee/i.test(activeTeacher.roleSummary || "");
  }, [activeTeacher]);

  const isRecordProfile = useMemo(() => {
    if (!activeTeacher) return false;
    const r = (activeTeacher.roleSummary || "").trim().toLowerCase();
    return (
      /record|office|administrative/.test(r) &&
      !canManageFinance &&
      !isPrincipalProfile
    );
  }, [activeTeacher, canManageFinance, isPrincipalProfile]);

  const canAccessSchoolMonitor = useMemo(() => {
    if (!activeTeacher) return false;
    return (
      isPrincipalProfile ||
      isRecordProfile ||
      canManageFinance ||
      /\bmonitor\b/i.test(activeTeacher.roleSummary || "")
    );
  }, [activeTeacher, isPrincipalProfile, isRecordProfile, canManageFinance]);

  // STRICT: Only Principal (or Admin previewing Principal) sees All Teachers' Performance.
  const canViewAllStaffPerformance = isPrincipalProfile;

  // STRICT: Only Principal & Record Section can review/approve New Admissions.
  const canManageAdmissions = isPrincipalProfile || isRecordProfile;

  const resultsAccess = activeTeacher ? awardAccess(activeTeacher.roleSummary) : "none";
  const showResults = resultsAccess !== "none";
  const monitorResults = resultsAccess === "monitor";
  const [selectedAwardClass, setSelectedAwardClass] = useState("");
  const ownAwardClass = activeTeacher?.formTeacherClass;
  const awardClass = monitorResults
    ? selectedAwardClass || CLASS_ORDER.find((cls) => cls === ownAwardClass) || CLASS_ORDER[0]
    : ownAwardClass === "None" ? null : ownAwardClass;

  // Fee Accountant gets full Accounts & Budget; Principal gets Read-Only view.
  // Record Section checks Student Fee Clearance cleanly right inside Student 360° & Certificates.
  const [feeAccess, setFeeAccess] = useState<{teacherId:string;canWrite:boolean}|null>(null);
  const teacherKey = activeTeacher?.id;
  useEffect(()=>{
    if(role==="admin" || !teacherKey) return;
    let alive=true;
    const check=()=>fetch("/api/fees/permissions?mode=self",{cache:"no-store"}).then(r=>r.ok?r.json():null)
      .then(data=>{if(alive)setFeeAccess(data?.self??null)}).catch(()=>{if(alive)setFeeAccess(null)});
    void check();
    window.addEventListener("focus", check);
    return ()=>{alive=false;window.removeEventListener("focus", check)};
  },[role,teacherKey]);
  const canMonitorFinance = role==="admin" ? canManageFinance || isPrincipalProfile || isRecordProfile
    : !!teacherKey && feeAccess?.teacherId===teacherKey;
  const writeBudget = role==="admin" ? canManageFinance : canMonitorFinance && !!feeAccess?.canWrite;

  // Payroll tab for Fee Accountant (Full) & Principal (Read-Only).
  // Record Section marks Late/Early/Absent via the 1-tap button on their Desk.
  const canViewSchoolPayroll = canManageFinance || isPrincipalProfile || isRecordProfile;

  const canAccessCertificates = isRecordProfile;
  const canViewCertificates = isRecordProfile || isPrincipalProfile;

  function selectActiveTeacher(id: string) {
    const target = teachers.find((t) => t.id === id);
    if (!target) return;

    if (role === "admin" || id === verifiedTeacherId) {
      setSelectedTeacherId(id);
      const nextSummary = (target.roleSummary || "").toLowerCase();
      if (
        (activeTab === "certificates" &&
          (!/principal|record|office|administrative/.test(nextSummary) ||
            /accountant|fee/.test(nextSummary))) ||
        (activeTab === "monitoring" &&
          !/principal|record|office|administrative|monitor|accountant|fee/i.test(nextSummary)) ||
        (activeTab === "strength" &&
          !/principal|record|office|administrative|monitor|accountant|fee/i.test(nextSummary)) ||
        (activeTab === "hall-of-fame" &&
          !/\bprincipal\b/i.test(nextSummary)) ||
        (activeTab === "admissions" &&
          (!/principal|record|office|administrative/i.test(nextSummary) ||
            /accountant|fee/.test(nextSummary))) ||
        (activeTab === "finance" && role==="admin" &&
          !/accountant|fee|principal|office|record/i.test(nextSummary)) ||
        (activeTab === "payroll" &&
          !/principal|fee|accountant|office|record/i.test(nextSummary)) ||
        (activeTab === "staff-performance" &&
          !/\bprincipal\b/i.test(nextSummary)) ||
        (activeTab === "awards" &&
          !/\bprincipal\b/i.test(nextSummary)) ||
        (activeTab === "discipline" &&
          (!target.formTeacherClass || target.formTeacherClass === "None")) ||
        (activeTab === "attendance" &&
          !/\bprincipal\b/i.test(nextSummary) &&
          (!target.formTeacherClass || target.formTeacherClass === "None"))
      ) {
        setActiveTab("profile");
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem("emphss_active_teacher_id", id);
      }
      if (role === "admin") {
        fetch("/api/auth/teacher-identity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teacherId: id }),
        }).catch(() => {});
      }
      return;
    }

    // Require PIN (or Admin-issued Enrollment Code + new PIN) before switching
    setPinPrompt({
      teacher: target,
      pinInput: "",
      enrollmentCodeInput: "",
      error: "",
      busy: false,
    });
  }

  async function handleConfirmPin(e: React.FormEvent) {
    e.preventDefault();
    if (!pinPrompt) return;
    const val = pinPrompt.pinInput.trim();
    const enroll = pinPrompt.enrollmentCodeInput.trim().toUpperCase();
    if (val.length < 4) {
      setPinPrompt((p) =>
        p ? { ...p, error: "Please enter at least 4 characters." } : null
      );
      return;
    }
    if (!pinPrompt.teacher.hasPin && !enroll) {
      setPinPrompt((p) =>
        p
          ? {
              ...p,
              error: "Please enter the single-use Enrollment Code from Admin.",
            }
          : null
      );
      return;
    }

    setPinPrompt((p) => (p ? { ...p, busy: true, error: "" } : null));
    try {
      const payload = pinPrompt.teacher.hasPin
        ? { teacherId: pinPrompt.teacher.id, pin: val }
        : {
            teacherId: pinPrompt.teacher.id,
            enrollmentCode: enroll,
            newPin: val,
          };
      const res = await fetch("/api/auth/teacher-identity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinPrompt((p) =>
          p
            ? {
                ...p,
                busy: false,
                error: data.error || "Unable to verify Teacher PIN.",
              }
            : null
        );
        return;
      }

      const verifiedId = pinPrompt.teacher.id;
      setTeachers((prev) =>
        prev.map((t) => (t.id === verifiedId ? { ...t, hasPin: true } : t))
      );
      setVerifiedTeacherId(verifiedId);
      setSelectedTeacherId(verifiedId);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("emphss_active_teacher_id", verifiedId);
      }
      setPinPrompt(null);
      router.refresh();
    } catch {
      setPinPrompt((p) =>
        p ? { ...p, busy: false, error: "Network error. Please try again." } : null
      );
    }
  }

  const assignedClassSet = useMemo(() => {
    if (!activeTeacher) return new Set<string>();
    // School Monitor holders (e.g. Principal) see the whole school only in
    // the Monitor. Their own dashboard / student list is limited to their
    // own class (form teacher class), even if classesTaught lists more.
    if (canAccessSchoolMonitor) {
      const ownClass =
        activeTeacher.formTeacherClass &&
        activeTeacher.formTeacherClass !== "None"
          ? activeTeacher.formTeacherClass.trim()
          : activeTeacher.classesTaught.split(",")[0]?.trim();
      if (ownClass) return new Set([ownClass]);
    }
    return new Set(parseTeacherAllowedClasses(activeTeacher.formTeacherClass, activeTeacher.classesTaught));
  }, [activeTeacher, canAccessSchoolMonitor]);

  const activeTeacherClasses = useMemo(
    () => Array.from(assignedClassSet),
    [assignedClassSet]
  );

  const assignedStudentsCount = useMemo(
    () => students.filter((s) => assignedClassSet.has(s.currentClass)).length,
    [students, assignedClassSet]
  );

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (!assignedClassSet.has(s.currentClass)) return false;

      if (
        studentClassFilter !== "MyClasses" &&
        s.currentClass !== studentClassFilter
      ) {
        return false;
      }

      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.mobileNumber.includes(q)
      );
    });
  }, [students, studentQuery, studentClassFilter, assignedClassSet]);

  const lookup = useDirectoryBatch(
    filteredStudents,
    JSON.stringify([activeTab, activeTeacher?.id, studentQuery, studentClassFilter])
  );

  function toggleClass(cls: string) {
    setForm((prev) => {
      const exists = prev.selectedClasses.includes(cls);
      return {
        ...prev,
        selectedClasses: exists
          ? prev.selectedClasses.filter((c) => c !== cls)
          : [...prev.selectedClasses, cls],
      };
    });
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoLoading(true);
    setError("");
    try {
      const compressed = await compressStudentPhotoFile(file);
      setForm((prev) => ({ ...prev, photoData: compressed }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to process the photo."
      );
    } finally {
      setPhotoLoading(false);
    }
  }

  function startEdit(teacher: TeacherRecord) {
    setMapping(undefined);
    setEditingId(teacher.id);
    setActiveTab("profile");
    setError("");
    setSuccess("");
    setForm({
      fullName: teacher.fullName,
      fatherName: teacher.fatherName || "",
      motherName: teacher.motherName || "",
      address: teacher.address || "",
      mobileNumber: teacher.mobileNumber,
      qualification: teacher.qualification,
      selectedClasses: teacher.classesTaught.replace("Awaiting timetable","")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      formTeacherClass: teacher.formTeacherClass || "None",
      subjects: teacher.subjects,
      roleSummary: teacher.roleSummary,
      photoData: teacher.photoData || "",
      pin: "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setCreatingNew(false);
    setForm(EMPTY_FORM);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.fullName.trim().length < 2) {
      setError("Please enter the teacher's full name.");
      return;
    }
    if (form.fatherName.trim().length < 2) {
      setError("Please enter father's name.");
      return;
    }
    if (form.motherName.trim().length < 2) {
      setError("Please enter mother's name.");
      return;
    }
    if (form.address.trim().length < 2) {
      setError("Please enter residential address / village.");
      return;
    }
    if (!/^\d{10}$/.test(form.mobileNumber.replace(/\D/g, ""))) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (form.qualification.trim().length < 2) {
      setError("Please enter highest qualification (e.g., M.Sc., B.Ed.).");
      return;
    }
    const effectiveRole = form.roleSummary.trim() || "Teaching Faculty";
    const isAdminOrOfficeRole =
      /principal|accountant|fee|record|office|admin/i.test(effectiveRole);


    if (!isAdminOrOfficeRole && form.subjects.trim().length < 2) {
      setError("Please select at least one subject taught.");
      return;
    }

    const effectiveClasses =
      form.selectedClasses.length > 0
        ? form.selectedClasses.join(", ")
        : !isAdminOrOfficeRole ? "Awaiting timetable" : /principal/i.test(effectiveRole)
        ? "All Wings (Nursery – 12th)"
        : "School Office & Administration";

    const effectiveSubjects =
      form.subjects.trim().length >= 2
        ? form.subjects.trim()
        : /principal/i.test(effectiveRole)
        ? "INSTITUTIONAL LEADERSHIP & ADMINISTRATION"
        : effectiveRole.toUpperCase();

    if (
      !editingId &&
      role === "teacher" &&
      !hasPendingPin &&
      form.pin.trim().length < 4
    ) {
      setError("Please set a Personal Teacher PIN (4–32 characters).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        fatherName: form.fatherName.trim(),
        motherName: form.motherName.trim(),
        address: form.address.trim(),
        mobileNumber: form.mobileNumber.replace(/\D/g, ""),
        qualification: form.qualification.trim(),
        classesTaught:
          role !== "admin" && editingId && !teacherProfileSubjectsOpen
            ? undefined
            : effectiveClasses,
        teaching: mapping?.rows.filter(r=>form.selectedClasses.some(c=>c===r.className || r.className.startsWith(c+" ("))),
        teachingSession: mapping?.session,
        formTeacherClass: role !== "admin" && editingId ? undefined : form.formTeacherClass,
        subjects:
          role !== "admin" && editingId && !teacherProfileSubjectsOpen
            ? undefined
            : effectiveSubjects,
        roleSummary:
          role !== "admin" && editingId && activeTeacher
            ? activeTeacher.roleSummary
            : effectiveRole,
        photoData: form.photoData,
        ...(form.pin.trim() ? { pin: form.pin.trim() } : {}),
      };

      const url = editingId ? `/api/teachers/${editingId}` : "/api/teachers";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save teacher profile.");
        setSaving(false);
        return;
      }

      if (editingId) {
        setTeachers((prev) =>
          prev.map((t) => (t.id === editingId ? data.teacher : t))
        );
        setSuccess("Teacher profile updated successfully.");
        setEditingId(null);
      } else {
        setTeachers((prev) => [data.teacher, ...prev]);
        setVerifiedTeacherId(data.teacher.id);
        setSelectedTeacherId(data.teacher.id);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("emphss_active_teacher_id", data.teacher.id);
        }
        setCreatingNew(false);
        setSuccess(
          `Teacher profile created! Your Teacher ID is ${data.teacher.teacherCode}.`
        );
        router.refresh();
      }
      setForm(EMPTY_FORM);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const pendingForMyClass = useMemo(() => {
    if (!activeTeacher?.formTeacherClass) return [];
    return pendingStudents.filter(
      (p) => p.currentClass === activeTeacher.formTeacherClass
    );
  }, [pendingStudents, activeTeacher]);

  async function handleApprovalAction(
    action: "approve" | "approve_all" | "reject",
    studentId?: string
  ) {
    if (!activeTeacher?.formTeacherClass) return;
    if (
      action === "reject" &&
      !window.confirm("Delete this unverified/fake student entry permanently?")
    ) {
      return;
    }

    const prevPending = pendingStudents;
    const prevStudents = students;

    // Instant optimistic UI update so approval feels 0ms immediate
    if (action === "approve_all") {
      const toApprove = pendingStudents.filter(
        (p) => p.currentClass === activeTeacher.formTeacherClass
      );
      setPendingStudents((prev) =>
        prev.filter((p) => p.currentClass !== activeTeacher.formTeacherClass)
      );
      setStudents((prev) => [...toApprove, ...prev]);
    } else if (action === "approve" && studentId) {
      const target = pendingStudents.find((p) => p.id === studentId);
      setPendingStudents((prev) => prev.filter((p) => p.id !== studentId));
      if (target) {
        setStudents((prev) => [target, ...prev]);
      }
    } else if (action === "reject" && studentId) {
      setPendingStudents((prev) => prev.filter((p) => p.id !== studentId));
    }

    setApprovalBusyId(studentId || "all");
    try {
      const res = await fetch("/api/teacher/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          studentId,
          className: activeTeacher.formTeacherClass,
        }),
      });
      if (!res.ok) {
        setPendingStudents(prevPending);
        setStudents(prevStudents);
      }
    } catch {
      setPendingStudents(prevPending);
      setStudents(prevStudents);
    } finally {
      setApprovalBusyId(null);
    }
  }

  function openTeacherDeleteModal(
    stu: {
      id: string;
      referenceId: string;
      studentName: string;
      currentClass: string;
    },
    mode: "reject_pending" | "delete_active"
  ) {
    setDeleteStudentModal({
      id: stu.id,
      referenceId: stu.referenceId,
      studentName: stu.studentName,
      currentClass: stu.currentClass,
      mode,
      reason: "Wrong or unclear student photo / incorrect details in form",
      busy: false,
    });
  }

  async function handleConfirmTeacherDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteStudentModal) return;
    const target = deleteStudentModal;
    const cleanReason =
      target.reason.trim() ||
      "Incorrect details found during Form Teacher verification.";

    setDeleteStudentModal((prev) => (prev ? { ...prev, busy: true } : null));
    setApprovalBusyId(target.id);
    try {
      const exitCategory =
        target.mode === "delete_active" &&
        /left school|tc issued|transfer/i.test(cleanReason)
          ? "LEFT_SCHOOL"
          : "FORM_REJECTED";
      const res = await fetch("/api/teacher/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action:
            target.mode === "reject_pending" ? "reject" : "delete_student",
          studentId: target.id,
          className: target.currentClass,
          reason: cleanReason,
          exitCategory,
        }),
      });
      if (res.ok) {
        if (target.mode === "reject_pending") {
          setPendingStudents((prev) => prev.filter((p) => p.id !== target.id));
        } else {
          setStudents((prev) => prev.filter((s) => s.id !== target.id));
        }
        setDeleteStudentModal(null);
      } else {
        const data = await res.json().catch(() => ({}));
        window.alert(data.error || "Unable to delete this student.");
        setDeleteStudentModal((prev) =>
          prev ? { ...prev, busy: false } : null
        );
      }
    } finally {
      setApprovalBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <ActiveClassesProvider activeClasses={initialSchoolActiveClasses}>
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#F8FAFC]">
      {/* Outside-tap overlay to close mobile menu when tapping anywhere below */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Dedicated Faculty Top Bar — Sleek Single-Row Mobile Header */}
      <header
        ref={headerRef}
        className="no-print sticky top-0 z-40 border-b border-slate-200 bg-[#0F2942] text-white shadow-sm"
      >
        <div className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-192-v3.png"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="font-heading block truncate text-sm font-extrabold tracking-tight sm:text-base">
                <span className="sm:hidden">EMPHSS Faculty</span>
                <span className="hidden sm:inline">EMPHSS Faculty Portal</span>
              </span>
              <p className="truncate text-[10.5px] text-amber-300 sm:text-[11px]">
                <span className="sm:hidden">Staff Workspace</span>
                <span className="hidden sm:inline">
                  Authorized Staff Workspace
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {canAccessSchoolMonitor && (
              <button
                type="button"
                onClick={() => setStu360SearchOpen(true)}
                aria-label="Search Student 360"
                className="hidden items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:inline-flex"
              >
                <Search className="h-3.5 w-3.5 text-amber-300" />
                <span>Student 360°</span>
              </button>
            )}
            <NotificationBellButton variant="dark" />
            {role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap text-[#0F2942] shadow-2xs hover:bg-amber-300 sm:px-3 sm:text-xs"
              >
                <span>← Admin</span>
              </Link>
            )}
            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 sm:inline-flex"
            >
              Public Site
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 md:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5 text-amber-300" />
              <span>Logout</span>
            </button>
            <button
              type="button"
              aria-label="Toggle Faculty Menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="flex items-center gap-1 rounded-full border border-white/20 bg-white/10 p-1 text-white transition-colors hover:bg-white/20 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="m-1 h-5 w-5" />
              ) : activeTeacher?.photoData ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeTeacher.photoData}
                    alt={activeTeacher.fullName}
                    className="h-7 w-7 rounded-full border border-amber-400 object-cover object-top"
                  />
                  <Menu className="mr-1 h-4 w-4 text-amber-300" />
                </>
              ) : (
                <Menu className="m-1 h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Desktop Quick Sub-Navigation Tabs (Hidden on Mobile — replaced by Bottom Tab Bar) */}
        <div className="hidden border-t border-white/10 bg-[#0B2034] md:block">
          {isPrincipalProfile ? (
            <div className="flex w-full flex-wrap items-center gap-1.5 px-6 py-2">
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "profile"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("monitoring")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "monitoring"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                School Monitor
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("attendance")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "attendance"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                Attendance
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeaveInitialSubTab("approvals");
                  setLeavePanelKey((k) => k + 1);
                  setActiveTab("leave");
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "leave"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Leave Approvals
                {pendingLeavesCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {pendingLeavesCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("strength")}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "strength"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Strength
              </button>
              <button
                type="button"
                onClick={() => {
                  setStaffPerfInitialView("overview");
                  setActiveTab("staff-performance");
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "staff-performance"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "bg-amber-400/15 text-amber-200 hover:bg-amber-400/25 hover:text-white"
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                Staff &amp; Ratings
              </button>
              {showResults && (
                <button
                  type="button"
                  onClick={() => setActiveTab("award-roll")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "award-roll"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  Award Roll
                </button>
              )}
              {enabled(schoolSession) && (
                <button
                  type="button"
                  onClick={() => setActiveTab("timetable")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "timetable"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Timetable
                </button>
              )}
              <div ref={officeMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOfficeMenuOpen((prev) => !prev)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "finance" ||
                    activeTab === "payroll" ||
                    activeTab === "certificates" ||
                    activeTab === "admissions" ||
                    activeTab === "calendar" ||
                    activeTab === "awards" ||
                    activeTab === "hall-of-fame" ||
                    activeTab === "marks-cards" ||
                    activeTab === "students" ||
                    activeTab === "approvals" ||
                    activeTab === "homework" ||
                    activeTab === "weekly-tests" ||
                    activeTab === "salary" ||
                    activeTab === "performance"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "bg-white/10 text-amber-200 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  More ▾
                </button>
                {officeMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-1.5 max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 text-[#0F2942] shadow-xl">
                    <p className="px-2.5 pt-1 pb-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                      School Oversight
                    </p>
                    {canMonitorFinance && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("finance");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "finance"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        Fees &amp; Budget (View)
                      </button>
                    )}
                    {canViewSchoolPayroll && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("payroll");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "payroll"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        School Payroll (View)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("certificates");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "certificates"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Certificates (View)
                    </button>
                    {canManageAdmissions && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("admissions");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "admissions"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Admissions
                      </button>
                    )}
                    {canSeeCalendar && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("calendar");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "calendar"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <CalendarDays className="h-3.5 w-3.5 text-amber-600" />
                        Academic Calendar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("awards");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "awards"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-600" />
                      Discipline &amp; Awards
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("hall-of-fame");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "hall-of-fame"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Award className="h-3.5 w-3.5 text-amber-600" />
                      Hall of Fame
                    </button>
                    {showResults && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("marks-cards");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "marks-cards"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <Award className="h-3.5 w-3.5" />
                        Marks Cards
                      </button>
                    )}
                    <div className="my-1.5 border-t border-slate-100" />
                    <p className="px-2.5 pt-0.5 pb-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                      Personal &amp; Academic
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("students");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "students"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Students ({students.length})
                    </button>
                    {activeTeacher?.formTeacherClass &&
                      activeTeacher.formTeacherClass !== "None" && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("approvals");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "approvals"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          ID Approvals ({pendingForMyClass.length})
                        </button>
                      )}
                    {activeTeacherClasses.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("homework");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "homework"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Homework
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("weekly-tests");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "weekly-tests"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Weekly Tests
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("salary");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "salary"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      My Salary
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("performance");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "performance"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      My Performance
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
          <div className="flex w-full flex-wrap items-center gap-1.5 px-6 py-2">
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                activeTab === "profile"
                  ? "bg-amber-500 text-[#0F2942]"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </button>
            {canManageFinance ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab("monitoring")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "monitoring"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  School Monitor
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("finance")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "finance"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-emerald-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Accounts &amp; Budget
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("payroll")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "payroll"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Banknote className="h-3.5 w-3.5" />
                  School Payroll
                </button>
              </>
            ) : isRecordProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab("monitoring")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "monitoring"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Record Desk ({students.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("certificates")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "certificates"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-indigo-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  Certificates
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("admissions")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "admissions"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-emerald-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Admissions
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("strength")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "strength"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Strength
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab("students")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "students"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Students ({assignedStudentsCount})
                </button>
                {activeTeacher?.formTeacherClass &&
                  activeTeacher.formTeacherClass !== "None" && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("attendance")}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                        activeTab === "attendance"
                          ? "bg-amber-500 text-[#0F2942]"
                          : "text-emerald-200 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                      Attendance
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setActiveTab("homework")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                    activeTab === "homework"
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Homework
                </button>
                {showResults && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("award-roll")}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                      activeTab === "award-roll"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    Award Roll
                  </button>
                )}
              </>
            )}
            <div ref={officeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setOfficeMenuOpen((prev) => !prev)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 ${
                  activeTab === "marks-cards" ||
                  activeTab === "weekly-tests" ||
                  activeTab === "certificates" ||
                  activeTab === "discipline" ||
                  activeTab === "leave" ||
                  activeTab === "salary" ||
                  activeTab === "performance" ||
                  activeTab === "timetable" ||
                  activeTab === "calendar" ||
                  activeTab === "monitoring" ||
                  activeTab === "strength" ||
                  activeTab === "admissions" ||
                  activeTab === "finance" ||
                  activeTab === "payroll" ||
                  activeTab === "staff-performance"
                    ? "bg-amber-500 text-[#0F2942]"
                    : "bg-white/10 text-amber-200 hover:bg-white/15 hover:text-white"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {canAccessSchoolMonitor || canMonitorFinance ? "Office & More ▾" : "More ▾"}
                {pendingLeavesCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {pendingLeavesCount}
                  </span>
                )}
              </button>
              {officeMenuOpen && (
                <div className="absolute right-0 top-full z-50 mt-1.5 max-h-[70dvh] w-60 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 text-[#0F2942] shadow-xl">
                  <p className="px-2.5 pt-1 pb-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                    Class &amp; Personal
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("weekly-tests");
                      setOfficeMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                      activeTab === "weekly-tests"
                        ? "bg-[#0F2942] text-amber-300"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-amber-600" />
                    Weekly Tests
                  </button>
                  {showResults && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("marks-cards");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "marks-cards"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Award className="h-3.5 w-3.5 text-amber-600" />
                      Marks Cards
                    </button>
                  )}
                  {canAccessCertificates && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("certificates");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "certificates"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
                      Certificates
                    </button>
                  )}
                  {activeTeacher?.formTeacherClass &&
                    activeTeacher.formTeacherClass !== "None" && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("discipline");
                          setOfficeMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                          activeTab === "discipline"
                            ? "bg-[#0F2942] text-amber-300"
                            : "hover:bg-slate-100"
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Discipline ({activeTeacher.formTeacherClass})
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("leave");
                      setOfficeMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                      activeTab === "leave"
                        ? "bg-[#0F2942] text-amber-300"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CalendarCheck2 className="h-3.5 w-3.5" />
                      Leave
                    </span>
                    {pendingLeavesCount > 0 && (
                      <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                        {pendingLeavesCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("salary");
                      setOfficeMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                      activeTab === "salary"
                        ? "bg-[#0F2942] text-amber-300"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    <Banknote className="h-3.5 w-3.5" />
                    My Salary
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("performance");
                      setOfficeMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                      activeTab === "performance"
                        ? "bg-[#0F2942] text-amber-300"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    My Performance
                  </button>
                  {canSeeCalendar && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("calendar");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "calendar"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-amber-600" />
                      Academic Calendar
                    </button>
                  )}
                  {enabled(schoolSession) && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("timetable");
                        setOfficeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                        activeTab === "timetable"
                          ? "bg-[#0F2942] text-amber-300"
                          : "hover:bg-slate-100"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Timetable
                    </button>
                  )}

                  {(canAccessSchoolMonitor || canMonitorFinance) && (
                    <>
                      <div className="my-1.5 border-t border-slate-100" />
                      <p className="px-2.5 pt-0.5 pb-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                        Office &amp; Monitoring
                      </p>
                      {canAccessSchoolMonitor && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab("monitoring");
                              setOfficeMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                              activeTab === "monitoring"
                                ? "bg-[#0F2942] text-amber-300"
                                : "hover:bg-slate-100"
                            }`}
                          >
                            <BarChart3 className="h-3.5 w-3.5" />
                            {isRecordProfile ? "Record Desk" : "School Monitoring"} ({students.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab("strength");
                              setOfficeMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                              activeTab === "strength"
                                ? "bg-[#0F2942] text-amber-300"
                                : "hover:bg-slate-100"
                            }`}
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            Student Strength
                          </button>
                        </>
                      )}
                      {canViewAllStaffPerformance && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("staff-performance");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "staff-performance"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <TrendingUp className="h-3.5 w-3.5" />
                          Staff Performance
                        </button>
                      )}
                      {canManageAdmissions && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("admissions");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "admissions"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Admissions
                        </button>
                      )}
                      {canMonitorFinance && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("finance");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "finance"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          {writeBudget ? "Accounts & Budget" : "Fees & Budget (View)"}
                        </button>
                      )}
                      {canViewSchoolPayroll && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("payroll");
                            setOfficeMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold ${
                            activeTab === "payroll"
                              ? "bg-[#0F2942] text-amber-300"
                              : "hover:bg-slate-100"
                          }`}
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          {canManageFinance ? "School Payroll" : "School Payroll (View)"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          )}
        </div>

        {/* Compact Grouped Mobile Drawer Menu (Zero Duplicates, Strictly Role-Scoped!) */}
        {mobileMenuOpen && (
          <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-white/10 bg-[#0B2034] px-3.5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl md:hidden">
            <div className="space-y-3">
              {/* Group 1: School & Office (Only for Principal, Record Section, Fee Section) */}
              {(canAccessSchoolMonitor || canMonitorFinance) && (
                <div>
                  <p className="px-2.5 pb-1 text-[10px] font-extrabold tracking-widest text-amber-300/80 uppercase">
                    {isPrincipalProfile
                      ? "Principal Office"
                      : isRecordProfile
                        ? "Record Office"
                        : "Accounts Office"}
                  </p>
                  <div className="grid grid-cols-1 gap-0.5">
                    {canAccessSchoolMonitor && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("monitoring");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "monitoring"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <BarChart3 className="h-4 w-4 shrink-0" />
                          <span>
                            {isRecordProfile ? "Record Desk" : "School Monitor"} ({students.length})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("strength");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "strength"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <ClipboardList className="h-4 w-4 shrink-0" />
                          <span>Student Strength</span>
                        </button>
                      </>
                    )}
                    {canViewAllStaffPerformance && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setStaffPerfInitialView("rate");
                            setActiveTab("staff-performance");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "staff-performance" &&
                            staffPerfInitialView === "rate"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-300 hover:bg-white/10"
                          }`}
                        >
                          <Star className="h-4 w-4 shrink-0" />
                          <span>Rate Teachers</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStaffPerfInitialView("overview");
                            setActiveTab("staff-performance");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "staff-performance" &&
                            staffPerfInitialView === "overview"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <TrendingUp className="h-4 w-4 shrink-0" />
                          <span>Staff Performance</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("attendance");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "attendance"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-emerald-200 hover:bg-white/10"
                          }`}
                        >
                          <CalendarCheck2 className="h-4 w-4 shrink-0" />
                          <span>School Attendance Desk</span>
                        </button>
                        {canSeeCalendar && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("calendar");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "calendar"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <CalendarDays className="h-4 w-4 shrink-0" />
                          <span>Academic Calendar</span>
                        </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("awards");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "awards"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <Trophy className="h-4 w-4 shrink-0" />
                          <span>Discipline &amp; Awards</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("hall-of-fame");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "hall-of-fame"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-amber-200 hover:bg-white/10"
                          }`}
                        >
                          <Award className="h-4 w-4 shrink-0" />
                          <span>Hall of Fame</span>
                        </button>
                      </>
                    )}
                    {canViewCertificates && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("certificates");
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                          activeTab === "certificates"
                            ? "bg-amber-500 text-[#0F2942]"
                            : "text-amber-200 hover:bg-white/10"
                        }`}
                      >
                        <FileCheck2 className="h-4 w-4 shrink-0" />
                        <span>
                          {isRecordProfile ? "Certificates Queue" : "Certificates (View)"}
                        </span>
                      </button>
                    )}
                    {canManageAdmissions && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("admissions");
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                          activeTab === "admissions"
                            ? "bg-amber-500 text-[#0F2942]"
                            : "text-amber-200 hover:bg-white/10"
                        }`}
                      >
                        <UserPlus className="h-4 w-4 shrink-0" />
                        <span>New Admissions</span>
                      </button>
                    )}
                    {canMonitorFinance && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("finance");
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                          activeTab === "finance"
                            ? "bg-amber-500 text-[#0F2942]"
                            : "text-emerald-300 hover:bg-white/10"
                        }`}
                      >
                        <Wallet className="h-4 w-4 shrink-0" />
                        <span>
                          {writeBudget ? "Fees & Budget" : "Fees & Budget (View)"}
                        </span>
                      </button>
                    )}
                    {canViewSchoolPayroll && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("payroll");
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                          activeTab === "payroll"
                            ? "bg-amber-500 text-[#0F2942]"
                            : "text-amber-200 hover:bg-white/10"
                        }`}
                      >
                        <Banknote className="h-4 w-4 shrink-0" />
                        <span>
                          {canManageFinance ? "School Payroll" : "School Payroll (View)"}
                        </span>
                      </button>
                    )}
                    {showResults && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("award-roll");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "award-roll"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          <ClipboardList className="h-4 w-4 shrink-0" />
                          <span>Award Rolls {monitorResults ? "(View)" : ""}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("marks-cards");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "marks-cards"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          <Award className="h-4 w-4 shrink-0" />
                          <span>Marks Cards</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Group 2: More Tools (Zero duplicates of Bottom Bar tabs or Home-only ID Approvals!) */}
              <div>
                <p className="px-2.5 pb-1 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">
                  {canAccessSchoolMonitor || canMonitorFinance
                    ? "My Personal Desk"
                    : "More Tools & HR"}
                </p>
                <div className="grid grid-cols-1 gap-0.5">
                  {activeTeacher?.formTeacherClass &&
                    activeTeacher.formTeacherClass !== "None" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("homework");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "homework"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-slate-200 hover:bg-white/10"
                          }`}
                        >
                          <BookOpen className="h-4 w-4 shrink-0" />
                          <span>Homework</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("discipline");
                            setMobileMenuOpen(false);
                          }}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                            activeTab === "discipline"
                              ? "bg-amber-500 text-[#0F2942]"
                              : "text-emerald-200 hover:bg-white/10"
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span>Class Discipline ({activeTeacher.formTeacherClass})</span>
                        </button>
                      </>
                    )}
                  {!canAccessSchoolMonitor && !canMonitorFinance && showResults && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("marks-cards");
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                        activeTab === "marks-cards"
                          ? "bg-amber-500 text-[#0F2942]"
                          : "text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      <Award className="h-4 w-4 shrink-0" />
                      <span>Marks Cards</span>
                    </button>
                  )}
                  {(canAccessSchoolMonitor || canMonitorFinance) && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("homework");
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                        activeTab === "homework"
                          ? "bg-amber-500 text-[#0F2942]"
                          : "text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      <BookOpen className="h-4 w-4 shrink-0" />
                      <span>Homework</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("weekly-tests");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                      activeTab === "weekly-tests"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <ClipboardList className="h-4 w-4 shrink-0" />
                    <span>Weekly Tests</span>
                  </button>
                  {canSeeCalendar && !isPrincipalProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("calendar");
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                        activeTab === "calendar"
                          ? "bg-amber-500 text-[#0F2942]"
                          : "text-amber-200 hover:bg-white/10"
                      }`}
                    >
                      <CalendarDays className="h-4 w-4 shrink-0" />
                      <span>Academic Calendar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("leave");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                      activeTab === "leave"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <CalendarCheck2 className="h-4 w-4 shrink-0" />
                    <span>{isPrincipalProfile ? "Leave & Approvals" : "My Leave"}</span>
                    {pendingLeavesCount > 0 && isPrincipalProfile && (
                      <span className="ml-auto rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        {pendingLeavesCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("salary");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                      activeTab === "salary"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <Banknote className="h-4 w-4 shrink-0" />
                    <span>My Salary Slip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("performance");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                      activeTab === "performance"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <TrendingUp className="h-4 w-4 shrink-0" />
                    <span>My Performance</span>
                  </button>
              {enabled(schoolSession) && <button
                    type="button"
                    onClick={() => {
                      setActiveTab("timetable");
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-semibold ${
                      activeTab === "timetable"
                        ? "bg-amber-500 text-[#0F2942]"
                        : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>My Timetable</span>
                  </button>}
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-white/10 pt-2.5">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
                  Main Site
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-400/25"
                >
                  <LogOut className="h-3.5 w-3.5 text-amber-300" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <div className="w-full flex-1 px-4 py-5 sm:px-6">
        {/* Clean Royal Faculty / Principal Hero Banner — Strictly on Dashboard Home Tab */}
        {activeTab === "profile" && activeTeacher && !editingId && !creatingNew && (
          <div className="no-print mx-auto mb-5 max-w-5xl">
            {(() => {
              const isPrin =
                /\bprincipal\b/i.test(activeTeacher.roleSummary || "") &&
                !/\bvice\s*principal\b/i.test(activeTeacher.roleSummary || "");
              const heroHasFormClass =
                Boolean(activeTeacher.formTeacherClass) &&
                activeTeacher.formTeacherClass !== "None";
              const heroFormClass = heroHasFormClass
                ? activeTeacher.formTeacherClass!.trim()
                : "";
              const heroFormCount = heroFormClass
                ? students.filter((s) => s.currentClass.trim() === heroFormClass)
                    .length
                : 0;
              const heroFormattedClass = heroFormClass
                ? /^(Nursery|LKG|UKG|\d+(st|nd|rd|th))\b/i.test(heroFormClass)
                  ? `Class ${heroFormClass}`
                  : heroFormClass
                : "";

              return (
                <div
                  key={activeTeacher.id}
                  className="relative overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-gradient-to-br from-[#0B2034] via-[#0F2942] to-[#153657] text-white shadow-md"
                >
                  {/* Subtle Royal Gold top hairline */}
                  <div
                    aria-hidden="true"
                    className="h-1 w-full bg-gradient-to-r from-amber-400/20 via-amber-400 to-amber-400/20"
                  />

                  <div className="p-4 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      {/* Identity Block: Portrait + Name + Role */}
                      <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
                        <div className="relative shrink-0">
                          <div className="flex h-15 w-15 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-[#153656] shadow-sm sm:h-17 sm:w-17">
                            {activeTeacher.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={activeTeacher.photoData}
                                alt={activeTeacher.fullName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <User className="h-7 w-7 text-amber-200" />
                            )}
                          </div>
                          <span className="absolute -right-1 -bottom-1 flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-[#0F2942] bg-amber-400 text-[#0F2942]">
                            {isPrin ? (
                              <Award className="h-3 w-3" />
                            ) : (
                              <BadgeCheck className="h-3 w-3" />
                            )}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#0F2942]">
                              {activeTeacher.teacherCode}
                            </span>
                            <span className="inline-flex items-center rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                              Session {schoolSession}
                            </span>
                          </div>

                          <h1 className="font-heading mt-1.5 text-base leading-tight font-extrabold tracking-tight text-white sm:text-xl">
                            {isPrin ? "Principal " : ""}
                            {activeTeacher.fullName}
                          </h1>

                          <p className="mt-0.5 text-xs leading-snug font-medium text-slate-200/90">
                            {isPrin
                              ? "Head of Institution • EMPHSS Bawli"
                              : activeTeacher.roleSummary || "Teaching Faculty"}
                            {activeTeacher.qualification
                              ? ` • ${activeTeacher.qualification}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {/* Clean Action Controls */}
                      <div className="flex shrink-0 flex-col gap-2 lg:items-end">
                        {role === "admin" && teachers.length > 1 && (
                          <div className="w-full lg:w-56">
                            <CustomSelect
                              ariaLabel="Switch Faculty Profile"
                              value={activeTeacher.id}
                              onChange={selectActiveTeacher}
                              size="sm"
                              align="right"
                              options={teachers.map((t) => ({
                                value: t.id,
                                label: t.fullName,
                                badge: t.teacherCode,
                                description:
                                  t.roleSummary || "Teaching Faculty",
                              }))}
                            />
                          </div>
                        )}
                        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
                          <button
                            type="button"
                            onClick={() => setShowIdCardModal(true)}
                            className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-white/18 lg:flex-initial"
                          >
                            <CreditCard className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                            <span>My ID Card</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(activeTeacher)}
                            className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs transition-colors hover:bg-amber-300 lg:flex-initial"
                          >
                            <Pencil className="h-3.5 w-3.5 shrink-0" />
                            <span>Edit Profile</span>
                          </button>
                          {role === "admin" && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setForm(EMPTY_FORM);
                                setMapping(undefined);
                                setCreatingNew(true);
                                setError("");
                                setSuccess("");
                              }}
                              className="inline-flex h-9.5 items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/8 px-3 text-xs font-bold text-white hover:bg-white/18"
                            >
                              <UserPlus className="h-3.5 w-3.5 text-amber-300" />
                              <span>Add New</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Clean At-a-Glance Summary Strip Inside Hero */}
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/12 pt-3 text-[11.5px] font-semibold text-slate-200">
                      {isPrincipalProfile ? (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-amber-300" />
                            <span>
                              <strong className="text-white">{students.length}</strong> Active Students
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-300" />
                            <span>
                              Leaves:{" "}
                              <strong
                                className={
                                  pendingLeavesCount > 0
                                    ? "text-amber-300"
                                    : "text-emerald-300"
                                }
                              >
                                {pendingLeavesCount > 0
                                  ? `${pendingLeavesCount} Pending`
                                  : "All Reviewed"}
                              </strong>
                            </span>
                          </span>
                        </>
                      ) : isRecordProfile || canManageFinance ? (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                            <span>
                              {isRecordProfile
                                ? "Record & Admissions Office"
                                : "Fees, Accounts & Payroll Desk"}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-sky-300" />
                            <span>
                              <strong className="text-white">{students.length}</strong> Active Students
                            </span>
                          </span>
                        </>
                      ) : (
                        <>
                          {heroHasFormClass ? (
                            <span className="inline-flex items-center gap-1.5">
                              <BookOpen className="h-3.5 w-3.5 text-amber-300" />
                              <span>
                                Form Teacher:{" "}
                                <strong className="text-white">
                                  {heroFormattedClass}
                                </strong>{" "}
                                ({heroFormCount} Students)
                              </span>
                            </span>
                          ) : activeTeacher.classesTaught ? (
                            <span className="inline-flex items-center gap-1.5">
                              <BookOpen className="h-3.5 w-3.5 text-amber-300" />
                              <span>
                                Classes:{" "}
                                <strong className="text-white">
                                  {activeTeacher.classesTaught}
                                </strong>
                              </span>
                            </span>
                          ) : null}
                          {activeTeacher.subjects && (
                            <span className="inline-flex items-center gap-1.5">
                              <ClipboardList className="h-3.5 w-3.5 text-sky-300" />
                              <span>
                                Subjects:{" "}
                                <strong className="text-white">
                                  {activeTeacher.subjects}
                                </strong>
                              </span>
                            </span>
                          )}
                          {heroHasFormClass && pendingForMyClass.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-200">
                              {pendingForMyClass.length} ID Approval Pending
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

      {/* TAB 1: Executive Teacher Dashboard & Profile */}
      {activeTab === "profile" && (
        <>
          {activeTeacher && !editingId && !creatingNew ? (
            <div className="mx-auto max-w-5xl space-y-5">
              {success && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{success}</span>
                </div>
              )}

              {role==="teacher"&&enabled(schoolSession)&&activeTeacher.id===verifiedTeacherId&&
                <TimetablePreferences key={activeTeacher.id+schoolSession} session={schoolSession} teacher={activeTeacher.id}/>}
              {/* Clear, Grouped Role-Aware Home Sections */}
              {(() => {
                const hasFormClass =
                  Boolean(activeTeacher.formTeacherClass) &&
                  activeTeacher.formTeacherClass !== "None";
                const ownClass = hasFormClass
                  ? activeTeacher.formTeacherClass!.trim()
                  : activeTeacher.classesTaught.split(",")[0]?.trim() || "";
                const formattedOwnClass = ownClass
                  ? /^(Nursery|LKG|UKG|\d+(st|nd|rd|th))\b/i.test(ownClass)
                    ? `Class ${ownClass}`
                    : ownClass
                  : activeTeacher.classesTaught || "Assigned Classes";
                const classStudentCount = ownClass
                  ? students.filter((s) => s.currentClass.trim() === ownClass).length
                  : students.length;

                // -----------------------------------------------------------
                // 1. PRINCIPAL HOME — Neat Grouped School-Command Workspace
                // -----------------------------------------------------------
                if (isPrincipalProfile) {
                  return (
                    <div className="no-print space-y-5">
                      {/* Section 1: Today's School Command */}
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5">
                          <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                            Today&apos;s School Command
                          </h2>
                          <span className="text-[11px] font-semibold text-slate-400">
                            Daily Overview
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                          <button
                            type="button"
                            onClick={() => setActiveTab("monitoring")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 to-white p-3.5 text-left shadow-xs transition hover:border-amber-400 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                                <BarChart3 className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-amber-500 transition group-hover:translate-x-0.5" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                School Monitor
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Today&apos;s live attendance, fees &amp; staff pulse
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("attendance")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                <CalendarCheck2 className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Attendance Desk
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                All classes daily status &amp; absent alerts
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLeaveInitialSubTab("approvals");
                              setLeavePanelKey((k) => k + 1);
                              setActiveTab("leave");
                            }}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                                <UserCheck className="h-4 w-4" />
                              </span>
                              {pendingLeavesCount > 0 ? (
                                <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  {pendingLeavesCount} Pending
                                </span>
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                              )}
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Leave Approvals
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                {pendingLeavesCount > 0
                                  ? `${pendingLeavesCount} staff request(s) awaiting decision`
                                  : "Review & approve teacher leave requests"}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("strength")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                                <Users className="h-4 w-4" />
                              </span>
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                                {students.length}
                              </span>
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Student Strength
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Class-wise active count, Van &amp; Local list
                              </p>
                            </div>
                          </button>
                        </div>
                      </section>

                      {/* Section 2: Staff Evaluation & Academics */}
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5">
                          <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                            Staff Evaluation &amp; Academics
                          </h2>
                          <span className="text-[11px] font-semibold text-amber-700">
                            1-Tap Rating
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setStaffPerfInitialView("rate");
                            setActiveTab("staff-performance");
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300/90 bg-gradient-to-r from-[#0F2942] via-[#153657] to-[#0F2942] px-4 py-3.5 text-left text-white shadow-sm transition hover:brightness-110"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
                              <Star className="h-5 w-5 fill-amber-300 text-amber-300" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-white">
                                Rate Teachers
                              </p>
                              <p className="truncate text-[11px] font-medium text-amber-100/90">
                                Give 1–5 Principal Rating • Updates Teacher ID &amp; Progress Bar
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-[#0F2942]">
                            Rate Now
                            <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </button>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={() => {
                              setStaffPerfInitialView("overview");
                              setActiveTab("staff-performance");
                            }}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                              <TrendingUp className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                Staff Performance
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Punctuality, Ratings &amp; Exam progress
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("award-roll")}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                              <ClipboardList className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                Award Rolls
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Inspect class exam marks &amp; results
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("awards")}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                              <Trophy className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                Discipline &amp; Awards
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Student &amp; Teacher of the Year desk
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>
                        </div>
                      </section>

                      {/* Section 3: Office & Finance Oversight */}
                      {(canMonitorFinance || canViewSchoolPayroll) && (
                        <section className="space-y-2.5">
                          <div className="flex items-center justify-between px-0.5">
                            <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                              Office &amp; Finance (Read-Only View)
                            </h2>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                            {canMonitorFinance && (
                              <button
                                type="button"
                                onClick={() => setActiveTab("finance")}
                                className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35"
                              >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                  <Wallet className="h-4.5 w-4.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                    Fees &amp; Budget
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                    Fee collection &amp; daily expenses
                                  </p>
                                </div>
                              </button>
                            )}
                            {canViewSchoolPayroll && (
                              <button
                                type="button"
                                onClick={() => setActiveTab("payroll")}
                                className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35"
                              >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                  <Banknote className="h-4.5 w-4.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                    School Payroll
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                    Monthly staff salary register
                                  </p>
                                </div>
                              </button>
                            )}
                            {canSeeCalendar && (
                              <button
                                type="button"
                                onClick={() => setActiveTab("calendar")}
                                className="group col-span-2 flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 sm:col-span-1"
                              >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                                  <CalendarDays className="h-4.5 w-4.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                    Academic Calendar
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                    Exams, holidays &amp; annual dates
                                  </p>
                                </div>
                              </button>
                            )}
                          </div>
                        </section>
                      )}
                    </div>
                  );
                }

                // -----------------------------------------------------------
                // 2. RECORD OFFICE / ACCOUNTANT HOME — Office Desk + Personal HR
                // -----------------------------------------------------------
                if (isRecordProfile || canManageFinance) {
                  return (
                    <div className="no-print space-y-5">
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5">
                          <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                            {isRecordProfile
                              ? "Record Office Workspace"
                              : "Accounts & Payroll Workspace"}
                          </h2>
                          <span className="text-[11px] font-semibold text-slate-400">
                            Daily Desk
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                          {isRecordProfile ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveTab("monitoring")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/60 to-white p-3.5 text-left shadow-xs transition hover:border-amber-400"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                                    <BarChart3 className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-amber-500 transition group-hover:translate-x-0.5" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Record Desk
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Student search, 360° profiles &amp; register
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("certificates")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                    <FileCheck2 className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Certificates Queue
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Issue Bonafide, Character &amp; TC records
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("admissions")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                                    <UserPlus className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Admissions
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Review &amp; process admission enquiries
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("strength")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                                    <Users className="h-4 w-4" />
                                  </span>
                                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">
                                    {students.length}
                                  </span>
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Student Strength
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Class-wise enrollment &amp; van list
                                  </p>
                                </div>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveTab("finance")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/60 to-white p-3.5 text-left shadow-xs transition hover:border-emerald-400"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                                    <Wallet className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-emerald-600 transition group-hover:translate-x-0.5" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Accounts &amp; Budget
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Collect fees, receipts &amp; daily budget
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("payroll")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                    <Banknote className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    School Payroll
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Staff attendance, advances &amp; salary slips
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("monitoring")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                    <BarChart3 className="h-4 w-4" />
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    School Monitor
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Live daily overview &amp; student lookup
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab("strength")}
                                className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35"
                              >
                                <div className="flex w-full items-center justify-between">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                                    <Users className="h-4 w-4" />
                                  </span>
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                                    {students.length}
                                  </span>
                                </div>
                                <div>
                                  <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                    Student Strength
                                  </p>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                    Active class &amp; transport headcount
                                  </p>
                                </div>
                              </button>
                            </>
                          )}
                        </div>
                      </section>

                      {/* Personal HR Strip */}
                      <section className="space-y-2.5">
                        <h2 className="px-0.5 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                          My Profile &amp; HR
                        </h2>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={() => setActiveTab("performance")}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                              <TrendingUp className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                My Performance
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Punctuality &amp; Principal Rating progress
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("salary")}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                              <Wallet className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                My Salary Slip
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Monthly pay slip &amp; deductions
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab("leave")}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                              <CalendarCheck2 className="h-4.5 w-4.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                Leave Desk
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                Apply for leave &amp; track status
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                          </button>
                        </div>
                      </section>
                    </div>
                  );
                }

                // -----------------------------------------------------------
                // 3. TEACHING FACULTY HOME — Crystal-Clear 3-Section Layout
                // -----------------------------------------------------------
                return (
                  <div className="no-print space-y-5">
                    {/* Section 1: Daily Classroom Work */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between px-0.5">
                        <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                          Daily Classroom Work
                        </h2>
                        {hasFormClass && (
                          <span className="rounded-full bg-[#0F2942]/8 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                            {formattedOwnClass} • {classStudentCount} Students
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                        {/* Card 1: My Students */}
                        <button
                          type="button"
                          onClick={() => setActiveTab("students")}
                          className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                              <Users className="h-4 w-4" />
                            </span>
                            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold text-sky-800">
                              {classStudentCount}
                            </span>
                          </div>
                          <div>
                            <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                              {hasFormClass ? formattedOwnClass : "My Students"}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                              View student list, roll nos &amp; parent details
                            </p>
                          </div>
                        </button>

                        {/* Card 2: Daily Attendance (Form Teachers) OR Homework (Subject Teachers) */}
                        {hasFormClass ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab("attendance")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/60 to-white p-3.5 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                                <CalendarCheck2 className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-emerald-600 transition group-hover:translate-x-0.5" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Daily Attendance
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                                Mark today&apos;s Present &amp; Absent roll call
                              </p>
                            </div>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveTab("homework")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/60 to-white p-3.5 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                                <BookOpen className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-emerald-600 transition group-hover:translate-x-0.5" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Homework Diary
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                                Assign daily work &amp; upload HD photos
                              </p>
                            </div>
                          </button>
                        )}

                        {/* Card 3: Homework (Form Teachers) OR Award Rolls (Subject Teachers) */}
                        {hasFormClass ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab("homework")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                                <BookOpen className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Homework Diary
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Send class work &amp; full-HD photo sheets
                              </p>
                            </div>
                          </button>
                        ) : showResults ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab("award-roll")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                                <ClipboardList className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Award Rolls
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Enter &amp; print subject exam marks
                              </p>
                            </div>
                          </button>
                        ) : null}

                        {/* Card 4: ID Approvals (Form Teachers) OR Weekly Tests (Subject Teachers) */}
                        {hasFormClass ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab("approvals")}
                            className={`group flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left shadow-xs transition hover:shadow-sm ${
                              pendingForMyClass.length > 0
                                ? "border-amber-300 bg-amber-50/50 hover:border-amber-400"
                                : "border-slate-200/90 bg-white hover:border-[#0F2942]/35"
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                <CheckCircle2 className="h-4 w-4" />
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                  pendingForMyClass.length > 0
                                    ? "bg-amber-500 text-white"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {pendingForMyClass.length} Pending
                              </span>
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                ID Approvals
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Verify &amp; approve new student ID forms
                              </p>
                            </div>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveTab("weekly-tests")}
                            className="group flex flex-col justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-xs transition hover:border-[#0F2942]/35 hover:shadow-sm"
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                <BarChart3 className="h-4 w-4" />
                              </span>
                              <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                            </div>
                            <div>
                              <p className="text-[13px] font-extrabold text-[#0F2942] sm:text-sm">
                                Weekly Tests
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                Record class test scores &amp; progress
                              </p>
                            </div>
                          </button>
                        )}
                      </div>
                    </section>

                    {/* Section 2: Exams, Marks & Discipline (Form Teachers see all 4; Subject Teachers see Marks Cards + Calendar) */}
                    {(hasFormClass || showResults || canSeeCalendar) && (
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between px-0.5">
                          <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                            {hasFormClass
                              ? "Exams, Tests & Discipline"
                              : "Results & School Schedule"}
                          </h2>
                          <span className="text-[11px] font-semibold text-slate-400">
                            Academic Tools
                          </span>
                        </div>

                        <div
                          className={`grid gap-2.5 ${
                            hasFormClass
                              ? "grid-cols-2 lg:grid-cols-4"
                              : "grid-cols-2 sm:grid-cols-3"
                          }`}
                        >
                          {hasFormClass && showResults && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("award-roll")}
                              className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                                <ClipboardList className="h-4.5 w-4.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                  Award Rolls
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                  Enter &amp; print exam marks
                                </p>
                              </div>
                            </button>
                          )}

                          {hasFormClass && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("weekly-tests")}
                              className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                <BarChart3 className="h-4.5 w-4.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                  Weekly Tests
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                  Record weekly test marks
                                </p>
                              </div>
                            </button>
                          )}

                          {hasFormClass && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("discipline")}
                              className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Star className="h-4.5 w-4.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                  Discipline
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                  Monthly student rating
                                </p>
                              </div>
                            </button>
                          )}

                          {showResults && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("marks-cards")}
                              className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                <Award className="h-4.5 w-4.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                  Marks Cards
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                  Student report cards
                                </p>
                              </div>
                            </button>
                          )}

                          {!hasFormClass && canSeeCalendar && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("calendar")}
                              className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                                <CalendarDays className="h-4.5 w-4.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                                  Calendar
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                  Exams &amp; holiday dates
                                </p>
                              </div>
                            </button>
                          )}
                        </div>
                      </section>
                    )}

                    {/* Section 3: My Profile, Performance & HR */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between px-0.5">
                        <h2 className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                          My Profile &amp; HR
                        </h2>
                        <span className="text-[11px] font-semibold text-slate-400">
                          Personal Record
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab("performance")}
                          className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                        >
                          <span className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                            <TrendingUp className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                              My Performance
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                              Punctuality, Principal Rating &amp; Exam progress
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("salary")}
                          className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                        >
                          <span className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                            <Wallet className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                              My Salary
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                              Monthly pay slip, leaves &amp; attendance
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("leave")}
                          className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left shadow-2xs transition hover:border-[#0F2942]/35 hover:shadow-xs"
                        >
                          <span className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                            <CalendarCheck2 className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                              Leave Desk
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                              Apply for leave &amp; check approval status
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
                        </button>
                      </div>
                    </section>
                  </div>
                );
              })()}

              {/* Staff Notices & Official Circulars */}
              <div className="no-print">
                <TeacherStaffNoticesBoard />
              </div>

              {/* Official Teacher / Principal Digital ID Card Modal */}
              {showIdCardModal && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
                  onClick={() => setShowIdCardModal(false)}
                >
                  <div
                    className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-5 w-5 text-[#0F2942]" />
                        <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
                          Official Faculty ID Card
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowIdCardModal(false)}
                        aria-label="Close ID Card"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <IdCardPreview
                      card={{
                        type: "teacher",
                        idNumber: activeTeacher.teacherCode,
                        name: activeTeacher.fullName,
                        photoData: activeTeacher.photoData,
                        primaryBadge: activeTeacher.qualification,
                        sessionOrRole:
                          activeTeacher.roleSummary || "Teaching Faculty",
                        fields: [
                          {
                            label: "Designation",
                            value: activeTeacher.roleSummary || "Teaching Faculty",
                          },
                          {
                            label: "Primary Subject",
                            value:
                              activeTeacher.subjects
                                ?.split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)[0] || "",
                          },
                          {
                            label: "Qualification",
                            value: activeTeacher.qualification || "Faculty",
                          },
                          {
                            label: "Father's Name",
                            value: activeTeacher.fatherName || "—",
                          },
                          {
                            label: "Mobile Number",
                            value: activeTeacher.mobileNumber,
                          },
                          {
                            label: "Address",
                            value: activeTeacher.address || "Bawli",
                          },
                        ],
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-xl">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                {/* Clean Executive Header Banner */}
                <div className="flex items-center justify-between gap-3 border-b-4 border-amber-500 bg-gradient-to-r from-[#0F2942] to-[#173E63] px-4 py-3.5 text-white sm:px-6 sm:py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-xs">
                      {editingId ? (
                        <Pencil className="h-5 w-5" />
                      ) : (
                        <UserPlus className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
                        {editingId && activeTeacher
                          ? `Faculty ID • ${activeTeacher.teacherCode}`
                          : "EMPHSS Faculty Registration"}
                      </p>
                      <h2 className="font-heading truncate text-base font-extrabold text-white sm:text-lg">
                        {editingId
                          ? "Edit Teacher Profile"
                          : "Create Teacher Profile & ID"}
                      </h2>
                    </div>
                  </div>

                  {(editingId || (creatingNew && activeTeacher)) && (
                    <button
                      type="button"
                      onClick={cancelEdit}
                      aria-label="Close Edit Form"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="p-4 sm:p-6">
              {error && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{success}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Section 1: Teacher Photograph (Sleek Horizontal Passport Card) */}
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/75 p-3.5 sm:gap-4 sm:p-4">
                  <label
                    htmlFor="teacher-photo"
                    className="flex h-20 w-16 shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white shadow-2xs transition hover:border-[#0F2942]"
                  >
                    {photoLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin text-[#0F2942]" />
                    ) : form.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={form.photoData}
                        alt="Teacher preview"
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <Camera className="h-6 w-6 text-slate-400" />
                    )}
                    <input
                      id="teacher-photo"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                  <div className="min-w-0 flex-1">
                    <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      Teacher Photograph
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      Clear passport photo for your official EMPHSS Faculty ID Card.
                    </p>
                    <label
                      htmlFor="teacher-photo"
                      className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11.5px] font-extrabold text-amber-300 shadow-2xs transition hover:bg-[#163B5E]"
                    >
                      <Camera className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {photoLoading
                          ? "Processing..."
                          : form.photoData
                            ? "Change Photo"
                            : "Upload Photo"}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Section 2: Personal & Contact Details */}
                <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4">
                  <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                    Personal &amp; Contact Details
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      autoCorrect="off"
                      spellCheck={false}
                      value={form.fullName}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          fullName: e.target.value,
                        }))
                      }
                      onBlur={() =>
                        setForm((p) => ({
                          ...p,
                          fullName: p.fullName.toUpperCase(),
                        }))
                      }
                      placeholder="Enter full name"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Father&apos;s Name *
                      </label>
                      <input
                        type="text"
                        autoCorrect="off"
                        spellCheck={false}
                        value={form.fatherName}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            fatherName: e.target.value,
                          }))
                        }
                        onBlur={() =>
                          setForm((p) => ({
                            ...p,
                            fatherName: p.fatherName.toUpperCase(),
                          }))
                        }
                        placeholder="Enter father's name"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mother&apos;s Name *
                      </label>
                      <input
                        type="text"
                        autoCorrect="off"
                        spellCheck={false}
                        value={form.motherName}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            motherName: e.target.value,
                          }))
                        }
                        onBlur={() =>
                          setForm((p) => ({
                            ...p,
                            motherName: p.motherName.toUpperCase(),
                          }))
                        }
                        placeholder="Enter mother's name"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Address / Village *
                    </label>
                    <input
                      type="text"
                      autoCorrect="off"
                      spellCheck={false}
                      value={form.address}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          address: e.target.value,
                        }))
                      }
                      onBlur={() =>
                        setForm((p) => ({
                          ...p,
                          address: p.address.toUpperCase(),
                        }))
                      }
                      placeholder="e.g. Bawli / village name"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Mobile Number *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={form.mobileNumber}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            mobileNumber: e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 10),
                          }))
                        }
                        placeholder="10-digit mobile number"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Qualification *
                      </label>
                      <input
                        type="text"
                        value={form.qualification}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            qualification: e.target.value,
                          }))
                        }
                        placeholder="e.g. M.Sc., B.Ed."
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                      />
                    </div>
                  </div>
                </div>

                {/* Section 3: Subjects, Classes & Staff Assignment */}
                <div className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5 sm:p-4">
                  <p className="text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                    Teaching Subjects &amp; Classes
                  </p>

                  {/* Locked Staff Role & Form Teacher Strip for Non-Admin Teachers */}
                  {role !== "admin" ? (
                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F2942]/8 text-[#0F2942]">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                            Staff Role (Admin Only)
                          </p>
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            {form.roleSummary || "Teaching Faculty"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                            Form Teacher Class
                          </p>
                          <p className="truncate text-xs font-extrabold text-[#0F2942]">
                            {form.formTeacherClass &&
                            form.formTeacherClass !== "None"
                              ? `Class ${form.formTeacherClass}`
                              : "Not Assigned"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Designation / Staff Role *
                        </label>
                        <CustomSelect
                          ariaLabel="Designation / Staff Role"
                          value={
                            STAFF_ROLE_OPTIONS.some(
                              (r) => r.value === form.roleSummary
                            )
                              ? form.roleSummary
                              : "Teaching Faculty"
                          }
                          onChange={(val) =>
                            setForm((p) => ({ ...p, roleSummary: val }))
                          }
                          options={STAFF_ROLE_OPTIONS}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Form Teacher Of (Optional)
                        </label>
                        <CustomSelect
                          ariaLabel="Form Teacher Of (Optional)"
                          align="right"
                          value={
                            form.formTeacherClass === "None"
                              ? "None"
                              : parseClassSelection(form.formTeacherClass)
                                  .baseClass
                          }
                          options={[
                            {
                              value: "None",
                              label: "None (Not a Form Teacher)",
                            },
                            ...BASE_CLASS_ORDER.map((cls) => ({
                              value: cls,
                              label: `Form Teacher — Class ${cls}`,
                              badge: hasSectionSplitForClass(
                                cls,
                                visibleClasses
                              )
                                ? "Sec A / B"
                                : cls === "11th" || cls === "12th"
                                  ? "Arts / Medical"
                                  : undefined,
                            })),
                          ]}
                          onChange={(base) => {
                            let nextFull = "None";
                            if (hasSectionSplitForClass(base, visibleClasses)) {
                              nextFull = formatFullClassName(base, "Section A");
                            } else if (base === "11th" || base === "12th") {
                              nextFull = formatFullClassName(base, "Medical");
                            } else if (base !== "None") {
                              nextFull = base;
                            }
                            setForm((p) => ({
                              ...p,
                              formTeacherClass: nextFull,
                              selectedClasses:
                                nextFull !== "None" &&
                                !p.selectedClasses.includes(nextFull)
                                  ? [...p.selectedClasses, nextFull]
                                  : p.selectedClasses,
                            }));
                          }}
                        />

                        {hasSectionSplitForClass(
                          parseClassSelection(form.formTeacherClass).baseClass,
                          visibleClasses
                        ) && (
                          <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
                            <span className="pl-2 text-xs font-bold text-slate-500">
                              Section:
                            </span>
                            <div className="grid flex-1 grid-cols-2 gap-1.5">
                              {CLASS_SECTIONS.map((sec) => {
                                const base = parseClassSelection(
                                  form.formTeacherClass
                                ).baseClass;
                                const full = formatFullClassName(base, sec);
                                const active = form.formTeacherClass === full;
                                return (
                                  <button
                                    key={sec}
                                    type="button"
                                    onClick={() =>
                                      setForm((p) => ({
                                        ...p,
                                        formTeacherClass: full,
                                        selectedClasses:
                                          p.selectedClasses.includes(full)
                                            ? p.selectedClasses
                                            : [...p.selectedClasses, full],
                                      }))
                                    }
                                    className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                                      active
                                        ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                        : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                                    }`}
                                  >
                                    {sec}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {(parseClassSelection(form.formTeacherClass)
                          .baseClass === "11th" ||
                          parseClassSelection(form.formTeacherClass)
                            .baseClass === "12th") && (
                          <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
                            <span className="pl-2 text-xs font-bold text-slate-500">
                              Stream:
                            </span>
                            <div className="grid flex-1 grid-cols-2 gap-1.5">
                              {HIGHER_SECONDARY_STREAMS.map((stream) => {
                                const base = parseClassSelection(
                                  form.formTeacherClass
                                ).baseClass;
                                const full = formatFullClassName(base, stream);
                                const active = form.formTeacherClass === full;
                                return (
                                  <button
                                    key={stream}
                                    type="button"
                                    onClick={() =>
                                      setForm((p) => ({
                                        ...p,
                                        formTeacherClass: full,
                                        selectedClasses:
                                          p.selectedClasses.includes(full)
                                            ? p.selectedClasses
                                            : [...p.selectedClasses, full],
                                      }))
                                    }
                                    className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                                      active
                                        ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                        : "bg-slate-50 text-slate-700 hover:bg-slate-100"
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
                    </div>
                  )}

                  {/* Primary & Secondary Subjects + Classes (Editable when Admin enables Teacher Subject & Class Editing) */}
                  {role !== "admin" && editingId && !teacherProfileSubjectsOpen ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5 font-extrabold text-[#0F2942]">
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                        <span>Subjects &amp; Classes Locked by School Admin</span>
                      </p>
                      <p className="mt-1">
                        <strong>Subjects:</strong> {form.subjects || "—"}
                      </p>
                      <p className="mt-0.5">
                        <strong>Classes:</strong>{" "}
                        {form.selectedClasses.join(", ") || "Awaiting timetable"}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        You can still update your Photo, Contact Details, Qualification, and PIN anytime. Ask School Admin if you need subject or class changes.
                      </p>
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const list = form.subjects
                          .split(",")
                          .map((x) => x.trim().toUpperCase())
                          .filter(Boolean);
                        const primarySub = list[0] || "";
                        const secondarySub = list[1] || "";
                        const choices = Array.from(
                          new Set([
                            ...TEACHER_SUBJECT_OPTIONS.map((s) => s.toUpperCase()),
                            ...list,
                          ])
                        );
                        const updateSubjects = (p: string, s: string) => {
                          const next = [p, p ? s : ""].filter(Boolean).join(", ");
                          setForm((prev) => ({ ...prev, subjects: next }));
                        };
                        return (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <div className="mb-1 flex items-center justify-between">
                                  <span className="text-xs font-bold text-[#0F2942]">
                                    Primary Subject *
                                  </span>
                                  <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-900">
                                    Shown on ID
                                  </span>
                                </div>
                                <CustomSelect
                                  ariaLabel="Primary Subject"
                                  value={primarySub}
                                  options={[
                                    { value: "", label: "Select Primary Subject" },
                                    ...choices.map((value) => ({
                                      value,
                                      label: value,
                                    })),
                                  ]}
                                  onChange={(v) =>
                                    updateSubjects(
                                      v,
                                      v === secondarySub ? "" : secondarySub
                                    )
                                  }
                                />
                              </div>
                              <div>
                                <div className="mb-1 flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-700">
                                    Secondary Subject
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-400">
                                    Optional
                                  </span>
                                </div>
                                <CustomSelect
                                  ariaLabel="Secondary Subject"
                                  disabled={!primarySub}
                                  align="right"
                                  value={primarySub ? secondarySub : ""}
                                  options={[
                                    { value: "", label: "None (Only 1 Subject)" },
                                    ...choices
                                      .filter((s) => s !== primarySub)
                                      .map((value) => ({
                                        value,
                                        label: value,
                                      })),
                                  ]}
                                  onChange={(v) => updateSubjects(primarySub, v)}
                                />
                              </div>
                            </div>
                            <p className="text-[11px] leading-snug text-slate-500">
                              Your <strong>Primary Subject</strong> appears on your official ID Card, and both subjects help plan next session&apos;s Smart Timetable.
                            </p>
                          </div>
                        );
                      })()}

                      {/* Classes You Can Teach — Clean Multi-Select Dropdown (Dynamic Active Classes Only!) */}
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#0F2942]">
                          Classes You Teach
                        </label>
                        <button
                          type="button"
                          onClick={() => setClassesDropdownOpen((p) => !p)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white py-2.5 pr-2.5 pl-3.5 text-left text-sm transition-all ${
                            classesDropdownOpen
                              ? "border-[#0F2942] shadow-sm ring-2 ring-[#0F2942]/15"
                              : "border-slate-300 shadow-2xs hover:border-[#0F2942]/50"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span
                              className={`block truncate ${
                                form.selectedClasses.length === 0
                                  ? "text-xs font-normal text-slate-400"
                                  : "text-xs font-bold text-[#0F2942] sm:text-sm"
                              }`}
                            >
                              {form.selectedClasses.length > 0
                                ? form.selectedClasses.join(", ")
                                : /principal|accountant|fee|record|office|admin/i.test(
                                      form.roleSummary
                                    )
                                  ? "Optional — Tap if you also teach classes"
                                  : "Tap to select the classes you teach"}
                            </span>
                            {form.selectedClasses.length > 0 && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                {form.selectedClasses.length} Selected
                              </span>
                            )}
                          </div>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-all ${
                              classesDropdownOpen
                                ? "rotate-180 bg-[#0F2942] text-amber-400"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            <ChevronDown className="h-3.5 w-3.5 stroke-[2.5]" />
                          </span>
                        </button>

                        {classesDropdownOpen && (
                          <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                              {visibleClasses.map((cls) => {
                                const selected = form.selectedClasses.includes(cls);
                                return (
                                  <button
                                    key={cls}
                                    type="button"
                                    onClick={() => toggleClass(cls)}
                                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                                      selected
                                        ? "border-[#0F2942] bg-[#0F2942] text-white shadow-2xs"
                                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0F2942]/40"
                                    }`}
                                  >
                                    <span className="truncate">{cls}</span>
                                    {selected && (
                                      <Check className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({ ...p, selectedClasses: [] }))
                                }
                                className="text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                              >
                                Clear All
                              </button>
                              <button
                                type="button"
                                onClick={() => setClassesDropdownOpen(false)}
                                className="rounded-lg bg-[#0F2942] px-3 py-1 text-xs font-bold text-amber-300"
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <TeachingFields key={editingId || "new"} id={editingId} classes={form.selectedClasses} onChange={setMapping}/>
                {!editingId && hasPendingPin ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      Personal Teacher PIN set &amp; confirmed! Your PIN will be
                      saved permanently with your Teacher ID.
                    </span>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {editingId
                        ? "Update Personal Teacher PIN (Optional)"
                        : "Personal Teacher PIN * (4–32 chars)"}
                    </label>
                    <input
                      type="password"
                      minLength={4}
                      maxLength={32}
                      value={form.pin}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, pin: e.target.value }))
                      }
                      placeholder={
                        editingId
                          ? "Leave blank to keep current PIN"
                          : "Set a private PIN only you know"
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                    />
                  </div>
                )}

                <div
                  className={
                    editingId || (creatingNew && activeTeacher)
                      ? "grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3.5"
                      : "pt-2"
                  }
                >
                  {(editingId || (creatingNew && activeTeacher)) && (
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0A1D32] to-[#163B5E] px-4 text-xs font-extrabold whitespace-nowrap text-amber-300 shadow-sm transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60 sm:text-sm"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : editingId ? (
                      <span>Save Changes</span>
                    ) : (
                      <span>Submit &amp; Generate ID</span>
                    )}
                  </button>
                </div>
              </form>
                </div>
            </div>
          </div>
          )}
        </>
      )}

      {/* TAB: New Admissions (Principal & Record Section ONLY — Open/Close strictly Principal & Admin) */}
      {activeTab === "admissions" && canManageAdmissions && (
        <AdmissionsManagerClient allowOpenClose={isPrincipalProfile} />
      )}

      {activeTab === "finance" && canMonitorFinance && (
        <AdminFeesBudgetHub readOnly={!writeBudget} />
      )}

      {activeTab === "salary" && (
        <div className="mb-6">
          <TeacherSalaryPanel
            mode="my-salary"
            previewTeacherId={activeTeacher?.id}
          />
        </div>
      )}

      {activeTab === "payroll" && canViewSchoolPayroll && (
        <div className="mb-6">
          <TeacherSalaryPanel
            mode="manage"
            previewRoleSummary={
              role === "admin" ? activeTeacher?.roleSummary : undefined
            }
          />
        </div>
      )}

      {activeTab === "performance" && (
        <div className="mb-6">
          <TeacherPerformanceDashboard
            mode="self"
            teacherIdFilter={activeTeacher?.id}
          />
        </div>
      )}

      {activeTab === "staff-performance" && canViewAllStaffPerformance && (
        <div className="mb-6">
          <TeacherPerformanceDashboard
            mode="manage"
            initialView={staffPerfInitialView}
          />
        </div>
      )}

      {/* TAB: Student Attendance (Principal: Full School Command Desk; Form Teacher: 15-Sec Daily Roll Call) */}
      {activeTab === "attendance" &&
        (isPrincipalProfile ? (
          <div className="mb-6">
            <AdminAttendanceCommandDesk />
          </div>
        ) : activeTeacher?.formTeacherClass &&
          activeTeacher.formTeacherClass !== "None" ? (
          <div className="mb-6">
            <ClassAttendanceDesk
              initialClassName={activeTeacher.formTeacherClass}
            />
          </div>
        ) : null)}

      {/* TAB: Form Teacher Monthly Discipline Rating Desk */}
      {activeTab === "discipline" &&
        activeTeacher?.formTeacherClass &&
        activeTeacher.formTeacherClass !== "None" && (
          <div className="mb-6">
            <TeacherDisciplineDesk sessionYear={schoolSession}
              formTeacherClass={activeTeacher.formTeacherClass}
            />
          </div>
        )}

      {activeTab === "timetable" && enabled(schoolSession) && <SchoolTimetable key={schoolSession}/>}
      {activeTab === "calendar" && canSeeCalendar && <AcademicCalendar />}

      {/* TAB: Principal Private Discipline Leaderboard & Live Voting Monitor */}
      {activeTab === "awards" && isPrincipalProfile && (
        <div className="mb-6">
          <AdminAwardsCenterClient readOnly />
        </div>
      )}

      {/* TAB: Principal Live Hall of Fame View */}
      {activeTab === "hall-of-fame" && isPrincipalProfile && (
        <div className="mb-6">
          <HallOfFameClient />
        </div>
      )}

      {/* TAB: Student Strength Register (Principal, Record Office, Fee Section) */}
      {activeTab === "strength" && canAccessSchoolMonitor && (
        <div className="mb-6">
          <StudentStrengthClient />
        </div>
      )}

      {/* TAB: Class Homework Diary */}
      {activeTab === "homework" && (
        <div className="mb-6">
          <TeacherHomeworkPanel
            allowedClasses={parseTeacherAllowedClasses(
              activeTeacher?.formTeacherClass,
              activeTeacher?.classesTaught
            )}
            isAdmin={role === "admin"}
            teacherId={activeTeacher?.id}
            formTeacherClass={activeTeacher?.formTeacherClass}
            canMonitorAll={canAccessSchoolMonitor}
          />
        </div>
      )}

      {/* TAB: Weekly Tests & Form Teacher Auto-Merged Master Award Roll */}
      {activeTab === "weekly-tests" && (
        <div className="mb-6">
          <TeacherWeeklyTestPanel />
        </div>
      )}

      {/* TAB: Record Office Certificate Requests (Mr. Khalid Full; Principal Read-Only) */}
      {activeTab === "certificates" && canViewCertificates && (
        <div className="mb-6">
          <RecordCertificateQueuePanel readOnly={!isRecordProfile} />
        </div>
      )}

      {/* TAB: Teacher Leave & Principal Approvals */}
      {activeTab === "leave" && (
        <div className="mb-6">
          <TeacherLeavePanel
            key={leavePanelKey}
            initialSubTab={isPrincipalProfile ? "approvals" : leaveInitialSubTab}
            mode="teacher"
            forceHideApprovals={!isPrincipalProfile}
            onPendingCountChange={setPendingLeavesCount}
          />
        </div>
      )}

      {/* TAB: Executive & Office School Monitoring (Principal & Office/Administrative Staff Only) */}
      {activeTab === "monitoring" && canAccessSchoolMonitor && activeTeacher && (
        <SchoolMonitoringTab
          viewerName={activeTeacher.fullName}
          viewerRole={activeTeacher.roleSummary || "Principal"}
          teachers={teachers}
          students={students}
          pendingStudents={pendingStudents}
          isAdminViewer={role === "admin"}
          activeTeacherId={activeTeacher.id}
          onSelectTeacher={selectActiveTeacher}
          onStudentPhotoUpdated={(studentId, photoData) => {
            setStudents((prev) =>
              prev.map((s) =>
                s.id === studentId ? { ...s, photoData } : s
              )
            );
          }}
          onTeacherPhotoUpdated={(teacherId, photoData) => {
            setTeachers((prev) =>
              prev.map((t) =>
                t.id === teacherId ? { ...t, photoData } : t
              )
            );
          }}
          onNavigate={(tab) => {
            if (tab === "leave-approvals") {
              setLeaveInitialSubTab("approvals");
              setLeavePanelKey((k) => k + 1);
              setActiveTab("leave");
            } else {
              setActiveTab(tab);
            }
          }}
        />
      )}

      {/* TAB 2: Pending Student Approvals (Form Teacher Only) */}
      {activeTab === "approvals" && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F2942]">
                Pending Student Approvals
                {activeTeacher?.formTeacherClass
                  ? ` — Class ${activeTeacher.formTeacherClass}`
                  : ""}
              </h2>
              <p className="text-xs text-slate-500">
                Verify newly submitted students for your Form Teacher class.
                Approved students move to the official register &amp; Award Roll;
                fake entries can be deleted immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {role === "admin" && teachers.length > 0 && (
                <CustomSelect
                  ariaLabel="Select Teacher for Approvals"
                  value={activeTeacher?.id ?? ""}
                  onChange={selectActiveTeacher}
                  size="sm"
                  className="w-full sm:w-64"
                  options={teachers.map((t) => ({
                    value: t.id,
                    label: t.fullName,
                    badge: t.formTeacherClass || "No Class",
                    description: t.formTeacherClass
                      ? `Form Teacher: Class ${t.formTeacherClass}`
                      : "Subject Teacher Only",
                  }))}
                />
              )}
              {pendingForMyClass.length > 0 && (
                <button
                  type="button"
                  disabled={approvalBusyId !== null}
                  onClick={() => handleApprovalAction("approve_all")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Approve All ({pendingForMyClass.length})
                </button>
              )}
            </div>
          </div>

          {!activeTeacher?.formTeacherClass ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Select your <strong>Form Teacher Of (1st Period Class)</strong> in
              &ldquo;My Profile &amp; ID Card&rdquo; to verify student
              submissions for your class.
            </div>
          ) : pendingForMyClass.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <p className="font-heading mt-3 text-base font-bold text-[#0F2942]">
                All Caught Up!
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No pending student registrations for Class{" "}
                {activeTeacher.formTeacherClass}.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pendingForMyClass.map((stu) => (
                <div
                  key={stu.id}
                  className="flex flex-col justify-between rounded-3xl border border-amber-300 bg-white p-4 shadow-xs ring-1 ring-amber-200/50"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-slate-400 shadow-2xs">
                        {stu.photoData ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            loading="lazy" decoding="async" fetchPriority="low"
                            src={stu.photoData}
                            alt={stu.studentName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
                            Pending Approval
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-bold text-[#0F2942]">
                            {stu.referenceId}
                          </span>
                          <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                            Class {stu.currentClass}
                            {stu.rollNumber ? ` • Roll ${stu.rollNumber}` : ""}
                          </span>
                        </div>
                        <h3 className="font-heading mt-1.5 truncate text-base font-extrabold text-[#0F2942]">
                          {stu.studentName}
                        </h3>
                        <a
                          href={`tel:${stu.mobileNumber}`}
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-[#0F2942] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{stu.mobileNumber}</span>
                        </a>
                      </div>
                    </div>

                    {/* Clean 2x2 Details Grid */}
                    <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Father&apos;s Name
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {stu.fatherName || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Mother&apos;s Name
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {stu.motherName || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          DOB &amp; Gender
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {formatDobDisplay(stu.dateOfBirth)} ({stu.gender})
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Address / Village
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {stu.address || "—"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-[1fr_auto] items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={approvalBusyId === stu.id}
                      onClick={() => handleApprovalAction("approve", stu.id)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>Approve Student</span>
                    </button>
                    <button
                      type="button"
                      disabled={approvalBusyId === stu.id}
                      onClick={() =>
                        openTeacherDeleteModal(stu, "reject_pending")
                      }
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                      title="Delete With Reason"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Student Lookup (Read-Only) */}
      {activeTab === "students" && (
        <div className="space-y-5">
          <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Student Directory (Read-Only)
                </h2>
                <p className="text-xs text-slate-500">
                  Search by Student ID, Name, or Class to view parent contact and
                  transport details. Editing is restricted to Admin only.
                </p>
              </div>
              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:items-center">
                {role === "admin" && teachers.length > 0 && (
                  <CustomSelect
                    ariaLabel="Select Teacher"
                    value={activeTeacher?.id ?? ""}
                    onChange={(val) => {
                      selectActiveTeacher(val);
                      setStudentClassFilter("MyClasses");
                    }}
                    size="sm"
                    className="w-full lg:w-56"
                    options={teachers.map((t) => ({
                      value: t.id,
                      label: t.fullName,
                      badge: t.teacherCode,
                      description: `Classes: ${t.classesTaught || "None"}`,
                    }))}
                  />
                )}
                <div className="relative w-full lg:w-60">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Search by ID, name, mobile..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 shadow-2xs outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/15"
                  />
                </div>
                <CustomSelect
                  ariaLabel="Filter by Assigned Class"
                  value={
                    studentClassFilter === "MyClasses" ||
                    activeTeacherClasses.includes(studentClassFilter)
                      ? studentClassFilter
                      : "MyClasses"
                  }
                  onChange={setStudentClassFilter}
                  size="sm"
                  align="right"
                  className="w-full lg:w-56"
                  options={[
                    {
                      value: "MyClasses",
                      label: "My Assigned Classes",
                      badge: `${activeTeacherClasses.length} ${
                        activeTeacherClasses.length === 1 ? "Class" : "Classes"
                      }`,
                      description:
                        activeTeacher?.classesTaught || "No classes assigned",
                    },
                    ...activeTeacherClasses.map((c) => ({
                      value: c,
                      label:
                        c === "Nursery" || c === "LKG" || c === "UKG"
                          ? c
                          : `Class ${c}`,
                    })),
                  ]}
                />
              </div>
            </div>

            {(activeTeacherClasses.length > 0 ||
              (activeTeacher?.formTeacherClass &&
                activeTeacher.formTeacherClass !== "None")) && (() => {
              const targetCls =
                studentClassFilter !== "MyClasses"
                  ? studentClassFilter
                  : activeTeacher?.formTeacherClass &&
                    activeTeacher.formTeacherClass !== "None"
                  ? activeTeacher.formTeacherClass
                  : activeTeacherClasses[0];
              const alertClassShort = targetCls
                ? targetCls === "Nursery" ||
                  targetCls === "LKG" ||
                  targetCls.startsWith("UKG")
                  ? targetCls
                  : `Class ${targetCls}`
                : "Class";
              return (
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 sm:flex sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setShowRollManager((prev) => !prev)}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap shadow-2xs transition-colors ${
                      showRollManager
                        ? "bg-[#0F2942] text-amber-300"
                        : "border border-[#0F2942]/20 bg-[#0F2942]/5 text-[#0F2942] hover:bg-[#0F2942]/10"
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5 shrink-0" />
                    <span>{showRollManager ? "Hide Roll Nos" : "Roll Numbers"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!targetCls) return;
                      setNotifyModal({
                        targetType: "CLASS",
                        targetValue: targetCls,
                        recipientLabel: `${alertClassShort} Students`,
                        title: `${alertClassShort} Notice — ${
                          activeTeacher?.fullName || "Faculty"
                        }`,
                        message: "",
                        sending: false,
                        feedback: "",
                      });
                    }}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-2xs transition-colors hover:bg-amber-300"
                  >
                    <BellRing className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Alert {alertClassShort}</span>
                  </button>
                </div>
              );
            })()}
          </div>

          {showRollManager &&
            (activeTeacherClasses.length > 0 ||
              (activeTeacher?.formTeacherClass &&
                activeTeacher.formTeacherClass !== "None")) && (
              <RollNumberManagerPanel
                mode="teacher"
                allowedClasses={Array.from(
                  new Set([
                    ...(activeTeacher?.formTeacherClass &&
                    activeTeacher.formTeacherClass !== "None"
                      ? [activeTeacher.formTeacherClass]
                      : []),
                    ...activeTeacherClasses,
                  ])
                )}
                initialClass={
                  studentClassFilter !== "MyClasses"
                    ? studentClassFilter
                    : activeTeacher?.formTeacherClass &&
                      activeTeacher.formTeacherClass !== "None"
                    ? activeTeacher.formTeacherClass
                    : activeTeacherClasses[0]
                }
                onSaved={() => router.refresh()}
              />
            )}

          {filteredStudents.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No matching students found.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lookup.visible.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-slate-400 shadow-2xs">
                        {s.photoData ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            loading="lazy" decoding="async" fetchPriority="low"
                            src={s.photoData}
                            alt={s.studentName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-[#0F2942]">
                            {s.referenceId}
                          </span>
                          <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                            Class {s.currentClass}
                            {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                          </span>
                        </div>
                        {canAccessSchoolMonitor ? (
                          <button
                            type="button"
                            onClick={() => setDrawerStudentId(s.id)}
                            className="font-heading mt-1.5 block max-w-full truncate text-left text-base font-extrabold text-[#0F2942] hover:text-amber-700 hover:underline"
                          >
                            {s.studentName}
                          </button>
                        ) : (
                          <h3 className="font-heading mt-1.5 truncate text-base font-extrabold text-[#0F2942]">
                            {s.studentName}
                          </h3>
                        )}
                        <a
                          href={`tel:${s.mobileNumber}`}
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-[#0F2942] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{s.mobileNumber}</span>
                        </a>
                      </div>
                    </div>

                    {/* Clean 2x2 Details Grid */}
                    <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Father&apos;s Name
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {s.fatherName || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Mother&apos;s Name
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {s.motherName || "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Transport Mode
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-[#0F2942]">
                          {s.transportMode === "School Transport"
                            ? `Van: ${s.vehicleRoute || "School Transport"}`
                            : "Local (Self)"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Village / Address
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-slate-700">
                          {s.address || "—"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center gap-1.5">
                      {showResults && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setReportCardStudent({
                                referenceId: s.referenceId,
                                studentName: s.studentName,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-bold whitespace-nowrap text-amber-900 transition-colors hover:bg-amber-100"
                          >
                            <Award className="h-3.5 w-3.5 text-amber-600" />
                            <span>Report Card</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setProgressStudent({
                                referenceId: s.referenceId,
                                studentName: s.studentName,
                                currentClass: s.currentClass,
                                rollNumber: s.rollNumber,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-bold whitespace-nowrap text-emerald-900 transition-colors hover:bg-emerald-100"
                          >
                            <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Progress</span>
                          </button>
                        </>
                      )}

                      {canAccessCertificates && (
                        <button
                          type="button"
                          onClick={() =>
                            setCertStudent({
                              id: s.id,
                              referenceId: s.referenceId,
                              studentName: s.studentName,
                              fatherName: s.fatherName || "",
                              motherName: s.motherName || "",
                              gender: s.gender || "",
                              dateOfBirth: s.dateOfBirth || "",
                              currentClass: s.currentClass,
                              rollNumber: s.rollNumber,
                              academicYear: schoolSession || s.academicYear || "2026-27",
                              address: s.address || "",
                              photoData: s.photoData ?? null,
                            })
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-2.5 text-[11px] font-bold whitespace-nowrap text-indigo-900 transition-colors hover:bg-indigo-100"
                        >
                          <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Cert.</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setNotifyModal({
                            targetType: "STUDENT",
                            targetValue: s.referenceId,
                            recipientLabel: `${s.studentName} (${s.referenceId} • Class ${s.currentClass})`,
                            title: `Message from ${
                              activeTeacher?.fullName || "Faculty"
                            }`,
                            message: "",
                            sending: false,
                            feedback: "",
                          })
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#0F2942] px-2.5 text-[11px] font-bold whitespace-nowrap text-white shadow-2xs transition-colors hover:bg-[#163B5E]"
                      >
                        <BellRing className="h-3.5 w-3.5 text-amber-400" />
                        <span>Alert</span>
                      </button>
                    </div>

                    {activeTeacher?.formTeacherClass &&
                      activeTeacher.formTeacherClass === s.currentClass && (
                      <button
                        type="button"
                        disabled={approvalBusyId === s.id}
                        onClick={() => openTeacherDeleteModal(s, "delete_active")}
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-[11px] font-bold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                      >
                        {approvalBusyId === s.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {lookup.more}
        </div>
      )}

      {/* TAB 3 & 4: Award Roll & Roll-Number-Wise Marks Cards */}
      {(activeTab === "award-roll" || activeTab === "marks-cards") && (!showResults ? (
        <p role="status" className="rounded-xl bg-white p-4 text-sm text-slate-700">
          Academic results are unavailable for this profile.
        </p>
      ) : (
        <div className="space-y-4">
          {/* Quick 2-Tab Switcher between Award Roll Sheet & Roll-Number-Wise Marks Cards */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
            <div className="grid min-w-[min(100%,260px)] flex-1 grid-cols-2 gap-1.5 sm:max-w-md">
              <button
                type="button"
                onClick={() => setActiveTab("award-roll")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-all ${
                  activeTab === "award-roll"
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                <span>Award Roll Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("marks-cards")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-all ${
                  activeTab === "marks-cards"
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>Marks Cards</span>
              </button>
            </div>

            {monitorResults && (
              <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-slate-50 px-2 py-2 sm:w-auto">
                <span className="shrink-0 text-xs font-bold text-slate-700">Select Class</span>
                <CustomSelect
                  ariaLabel="Select Class for Results"
                  className="order-last w-full sm:order-none sm:w-48"
                  value={awardClass ?? ""}
                  onChange={setSelectedAwardClass}
                  size="sm"
                  options={visibleClasses.map((cls) => ({ value: cls, label: cls }))}
                />
                <span className="ml-auto shrink-0 text-xs font-semibold text-slate-600">View only</span>
              </div>
            )}
          </div>

          {activeTab === "award-roll" ? (
            !awardClass ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
                <p className="font-heading mt-3 text-base font-bold text-slate-700">
                  No Form Teacher Class Assigned
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Edit your profile in &ldquo;My Profile &amp; ID Card&rdquo; and
                  select your <strong>Form Teacher Of (1st Period Class)</strong>{" "}
                  to unlock your class&apos;s Award Roll.
                </p>
              </div>
            ) : (
              <AwardRollClient
                key={`${activeTeacher?.id}-${awardClass}`}
                formTeacherClass={awardClass}
                readOnly={monitorResults}
              />
            )
          ) : (
            <ClassMarksCardsPanel
              key={`${activeTeacher?.id}-${awardClass}`}
              availableClasses={monitorResults && awardClass
                ? [awardClass]
                : Array.from(new Set([...(awardClass ? [awardClass] : []), ...activeTeacherClasses]))}
              defaultClass={awardClass || activeTeacherClasses[0]}
            />
          )}
        </div>
      ))}

      {/* Built by Nafees Ahmed Bhatti — Inside Teacher Portal */}
      {activeTab === "developer" && (
        <DeveloperProfileContent
          portalMode="teacher"
          defaultName={activeTeacher?.fullName ?? ""}
        />
      )}

      {/* Teacher Direct Student / Class Notification Modal */}
      {notifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-white sm:text-base">
                    Send Student Notification
                  </h3>
                  <p className="text-[11px] text-amber-200">
                    To: {notifyModal.recipientLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifyModal(null)}
                className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSendTeacherNotification}
              className="space-y-3.5 p-5"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notification Title *
                </label>
                <input
                  type="text"
                  required
                  value={notifyModal.title}
                  onChange={(e) =>
                    setNotifyModal((prev) =>
                      prev ? { ...prev, title: e.target.value } : null
                    )
                  }
                  placeholder="e.g., Homework / Practical / Photo Correction"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Message for Student *
                </label>
                <textarea
                  rows={3}
                  required
                  autoFocus
                  value={notifyModal.message}
                  onChange={(e) =>
                    setNotifyModal((prev) =>
                      prev ? { ...prev, message: e.target.value } : null
                    )
                  }
                  placeholder="Write your message here — it will slide down at the top of the student's screen..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              {notifyModal.feedback && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{notifyModal.feedback}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setNotifyModal(null)}
                  className="rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={notifyModal.sending}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {notifyModal.sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>Send Alert</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Delete Student With Reason Modal */}
      {deleteStudentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-rose-500 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500 text-white">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-white sm:text-base">
                    Delete Student ID &amp; Send Reason
                  </h3>
                  <p className="text-[11px] text-amber-200">
                    {deleteStudentModal.studentName} ({deleteStudentModal.referenceId} • Class{" "}
                    {deleteStudentModal.currentClass})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteStudentModal(null)}
                className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmTeacherDelete}
              className="space-y-3.5 p-5"
            >
              <p className="text-xs leading-relaxed text-slate-600">
                Select or write why this student&apos;s ID is being deleted. The
                student will see this exact reason on their screen and be asked
                to fill the form again.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {[
                  ...(deleteStudentModal.mode === "delete_active"
                    ? ["Student Left School / TC Issued"]
                    : []),
                  "Wrong / unclear student photo uploaded",
                  "Incorrect Class or Roll Number entered",
                  "Spelling mistake in Student or Parent Name",
                  "Duplicate or fake registration entry",
                ].map((preset) => {
                  const isExit = preset === "Student Left School / TC Issued";
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setDeleteStudentModal((prev) =>
                          prev ? { ...prev, reason: preset } : null
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        deleteStudentModal.reason === preset
                          ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                          : isExit
                            ? "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason Shown to Student *
                </label>
                <textarea
                  rows={2}
                  required
                  value={deleteStudentModal.reason}
                  onChange={(e) =>
                    setDeleteStudentModal((prev) =>
                      prev ? { ...prev, reason: e.target.value } : null
                    )
                  }
                  placeholder="Write reason why this ID is being deleted..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deleteStudentModal.busy}
                  onClick={() => setDeleteStudentModal(null)}
                  className="rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteStudentModal.busy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleteStudentModal.busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Delete &amp; Notify Student</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Report Card Preview Modal inside Teacher Portal */}
      {showResults && reportCardStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-4 shadow-2xl sm:p-6">
            <div className="no-print mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                Report Card — {reportCardStudent.studentName} ({reportCardStudent.referenceId})
              </h3>
              <button
                type="button"
                onClick={() => setReportCardStudent(null)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <StudentReportCard referenceId={reportCardStudent.referenceId} />
          </div>
        </div>
      )}

      {/* Teacher ID Card Modal */}
      {idCardTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-5 shadow-2xl sm:p-6">
            <div className="no-print mb-4 flex items-center justify-between">
              <h3 className="font-heading text-lg font-extrabold text-[#0F2942]">
                Official EMPHSS Teacher ID Card
              </h3>
              <button
                type="button"
                onClick={() => setIdCardTeacher(null)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <IdCardPreview
              card={{
                type: "teacher",
                idNumber: idCardTeacher.teacherCode,
                name: idCardTeacher.fullName,
                photoData: idCardTeacher.photoData,
                primaryBadge: idCardTeacher.qualification,
                sessionOrRole:
                  idCardTeacher.roleSummary.toLowerCase() === "principal"
                    ? "Head of Institution"
                    : idCardTeacher.roleSummary,
                fields: [
                  { label: "Designation", value: idCardTeacher.roleSummary },
                  {
                    label: "Primary Subject",
                    value:
                      idCardTeacher.subjects
                        ?.split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)[0] || "",
                  },
                  {
                    label: "Qualification",
                    value: idCardTeacher.qualification || "Faculty",
                  },
                  {
                    label: "Father's Name",
                    value: idCardTeacher.fatherName || "—",
                  },
                  { label: "Mobile Number", value: idCardTeacher.mobileNumber },
                  {
                    label: "Address",
                    value: idCardTeacher.address || "Bawli",
                  },
                ],
              }}
            />
          </div>
        </div>
      )}
      </div>

      <footer className="no-print mt-auto border-t border-slate-200 bg-white px-4 pt-4 pb-20 text-center text-xs text-slate-500 md:py-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab("developer");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 transition-colors hover:border-[#0F2942]/30"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/nafees.jpg"
            alt="Nafees Ahmed Bhatti"
            className="h-6 w-6 rounded-full border border-amber-400 object-cover object-top"
          />
          <span>
            Built by{" "}
            <strong className="text-[#0F2942]">Nafees Ahmed Bhatti</strong>
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        </button>
      </footer>

      {pinPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmPin}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-heading text-lg font-bold text-[#0F2942]">
              {pinPrompt.teacher.hasPin
                ? "Verify Personal Teacher PIN"
                : "Enroll Teacher Profile"}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              {pinPrompt.teacher.hasPin
                ? `Enter the personal PIN for ${pinPrompt.teacher.fullName} (${pinPrompt.teacher.teacherCode}) to access this profile.`
                : `Enter the single-use Enrollment Code issued by the School Admin and choose your personal 4–32 character PIN.`}
            </p>
            {!pinPrompt.teacher.hasPin && (
              <input
                type="text"
                required
                autoFocus
                value={pinPrompt.enrollmentCodeInput}
                onChange={(e) =>
                  setPinPrompt((p) =>
                    p
                      ? {
                          ...p,
                          enrollmentCodeInput: e.target.value.toUpperCase(),
                          error: "",
                        }
                      : null
                  )
                }
                placeholder="Admin Enrollment Code (e.g., A1B2C3D4)"
                className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#0F2942]"
              />
            )}
            <input
              type="password"
              required
              minLength={4}
              maxLength={32}
              autoFocus={Boolean(pinPrompt.teacher.hasPin)}
              value={pinPrompt.pinInput}
              onChange={(e) =>
                setPinPrompt((p) =>
                  p ? { ...p, pinInput: e.target.value, error: "" } : null
                )
              }
              placeholder={
                pinPrompt.teacher.hasPin ? "Enter PIN" : "Choose Personal PIN"
              }
              className="mt-3 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#0F2942]"
            />
            {pinPrompt.error && (
              <p className="mt-2 text-xs font-semibold text-rose-600">
                {pinPrompt.error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={pinPrompt.busy}
                onClick={() => setPinPrompt(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pinPrompt.busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-60"
              >
                {pinPrompt.busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Verify &amp; Switch
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Monitoring Staff / Principal Student 360° Quick Search Modal */}
      {canAccessSchoolMonitor && stu360SearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs sm:pt-20"
          onClick={() => setStu360SearchOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={stu360Query}
                onChange={(e) => setStu360Query(e.target.value)}
                placeholder="Search any student by name, ID, father name, or class..."
                className="w-full text-sm font-semibold text-[#0F2942] outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setStu360SearchOpen(false)}
                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-200"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto p-2">
              {students
                .filter((s) => {
                  const q = stu360Query.trim().toLowerCase();
                  if (!q) return true;
                  return `${s.studentName} ${s.fatherName} ${s.referenceId} ${s.currentClass}`
                    .toLowerCase()
                    .includes(q);
                })
                .slice(0, 15)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setStu360SearchOpen(false);
                      setStu360Query("");
                      setDrawerStudentId(s.id);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs hover:bg-slate-100"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[#0F2942]">
                        {s.studentName}{" "}
                        <span className="font-semibold text-slate-500">
                          (S/o {s.fatherName})
                        </span>
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        Class {s.currentClass} • Roll #{s.rollNumber} • {s.referenceId}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-bold text-emerald-700">
                      360° Record →
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      <AdminStudent360Drawer
        studentId={drawerStudentId}
        onClose={() => setDrawerStudentId(null)}
        readOnly={role !== "admin"}
        canEditPhoto={role === "admin"}
        onPhotoUpdated={(studentId, photoData) => {
          setStudents((prev) =>
            prev.map((s) => (s.id === studentId ? { ...s, photoData } : s))
          );
        }}
      />

      {/* Role-Specific Mobile Native Bottom Navigation Bar (Zero Double-Highlight, Zero Rush!) */}
      <nav
        aria-label="Teacher Mobile Navigation"
        style={mobileMenuOpen ? { display: "none" } : undefined}
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-1.5 pt-1.5 pb-2 shadow-[0_-4px_20px_rgba(15,41,66,0.08)] backdrop-blur-md md:hidden"
      >
        {(() => {
          type BottomTabItem = {
            id: string;
            label: string;
            icon: typeof LayoutDashboard;
            active: boolean;
            badge?: number;
            onClick: () => void;
          };

          const navTabs: BottomTabItem[] = [
            {
              id: "home",
              label: "Home",
              icon: LayoutDashboard,
              active: activeTab === "profile",
              onClick: () => {
                setActiveTab("profile");
                setMobileMenuOpen(false);
              },
            },
          ];

          if (isPrincipalProfile) {
            navTabs.push(
              {
                id: "monitor",
                label: "Monitor",
                icon: BarChart3,
                active: activeTab === "monitoring",
                onClick: () => {
                  setActiveTab("monitoring");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "staff",
                label: "Staff",
                icon: TrendingUp,
                active: activeTab === "staff-performance",
                onClick: () => {
                  setActiveTab("staff-performance");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "results",
                label: "Results",
                icon: ClipboardList,
                active: activeTab === "award-roll" || activeTab === "marks-cards",
                onClick: () => {
                  setActiveTab("award-roll");
                  setMobileMenuOpen(false);
                },
              }
            );
          } else if (isRecordProfile) {
            navTabs.push(
              {
                id: "records",
                label: "Records",
                icon: BarChart3,
                active: activeTab === "monitoring",
                onClick: () => {
                  setActiveTab("monitoring");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "certificates",
                label: "Certs",
                icon: FileCheck2,
                active: activeTab === "certificates",
                onClick: () => {
                  setActiveTab("certificates");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "admissions",
                label: "Admissions",
                icon: UserPlus,
                active: activeTab === "admissions",
                onClick: () => {
                  setActiveTab("admissions");
                  setMobileMenuOpen(false);
                },
              }
            );
          } else if (canManageFinance) {
            navTabs.push(
              {
                id: "monitor",
                label: "Monitor",
                icon: BarChart3,
                active: activeTab === "monitoring",
                onClick: () => {
                  setActiveTab("monitoring");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "accounts",
                label: "Accounts",
                icon: Wallet,
                active: activeTab === "finance",
                onClick: () => {
                  setActiveTab("finance");
                  setMobileMenuOpen(false);
                },
              },
              {
                id: "payroll",
                label: "Payroll",
                icon: Banknote,
                active: activeTab === "payroll",
                onClick: () => {
                  setActiveTab("payroll");
                  setMobileMenuOpen(false);
                },
              }
            );
          } else {
            navTabs.push({
              id: "students",
              label: "Students",
              icon: Users,
              active: activeTab === "students",
              onClick: () => {
                setActiveTab("students");
                setMobileMenuOpen(false);
              },
            });
            if (
              activeTeacher?.formTeacherClass &&
              activeTeacher.formTeacherClass !== "None"
            ) {
              navTabs.push({
                id: "attendance",
                label: "Attend",
                icon: CalendarCheck2,
                active: activeTab === "attendance",
                onClick: () => {
                  setActiveTab("attendance");
                  setMobileMenuOpen(false);
                },
              });
            } else {
              navTabs.push({
                id: "homework",
                label: "Homework",
                icon: BookOpen,
                active: activeTab === "homework",
                onClick: () => {
                  setActiveTab("homework");
                  setMobileMenuOpen(false);
                },
              });
            }
            if (showResults) {
              navTabs.push({
                id: "results",
                label: "Results",
                icon: ClipboardList,
                active: activeTab === "award-roll" || activeTab === "marks-cards",
                onClick: () => {
                  setActiveTab("award-roll");
                  setMobileMenuOpen(false);
                },
              });
            }
          }

          const anyPrimaryActive = navTabs.some((t) => t.active);
          const moreActive = mobileMenuOpen || !anyPrimaryActive;
          const colsClass =
            navTabs.length + 1 === 5 ? "grid-cols-5" : "grid-cols-4";

          return (
            <div className={`mx-auto grid max-w-md gap-1 ${colsClass}`}>
              {navTabs.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95 ${
                      item.active
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-500 active:bg-slate-100"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        item.active ? "text-amber-400" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="absolute top-0.5 right-2 rounded-full bg-amber-500 px-1 text-[9px] font-extrabold text-[#0F2942]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                data-more-toggle="true"
                onClick={() => {
                  const willOpen = !mobileMenuOpen;
                  setMobileMenuOpen(willOpen);
                  if (willOpen) {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95 ${
                  moreActive
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-500 active:bg-slate-100"
                }`}
              >
                <Menu
                  className={`h-4 w-4 ${
                    moreActive ? "text-amber-400" : "text-slate-500"
                  }`}
                />
                <span className="truncate">More</span>
                {isPrincipalProfile && pendingLeavesCount > 0 && (
                  <span className="absolute top-0.5 right-2 rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                    {pendingLeavesCount}
                  </span>
                )}
              </button>
            </div>
          );
        })()}
      </nav>
      {showResults && progressStudent && (
        <StudentProgressModal
          student={progressStudent}
          onClose={() => setProgressStudent(null)}
        />
      )}
      {certStudent && (
        <StudentCertificateModal
          student={certStudent}
          onClose={() => setCertStudent(null)}
        />
      )}
    </div>
    </ActiveClassesProvider>
  );
}
