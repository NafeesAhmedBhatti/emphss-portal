"use client";

import { TeacherAwards } from "@/components/TeacherAwards";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Award,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Crown,
  History,
  Loader2,
  Lock,
  Play,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  Users,
  Vote,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import { TeacherDisciplineDesk } from "@/components/TeacherDisciplineDesk";
import { CLASS_ORDER, formatDateDMY, formatMonthYear } from "@/lib/constants";
import type {
  AwardTrack,
  CompositeScoreBreakdown,
  ParticipationReport,
} from "@/lib/discipline-awards";

interface AdminStudentCard {
  id: string;
  referenceId: string;
  studentName: string;
  currentClass: string;
  rollNumber: number;
  photoData: string | null;
  disciplinePct: number;
  academicPct: number | null;
  badge: { label: string; tone: string };
}

interface ScoreTallyRow extends CompositeScoreBreakdown {
  student: AdminStudentCard | null;
}

interface ArchivedCampaignItem {
  id: string;
  archiveSequence: number;
  title: string;
  status: string;
  archivedAt: string | null;
  archivedBy: string;
  archiveReason: string;
  winnerName: string | null;
  winnerClass: string | null;
  announcedAt: string | null;
}

interface AuditLogItem {
  id: string;
  action: string;
  actorName: string;
  actorRole: string;
  reason: string;
  createdAt: string;
}

interface CampaignTrackData {
  track: AwardTrack;
  label: string;
  shortLabel: string;
  description: string;
  badgeLabel: string;
  defaultSampleClass: string;
  title: string;
  status: string;
  round1ClosesAt: string | null;
  round2ClosesAt: string | null;
  allowTeacherVotes: boolean;
  minParticipationPct: number;
  minTotalVotes: number;
  frozenAt: string | null;
  frozenEligibleVoters: number;
  autoQualifiedCount: number;
  autoQualifiedPreview: Array<{
    studentId: string;
    studentName: string;
    currentClass: string;
    disciplinePct: number;
    academicPct: number | null;
    monthsRated: number;
    requiredMonths: number;
  }>;
  classReadiness?: Array<{
    className: string;
    totalStudents: number;
    ratedStudents: number;
    pendingStudents: number;
    nomineeCount: number;
    excludedRedFlagCount?: number;
    excludedBelowFloorCount?: number;
    needsTieShortlist?: boolean;
    tieShortlist?: {
      lockedIn: Array<{
        studentId: string;
        studentName: string;
        fatherName: string;
        rollNumber: number;
        disciplinePct: number;
      }>;
      tiedCandidates: Array<{
        studentId: string;
        studentName: string;
        fatherName: string;
        rollNumber: number;
        disciplinePct: number;
      }>;
      slotsNeeded: number;
      shortlistApplied: boolean;
      savedShortlistIds: string[];
      tiedScorePct: number;
      savedReason: string;
    } | null;
    isLocked: boolean;
    lockedMonths: string[];
  }>;
  classesWithRatings: number;
  totalClassesInTrack: number;
  round1NomineeCount: number;
  round1TotalVoters: number;
  round1Participation: ParticipationReport;
  round1Tally: ScoreTallyRow[];
  round2Finalists: AdminStudentCard[];
  round2TotalVoters: number;
  round2Participation: ParticipationReport;
  round2Tally: ScoreTallyRow[];
  unresolvedTie: boolean;
  tieSlotsNeeded?: number;
  tiedStudents: AdminStudentCard[];
  tieResolutionNote: string;
  winner: AdminStudentCard | null;
  runnerUps: AdminStudentCard[];
  announcedAt: string | null;
  archives: ArchivedCampaignItem[];
  auditLogs: AuditLogItem[];
}

interface ClassStudentProgressRow {
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  rollNumber: number;
  hasRatings: boolean;
  disciplinePct: number;
  uniformPct: number;
  behaviorPct: number;
  disciplinePillarPct: number;
  regularityPct: number;
  monthsRated: number;
  hasRedFlag?: boolean;
  badge: { label: string; tone: string };
  latestNote: string;
}

interface ClassLeaderboardGroup {
  className: string;
  wing: AwardTrack;
  totalStudents: number;
  ratedStudents: number;
  pendingStudents: number;
  officialMonthsCount: number;
  lockedRatingsCount: number;
  isMonthLocked: boolean;
  completionPct: number;
  classAvgPct?: number | null;
  students?: ClassStudentProgressRow[];
  top3: Array<{
    studentId: string;
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber: number;
    disciplinePct: number;
    academicPct: number | null;
    monthsRated: number;
    requiredMonths: number;
    rankInClass: number;
  }>;
}

interface QuizLeaderRow {
  studentId: string;
  referenceId: string;
  studentName: string;
  currentClass: string;
  points: number;
  correctCount: number;
  attemptedCount: number;
}

const STATUS_META: Record<
  string,
  { label: string; short: string; pill: string; dot: string }
> = {
  DRAFT: {
    label: "Ready",
    short: "Ready",
    pill: "bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
  },
  ROUND1_OPEN: {
    label: "Round 1 Live",
    short: "R1 Live",
    pill: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
  },
  ROUND1_INSUFFICIENT: {
    label: "R1 Low Votes",
    short: "Low Votes",
    pill: "bg-amber-100 text-amber-900",
    dot: "bg-amber-500",
  },
  ROUND1_CLOSED: {
    label: "Top-3 Ready",
    short: "Top-3",
    pill: "bg-sky-100 text-sky-900",
    dot: "bg-sky-500",
  },
  ROUND2_OPEN: {
    label: "Finale Live",
    short: "Finale",
    pill: "bg-emerald-100 text-emerald-800",
    dot: "bg-emerald-500",
  },
  ROUND2_INSUFFICIENT: {
    label: "R2 Low Votes",
    short: "Low Votes",
    pill: "bg-amber-100 text-amber-900",
    dot: "bg-amber-500",
  },
  ROUND2_CLOSED: {
    label: "Winner Ready",
    short: "Ready",
    pill: "bg-amber-100 text-amber-900",
    dot: "bg-amber-500",
  },
  CROWNED: {
    label: "Published",
    short: "Crowned",
    pill: "bg-[#0F2942] text-amber-300",
    dot: "bg-amber-400",
  },
};

function formatRemaining(iso: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Ended";
  const hrs = Math.floor(ms / 3600000);
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  if (days > 0) return `${days}d ${remHrs}h left`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hrs}h ${mins}m left`;
}

export function AdminAwardsCenterClient({
  readOnly = false, teacherFirst = false,
}: {
  readOnly?: boolean; teacherFirst?: boolean;
}) {
  const visibleClasses = useVisibleClassOptions();
  const [teachers, setTeachers] = useState(teacherFirst);
  const [activeTab, setActiveTab] = useState<
    "voting" | "leaderboard" | "rate" | "quiz"
  >(readOnly ? "leaderboard" : "voting");
  const [inspectClassGroup, setInspectClassGroup] =
    useState<ClassLeaderboardGroup | null>(null);
  const [classStudentQuery, setClassStudentQuery] = useState("");
  const [selectedWing, setSelectedWing] = useState<AwardTrack>("JUNIOR_N_3");
  const [adminRateClass, setAdminRateClass] = useState<string>("12th (Arts)");
  const [quizLeaders, setQuizLeaders] = useState<QuizLeaderRow[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);

  const [sessionYear, setSessionYear] = useState("2026-27");
  const [tracks, setTracks] = useState<CampaignTrackData[]>([]);
  const [canManage, setCanManage] = useState(!readOnly);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Per-wing configurable schedule & minimum participation
  const [durationByTrack, setDurationByTrack] = useState<
    Record<AwardTrack, string>
  >({
    JUNIOR_N_3: "2",
    MIDDLE_4_10: "2",
    SENIOR_11_12: "2",
  });
  const [minPctByTrack, setMinPctByTrack] = useState<
    Record<AwardTrack, string>
  >({
    JUNIOR_N_3: "25",
    MIDDLE_4_10: "25",
    SENIOR_11_12: "25",
  });
  const [minVotesByTrack, setMinVotesByTrack] = useState<
    Record<AwardTrack, string>
  >({
    JUNIOR_N_3: "15",
    MIDDLE_4_10: "15",
    SENIOR_11_12: "15",
  });

  // Safe modals/inline panels for Preview, Archive, Tie Resolution, Publish Consent, History
  const [showPreviewNominees, setShowPreviewNominees] = useState(false);
  const [showArchiveBox, setShowArchiveBox] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  const [showHistoryBox, setShowHistoryBox] = useState(false);
  const [publishConsent, setPublishConsent] = useState(false);
  const [tieSelectedIds, setTieSelectedIds] = useState<string[]>([]);
  const [tieNote, setTieNote] = useState("");
  const [shortlistEditClass, setShortlistEditClass] = useState<string | null>(null);
  const [shortlistPickedIds, setShortlistPickedIds] = useState<string[]>([]);
  const [shortlistReason, setShortlistReason] = useState("");

  // Leaderboard & Class Completion state
  const [lbTrack, setLbTrack] = useState<string>("ALL");
  const [lbMonth, setLbMonth] = useState<string>("ALL");
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [classGroups, setClassGroups] = useState<ClassLeaderboardGroup[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/awards/campaigns?manage=1", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setSessionYear(data.session || "2026-27");
        setTracks(Array.isArray(data.tracks) ? data.tracks : []);
        setCanManage(!readOnly && Boolean(data.canManage));
      }
    } finally {
      setLoading(false);
    }
  }, [readOnly]);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const qs = new URLSearchParams({
        scope: "leaderboard",
        month: lbMonth,
      });
      if (lbTrack !== "ALL") qs.set("track", lbTrack);
      const res = await fetch(`/api/discipline?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setClassGroups(Array.isArray(data.classGroups) ? data.classGroups : []);
        setAvailableMonths(
          Array.isArray(data.availableMonths) ? data.availableMonths : []
        );
      }
    } finally {
      setLbLoading(false);
    }
  }, [lbMonth, lbTrack]);

  useEffect(() => {
    if (activeTab === "voting") {
      const timer = setTimeout(loadCampaigns, 0);
      return () => clearTimeout(timer);
    } else if (activeTab === "leaderboard") {
      const timer = setTimeout(loadLeaderboard, 0);
      return () => clearTimeout(timer);
    } else if (activeTab === "quiz" && quizLeaders.length === 0) {
      const timer = setTimeout(() => setQuizLoading(true), 0);
      fetch("/api/quiz-leaderboard", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.leaderboard)) {
            setQuizLeaders(d.leaderboard);
          }
        })
        .catch(() => {})
        .finally(() => { clearTimeout(timer); setQuizLoading(false); });
      return () => clearTimeout(timer);
    }
  }, [activeTab, loadCampaigns, loadLeaderboard, quizLeaders.length]);

  async function runAction(
    track: AwardTrack,
    action: string,
    extraPayload: Record<string, unknown> = {}
  ) {
    setBusyAction(`${track}:${action}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/awards/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          action,
          durationDays: Number(durationByTrack[track] || "2"),
          minParticipationPct: Number(minPctByTrack[track] || "25"),
          minTotalVotes: Number(minVotesByTrack[track] || "15"),
          allowTeacherVotes: true,
          ...extraPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Unable to complete action.",
        });
        return;
      }

      const labels: Record<string, string> = {
        save_class_shortlist:
          "Exact Top-3 class shortlist saved & logged in audit trail!",
        clear_class_shortlist: "Class shortlist reset.",
        open_round1:
          "Round 1 is now LIVE in Hall of Fame! Nominees & scores are frozen.",
        extend_round: "Voting window extended safely without losing votes.",
        close_round1: data.unresolvedTie
          ? "Round 1 closed with a tie at Top-3 cutoff — documented review required."
          : "Round 1 closed! Top 3 Finalists calculated using the fair normalized formula.",
        open_round2: "Round 2 Grand Finale is now LIVE in Hall of Fame!",
        close_round2: data.unresolvedTie
          ? "Round 2 closed with an exact tie for #1 — documented review required."
          : "Round 2 closed! Review the breakdown and confirm consent to publish.",
        resolve_tie: "Tie resolved and logged in the official audit trail.",
        crown_winner:
          "Official winner published in Hall of Fame & school notified!",
        archive_campaign:
          "Campaign safely archived (history preserved) — wing is ready for a fresh round.",
      };

      setArchiveReason("");
      setShowArchiveBox(false);
      setPublishConsent(false);
      setTieSelectedIds([]);
      setTieNote("");
      if (action === "save_class_shortlist" || action === "clear_class_shortlist") {
        setShortlistEditClass(null);
        setShortlistPickedIds([]);
        setShortlistReason("");
      }
      setFeedback({ type: "ok", text: labels[action] || "Updated!" });
      await loadCampaigns();
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setBusyAction(null);
    }
  }

  const activeWingData =
    tracks.find((t) => t.track === selectedWing) || tracks[0] || null;

  const activeTally = activeWingData
    ? activeWingData.status === "ROUND2_OPEN" ||
      activeWingData.status === "ROUND2_INSUFFICIENT" ||
      activeWingData.status === "ROUND2_CLOSED" ||
      activeWingData.status === "CROWNED"
      ? activeWingData.round2Tally
      : activeWingData.round1Tally
    : [];

  const activeParticipation = activeWingData
    ? activeWingData.status === "ROUND2_OPEN" ||
      activeWingData.status === "ROUND2_INSUFFICIENT" ||
      activeWingData.status === "ROUND2_CLOSED" ||
      activeWingData.status === "CROWNED"
      ? activeWingData.round2Participation
      : activeWingData.round1Participation
    : null;

  return (
    <div className="space-y-3.5">
      <nav aria-label="Voting management" className="grid gap-2">
        {["Student of the Year", "Teacher of the Year"].map((label,i) => (
          <button type="button" key={label} aria-pressed={teachers === !!i}
            onClick={() => {setTeachers(!!i);setActiveTab("voting");}}
            className={"flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-bold " + (teachers === !!i ? "bg-[#0F2942] text-white border-[#0F2942]" : "bg-white text-[#0F2942] border-slate-200")}>
            <Trophy size={18} className="text-amber-500" />{label}
            <span className="ml-auto text-xs">{i ? 2 : 3} wings ›</span>
          </button>
        ))}
      </nav>
      {teachers ? <TeacherAwards manage /> : <>
      {/* Compact Executive Navy Header (Role-Accurate Label!) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
            <Trophy className="h-3 w-3" />
            {readOnly
              ? `Session ${sessionYear} • Principal Desk (View Only)`
              : `Session ${sessionYear} • Admin Awards Desk`}
          </span>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
            Student vote +1 • Teacher vote +3
          </span>
        </div>
        <h1 className="font-heading mt-1.5 text-lg font-extrabold tracking-tight text-white sm:text-xl">
          Discipline &amp; Student of the Year
        </h1>
        <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
          Session ratings (all rated months dynamically included) • Strict eligibility: ≥85% conduct &amp; Zero Red-Flag (no 1–2 score) • No exam marks.
        </p>
      </div>

      {/* Compact Responsive Tab Switcher */}
      <div
        className={`grid gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs ${
          canManage ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab("voting")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11.5px] font-extrabold transition sm:text-xs ${
            activeTab === "voting"
              ? "bg-[#0F2942] text-white shadow-2xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Vote
            className={`h-3.5 w-3.5 shrink-0 ${
              activeTab === "voting" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Voting</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("leaderboard")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11.5px] font-extrabold transition sm:text-xs ${
            activeTab === "leaderboard"
              ? "bg-[#0F2942] text-white shadow-2xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <ShieldCheck
            className={`h-3.5 w-3.5 shrink-0 ${
              activeTab === "leaderboard" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Class Progress</span>
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setActiveTab("rate")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11.5px] font-extrabold transition sm:text-xs ${
              activeTab === "rate"
                ? "bg-[#0F2942] text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
            }`}
          >
            <ClipboardCheck
              className={`h-3.5 w-3.5 shrink-0 ${
                activeTab === "rate" ? "text-amber-400" : "text-slate-400"
              }`}
            />
            <span>Rate Class</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab("quiz")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11.5px] font-extrabold transition sm:text-xs ${
            activeTab === "quiz"
              ? "bg-[#0F2942] text-white shadow-2xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Sparkles
            className={`h-3.5 w-3.5 shrink-0 ${
              activeTab === "quiz" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span>Quiz Leaders</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: 3-WING VOTING CONTROLS (Clean Wing Switcher — Compact & Ergonomic on Mobile!) */}
      {activeTab === "voting" &&
        (loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading 3 voting wings...
          </div>
        ) : (
          <div className="space-y-3">
            {/* Compact 3-Wing Selector Strip */}
            <div className="grid grid-cols-3 gap-1.5">
              {tracks.map((tr) => {
                const st = STATUS_META[tr.status] || STATUS_META.DRAFT;
                const active = selectedWing === tr.track;
                return (
                  <button
                    key={tr.track}
                    type="button"
                    onClick={() => {
                      setSelectedWing(tr.track);
                      setShowPreviewNominees(false);
                      setShowArchiveBox(false);
                      setShowHistoryBox(false);
                      setPublishConsent(false);
                      setTieSelectedIds([]);
                      setShortlistEditClass(null);
                      setShortlistPickedIds([]);
                      setShortlistReason("");
                    }}
                    className={`flex flex-col items-start rounded-2xl border px-2.5 py-2 text-left transition sm:px-3.5 sm:py-2.5 ${
                      active
                        ? "border-[#0F2942] bg-[#0F2942] text-white shadow-xs"
                        : "border-slate-200 bg-white text-[#0F2942] hover:border-[#0F2942]/40"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`text-[11px] font-extrabold sm:text-xs ${
                          active ? "text-amber-300" : "text-[#0F2942]"
                        }`}
                      >
                        {tr.track === "JUNIOR_N_3"
                          ? "Junior"
                          : tr.track === "MIDDLE_4_10"
                            ? "Middle"
                            : "Senior"}
                      </span>
                      <span className={`h-2 w-2 shrink-0 rounded-full ${st.dot}`} />
                    </div>
                    <span
                      className={`mt-0.5 text-[10px] font-semibold ${
                        active ? "text-slate-200" : "text-slate-500"
                      }`}
                    >
                      {tr.badgeLabel}
                    </span>
                    <span
                      className={`mt-1 rounded px-1.5 py-0.5 text-[9px] font-extrabold ${
                        active ? "bg-white/15 text-white" : st.pill
                      }`}
                    >
                      {st.short}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Wing Management Card */}
            {activeWingData && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="rounded bg-[#0F2942] px-2 py-0.5 text-[9.5px] font-extrabold text-amber-300 uppercase">
                      {activeWingData.badgeLabel}
                    </span>
                    <h2 className="font-heading mt-1 text-base font-extrabold text-[#0F2942]">
                      {activeWingData.title}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {activeWingData.description}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void loadCampaigns()}
                      title="Refresh live nominee counts"
                      aria-label="Refresh live nominee counts"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-[#0F2942]"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                    </button>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        (STATUS_META[activeWingData.status] || STATUS_META.DRAFT)
                          .pill
                      }`}
                    >
                      {
                        (STATUS_META[activeWingData.status] || STATUS_META.DRAFT)
                          .label
                      }
                    </span>
                  </div>
                </div>

                {/* Compact 4-Stat Strip */}
                <div className="grid grid-cols-4 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 py-2 text-center">
                  <div className="px-1">
                    <p className="text-[9px] font-bold text-slate-400 uppercase">
                      Nominees
                    </p>
                    <p className="font-heading text-sm font-black text-[#0F2942]">
                      {activeWingData.status === "DRAFT"
                        ? activeWingData.autoQualifiedCount
                        : activeWingData.round1NomineeCount}
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-[9px] font-bold text-slate-400 uppercase">
                      Eligible
                    </p>
                    <p className="font-heading text-sm font-black text-[#0F2942]">
                      {activeWingData.frozenEligibleVoters}
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-[9px] font-bold text-slate-400 uppercase">
                      R1 Votes
                    </p>
                    <p className="font-heading text-sm font-black text-emerald-700">
                      {activeWingData.round1TotalVoters}
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-[9px] font-bold text-slate-400 uppercase">
                      R2 Votes
                    </p>
                    <p className="font-heading text-sm font-black text-amber-700">
                      {activeWingData.round2TotalVoters}
                    </p>
                  </div>
                </div>

                {/* Participation Meter (Visible when voting is active or closed) */}
                {activeWingData.status !== "DRAFT" && activeParticipation && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-[11px] ${
                      activeParticipation.meetsParticipation
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-amber-200 bg-amber-50/80 text-amber-950"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-extrabold">
                      <span>
                        Participation: {activeParticipation.actualUniqueVoters}/
                        {activeParticipation.eligibleVoters} (
                        {activeParticipation.participationPct.toFixed(1)}%)
                      </span>
                      <span>
                        Min: {activeParticipation.requiredMinPct}% /{" "}
                        {activeParticipation.requiredMinVotes} votes
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                      <div
                        style={{
                          width: `${Math.min(100, activeParticipation.participationPct)}%`,
                        }}
                        className={`h-full rounded-full ${
                          activeParticipation.meetsParticipation
                            ? "bg-emerald-600"
                            : "bg-amber-500"
                        }`}
                      />
                    </div>
                    {(activeWingData.status === "ROUND1_OPEN" ||
                      activeWingData.status === "ROUND2_OPEN") && (
                      <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold">
                        <Clock className="h-3 w-3" />
                        {formatRemaining(
                          activeWingData.status === "ROUND1_OPEN"
                            ? activeWingData.round1ClosesAt
                            : activeWingData.round2ClosesAt
                        )}
                      </p>
                    )}
                  </div>
                )}

                {/* Pre-Flight Class Readiness Check + Tied Top-3 Shortlist + Class-Wise Preview */}
                {activeWingData.status === "DRAFT" && (() => {
                  const readiness = activeWingData.classReadiness || [];
                  const unratedClasses = readiness.filter(
                    (c) => c.totalStudents > 0 && c.ratedStudents === 0
                  );
                  const tiedClasses = readiness.filter(
                    (c) => c.needsTieShortlist && c.tieShortlist
                  );
                  const partialOrUnlocked = readiness.filter(
                    (c) =>
                      c.ratedStudents > 0 &&
                      (c.pendingStudents > 0 || !c.isLocked)
                  );
                  const activeShortlistClassInfo = shortlistEditClass
                    ? readiness.find((r) => r.className === shortlistEditClass) || null
                    : null;
                  const byClass = new Map<
                    string,
                    typeof activeWingData.autoQualifiedPreview
                  >();
                  for (const n of activeWingData.autoQualifiedPreview) {
                    const arr = byClass.get(n.currentClass) || [];
                    arr.push(n);
                    byClass.set(n.currentClass, arr);
                  }
                  const orderedClassKeys =
                    readiness.length > 0
                      ? readiness.map((r) => r.className)
                      : Array.from(byClass.keys());

                  const openShortlistEditor = (clsInfo: (typeof readiness)[number]) => {
                    if (!clsInfo.tieShortlist) return;
                    setShortlistEditClass(clsInfo.className);
                    setShortlistPickedIds(clsInfo.tieShortlist.savedShortlistIds || []);
                    setShortlistReason(clsInfo.tieShortlist.savedReason || "");
                  };

                  return (
                    <div className="space-y-2">
                      {unratedClasses.length > 0 ? (
                        <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 text-[11px] text-rose-950 space-y-1.5">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                            <div className="min-w-0 flex-1">
                              <p className="font-extrabold">
                                Voting blocked — {unratedClasses.length} active class{unratedClasses.length > 1 ? "es have" : " has"} 0 ratings
                              </p>
                              <p className="text-[10.5px] text-rose-800">
                                Rate every active class first so no student is unfairly excluded from voting:
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 pl-6">
                            {unratedClasses.map((uc) => (
                              <button
                                key={uc.className}
                                type="button"
                                onClick={() => {
                                  setAdminRateClass(uc.className);
                                  setActiveTab("rate");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[10.5px] font-extrabold text-white hover:bg-rose-700"
                              >
                                <span>
                                  Rate Class {uc.className} (0/{uc.totalStudents})
                                </span>
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : tiedClasses.length > 0 ? (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-[11px] text-amber-950 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                            <div className="min-w-0 flex-1">
                              <p className="font-extrabold text-[#0F2942]">
                                Strict Max-3 per Class Rule — {tiedClasses.length} class{tiedClasses.length > 1 ? "es have" : " has"} &gt;3 tied toppers
                              </p>
                              <p className="text-[10.5px] text-amber-900">
                                Tap any class below to pick its exact Top-3 from the tied ≥85% toppers (or rate January under the 20/20 cap to break ties naturally):
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {tiedClasses.map((tc) => (
                              <button
                                key={tc.className}
                                type="button"
                                disabled={!canManage}
                                onClick={() => openShortlistEditor(tc)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                                  shortlistEditClass === tc.className
                                    ? "bg-[#0F2942] text-amber-300"
                                    : "border border-amber-300 bg-white text-[#0F2942] hover:bg-amber-100"
                                }`}
                              >
                                <span>
                                  Class {tc.className}: {tc.nomineeCount} → 3
                                </span>
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : partialOrUnlocked.length > 0 ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-950 space-y-1.5">
                          <p className="font-extrabold">
                            Heads-up before opening: {partialOrUnlocked.length} class{partialOrUnlocked.length > 1 ? "es have" : " has"} pending students or unlocked drafts
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {partialOrUnlocked.map((pc) => (
                              <button
                                key={pc.className}
                                type="button"
                                onClick={() => {
                                  setAdminRateClass(pc.className);
                                  setActiveTab("rate");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-extrabold text-amber-900 hover:bg-amber-100"
                              >
                                <span>
                                  {pc.className}: {pc.ratedStudents}/{pc.totalStudents}
                                  {!pc.isLocked ? " • Unlocked" : ""}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : readiness.length > 0 ? (
                        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] font-extrabold text-emerald-900">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span>
                            All {readiness.length}/{readiness.length} classes verified (≤3 per class, ≥85%, Zero Red-Flag) — exact {activeWingData.autoQualifiedCount} nominees ready.
                          </span>
                        </div>
                      ) : null}

                      {/* Inline Exact Top-3 Shortlist Picker for Selected Tied Class */}
                      {canManage &&
                        activeShortlistClassInfo?.tieShortlist && (() => {
                          const ts = activeShortlistClassInfo.tieShortlist;
                          return (
                            <div className="rounded-2xl border-2 border-[#0F2942]/20 bg-white p-3.5 shadow-sm space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-xs font-extrabold text-[#0F2942]">
                                    Shortlist Exact Top-3 — Class {activeShortlistClassInfo.className}
                                  </p>
                                  <p className="text-[10.5px] text-slate-600">
                                    Select exactly{" "}
                                    <strong className="text-[#0F2942]">
                                      {ts.slotsNeeded} of {ts.tiedCandidates.length}
                                    </strong>{" "}
                                    tied toppers at {ts.tiedScorePct}% ({shortlistPickedIds.length}/{ts.slotsNeeded} selected).
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShortlistEditClass(null);
                                    setShortlistPickedIds([]);
                                    setShortlistReason("");
                                  }}
                                  aria-label="Close shortlist picker"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              {ts.lockedIn.length > 0 && (
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2 space-y-1">
                                  <p className="text-[10px] font-extrabold text-emerald-800 uppercase">
                                    Already Secured (Higher Conduct %)
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {ts.lockedIn.map((st) => (
                                      <span
                                        key={st.studentId}
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10.5px] font-extrabold text-white"
                                      >
                                        ✓ #{st.rollNumber} {st.studentName} ({st.disciplinePct}%)
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                                {ts.tiedCandidates.map((cand) => {
                                  const checked = shortlistPickedIds.includes(cand.studentId);
                                  return (
                                    <button
                                      key={cand.studentId}
                                      type="button"
                                      onClick={() => {
                                        setShortlistPickedIds((prev) => {
                                          if (prev.includes(cand.studentId)) {
                                            return prev.filter((x) => x !== cand.studentId);
                                          }
                                          if (ts.slotsNeeded === 1) return [cand.studentId];
                                          if (prev.length >= ts.slotsNeeded) {
                                            return [...prev.slice(1), cand.studentId];
                                          }
                                          return [...prev, cand.studentId];
                                        });
                                      }}
                                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] transition ${
                                        checked
                                          ? "border-[#0F2942] bg-[#0F2942] text-white"
                                          : "border-slate-200 bg-slate-50 text-[#0F2942] hover:border-[#0F2942]/40 hover:bg-white"
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate font-extrabold">
                                          {checked ? "✓ " : ""}#{cand.rollNumber} {cand.studentName}
                                        </p>
                                        <p
                                          className={`truncate text-[9.5px] ${
                                            checked ? "text-slate-300" : "text-slate-500"
                                          }`}
                                        >
                                          S/D of {cand.fatherName}
                                        </p>
                                      </div>
                                      <span
                                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                                          checked
                                            ? "bg-amber-400 text-[#0F2942]"
                                            : "bg-emerald-100 text-emerald-800"
                                        }`}
                                      >
                                        {cand.disciplinePct}%
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>

                              <input
                                type="text"
                                value={shortlistReason}
                                onChange={(e) => setShortlistReason(e.target.value)}
                                placeholder="Optional review note (e.g. Confirmed with Form Teacher & Principal)..."
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#0F2942] outline-none focus:border-[#0F2942]"
                              />

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={
                                    Boolean(busyAction) ||
                                    shortlistPickedIds.length !== ts.slotsNeeded
                                  }
                                  onClick={() =>
                                    void runAction(
                                      activeWingData.track,
                                      "save_class_shortlist",
                                      {
                                        className: activeShortlistClassInfo.className,
                                        selectedStudentIds: shortlistPickedIds,
                                        reason: shortlistReason.trim(),
                                      }
                                    )
                                  }
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50"
                                >
                                  Save Exact Top-3 ({shortlistPickedIds.length}/{ts.slotsNeeded})
                                </button>
                                {ts.shortlistApplied && (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyAction)}
                                    onClick={() =>
                                      void runAction(
                                        activeWingData.track,
                                        "clear_class_shortlist",
                                        { className: activeShortlistClassInfo.className }
                                      )
                                    }
                                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                      {activeWingData.autoQualifiedCount > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowPreviewNominees((v) => !v)}
                            className="text-[11px] font-extrabold text-[#0F2942] underline"
                          >
                            {showPreviewNominees
                              ? `Hide eligible nominees (${activeWingData.autoQualifiedCount} across ${activeWingData.classesWithRatings}/${activeWingData.totalClassesInTrack} classes)`
                              : `Preview all ${activeWingData.autoQualifiedCount} eligible Class Top-3 nominees (${activeWingData.classesWithRatings}/${activeWingData.totalClassesInTrack} classes) →`}
                          </button>
                          {showPreviewNominees && (
                            <div className="mt-2 max-h-[420px] space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                              {orderedClassKeys.map((cls) => {
                                const list = byClass.get(cls) || [];
                                const rInfo = readiness.find((r) => r.className === cls);
                                return (
                                  <div
                                    key={cls}
                                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-1.5 bg-slate-100/80 px-2.5 py-1.5 text-[10.5px]">
                                      <span className="font-extrabold text-[#0F2942]">
                                        Class {cls}
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {rInfo?.tieShortlist && canManage && (
                                          <button
                                            type="button"
                                            onClick={() => openShortlistEditor(rInfo)}
                                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                                              rInfo.tieShortlist.shortlistApplied
                                                ? "bg-sky-100 text-sky-800 hover:bg-sky-200"
                                                : "bg-amber-200 text-amber-950 hover:bg-amber-300"
                                            }`}
                                          >
                                            {rInfo.tieShortlist.shortlistApplied
                                              ? "Top-3 Shortlisted ✓ • Edit"
                                              : `Shortlist ${list.length} → 3`}
                                          </button>
                                        )}
                                        {rInfo && (
                                          <span
                                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                                              rInfo.ratedStudents === 0
                                                ? "bg-rose-100 text-rose-700"
                                                : rInfo.pendingStudents > 0 || !rInfo.isLocked
                                                  ? "bg-amber-100 text-amber-900"
                                                  : "bg-emerald-100 text-emerald-800"
                                            }`}
                                          >
                                            {rInfo.ratedStudents}/{rInfo.totalStudents} rated
                                            {rInfo.isLocked ? " • Locked" : ""}
                                          </span>
                                        )}
                                        <span className="rounded-full bg-[#0F2942] px-2 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                                          {list.length} {list.length === 1 ? "nominee" : "nominees"}
                                        </span>
                                      </div>
                                    </div>
                                    {list.length === 0 ? (
                                      <p className="px-2.5 py-2 text-[10.5px] font-semibold text-rose-600">
                                        {rInfo && rInfo.ratedStudents > 0
                                          ? "No student qualified under the strict ≥85% & Zero Red-Flag rule."
                                          : "No eligible nominees yet — rate this class first."}
                                      </p>
                                    ) : (
                                      <div className="divide-y divide-slate-100">
                                        {list.map((n) => (
                                          <div
                                            key={n.studentId}
                                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
                                          >
                                            <div className="min-w-0">
                                              <p className="truncate font-extrabold text-[#0F2942]">
                                                {n.studentName}
                                              </p>
                                              <p className="text-[10px] text-slate-500">
                                                {n.monthsRated}m rated (min {n.requiredMonths}m)
                                              </p>
                                            </div>
                                            <span className="shrink-0 font-extrabold text-emerald-700">
                                              {n.disciplinePct.toFixed(1)}%
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Crowned Winner Banner */}
                {activeWingData.status === "CROWNED" && activeWingData.winner && (
                  <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3">
                    <Crown className="h-6 w-6 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-extrabold text-amber-800 uppercase">
                        Officially Published Winner
                      </p>
                      <p className="truncate text-sm font-black text-[#0F2942]">
                        {activeWingData.winner.studentName} (Class{" "}
                        {activeWingData.winner.currentClass})
                      </p>
                      {activeWingData.runnerUps.length > 0 && (
                        <p className="truncate text-[10.5px] font-semibold text-slate-600">
                          Runner-Ups:{" "}
                          {activeWingData.runnerUps
                            .map((r) => r.studentName)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Transparent Normalized Score Breakdown (Admin & Principal ONLY!) */}
                {activeTally.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                      Fair Score Breakdown (Private — Admin &amp; Principal)
                    </p>
                    <div className="space-y-1.5">
                      {activeTally.slice(0, 6).map((row) => (
                        <div
                          key={row.studentId}
                          className={`rounded-xl border px-2.5 py-2 text-[11px] ${
                            row.rank === 1
                              ? "border-amber-300 bg-amber-50/50"
                              : "border-slate-100 bg-slate-50/70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                                  row.rank === 1
                                    ? "bg-amber-400 text-[#0F2942]"
                                    : row.rank <= 3
                                      ? "bg-[#0F2942] text-amber-300"
                                      : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                #{row.rank}
                              </span>
                              <p className="truncate font-extrabold text-[#0F2942]">
                                {row.student?.studentName || "Student"}{" "}
                                <span className="font-semibold text-slate-500">
                                  ({row.student?.currentClass})
                                </span>
                              </p>
                            </div>
                            <span className="shrink-0 font-heading text-xs font-black text-[#0F2942]">
                              {row.compositeScore.toFixed(2)} / 100
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-semibold text-slate-600">
                            <span>
                              Disc: {row.disciplinePct.toFixed(1)}% (+
                              {row.disciplineContribution.toFixed(1)})
                            </span>
                            <span>{row.votePoints} vote points</span>
                            <span>
                              Stu: {row.studentVotes} (+
                              {row.studentVoteContribution.toFixed(1)})
                            </span>
                            <span>
                              Tch: {row.teacherVotes} (+
                              {row.teacherVoteContribution.toFixed(1)})
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Documented Tie Review Panel (Only when exact merit tie remains unresolved!) */}
                {canManage &&
                  activeWingData.unresolvedTie &&
                  activeWingData.tiedStudents.length > 0 && (() => {
                    const slotsNeeded = Math.max(
                      1,
                      activeWingData.tieSlotsNeeded ?? 1
                    );
                    return (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
                        <p className="text-xs font-extrabold text-amber-950">
                          Unresolved Exact Merit Tie — Select {slotsNeeded} Candidate{slotsNeeded > 1 ? "s" : ""}
                        </p>
                        <p className="text-[11px] text-amber-900">
                          Candidates remain tied after conduct ratings and weighted votes. Select{" "}
                          <strong>
                            {slotsNeeded} of {activeWingData.tiedStudents.length}
                          </strong>{" "}
                          verified candidate{slotsNeeded > 1 ? "s" : ""} ({tieSelectedIds.length}/{slotsNeeded} selected) and document the review reason:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {activeWingData.tiedStudents.map((ts) => {
                            const selected = tieSelectedIds.includes(ts.id);
                            return (
                              <button
                                key={ts.id}
                                type="button"
                                onClick={() => {
                                  setTieSelectedIds((prev) => {
                                    if (prev.includes(ts.id)) {
                                      return prev.filter((x) => x !== ts.id);
                                    }
                                    if (slotsNeeded === 1) return [ts.id];
                                    if (prev.length >= slotsNeeded) {
                                      return [...prev.slice(1), ts.id];
                                    }
                                    return [...prev, ts.id];
                                  });
                                }}
                                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold ${
                                  selected
                                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                                    : "border-amber-300 bg-white text-[#0F2942]"
                                }`}
                              >
                                {selected ? "✓ " : ""}
                                {ts.studentName} ({ts.currentClass})
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={tieNote}
                          onChange={(e) => setTieNote(e.target.value)}
                          placeholder="Documented committee / Principal review reason (min 12 chars)..."
                          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs text-[#0F2942] outline-none"
                        />
                        <button
                          type="button"
                          disabled={
                            Boolean(busyAction) ||
                            tieSelectedIds.length !== slotsNeeded ||
                            tieNote.trim().length < 12
                          }
                          onClick={() =>
                            void runAction(activeWingData.track, "resolve_tie", {
                              selectedStudentId: tieSelectedIds[0] || "",
                              selectedStudentIds: tieSelectedIds,
                              tieResolutionNote: tieNote.trim(),
                            })
                          }
                          className="rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 disabled:opacity-50"
                        >
                          Record Tie Resolution
                        </button>
                      </div>
                    );
                  })()}

                {/* Admin Action Controls */}
                {canManage && (
                  <div className="space-y-2.5 border-t border-slate-100 pt-3">
                    {/* Zero Ratings Helper */}
                    {activeWingData.status === "DRAFT" &&
                      activeWingData.autoQualifiedCount === 0 && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950">
                          No discipline ratings yet for {activeWingData.badgeLabel}.{" "}
                          <button
                            type="button"
                            onClick={() => {
                              setAdminRateClass(
                                activeWingData.defaultSampleClass
                              );
                              setActiveTab("rate");
                            }}
                            className="font-extrabold text-[#0F2942] underline"
                          >
                            Rate a class →
                          </button>
                        </div>
                      )}

                    {/* Configurable Schedule & Minimum Participation (Before opening R1 or R2) */}
                    {(activeWingData.status === "DRAFT" ||
                      activeWingData.status === "ROUND1_CLOSED") && (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-500 uppercase mb-1">
                              Window
                            </label>
                            <CustomSelect
                              ariaLabel="Voting Window"
                              value={durationByTrack[activeWingData.track]}
                              onChange={(v) =>
                                setDurationByTrack((p) => ({
                                  ...p,
                                  [activeWingData.track]: v,
                                }))
                              }
                              size="sm"
                              options={[
                                { value: "1", label: "1 Day" },
                                { value: "2", label: "2 Days" },
                                { value: "3", label: "3 Days" },
                                { value: "5", label: "5 Days" },
                              ]}
                            />
                          </div>
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-500 uppercase mb-1">
                              Safety Min %
                            </label>
                            <CustomSelect
                              ariaLabel="Minimum Participation Percentage"
                              value={minPctByTrack[activeWingData.track]}
                              onChange={(v) =>
                                setMinPctByTrack((p) => ({
                                  ...p,
                                  [activeWingData.track]: v,
                                }))
                              }
                              size="sm"
                              options={[
                                { value: "10", label: "10%" },
                                { value: "20", label: "20%" },
                                { value: "25", label: "25%" },
                                { value: "35", label: "35%" },
                                { value: "50", label: "50%" },
                              ]}
                            />
                          </div>
                          <div>
                            <label className="block text-[9.5px] font-bold text-slate-500 uppercase mb-1">
                              Safety Votes
                            </label>
                            <CustomSelect
                              ariaLabel="Minimum Total Votes"
                              value={minVotesByTrack[activeWingData.track]}
                              onChange={(v) =>
                                setMinVotesByTrack((p) => ({
                                  ...p,
                                  [activeWingData.track]: v,
                                }))
                              }
                              size="sm"
                              options={[
                                { value: "5", label: "5+" },
                                { value: "10", label: "10+" },
                                { value: "15", label: "15+" },
                                { value: "25", label: "25+" },
                                { value: "50", label: "50+" },
                              ]}
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Safety thresholds only prevent accidental closure with 0–2 votes; all votes cast during the window count toward the winner.
                        </p>
                      </div>
                    )}

                    {/* Manual Publish Consent Checkbox before Crowning */}
                    {activeWingData.status === "ROUND2_CLOSED" &&
                      !activeWingData.unresolvedTie && (
                        <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] font-semibold text-[#0F2942] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={publishConsent}
                            onChange={(e) => setPublishConsent(e.target.checked)}
                            className="mt-0.5 h-3.5 w-3.5 accent-[#0F2942]"
                          />
                          <span>
                            I have verified the score breakdown and confirm approval to publicly publish{" "}
                            <strong>{activeWingData.winner?.studentName}</strong> in Hall of Fame.
                          </span>
                        </label>
                      )}

                    {/* Primary + Secondary Compact Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      {activeWingData.status === "DRAFT" && (() => {
                        const tiedLeft =
                          activeWingData.classReadiness?.filter(
                            (c) => c.needsTieShortlist
                          ).length || 0;
                        const unratedLeft =
                          activeWingData.classReadiness?.filter(
                            (c) => c.totalStudents > 0 && c.ratedStudents === 0
                          ).length || 0;
                        return (
                          <button
                            type="button"
                            disabled={
                              Boolean(busyAction) ||
                              activeWingData.autoQualifiedCount === 0 ||
                              unratedLeft > 0 ||
                              tiedLeft > 0
                            }
                            onClick={() =>
                              void runAction(activeWingData.track, "open_round1")
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E] disabled:opacity-50"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {unratedLeft > 0
                              ? `Rate ${unratedLeft} Missing Class${unratedLeft > 1 ? "es" : ""} First`
                              : tiedLeft > 0
                                ? `Shortlist ${tiedLeft} Tied Class${tiedLeft > 1 ? "es" : ""} to Exact Top-3 First`
                                : `Open Round 1 (${activeWingData.autoQualifiedCount})`}
                          </button>
                        );
                      })()}

                      {(activeWingData.status === "ROUND1_OPEN" ||
                        activeWingData.status === "ROUND1_INSUFFICIENT") && (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              void runAction(
                                activeWingData.track,
                                "extend_round",
                                { extraDays: 1 }
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            Extend +1d
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              void runAction(
                                activeWingData.track,
                                "close_round1"
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Close R1 &amp; Pick Top 3
                          </button>
                        </>
                      )}

                      {activeWingData.status === "ROUND1_CLOSED" && (
                        <button
                          type="button"
                          disabled={
                            Boolean(busyAction) || activeWingData.unresolvedTie
                          }
                          onClick={() =>
                            void runAction(activeWingData.track, "open_round2")
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Open Round 2 Finale (Top 3)
                        </button>
                      )}

                      {(activeWingData.status === "ROUND2_OPEN" ||
                        activeWingData.status === "ROUND2_INSUFFICIENT") && (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              void runAction(
                                activeWingData.track,
                                "extend_round",
                                { extraDays: 1 }
                              )
                            }
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            Extend +1d
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              void runAction(
                                activeWingData.track,
                                "close_round2"
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Close Finale &amp; Calculate #1
                          </button>
                        </>
                      )}

                      {activeWingData.status === "ROUND2_CLOSED" && (
                        <button
                          type="button"
                          disabled={
                            Boolean(busyAction) ||
                            activeWingData.unresolvedTie ||
                            !publishConsent
                          }
                          onClick={() =>
                            void runAction(
                              activeWingData.track,
                              "crown_winner",
                              { publishConsentVerified: publishConsent }
                            )
                          }
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300 disabled:opacity-50"
                        >
                          <Crown className="h-3.5 w-3.5" />
                          Publish Official Winner
                        </button>
                      )}

                      {activeWingData.status !== "DRAFT" && (
                        <button
                          type="button"
                          onClick={() => setShowArchiveBox((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600 hover:bg-amber-50 hover:text-[#0F2942]"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          Archive
                        </button>
                      )}

                      {(activeWingData.archives.length > 0 ||
                        activeWingData.auditLogs.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setShowHistoryBox((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                        >
                          <History className="h-3.5 w-3.5" />
                          History
                        </button>
                      )}
                    </div>

                    {/* Safe Archival Reset Box (Requires Documented Reason — Zero Data Deletion!) */}
                    {showArchiveBox && activeWingData.status !== "DRAFT" && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-2">
                        <p className="text-[11px] font-bold text-amber-950">
                          Safe Archival Reset — preserves all existing votes &amp; results in History, then opens a clean slate for this wing:
                        </p>
                        <div className="flex flex-col gap-1.5 sm:flex-row">
                          <input
                            type="text"
                            value={archiveReason}
                            onChange={(e) => setArchiveReason(e.target.value)}
                            placeholder="Documented reason (min 10 chars)..."
                            className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-[#0F2942] outline-none"
                          />
                          <button
                            type="button"
                            disabled={
                              Boolean(busyAction) ||
                              archiveReason.trim().length < 10
                            }
                            onClick={() =>
                              void runAction(
                                activeWingData.track,
                                "archive_campaign",
                                { reason: archiveReason.trim() }
                              )
                            }
                            className="rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300 disabled:opacity-50"
                          >
                            Confirm Archive
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Archives & Action History Drawer (Accessible to both Admin & Principal!) */}
                {(showHistoryBox || (!canManage && (activeWingData.archives.length > 0 || activeWingData.auditLogs.length > 0))) && (
                  <div className="space-y-2 border-t border-slate-100 pt-2.5 text-[11px]">
                    {activeWingData.archives.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase">
                          Archived Campaigns ({activeWingData.archives.length})
                        </p>
                        {activeWingData.archives.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                          >
                            <p className="font-bold text-[#0F2942]">
                              Archive #{a.archiveSequence} • {a.status}
                              {a.winnerName ? ` • Winner: ${a.winnerName}` : ""}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              Reason: {a.archiveReason}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeWingData.auditLogs.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase">
                          Action Audit Log
                        </p>
                        {activeWingData.auditLogs.slice(0, 6).map((l) => (
                          <div
                            key={l.id}
                            className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10.5px]"
                          >
                            <div className="min-w-0">
                              <span className="font-extrabold text-[#0F2942]">
                                {l.action}
                              </span>{" "}
                              <span className="text-slate-600">— {l.reason}</span>
                            </div>
                            <span className="shrink-0 text-[9.5px] text-slate-400">
                              {formatDateDMY(l.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

      {/* TAB 2: CLASS-WISE PROGRESS BARS, COMPLETION & TOP-3 REPORT (Admin & Principal!) */}
      {activeTab === "leaderboard" && (
        <div className="space-y-3">
          {/* School-Wide Student Rating Completion Progress Summary */}
          {!lbLoading && classGroups.length > 0 && (() => {
            const totalStu = classGroups.reduce((s, g) => s + g.totalStudents, 0);
            const ratedStu = classGroups.reduce((s, g) => s + g.ratedStudents, 0);
            const ratedClasses = classGroups.filter((g) => g.ratedStudents > 0).length;
            const overallPct = totalStu > 0 ? Math.round((ratedStu / totalStu) * 100) : 0;
            return (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                      School Student Discipline Progress ({lbMonth === "ALL" ? `Session ${sessionYear}` : formatMonthYear(lbMonth)})
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      {ratedStu} / {totalStu} Students Rated • {ratedClasses} / {classGroups.length} Classes Active
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200 tabular-nums">
                    {overallPct}% Complete
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0F2942] via-emerald-500 to-amber-400 transition-all duration-500"
                    style={{ width: `${Math.max(overallPct > 0 ? 3 : 0, overallPct)}%` }}
                  />
                </div>
              </div>
            );
          })()}

          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { key: "ALL", label: "All Wings" },
                { key: "JUNIOR_N_3", label: "Junior (N–3rd)" },
                { key: "MIDDLE_4_10", label: "Middle (4th–10th)" },
                { key: "SENIOR_11_12", label: "Senior (11th–12th)" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setLbTrack(t.key)}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                    lbTrack === t.key
                      ? "bg-[#0F2942] text-amber-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-44">
              <CustomSelect
                ariaLabel="Filter Period"
                value={lbMonth}
                onChange={setLbMonth}
                size="sm"
                align="right"
                options={[
                  { value: "ALL", label: "Full Session", badge: "All" },
                  ...availableMonths.map((m) => ({
                    value: m,
                    label: formatMonthYear(m),
                  })),
                ]}
              />
            </div>
          </div>

          {lbLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
              Calculating student progress bars &amp; Top-3 standings...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {classGroups.map((grp) => {
                const barTone =
                  grp.completionPct >= 100
                    ? "bg-emerald-500"
                    : grp.completionPct > 0
                      ? "bg-amber-500"
                      : "bg-slate-200";
                return (
                  <div
                    key={grp.className}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                            <Users className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-heading truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                              Class {grp.className}
                            </h3>
                            <p className="text-[10.5px] font-semibold text-slate-500">
                              {grp.ratedStudents}/{grp.totalStudents} rated ({grp.completionPct}%)
                              {grp.classAvgPct !== null && grp.classAvgPct !== undefined
                                ? ` • Avg ${grp.classAvgPct}%`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {grp.isMonthLocked && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800">
                              Locked
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                              grp.completionPct >= 100
                                ? "bg-emerald-50 text-emerald-700"
                                : grp.completionPct > 0
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {grp.completionPct}%
                          </span>
                        </div>
                      </div>

                      {/* Class Rating Completion Progress Bar */}
                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barTone}`}
                          style={{
                            width: `${grp.completionPct > 0 ? Math.max(4, grp.completionPct) : 0}%`,
                          }}
                        />
                      </div>

                      {grp.top3.length === 0 ? (
                        <p className="py-3.5 text-center text-[11px] text-slate-400">
                          {grp.ratedStudents > 0
                            ? `${grp.ratedStudents} student(s) rated — tap below to view all progress bars.`
                            : "Awaiting Form Teacher ratings."}
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
                          {grp.top3.slice(0, 3).map((stu) => (
                            <div
                              key={stu.studentId}
                              className="rounded-xl bg-slate-50/90 px-2.5 py-2 text-[11px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-black ${
                                      stu.rankInClass === 1
                                        ? "bg-amber-400 text-[#0F2942]"
                                        : stu.rankInClass === 2
                                          ? "bg-[#0F2942] text-amber-300"
                                          : "bg-amber-100 text-amber-900"
                                    }`}
                                  >
                                    {stu.rankInClass}
                                  </span>
                                  <span className="truncate font-extrabold text-[#0F2942]">
                                    {stu.studentName}
                                  </span>
                                </div>
                                <span className="shrink-0 font-extrabold text-emerald-700 tabular-nums">
                                  {stu.disciplinePct}%
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#0F2942] to-emerald-500 transition-all duration-500"
                                  style={{
                                    width: `${Math.min(100, Math.max(4, stu.disciplinePct))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {grp.students && grp.students.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectClassGroup(grp);
                          setClassStudentQuery("");
                        }}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-extrabold text-[#0F2942] transition hover:border-[#0F2942]/35 hover:bg-slate-100"
                      >
                        <span>
                          View All {grp.totalStudents} Students&apos; Progress Bars
                        </span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Clean Full-Class Student Progress Bars Modal (Every Student's Overall + 4 Pillar Bars!) */}
          {inspectClassGroup && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2942]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
              onClick={() => setInspectClassGroup(null)}
            >
              <div
                className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0F2942] to-[#163B5E] px-4 py-3.5 text-white sm:px-5">
                  <div className="min-w-0">
                    <h3 className="font-heading truncate text-sm font-extrabold sm:text-base">
                      Class {inspectClassGroup.className} — Student Progress Bars
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-200">
                      {inspectClassGroup.ratedStudents}/{inspectClassGroup.totalStudents} Rated ({inspectClassGroup.completionPct}%)
                      {inspectClassGroup.classAvgPct !== null &&
                      inspectClassGroup.classAvgPct !== undefined
                        ? ` • Class Avg ${inspectClassGroup.classAvgPct}%`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectClassGroup(null)}
                    aria-label="Close class progress list"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={classStudentQuery}
                      onChange={(e) => setClassStudentQuery(e.target.value)}
                      placeholder="Search student name or roll no..."
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white pr-8 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                    />
                    {classStudentQuery && (
                      <button
                        type="button"
                        onClick={() => setClassStudentQuery("")}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                        aria-label="Clear search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                  {(inspectClassGroup.students || [])
                    .filter((s) => {
                      const q = classStudentQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        s.studentName.toLowerCase().includes(q) ||
                        s.referenceId.toLowerCase().includes(q) ||
                        String(s.rollNumber).includes(q)
                      );
                    })
                    .map((s) => (
                      <div
                        key={s.studentId}
                        className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-[13px]">
                              #{s.rollNumber} • {s.studentName}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500">
                              S/D of {s.fatherName} • {s.referenceId}
                            </p>
                          </div>
                          {s.hasRatings ? (
                            <div className="flex shrink-0 items-center gap-1.5">
                              {s.hasRedFlag && (
                                <span className="whitespace-nowrap rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 ring-1 ring-rose-200">
                                  Red Flag
                                </span>
                              )}
                              <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-200 tabular-nums">
                                {s.disciplinePct}% • {s.badge.label}
                              </span>
                            </div>
                          ) : (
                            <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-500">
                              Not Rated
                            </span>
                          )}
                        </div>

                        {s.hasRatings && (
                          <>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  s.disciplinePct >= 90
                                    ? "bg-emerald-500"
                                    : s.disciplinePct >= 75
                                      ? "bg-[#0F2942]"
                                      : s.disciplinePct >= 60
                                        ? "bg-amber-500"
                                        : "bg-rose-500"
                                }`}
                                style={{
                                  width: `${Math.max(4, Math.min(100, s.disciplinePct))}%`,
                                }}
                              />
                            </div>
                            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {[
                                { label: "Uniform", pct: s.uniformPct },
                                { label: "Behaviour", pct: s.behaviorPct },
                                { label: "Discipline", pct: s.disciplinePillarPct },
                                { label: "Regularity", pct: s.regularityPct },
                              ].map((p) => (
                                <div
                                  key={p.label}
                                  className="rounded-lg bg-slate-50 px-2 py-1.5"
                                >
                                  <div className="flex items-center justify-between text-[10px] font-bold">
                                    <span className="text-slate-500">{p.label}</span>
                                    <span className="text-[#0F2942] tabular-nums">
                                      {p.pct}%
                                    </span>
                                  </div>
                                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200">
                                    <div
                                      className="h-full rounded-full bg-[#0F2942]"
                                      style={{ width: `${p.pct}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ADMIN DIRECT CLASS RATING OVERRIDE */}
      {activeTab === "rate" && canManage && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#0F2942]">
                Select Class to Rate (Admin Override)
              </p>
              <p className="text-[10.5px] text-slate-500">
                Updates the official monthly assessment records for the chosen class.
              </p>
            </div>
            <div className="w-full sm:w-52">
              <CustomSelect
                ariaLabel="Select Class to Rate"
                value={adminRateClass}
                onChange={setAdminRateClass}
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
          </div>

          <TeacherDisciplineDesk
            key={adminRateClass}
            formTeacherClass={adminRateClass}
            sessionYear={sessionYear}
            isAdminMode
          />
        </div>
      )}

      {/* TAB 4: COMPACT MOBILE-FIRST WEEKLY QUIZ LEADERS */}
      {activeTab === "quiz" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5">
            <div className="min-w-0">
              <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942]">
                Weekly Quiz Leaders
              </h2>
              <p className="truncate text-[10.5px] text-slate-500">
                Live daily portal quiz standings
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900">
              {quizLeaders.length} Active
            </span>
          </div>

          {quizLoading ? (
            <div className="flex items-center justify-center py-8 text-xs font-semibold text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
              Loading quiz leaders...
            </div>
          ) : quizLeaders.length === 0 ? (
            <p className="py-8 text-center text-xs font-medium text-slate-500">
              No weekly quiz scores recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {quizLeaders.slice(0, 20).map((q, idx) => (
                <div
                  key={q.studentId}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50/70"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10.5px] font-black ${
                        idx === 0
                          ? "bg-amber-400 text-[#0F2942]"
                          : idx < 3
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        {q.studentName}
                      </p>
                      <p className="truncate text-[10px] font-medium text-slate-500">
                        Class {q.currentClass} • {q.correctCount}/{q.attemptedCount} correct
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-lg bg-[#0F2942]/8 px-2 py-0.5 font-heading text-xs font-black text-[#0F2942]">
                    {q.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </>}
    </div>
  );
}
