"use client";

import {sessionRange} from "@/lib/constants";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Pin,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  X,
} from "lucide-react";
import { CLASS_ORDER, NOTICE_CATEGORIES } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import { parseDateSheetContent } from "@/lib/datesheet-parser";

interface NoticeRecord {
  id: string;
  title: string;
  content: string;
  category: string;
  isPinned: boolean;
  isActive: boolean;
  createdAt: string;
}

interface CorrectionRecord {
  id: string;
  studentId: string;
  referenceId: string;
  studentName: string;
  studentClass?: string;
  studentRoll?: number | null;
  fieldToCorrect: string;
  currentValue?: string;
  requestedValue: string;
  reason: string;
  status: string;
  requestKind?: "correction" | "stream_upgrade";
  requestedClass?: string;
  requestedSubjects?: string;
  createdAt: string;
}

const CORRECTION_FIELD_LABELS: Record<string, string> = {
  streamUpgrade: "10th → 11th Stream & Subjects",
  studentName: "Student Name",
  fatherName: "Father's Name",
  motherName: "Mother's Name",
  dateOfBirth: "Date of Birth",
  mobileNumber: "Mobile Number",
  address: "Village / Address",
  subjects: "Subjects",
  photoData: "Student Photo",
  Other: "Other Detail",
};

interface SentAlertRecord {
  id: string;
  title: string;
  message: string;
  category: string;
  targetType: string;
  targetValue: string;
  senderName: string;
  createdAt: string;
}

export type AdminSettingsTab = "controls" | "notices" | "alerts" | "corrections";

const VALID_TABS: AdminSettingsTab[] = [
  "controls",
  "notices",
  "alerts",
  "corrections",
];

function parseTabParam(raw: string | null): AdminSettingsTab | null {
  if (raw && (VALID_TABS as string[]).includes(raw)) {
    return raw as AdminSettingsTab;
  }
  return null;
}

export function AdminSettingsClient({
  initialTab = "controls",
  initialNotices,
  hasTeacherPasscode,
  initialCurrentSession = "2026-27",
  initialRegistrationOpen,
  initialTeacherRegistrationOpen = true,
  initialAdmissionsOpen = false,
  initialFeeCardOpen = false,
  initialFeeAlertsOpen = false,
  initialTeacherProfileSubjectsOpen = true,
  initialCorrectionsOpen = true,
  initialCertificatesOpen = true,
  initialRollNumbersLocked = true,
  initialStreamUpgradeOpen = false,
  initialAttendanceOpen = true,
  initialAttendanceAbsentAlertsOpen = true,
  initialHallOfFameToppersOpen = false,
  initialCalendarParentDatesOpen = false,
  initialAiEnabled = true,
  initialJuniorVotingStatus = "DRAFT",
  initialMiddleVotingStatus = "DRAFT",
  initialSeniorVotingStatus = "DRAFT",
  initialCorrections,
  studentOptions = [],
  teacherOptions = [],
  initialSentAlerts = [],
}: {
  initialTab?: AdminSettingsTab;
  initialNotices: NoticeRecord[];
  hasTeacherPasscode?: boolean;
  initialCurrentSession?: string;
  initialRegistrationOpen: boolean;
  initialTeacherRegistrationOpen?: boolean;
  initialAdmissionsOpen?: boolean;
  initialFeeCardOpen?: boolean;
  initialFeeAlertsOpen?: boolean;
  initialTeacherProfileSubjectsOpen?: boolean;
  initialCorrectionsOpen?: boolean;
  initialCertificatesOpen?: boolean;
  initialRollNumbersLocked?: boolean;
  initialStreamUpgradeOpen?: boolean;
  initialAttendanceOpen?: boolean;
  initialAttendanceAbsentAlertsOpen?: boolean;
  initialHallOfFameToppersOpen?: boolean;
  initialCalendarParentDatesOpen?: boolean;
  initialAiEnabled?: boolean;
  initialJuniorVotingStatus?: string;
  initialMiddleVotingStatus?: string;
  initialSeniorVotingStatus?: string;
  initialCorrections: CorrectionRecord[];
  studentOptions?: {
    referenceId: string;
    studentName: string;
    currentClass: string;
  }[];
  teacherOptions?: {
    teacherCode: string;
    fullName: string;
    roleSummary: string;
  }[];
  initialSentAlerts?: SentAlertRecord[];
}) {
  const searchParams = useSearchParams();
  const visibleClasses = useVisibleClassOptions();
  const urlTab = parseTabParam(searchParams.get("tab"));
  const activeTab=urlTab ?? initialTab;
  const [corrFilter, setCorrFilter] = useState<
    "All" | "Pending" | "Approved" | "Rejected"
  >("Pending");
  const [corrVisibleCount, setCorrVisibleCount] = useState(15);

  function handleSelectTab(nextTab: AdminSettingsTab) {
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/admin/settings?tab=${nextTab}`);
    }
  }

  const [clearingAlerts, setClearingAlerts] = useState(false);

  async function handleClearAllAlerts() {
    if (sentAlerts.length === 0) return;
    if (!window.confirm("Clear all sent alert history? Delivered alerts on phones are not affected.")) {
      return;
    }
    setClearingAlerts(true);
    try {
      const res = await fetch("/api/notifications?all=1", { method: "DELETE" });
      if (res.ok) setSentAlerts([]);
    } finally {
      setClearingAlerts(false);
    }
  }

  // Personal New Teacher Invite Link state
  const [inviteTeacherName, setInviteTeacherName] = useState("");
  const [inviteExpiryHours, setInviteExpiryHours] = useState<string>("72");
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [revokingInvites, setRevokingInvites] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteMessage, setInviteMessage] = useState("");

  async function handleGenerateTeacherInvite(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingInvite(true);
    setInviteMessage("");
    setInviteCopied(false);
    try {
      const res = await fetch("/api/admin/teacher-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherName: inviteTeacherName.trim(),
          expiryHours: Number(inviteExpiryHours),
        }),
      });
      const data = await res.json();
      if (res.ok && data.inviteUrl) {
        setGeneratedInviteUrl(data.inviteUrl);
        setInviteMessage(
          `Personal invite link ready! Share it with ${inviteTeacherName.trim() || "the new teacher"} so they can set their PIN & create their Teacher ID.`
        );
      } else {
        setInviteMessage(data.error || "Unable to generate invite link.");
      }
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleCopyInvite() {
    if (!generatedInviteUrl) return;
    try {
      await navigator.clipboard.writeText(generatedInviteUrl);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2500);
    } catch {
      // ignore
    }
  }

  async function handleRevokeAllInvites() {
    if (
      !window.confirm(
        "Revoke all previously shared Teacher Invite Links? Any unused old link will stop working immediately."
      )
    ) {
      return;
    }
    setRevokingInvites(true);
    setInviteMessage("");
    try {
      const res = await fetch("/api/admin/teacher-invite", { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setGeneratedInviteUrl("");
        setInviteMessage(
          data.message || "All old teacher invite links have been revoked."
        );
      }
    } finally {
      setRevokingInvites(false);
    }
  }

  const [notices, setNotices] = useState<NoticeRecord[]>(initialNotices);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<string>("General");
  const [expireDays, setExpireDays] = useState<number>(15);
  const [isPinned, setIsPinned] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Instant Push & Popup Alert Dispatcher State
  const [sentAlerts, setSentAlerts] =
    useState<SentAlertRecord[]>(initialSentAlerts);
  const [alertTargetType, setAlertTargetType] = useState<string>("ALL");
  const [alertTargetValue, setAlertTargetValue] = useState<string>("");
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState("");

  const [teacherPasscode, setTeacherPasscode] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passMessage, setPassMessage] = useState("");

  const router = useRouter();
  const [currentSession, setCurrentSession] = useState(initialCurrentSession);
  const [savingSession, setSavingSession] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState("");

  const sessionChoices = sessionRange(currentSession, 2026, 4);

  async function handleChangeSession(nextSession: string) {
    if (nextSession === currentSession) return;
    setSavingSession(true);
    setSessionFeedback("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentSession: nextSession }),
      });
      if (res.ok) {
        setCurrentSession(nextSession);
        router.refresh();
        setSessionFeedback(
          `Active session switched to ${nextSession}. Previous session marks & Hall of Fame remain safely preserved.`
        );
      } else {
        setSessionFeedback("Unable to update active session.");
      }
    } finally {
      setSavingSession(false);
    }
  }

  const [registrationOpen, setRegistrationOpen] = useState(
    initialRegistrationOpen
  );
  const [togglingReg, setTogglingReg] = useState(false);

  const [teacherRegistrationOpen, setTeacherRegistrationOpen] = useState(
    initialTeacherRegistrationOpen
  );
  const [togglingTeacherReg, setTogglingTeacherReg] = useState(false);

  const [admissionsOpen, setAdmissionsOpen] = useState(initialAdmissionsOpen);
  const [togglingAdmissions, setTogglingAdmissions] = useState(false);

  const [feeCardOpen, setFeeCardOpen] = useState(initialFeeCardOpen);
  const [togglingFeeCard, setTogglingFeeCard] = useState(false);

  const [feeAlertsOpen, setFeeAlertsOpen] = useState(initialFeeAlertsOpen);
  const [togglingFeeAlerts, setTogglingFeeAlerts] = useState(false);

  const [teacherProfileSubjectsOpen, setTeacherProfileSubjectsOpen] = useState(
    initialTeacherProfileSubjectsOpen
  );
  const [togglingTeacherSubjects, setTogglingTeacherSubjects] = useState(false);

  void initialRollNumbersLocked;

  const [correctionsOpen, setCorrectionsOpen] = useState(initialCorrectionsOpen);
  const [togglingCorrections, setTogglingCorrections] = useState(false);

  const [certificatesOpen, setCertificatesOpen] = useState(
    initialCertificatesOpen
  );
  const [togglingCertificates, setTogglingCertificates] = useState(false);

  const [streamUpgradeOpen, setStreamUpgradeOpen] = useState(
    initialStreamUpgradeOpen
  );
  const [togglingStreamUpgrade, setTogglingStreamUpgrade] = useState(false);

  const [attendanceOpen, setAttendanceOpen] = useState(initialAttendanceOpen);
  const [togglingAttendance, setTogglingAttendance] = useState(false);

  const [attendanceAbsentAlertsOpen, setAttendanceAbsentAlertsOpen] = useState(
    initialAttendanceAbsentAlertsOpen
  );
  const [togglingAbsentAlerts, setTogglingAbsentAlerts] = useState(false);

  const [hallOfFameToppersOpen, setHallOfFameToppersOpen] = useState(
    initialHallOfFameToppersOpen
  );
  const [togglingHallOfFameToppers, setTogglingHallOfFameToppers] =
    useState(false);

  const [calendarParentDatesOpen, setCalendarParentDatesOpen] = useState(
    initialCalendarParentDatesOpen
  );
  const [togglingCalendarParentDates, setTogglingCalendarParentDates] =
    useState(false);

  async function handleToggleCalendarParentDates() {
    setTogglingCalendarParentDates(true);
    try {
      const next = !calendarParentDatesOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarParentDatesOpen: next }),
      });
      if (res.ok) setCalendarParentDatesOpen(next);
    } finally {
      setTogglingCalendarParentDates(false);
    }
  }

  const [aiEnabled, setAiEnabled] = useState(initialAiEnabled);
  const [togglingAi, setTogglingAi] = useState(false);

  async function handleToggleFeeAlerts() {
    setTogglingFeeAlerts(true);
    try {
      const next = !feeAlertsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feeAlertsOpen: next }),
      });
      if (res.ok) setFeeAlertsOpen(next);
    } finally {
      setTogglingFeeAlerts(false);
    }
  }

  async function handleToggleTeacherSubjects() {
    setTogglingTeacherSubjects(true);
    try {
      const next = !teacherProfileSubjectsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherProfileSubjectsOpen: next }),
      });
      if (res.ok) setTeacherProfileSubjectsOpen(next);
    } finally {
      setTogglingTeacherSubjects(false);
    }
  }

  async function handleToggleCorrections() {
    setTogglingCorrections(true);
    try {
      const next = !correctionsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correctionsOpen: next }),
      });
      if (res.ok) setCorrectionsOpen(next);
    } finally {
      setTogglingCorrections(false);
    }
  }

  async function handleToggleCertificates() {
    setTogglingCertificates(true);
    try {
      const next = !certificatesOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certificatesOpen: next }),
      });
      if (res.ok) setCertificatesOpen(next);
    } finally {
      setTogglingCertificates(false);
    }
  }

  async function handleToggleStreamUpgrade() {
    setTogglingStreamUpgrade(true);
    try {
      const next = !streamUpgradeOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ streamUpgradeOpen: next }),
      });
      if (res.ok) setStreamUpgradeOpen(next);
    } finally {
      setTogglingStreamUpgrade(false);
    }
  }

  async function handleToggleAttendanceOpen() {
    setTogglingAttendance(true);
    try {
      const next = !attendanceOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceOpen: next }),
      });
      if (res.ok) setAttendanceOpen(next);
    } finally {
      setTogglingAttendance(false);
    }
  }

  async function handleToggleAbsentAlerts() {
    setTogglingAbsentAlerts(true);
    try {
      const next = !attendanceAbsentAlertsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceAbsentAlertsOpen: next }),
      });
      if (res.ok) setAttendanceAbsentAlertsOpen(next);
    } finally {
      setTogglingAbsentAlerts(false);
    }
  }

  async function handleToggleHallOfFameToppers() {
    setTogglingHallOfFameToppers(true);
    try {
      const next = !hallOfFameToppersOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hallOfFameToppersOpen: next }),
      });
      if (res.ok) setHallOfFameToppersOpen(next);
    } finally {
      setTogglingHallOfFameToppers(false);
    }
  }

  async function handleToggleAi() {
    setTogglingAi(true);
    try {
      const next = !aiEnabled;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiEnabled: next }),
      });
      if (res.ok) setAiEnabled(next);
    } finally {
      setTogglingAi(false);
    }
  }

  async function handleToggleAdmissions() {
    setTogglingAdmissions(true);
    try {
      const next = !admissionsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admissionsOpen: next }),
      });
      if (res.ok) setAdmissionsOpen(next);
    } finally {
      setTogglingAdmissions(false);
    }
  }

  async function handleToggleFeeCard() {
    setTogglingFeeCard(true);
    try {
      const next = !feeCardOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feeCardOpen: next }),
      });
      if (res.ok) setFeeCardOpen(next);
    } finally {
      setTogglingFeeCard(false);
    }
  }

  const [corrections, setCorrections] =
    useState<CorrectionRecord[]>(initialCorrections);
  const [processingCorrId, setProcessingCorrId] = useState<string | null>(null);
  const [corrError, setCorrError] = useState("");
  const [attachmentData, setAttachmentData] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState("");

  async function handleNoticeAttachmentChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setAttachmentData(canvas.toDataURL("image/jpeg", 0.82));
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  async function handleToggleRegistration() {
    setTogglingReg(true);
    try {
      const nextState = !registrationOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationOpen: nextState }),
      });
      if (res.ok) {
        setRegistrationOpen(nextState);
      }
    } finally {
      setTogglingReg(false);
    }
  }

  async function handleToggleTeacherRegistration() {
    setTogglingTeacherReg(true);
    try {
      const nextState = !teacherRegistrationOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherRegistrationOpen: nextState }),
      });
      if (res.ok) {
        setTeacherRegistrationOpen(nextState);
      }
    } finally {
      setTogglingTeacherReg(false);
    }
  }

  async function handleCorrectionAction(
    id: string,
    action: "Approve" | "Reject",
    requestKind: "correction" | "stream_upgrade" = "correction"
  ) {
    const prevCorrections = corrections;
    const nextStatus = action === "Approve" ? "Approved" : "Rejected";
    setCorrections((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c))
    );
    setProcessingCorrId(id);
    setCorrError("");
    try {
      const res = await fetch("/api/admin/corrections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, requestKind }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setCorrError(errData.error || "Unable to process this correction request.");
        setCorrections(prevCorrections);
      }
    } catch {
      setCorrError("Network error while processing correction request.");
      setCorrections(prevCorrections);
    } finally {
      setProcessingCorrId(null);
    }
  }

  async function handlePublishNotice(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3 || content.trim().length < 5) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          category,
          attachmentData,
          isPinned,
          expireDays,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotices((prev) => [data.notice, ...prev]);
        setTitle("");
        setContent("");
        setAttachmentData(null);
        setAttachmentName("");
        setIsPinned(false);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("emphss-trigger-notif-refresh"));
        }
      }
    } finally {
      setPublishing(false);
    }
  }

  async function handleTogglePin(notice: NoticeRecord) {
    const res = await fetch(`/api/admin/notices/${notice.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !notice.isPinned }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotices((prev) =>
        prev.map((n) => (n.id === notice.id ? data.notice : n))
      );
    }
  }

  async function handleDeleteNotice(id: string) {
    const res = await fetch(`/api/admin/notices/${id}`, { method: "DELETE" });
    if (res.ok) {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }
  }

  async function handleUpdatePasscode(e: React.FormEvent) {
    e.preventDefault();
    setSavingPass(true);
    setPassMessage("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherPasscode }),
      });
      const data = await res.json();
      if (res.ok) {
        setTeacherPasscode("");
        setPassMessage(
          "First-Time Teacher Access Password updated successfully."
        );
      } else {
        setPassMessage(data.error || "Failed to update password.");
      }
    } finally {
      setSavingPass(false);
    }
  }

  async function handleSendAlert(e: React.FormEvent) {
    e.preventDefault();
    if (alertTitle.trim().length < 3 || alertMessage.trim().length < 4) return;
    setSendingAlert(true);
    setAlertFeedback("");
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: alertTitle,
          message: alertMessage,
          targetType: alertTargetType,
          targetValue: alertTargetValue,
        }),
      });
      const data = await res.json();
      if (res.ok && data.notification) {
        setSentAlerts((prev) => [data.notification, ...prev]);
        setAlertTitle("");
        setAlertMessage("");
        setAlertFeedback(
          "Live Top Slide-Down Popup & Phone Push Notification dispatched!"
        );
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("emphss-trigger-notif-refresh"));
        }
      } else {
        setAlertFeedback(data.error || "Unable to send notification.");
      }
    } finally {
      setSendingAlert(false);
    }
  }

  async function handleDeleteAlert(id: string) {
    const res = await fetch(
      `/api/notifications?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setSentAlerts((prev) => prev.filter((a) => a.id !== id));
    }
  }

  const pendingCount = corrections.filter((c) => c.status === "Pending").length;
  const filteredCorrections =
    corrFilter === "All"
      ? corrections
      : corrections.filter((c) => c.status === corrFilter);

  const HEADER_META: Record<
    AdminSettingsTab,
    { badge: string; title: string; subtitle: string }
  > = {
    controls: {
      badge: "Portal Controls",
      title: "Session, Forms & Access Controls",
      subtitle:
        "Switch the active academic session, open or close public forms, and manage first-time staff access.",
    },
    notices: {
      badge: "Notice Board",
      title: "Public Notice Board Manager",
      subtitle:
        "Publish circulars, exam date sheets, and pin or remove active notices shown on the school home page.",
    },
    alerts: {
      badge: "Push Alerts",
      title: "Live Popup & Push Alerts",
      subtitle:
        "Send targeted instant popups and phone push alerts to the whole school, a class, or an individual.",
    },
    corrections: {
      badge: "Student Requests",
      title: "Student Correction Requests",
      subtitle:
        "Review and approve student profile or photo correction requests with side-by-side comparison.",
    },
  };

  const activeHeader = HEADER_META[activeTab];

  return (
    <div className="space-y-5">
      {/* Focused Navy Header — ONLY show 2-tab switcher on Notices & Alerts (zero clutter on Corrections & Portal Controls!) */}
      <div className="space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
          <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
            {activeHeader.badge}
          </span>
          <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            {activeHeader.title}
          </h1>
          <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
            {activeHeader.subtitle}
          </p>
        </div>

        {(activeTab === "notices" || activeTab === "alerts") && (
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs sm:gap-2">
            <button
              type="button"
              onClick={() => handleSelectTab("notices")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold whitespace-nowrap transition-all sm:gap-2 sm:px-3 ${
                activeTab === "notices"
                  ? "bg-[#0F2942] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
              }`}
            >
              <Bell
                className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                  activeTab === "notices" ? "text-amber-400" : "text-slate-400"
                }`}
              />
              <span className="sm:hidden">Notice Board</span>
              <span className="hidden sm:inline">Public &amp; Staff Notice Board</span>
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  activeTab === "notices"
                    ? "bg-white/15 text-amber-300"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {notices.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab("alerts")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-extrabold whitespace-nowrap transition-all sm:gap-2 sm:px-3 ${
                activeTab === "alerts"
                  ? "bg-[#0F2942] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
              }`}
            >
              <BellRing
                className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                  activeTab === "alerts" ? "text-amber-400" : "text-slate-400"
                }`}
              />
              <span className="sm:hidden">Push Alerts</span>
              <span className="hidden sm:inline">Live Push &amp; Popup Alerts</span>
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  activeTab === "alerts"
                    ? "bg-white/15 text-amber-300"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {sentAlerts.length}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: PORTAL CONTROLS */}
      {activeTab === "controls" && (
        <div className="space-y-5">
          {/* Central Academic Session (CustomSelect!) + 6 Complete Portal Open/Close Switches */}
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            {/* Active Academic Session Control Row */}
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                  Active Academic Session
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-700">
                  Switch active session manually when ready — previous session records, marks cards &amp; Hall of Fame toppers stay safely preserved.
                </p>
                {sessionFeedback && (
                  <p className="mt-1 text-[11px] font-bold text-emerald-700">
                    {sessionFeedback}
                  </p>
                )}
              </div>
              <div className="flex w-full shrink-0 items-center gap-2 sm:w-52">
                <div className="w-full">
                  <CustomSelect
                    ariaLabel="Active Academic Session"
                    value={currentSession}
                    onChange={(val) => void handleChangeSession(val)}
                    size="sm"
                    align="right"
                    disabled={savingSession}
                    options={sessionChoices.map((s) => ({
                      value: s,
                      label: `Session ${s}`,
                      badge: s === currentSession ? "Active" : undefined,
                    }))}
                  />
                </div>
                {savingSession && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0F2942]" />
                )}
              </div>
            </div>

            {/* GROUP A: Public Website & Admissions Switches */}
            <div className="space-y-2">
              <p className="text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                Website &amp; Admissions Open / Close Controls
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* 1. Student Registration Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {registrationOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Student Registration Form
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Public /register ID Card form for students.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          registrationOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {registrationOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingReg}
                    onClick={handleToggleRegistration}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      registrationOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingReg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {registrationOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 2. New Admissions Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {admissionsOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Public Admissions Inquiry
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Public /admissions form for new session enquiries.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          admissionsOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {admissionsOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingAdmissions}
                    onClick={handleToggleAdmissions}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      admissionsOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingAdmissions && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {admissionsOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 3. Public Teacher Self Sign-Up Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {teacherRegistrationOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Public Teacher Sign-Up
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        When closed, teachers join via Admin Invite Link only.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          teacherRegistrationOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {teacherRegistrationOpen ? "OPEN" : "CLOSED (Invite Only)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingTeacherReg}
                    onClick={handleToggleTeacherRegistration}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      teacherRegistrationOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingTeacherReg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {teacherRegistrationOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 4. Website AI Help Assistant Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {aiEnabled ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Website AI Help Assistant
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Show or hide the EMPHSS AI chat assistant on website.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          aiEnabled ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {aiEnabled ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingAi}
                    onClick={handleToggleAi}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      aiEnabled
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {aiEnabled ? "Close" : "Open"}
                  </button>
                </div>
              </div>
            </div>

            {/* GROUP B: Student & Teacher Portal Permissions */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                Student &amp; Teacher Permissions
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* 5. Digital Fee Card Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {feeCardOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Student Digital Fee Card
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Show or hide the monthly Fees tab inside Student Corner.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          feeCardOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {feeCardOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingFeeCard}
                    onClick={handleToggleFeeCard}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      feeCardOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingFeeCard && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {feeCardOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 5b. Parent Fee Notifications & Reminders Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {feeAlertsOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Parent Fee Notifications &amp; Reminders
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Allow Fee Office &amp; Admin to send Fee Due / Cleared alerts to parents.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          feeAlertsOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {feeAlertsOpen ? "ON (Enabled)" : "OFF (Paused)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingFeeAlerts}
                    onClick={handleToggleFeeAlerts}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      feeAlertsOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingFeeAlerts && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {feeAlertsOpen ? "Turn Off" : "Turn On"}
                  </button>
                </div>

                {/* 5c. Parent Important Calendar Dates & PTM Visibility Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {calendarParentDatesOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Parent Important Dates &amp; PTM Schedule
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Show class-specific PTM (Nursery–5th vs 6th–12th), exams &amp; celebrations on Student IDs.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          calendarParentDatesOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {calendarParentDatesOpen ? "ON (Visible to Parents)" : "OFF (Hidden — Staff Only)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingCalendarParentDates}
                    onClick={handleToggleCalendarParentDates}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      calendarParentDatesOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingCalendarParentDates && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {calendarParentDatesOpen ? "Turn Off" : "Turn On"}
                  </button>
                </div>

                {/* 6. Student Profile Correction Requests Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {correctionsOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Student ID Correction Requests
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Allow students to request Name/DOB/Photo fixes.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          correctionsOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {correctionsOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingCorrections}
                    onClick={handleToggleCorrections}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      correctionsOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingCorrections && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {correctionsOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 7. Student Online Certificate Applications Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {certificatesOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Student Certificate Apply
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Allow Bonafide/TC/Character requests from Student ID.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          certificatesOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {certificatesOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingCertificates}
                    onClick={handleToggleCertificates}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      certificatesOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingCertificates && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {certificatesOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 8. Teacher Subject & Class Profile Editing Control */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {teacherProfileSubjectsOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Teacher Subject &amp; Class Editing
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-500">
                        Open = teachers can update Primary/Secondary Subject &amp; Classes. Close once done.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          teacherProfileSubjectsOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {teacherProfileSubjectsOpen ? "OPEN (Self-Update)" : "CLOSED (Admin Only)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingTeacherSubjects}
                    onClick={handleToggleTeacherSubjects}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      teacherProfileSubjectsOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingTeacherSubjects && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {teacherProfileSubjectsOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 9. Hall of Fame Annual School Toppers (Nursery - 9th Combined Overall Marks) */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/45 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {hallOfFameToppersOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Hall of Fame — Annual School Toppers (Nursery–9th)
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-600">
                        Publishes combined overall annual marks (U1+U2+T1+U3+T2) Top 3 School &amp; Class Toppers on the public Hall of Fame.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          hallOfFameToppersOpen ? "text-emerald-700" : "text-amber-800"
                        }`}
                      >
                        {hallOfFameToppersOpen ? "PUBLISHED LIVE" : "HIDDEN (DRAFT)"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingHallOfFameToppers}
                    onClick={handleToggleHallOfFameToppers}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      hallOfFameToppersOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingHallOfFameToppers && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {hallOfFameToppersOpen ? "Hide" : "Publish"}
                  </button>
                </div>

                {/* 10. Student Attendance Calendar Tab Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {attendanceOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Student Attendance Portal Tab
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-600">
                        Lets students &amp; parents view their monthly attendance calendar and session %.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          attendanceOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {attendanceOpen ? "OPEN" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingAttendance}
                    onClick={handleToggleAttendanceOpen}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      attendanceOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingAttendance && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {attendanceOpen ? "Close" : "Open"}
                  </button>
                </div>

                {/* 11. Instant Absent Push Alerts Toggle */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {attendanceAbsentAlertsOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        Instant Absent Push Alerts
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-600">
                        Automatically notifies a student&apos;s device when marked Absent on today&apos;s roll call.
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          attendanceAbsentAlertsOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {attendanceAbsentAlertsOpen ? "ON (Auto-Notify)" : "OFF"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingAbsentAlerts}
                    onClick={handleToggleAbsentAlerts}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      attendanceAbsentAlertsOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingAbsentAlerts && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {attendanceAbsentAlertsOpen ? "Turn Off" : "Turn On"}
                  </button>
                </div>

                {/* 12. 10th -> 11th Stream & Subject Self-Update Toggle (Full-Width Highlight) */}
                <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-300/70 bg-amber-50/40 px-3.5 py-3 sm:col-span-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {streamUpgradeOpen ? (
                      <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942]">
                        10th → 11th Stream &amp; Subject Self-Update
                      </p>
                      <p className="text-[10.5px] leading-snug text-slate-600">
                        Opening sends an instant alert to Class 10th students to choose Medical, Non-Medical, Combined or Arts from their existing ID (Admin approves before promoting).
                      </p>
                      <p
                        className={`mt-0.5 text-[10.5px] font-extrabold ${
                          streamUpgradeOpen ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {streamUpgradeOpen ? "OPEN (Class 10th Notified)" : "CLOSED"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingStreamUpgrade}
                    onClick={handleToggleStreamUpgrade}
                    className={`inline-flex h-8.5 shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors ${
                      streamUpgradeOpen
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-700 hover:bg-emerald-800"
                    }`}
                  >
                    {togglingStreamUpgrade && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {streamUpgradeOpen ? "Close" : "Open"}
                  </button>
                </div>
              </div>
            </div>

            {/* GROUP C: Promotion, Streams & JKBOSE Board Results Shortcuts */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-[10.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                Promotion &amp; Board Results Command (Auto A→Z Roll Nos)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Link
                  href="/admin/promotion"
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#0F2942] px-2.5 text-[11px] font-extrabold text-amber-300 transition-colors hover:bg-[#163B5E]"
                >
                  <span>Promote Classes</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </Link>
                <Link
                  href="/admin/promotion?tab=streams"
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] transition-colors hover:bg-amber-100"
                >
                  <span>10th→11th Streams</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </Link>
                <Link
                  href="/admin/award-rolls?view=board"
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-emerald-700 px-2.5 text-[11px] font-extrabold text-white transition-colors hover:bg-emerald-800"
                >
                  <span>Board Results</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </Link>
              </div>
            </div>

            {/* Compact 3-Wing Student of the Year Controls Strip */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              {["Student of the Year", "Teacher of the Year"].map((title, i) => (
                <Link key={title} href={i ? "/admin/awards?group=teacher" : "/admin/awards"}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-[#0F2942] hover:border-amber-400">
                  <Trophy className="h-4 w-4 shrink-0 text-amber-600" />{title}
                  <span className="ml-auto shrink-0 rounded-lg bg-[#0F2942] px-2 py-1.5 text-[11px] text-amber-300">Manage voting ›</span>
                </Link>
              ))}
              <details className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2">
                <summary className="cursor-pointer text-xs font-extrabold text-[#0F2942] select-none">
                  View Wing-Wise Student Voting Status
                </summary>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  {
                    label: "Junior Wing (N–3rd)",
                    status: initialJuniorVotingStatus,
                  },
                  {
                    label: "Middle Wing (4th–10th)",
                    status: initialMiddleVotingStatus,
                  },
                  {
                    label: "Senior Wing (11th–12th)",
                    status: initialSeniorVotingStatus,
                  },
                ].map((w) => {
                  const isLive =
                    w.status === "ROUND1_OPEN" || w.status === "ROUND2_OPEN";
                  const isCrowned = w.status === "CROWNED";
                  return (
                    <Link
                      key={w.label}
                      href="/admin/awards"
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2 transition hover:border-amber-300 hover:bg-amber-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[10.5px] font-extrabold text-[#0F2942]">
                          {w.label}
                        </p>
                        <p
                          className={`text-[10px] font-bold ${
                            isLive
                              ? "text-emerald-700"
                              : isCrowned
                                ? "text-amber-800"
                                : "text-slate-500"
                          }`}
                        >
                          {isLive
                            ? "Voting Live"
                            : isCrowned
                              ? "Published"
                              : "Ready"}
                        </p>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#0F2942]" />
                    </Link>
                  );
                })}
              </div></details>
            </div>
          </div>

          {/* Admin Personal New Teacher Invite Link + First-Time Password */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* LEFT: Personal New Teacher Invite Link (Works Even When Public Sign-Up is Closed!) */}
            <div
              id="teacher-invite"
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                      Personal New Teacher Invite Link
                    </h2>
                    <p className="text-xs text-slate-500">
                      Share a private onboarding link when a new teacher joins EMPHSS
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-900">
                  Admin Only
                </span>
              </div>

              <form
                onSubmit={handleGenerateTeacherInvite}
                className="mt-4 space-y-3 border-t border-slate-100 pt-4"
              >
                <p className="text-xs leading-relaxed text-slate-600">
                  Even when Public Teacher Sign-Up is <strong>CLOSED</strong>, a newly hired teacher can open your personal link to set their Personal PIN and create their official Teacher ID. After that, they sign in normally via Faculty &amp; Staff Portal.
                </p>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      New Teacher Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={inviteTeacherName}
                      onChange={(e) => setInviteTeacherName(e.target.value)}
                      placeholder="e.g., Miss Ayesha Khan"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-slate-600">
                      Link Valid For
                    </label>
                    <CustomSelect
                      ariaLabel="Invite Link Expiry"
                      value={inviteExpiryHours}
                      onChange={setInviteExpiryHours}
                      size="sm"
                      align="right"
                      options={[
                        { value: "24", label: "24 Hours" },
                        { value: "72", label: "3 Days", badge: "Best" },
                        { value: "168", label: "7 Days" },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={generatingInvite}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-60"
                  >
                    {generatingInvite ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    Generate Personal Link
                  </button>

                  <button
                    type="button"
                    disabled={revokingInvites}
                    onClick={handleRevokeAllInvites}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                  >
                    {revokingInvites ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Revoke Old Links
                  </button>
                </div>

                {generatedInviteUrl && (
                  <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <p className="text-[10.5px] font-extrabold text-emerald-900 uppercase">
                      Ready to Share (Personal Invite Link)
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedInviteUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-2.5 py-2 font-mono text-[11px] font-semibold text-[#0F2942] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-bold text-white hover:bg-[#163B5E]"
                      >
                        {inviteCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-amber-300" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Welcome to EMPHSS Bawli!${inviteTeacherName.trim() ? ` (${inviteTeacherName.trim()})` : ""} Open this personal link to set your Personal PIN and create your official Teacher ID: ${generatedInviteUrl}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-emerald-800"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share on WhatsApp
                    </a>
                  </div>
                )}

                {inviteMessage && !generatedInviteUrl && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{inviteMessage}</span>
                  </div>
                )}
              </form>
            </div>

            {/* RIGHT: First-Time Teacher Access Password */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942]">
                      <KeyRound className="h-5 w-5 text-amber-600" />
                    </div>
                    <div>
                      <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                        Backup School Teacher Password
                      </h2>
                      <p className="text-xs text-slate-500">
                        Only used if you temporarily open Public Teacher Sign-Up
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                    {hasTeacherPasscode ? "Active" : "Set"}
                  </span>
                </div>

                <div className="mt-4 space-y-3.5 border-t border-slate-100 pt-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Recommended: keep <strong>Public Teacher Sign-Up CLOSED</strong> and use the <strong>Personal Invite Link</strong> on the left whenever a new teacher joins.
                  </p>

                  <form
                    onSubmit={handleUpdatePasscode}
                    className="flex flex-col gap-2.5 sm:flex-row"
                  >
                    <input
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      placeholder="New backup teacher password (min 6 chars)"
                      value={teacherPasscode}
                      onChange={(e) => setTeacherPasscode(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                    />
                    <button
                      type="submit"
                      disabled={savingPass}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-60"
                    >
                      {savingPass && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      Update Password
                    </button>
                  </form>

                  {passMessage && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{passMessage}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/admin/teachers"
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F2942] hover:underline"
                >
                  <span>Manage Individual Teacher PINs</span>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
                </Link>
                <Link
                  href="/admin/awards"
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 hover:text-[#0F2942] hover:underline"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Discipline &amp; Voting Controls</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NOTICE BOARD (Side-by-Side Compose + Active Notices) */}
      {activeTab === "notices" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          {/* LEFT CARD: Publish Notice to Home Page */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Publish Notice to Home Page
                </h2>
                <p className="text-xs text-slate-500">
                  Posts immediately on the public Digital Notice Board.
                </p>
              </div>
            </div>

            <form onSubmit={handlePublishNotice} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notice Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Summer School Timings Effective Monday"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <CustomSelect
                    ariaLabel="Notice Category"
                    value={category}
                    onChange={setCategory}
                    size="sm"
                    options={NOTICE_CATEGORIES.map((cat) => ({
                      value: cat,
                      label: cat,
                    }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Auto-Delete After
                  </label>
                  <CustomSelect
                    ariaLabel="Auto-Delete After"
                    value={String(expireDays)}
                    onChange={(val) => setExpireDays(Number(val))}
                    size="sm"
                    align="right"
                    options={[
                      { value: "7", label: "7 Days" },
                      {
                        value: "15",
                        label: "15 Days",
                        badge: "Default",
                      },
                      { value: "30", label: "30 Days" },
                      { value: "0", label: "Keep Forever" },
                    ]}
                  />
                </div>
              </div>

              {category === "Staff Only" && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-950">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>
                    Staff Only Notice — Will appear ONLY on Teachers&apos; Staff Notice Board (hidden from the public home page).
                  </span>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Notice Details *
                  </label>
                  {category === "Exam" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!title.trim()) {
                          setTitle("Date Sheet for Examination");
                        }
                        setContent(
                          `Timing: 09:00 AM\n\nCLASS LKG\n10-12-2026 (Thursday) – Math\n11-12-2026 (Friday) – Science\n\nCLASS UKG\n10-12-2026 (Thursday) – Science\n11-12-2026 (Friday) – English`
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
                    >
                      + Insert Exam Date Sheet Format
                    </button>
                  )}
                </div>
                <textarea
                  rows={parseDateSheetContent(content) ? 8 : 3}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write notice details — or choose Exam category to insert a class-wise Date Sheet table..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
                />
                {(() => {
                  const parsed = parseDateSheetContent(content);
                  if (!parsed) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900">
                      <span>
                        ✓ Colorful Date Sheet Detected ({parsed.classes.length} Classes •{" "}
                        {parsed.dates.length} Exam Dates • Timing: {parsed.timing})
                      </span>
                      <span className="text-emerald-700">
                        Will publish as colorful interactive table!
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Attach Official Order / Circular Photo (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNoticeAttachmentChange}
                      className="hidden"
                    />
                    <span>
                      {attachmentData ? "Change Photo" : "Upload Circular Photo"}
                    </span>
                  </label>
                  {attachmentData && (
                    <div className="flex items-center gap-2">
                      <span className="max-w-[160px] truncate text-xs font-semibold text-emerald-700">
                        ✓ {attachmentName || "Photo Attached"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentData(null);
                          setAttachmentName("");
                        }}
                        className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Pin Notice to Top
                </label>

                <button
                  type="submit"
                  disabled={publishing}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {publishing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 text-amber-400" />
                  )}
                  Publish Notice
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT CARD: Active Home Page Notices */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Active Home Page Notices
                </h2>
                <p className="text-xs text-slate-500">
                  Pin important notices to the top or remove expired circulars.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942]">
                {notices.length} Active
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {notices.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
                  No active notices published yet.
                </p>
              ) : (
                notices.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-md bg-white px-2 py-0.5 font-bold text-[#0F2942] ring-1 ring-slate-200">
                          {n.category}
                        </span>
                        {n.isPinned && (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                            Pinned
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[#0F2942]">
                        {n.title}
                      </p>
                      <p className="mt-0.5 line-clamp-3 text-xs text-slate-600">
                        {n.content}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(n)}
                        className={`rounded-xl border p-2 ${
                          n.isPinned
                            ? "border-amber-300 bg-amber-50 text-amber-700"
                            : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                        }`}
                        title="Toggle Pin"
                      >
                        <Pin className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNotice(n.id)}
                        className="rounded-xl border border-rose-200 bg-rose-50/70 p-2 text-rose-600 hover:bg-rose-100"
                        title="Delete Notice"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PUSH ALERTS (Side-by-Side Compose + Sent Alerts History) */}
      {activeTab === "alerts" && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          {/* LEFT CARD: Send Targeted Popup & Push Alert */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Send Targeted Popup &amp; Push Alert
                </h2>
                <p className="text-xs text-slate-500">
                  Slides down live on recipient screens and sends phone push alerts.
                </p>
              </div>
            </div>

            <form onSubmit={handleSendAlert} className="mt-4 space-y-3.5">
              <div
                className={
                  alertTargetType === "CLASS" ||
                  alertTargetType === "STUDENT" ||
                  alertTargetType === "TEACHER"
                    ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
                    : ""
                }
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target Recipient *
                  </label>
                  <CustomSelect
                    ariaLabel="Notification Target Audience"
                    value={alertTargetType}
                    size="sm"
                    onChange={(val) => {
                      setAlertTargetType(val);
                      if (val === "CLASS") {
                        setAlertTargetValue(CLASS_ORDER[0]);
                      } else if (val === "STUDENT") {
                        setAlertTargetValue(
                          studentOptions[0]?.referenceId || ""
                        );
                      } else if (val === "TEACHER") {
                        setAlertTargetValue(
                          teacherOptions[0]?.teacherCode || ""
                        );
                      } else {
                        setAlertTargetValue("");
                      }
                    }}
                    options={[
                      {
                        value: "ALL",
                        label: "Entire School",
                        badge: "All",
                      },
                      {
                        value: "STUDENTS_ALL",
                        label: "All Students Only",
                        badge: "Students",
                      },
                      {
                        value: "TEACHERS_ALL",
                        label: "All Teachers & Staff",
                        badge: "Faculty",
                      },
                      {
                        value: "CLASS",
                        label: "Specific Class",
                        badge: "Class",
                      },
                      {
                        value: "STUDENT",
                        label: "Specific Student",
                        badge: "1 Student",
                      },
                      {
                        value: "TEACHER",
                        label: "Specific Teacher",
                        badge: "1 Teacher",
                      },
                    ]}
                  />
                </div>

                {alertTargetType === "CLASS" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Select Class *
                    </label>
                    <CustomSelect
                      ariaLabel="Select Target Class"
                      value={alertTargetValue}
                      onChange={setAlertTargetValue}
                      size="sm"
                      align="right"
                      options={visibleClasses.map((c) => ({
                        value: c,
                        label:
                          c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                            ? c
                            : `Class ${c}`,
                      }))}
                    />
                  </div>
                )}

                {alertTargetType === "STUDENT" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Select Student *
                    </label>
                    <CustomSelect
                      ariaLabel="Select Target Student"
                      value={alertTargetValue}
                      onChange={setAlertTargetValue}
                      size="sm"
                      align="right"
                      placeholder="Choose Student"
                      options={studentOptions.map((s) => ({
                        value: s.referenceId,
                        label: `${s.studentName} (${s.currentClass})`,
                        badge: s.referenceId,
                      }))}
                    />
                  </div>
                )}

                {alertTargetType === "TEACHER" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Select Teacher *
                    </label>
                    <CustomSelect
                      ariaLabel="Select Target Teacher"
                      value={alertTargetValue}
                      onChange={setAlertTargetValue}
                      size="sm"
                      align="right"
                      placeholder="Choose Teacher"
                      options={teacherOptions.map((t) => ({
                        value: t.teacherCode,
                        label: t.fullName,
                        badge: t.teacherCode,
                      }))}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alert Title *
                </label>
                <input
                  type="text"
                  required
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  placeholder="e.g., Important Exam Notice / Office Verification"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alert Message *
                </label>
                <textarea
                  rows={3}
                  required
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  placeholder="Write concise message that will slide down on the recipient's screen..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              {alertFeedback && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{alertFeedback}</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={sendingAlert}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#163B5E] disabled:opacity-60 sm:w-auto"
                >
                  {sendingAlert ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  Send Live Alert Now
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT CARD: Sent Alerts History */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Sent Alerts History
                </h2>
                <p className="text-xs text-slate-500">
                  Old delivered alerts auto-delete after 7 days.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                  {sentAlerts.length} Active
                </span>
                {sentAlerts.length > 0 && (
                  <button
                    type="button"
                    disabled={clearingAlerts}
                    onClick={handleClearAllAlerts}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {clearingAlerts ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                    Clear All
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {sentAlerts.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
                  No custom alerts dispatched yet.
                </p>
              ) : (
                sentAlerts.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          {a.targetType === "ALL"
                            ? "Entire School"
                            : a.targetType === "STUDENTS_ALL"
                            ? "All Students"
                            : a.targetType === "TEACHERS_ALL"
                            ? "All Teachers"
                            : `${a.targetType}: ${a.targetValue}`}
                        </span>
                        <span className="text-[10.5px] text-slate-400">
                          From: {a.senderName}
                        </span>
                      </div>
                      <p className="mt-1.5 font-bold text-[#0F2942]">
                        {a.title}
                      </p>
                      <p className="mt-0.5 text-slate-600">{a.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAlert(a.id)}
                      className="shrink-0 rounded-xl border border-rose-200 bg-rose-50/70 p-2 text-rose-600 hover:bg-rose-100"
                      title="Delete Notification"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT CORRECTION REQUESTS (Zero Scroll-Hunting!) */}
      {activeTab === "corrections" && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Edit3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Correction Queue
                </h2>
                <p className="text-xs text-slate-500">
                  {pendingCount > 0
                    ? `${pendingCount} request${pendingCount > 1 ? "s" : ""} waiting for Admin approval`
                    : "All student profile correction requests are up to date."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["All", "Pending", "Approved", "Rejected"] as const).map(
                (st) => {
                  const cnt =
                    st === "All"
                      ? corrections.length
                      : corrections.filter((c) => c.status === st).length;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setCorrFilter(st);
                        setCorrVisibleCount(15);
                      }}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition-colors ${
                        corrFilter === st
                          ? "bg-[#0F2942] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st} ({cnt})
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {corrError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
              ⚠️ {corrError}
            </div>
          )}

          <div className="mt-4">
            {filteredCorrections.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-xs font-medium text-slate-500">
                {corrFilter === "All"
                  ? "No correction requests submitted by students yet."
                  : `No ${corrFilter.toLowerCase()} correction requests found.`}
              </p>
            ) : (
              <>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {filteredCorrections.slice(0, corrVisibleCount).map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/40 p-4 text-xs shadow-2xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            {c.studentName}
                          </span>
                          {c.studentClass && (
                            <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                              Class {c.studentClass}
                              {c.studentRoll ? ` • Roll #${c.studentRoll}` : ""}
                            </span>
                          )}
                          <span className="rounded-md bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600 ring-1 ring-slate-200">
                            {c.referenceId}
                          </span>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                            c.status === "Approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : c.status === "Rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-amber-800">
                        <span>Field:</span>
                        <span
                          className={
                            c.requestKind === "stream_upgrade"
                              ? "rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300"
                              : "text-[#0F2942]"
                          }
                        >
                          {CORRECTION_FIELD_LABELS[c.fieldToCorrect] ||
                            c.fieldToCorrect}
                        </span>
                      </div>

                      <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-2.5">
                          <p className="text-[10px] font-bold tracking-wider text-rose-700 uppercase">
                            Old / Current Detail
                          </p>
                          {c.fieldToCorrect === "photoData" ? (
                            c.currentValue &&
                            (c.currentValue.startsWith("data:image/") ||
                              c.currentValue.startsWith("/api/media/")) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.currentValue}
                                alt="Old student photo"
                                className="mt-1.5 h-24 w-20 rounded-xl border border-rose-200 object-cover object-top"
                              />
                            ) : (
                              <p className="mt-1 text-xs font-semibold text-slate-500">
                                No previous photo
                              </p>
                            )
                          ) : (
                            <p className="mt-0.5 font-bold text-slate-700">
                              {c.currentValue || "—"}
                            </p>
                          )}
                        </div>
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-2.5">
                          <p className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
                            {c.requestKind === "stream_upgrade"
                              ? "Requested 11th Stream & Subjects"
                              : "New Requested Detail"}
                          </p>
                          {c.fieldToCorrect === "photoData" &&
                          (c.requestedValue.startsWith("data:image/") ||
                            c.requestedValue.startsWith("/api/media/")) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={c.requestedValue}
                              alt="New requested student photo"
                              className="mt-1.5 h-24 w-20 rounded-xl border border-emerald-300 object-cover object-top"
                            />
                          ) : c.requestKind === "stream_upgrade" &&
                            c.requestedClass ? (
                            <div className="mt-1 space-y-1.5">
                              <p className="font-heading text-xs font-black text-[#0F2942]">
                                Class {c.requestedClass}
                              </p>
                              {c.requestedSubjects && (
                                <div className="flex flex-wrap gap-1">
                                  {c.requestedSubjects
                                    .split(",")
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .map((sub) => (
                                      <span
                                        key={sub}
                                        className="rounded-md border border-emerald-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0F2942]"
                                      >
                                        {sub}
                                      </span>
                                    ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="mt-0.5 font-extrabold text-[#0F2942]">
                              {c.requestedValue}
                            </p>
                          )}
                        </div>
                      </div>

                      {c.reason && (
                        <p className="mt-2 text-[11px] text-slate-500">
                          <strong className="text-slate-600">Reason:</strong>{" "}
                          {c.reason}
                        </p>
                      )}
                    </div>

                    {c.status === "Pending" && (
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2.5">
                        <button
                          type="button"
                          disabled={processingCorrId === c.id}
                          onClick={() =>
                            handleCorrectionAction(
                              c.id,
                              "Approve",
                              c.requestKind || "correction"
                            )
                          }
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-bold whitespace-nowrap text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>
                            {c.requestKind === "stream_upgrade"
                              ? "Approve & Promote"
                              : "Approve Change"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={processingCorrId === c.id}
                          onClick={() =>
                            handleCorrectionAction(
                              c.id,
                              "Reject",
                              c.requestKind || "correction"
                            )
                          }
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold whitespace-nowrap text-rose-700 hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {filteredCorrections.length > corrVisibleCount && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setCorrVisibleCount((n) => n + 15)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-slate-50"
                  >
                    <span>
                      Load More ({filteredCorrections.length - corrVisibleCount} remaining)
                    </span>
                  </button>
                </div>
              )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
