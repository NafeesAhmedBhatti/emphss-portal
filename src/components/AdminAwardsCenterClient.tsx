"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crown,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  Users,
  Vote,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { CLASS_ORDER } from "@/lib/constants";
import { TeacherDisciplineDesk } from "@/components/TeacherDisciplineDesk";
import type { AwardTrack } from "@/lib/discipline-awards";

interface StudentCardBrief {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  photoData: string | null;
  disciplinePct: number;
  badge: { label: string; tone: string };
}

interface TallyEntry {
  studentId: string;
  studentVotes: number;
  teacherVotes: number;
  totalVotes: number;
  totalPoints: number;
  disciplinePct: number;
  student: StudentCardBrief | null;
}

interface TrackManagePayload {
  track: AwardTrack;
  label: string;
  shortLabel: string;
  description: string;
  badgeLabel: string;
  title: string;
  status:
    | "DRAFT"
    | "ROUND1_OPEN"
    | "ROUND1_CLOSED"
    | "ROUND2_OPEN"
    | "ROUND2_CLOSED"
    | "CROWNED";
  round1ClosesAt: string | null;
  round2ClosesAt: string | null;
  allowTeacherVotes: boolean;
  teacherVoteWeight: number;
  autoQualifiedCount: number;
  classesWithRatings: number;
  totalClassesInTrack: number;
  round1NomineeCount: number;
  round1TotalVoters: number;
  round1Tally: TallyEntry[];
  round2Finalists: StudentCardBrief[];
  round2TotalVoters: number;
  round2Tally: TallyEntry[];
  winner: StudentCardBrief | null;
  runnerUps: StudentCardBrief[];
  announcedAt: string | null;
}

interface ClassLeaderboardGroup {
  className: string;
  totalStudents: number;
  ratedStudents: number;
  maxMonthsInClass: number;
  top3: Array<{
    studentId: string;
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    photoData: string | null;
    disciplinePct: number;
    academicPct: number | null;
    monthsRated: number;
    badge: { label: string; tone: string };
    rankInClass: number;
  }>;
}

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

const STATUS_META: Record<
  TrackManagePayload["status"],
  { label: string; pill: string }
> = {
  DRAFT: { label: "Not Started", pill: "bg-slate-100 text-slate-600" },
  ROUND1_OPEN: {
    label: "Round 1 LIVE",
    pill: "bg-emerald-100 text-emerald-800",
  },
  ROUND1_CLOSED: {
    label: "Top 3 Selected",
    pill: "bg-amber-100 text-amber-900",
  },
  ROUND2_OPEN: {
    label: "Final Voting LIVE",
    pill: "bg-emerald-100 text-emerald-800",
  },
  ROUND2_CLOSED: {
    label: "Winner Calculated",
    pill: "bg-amber-100 text-amber-900",
  },
  CROWNED: {
    label: "Crowned in Hall of Fame",
    pill: "bg-[#0F2942] text-amber-300",
  },
};

export function AdminAwardsCenterClient({
  readOnly = false,
}: {
  readOnly?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<
    "voting" | "leaderboard" | "rate" | "quiz"
  >("voting");
  const [sessionYear, setSessionYear] = useState("2026-27");
  const [tracks, setTracks] = useState<TrackManagePayload[]>([]);
  const [canManage, setCanManage] = useState(!readOnly);
  const [loading, setLoading] = useState(true);
  const [busyTrack, setBusyTrack] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Admin Direct Rate Class state
  const [adminRateClass, setAdminRateClass] = useState<string>("12th (Arts)");

  // Weekly Quiz Winners state
  const [quizLeaders, setQuizLeaders] = useState<
    Array<{
      studentId: string;
      referenceId: string;
      studentName: string;
      currentClass: string;
      points: number;
      correctCount: number;
      attemptedCount: number;
    }>
  >([]);
  const [quizLoading, setQuizLoading] = useState(false);

  // Per-track voting duration controls
  const [durationByTrack, setDurationByTrack] = useState<Record<AwardTrack, string>>({
    SENIOR_11_12: "2",
    MAIN_N_10: "2",
  });

  // Leaderboard state
  const [lbTrack, setLbTrack] = useState<string>("ALL");
  const [lbMonth, setLbMonth] = useState<string>("ALL");
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [classGroups, setClassGroups] = useState<ClassLeaderboardGroup[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/awards/campaigns?manage=1", { cache: "no-store" });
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
    void loadCampaigns();
  }, [loadCampaigns]);

  useEffect(() => {
    if (activeTab === "leaderboard") {
      void loadLeaderboard();
    } else if (activeTab === "quiz" && quizLeaders.length === 0) {
      setQuizLoading(true);
      fetch("/api/quiz-leaderboard", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.leaderboard)) {
            setQuizLeaders(d.leaderboard);
          }
        })
        .catch(() => {})
        .finally(() => setQuizLoading(false));
    }
  }, [activeTab, loadLeaderboard, quizLeaders.length]);

  async function runAction(
    track: AwardTrack,
    action:
      | "open_round1"
      | "close_round1"
      | "open_round2"
      | "close_round2"
      | "crown_winner"
      | "reset_track"
  ) {
    if (action === "reset_track") {
      if (
        !window.confirm(
          "Reset this voting track back to Draft? All votes recorded for this track in this session will be cleared."
        )
      ) {
        return;
      }
    }
    setBusyTrack(`${track}:${action}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/awards/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          action,
          durationDays: Number(durationByTrack[track] || "2"),
          allowTeacherVotes: true,
          teacherVoteWeight: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Unable to perform action." });
        return;
      }
      const actionLabels: Record<string, string> = {
        open_round1: "Voting is now LIVE in Hall of Fame (logged-in students & teachers only)!",
        close_round1: data.directWinner
          ? "Voting closed — clear #1 Winner calculated directly! Click Publish & Crown Winner below."
          : data.tieDetected
            ? "Exact tie detected for #1! Open Tie-Breaker Runoff Voting below for the tied students."
            : "Round 1 closed — Top 3 School Finalists calculated automatically!",
        open_round2: "Runoff / Grand Finale Voting is now LIVE in Hall of Fame!",
        close_round2: "Final Voting closed — #1 Winner calculated automatically!",
        crown_winner: "Winner officially crowned in Hall of Fame & school notified!",
        reset_track: "Track reset back to Draft.",
      };
      setFeedback({ type: "ok", text: actionLabels[action] || "Updated!" });
      await loadCampaigns();
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setBusyTrack(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Executive Navy Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
              <Trophy className="h-3 w-3" />
              Session {sessionYear} • Private Admin &amp; Principal Desk
            </span>
            <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Discipline Leaderboard &amp; Student of the Year
            </h1>
            <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
              Track class-wise discipline standings and control school voting — Direct 1-Round #1 Winner (with tie-breaker runoff if tied) for 11th–12th Farewell, and 2-Round voting for Nursery–10th.
            </p>
          </div>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-amber-200">
            Teacher Vote = 3 pts • Student Vote = 1 pt
          </span>
        </div>
      </div>

      {/* Clean Multi-Tab Switcher (Responsive 2x2 on Mobile, Single Row on Desktop) */}
      <div
        className={`grid gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs ${
          canManage ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab("voting")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-extrabold transition-all ${
            activeTab === "voting"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Vote
            className={`h-4 w-4 shrink-0 ${
              activeTab === "voting" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="truncate">Voting Controls</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("leaderboard")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-extrabold transition-all ${
            activeTab === "leaderboard"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <ShieldCheck
            className={`h-4 w-4 shrink-0 ${
              activeTab === "leaderboard" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="truncate">Class Top-3</span>
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => setActiveTab("rate")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-extrabold transition-all ${
              activeTab === "rate"
                ? "bg-[#0F2942] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
            }`}
          >
            <ClipboardCheck
              className={`h-4 w-4 shrink-0 ${
                activeTab === "rate" ? "text-amber-400" : "text-slate-400"
              }`}
            />
            <span className="truncate">Rate Class</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab("quiz")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-extrabold transition-all ${
            activeTab === "quiz"
              ? "bg-[#0F2942] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
          }`}
        >
          <Sparkles
            className={`h-4 w-4 shrink-0 ${
              activeTab === "quiz" ? "text-amber-400" : "text-slate-400"
            }`}
          />
          <span className="truncate">Quiz Winners</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: 2-TRACK VOTING CONTROLS (11th–12th Farewell | Nursery–10th Student of the Year) */}
      {activeTab === "voting" && (
        loading ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading voting campaigns...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {tracks.map((tr) => {
              const stMeta = STATUS_META[tr.status] || STATUS_META.DRAFT;
              const activeTally =
                tr.status === "ROUND2_OPEN" ||
                tr.status === "ROUND2_CLOSED" ||
                tr.status === "CROWNED"
                  ? tr.round2Tally
                  : tr.round1Tally;

              return (
                <div
                  key={tr.track}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
                >
                  <div className="space-y-3.5">
                    {/* Track Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase">
                          {tr.badgeLabel}
                        </span>
                        <h2 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942]">
                          {tr.title}
                        </h2>
                        <p className="mt-0.5 text-[11.5px] text-slate-500">
                          {tr.description}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${stMeta.pill}`}
                      >
                        {stMeta.label}
                      </span>
                    </div>

                    {/* Readiness Summary Strip */}
                    <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-center text-xs">
                      <div className="px-1">
                        <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                          Class Top-3
                        </p>
                        <p className="font-heading mt-0.5 text-base font-black text-[#0F2942]">
                          {tr.status === "DRAFT"
                            ? tr.autoQualifiedCount
                            : tr.round1NomineeCount}
                        </p>
                      </div>
                      <div className="px-1">
                        <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                          R1 Voters
                        </p>
                        <p className="font-heading mt-0.5 text-base font-black text-[#0F2942]">
                          {tr.round1TotalVoters}
                        </p>
                      </div>
                      <div className="px-1">
                        <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                          Final Voters
                        </p>
                        <p className="font-heading mt-0.5 text-base font-black text-amber-700">
                          {tr.round2TotalVoters}
                        </p>
                      </div>
                    </div>

                    {/* Countdown Notice if Open */}
                    {(tr.status === "ROUND1_OPEN" || tr.status === "ROUND2_OPEN") && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-emerald-600" />
                          {tr.status === "ROUND1_OPEN"
                            ? "Round 1 Active in Hall of Fame"
                            : "Grand Finale Active in Hall of Fame"}
                        </span>
                        <span>
                          {formatRemaining(
                            tr.status === "ROUND1_OPEN"
                              ? tr.round1ClosesAt
                              : tr.round2ClosesAt
                          )}
                        </span>
                      </div>
                    )}

                    {/* Crowned Winner Spotlight */}
                    {tr.status === "CROWNED" && tr.winner && (
                      <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-white p-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400 bg-[#0F2942] text-amber-300">
                          {tr.winner.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={tr.winner.photoData}
                              alt={tr.winner.studentName}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <Crown className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700 uppercase">
                            <Crown className="h-3 w-3" /> Official Winner Crowned
                          </span>
                          <p className="truncate font-heading text-sm font-black text-[#0F2942]">
                            {tr.winner.studentName}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-600">
                            Class {tr.winner.currentClass} • Discipline {tr.winner.disciplinePct}%
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Private Live Vote Standings (Admin & Principal Only!) */}
                    {activeTally.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                          {tr.status === "ROUND2_OPEN" ||
                          tr.status === "ROUND2_CLOSED" ||
                          tr.status === "CROWNED"
                            ? "Grand Finale Top-3 Standings (Private)"
                            : "Round 1 Top Leaders (Private)"}
                        </p>
                        <div className="space-y-1.5">
                          {activeTally.slice(0, 5).map((row, idx) => (
                            <div
                              key={row.studentId}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                                idx < 3
                                  ? "border-amber-200/80 bg-amber-50/40"
                                  : "border-slate-100 bg-slate-50/60"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                                    idx === 0
                                      ? "bg-amber-400 text-[#0F2942]"
                                      : idx < 3
                                        ? "bg-[#0F2942] text-amber-300"
                                        : "bg-slate-200 text-slate-600"
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-extrabold text-[#0F2942]">
                                    {row.student?.studentName || "Student"}
                                  </p>
                                  <p className="text-[10px] font-semibold text-slate-500">
                                    Class {row.student?.currentClass} • Disc {row.disciplinePct}%
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="font-heading text-sm font-black text-[#0F2942]">
                                  {row.totalPoints} pts
                                </p>
                                <p className="text-[9.5px] font-semibold text-slate-500">
                                  {row.studentVotes} Stu • {row.teacherVotes} Tch
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Admin Action Controls */}
                  {canManage && (
                    <div className="space-y-2.5 border-t border-slate-100 pt-3.5">
                      {(tr.status === "DRAFT" || tr.status === "ROUND1_CLOSED") && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-600">
                            Voting Window:
                          </span>
                          <div className="w-36">
                            <CustomSelect
                              ariaLabel="Voting Duration"
                              value={durationByTrack[tr.track]}
                              onChange={(val) =>
                                setDurationByTrack((prev) => ({
                                  ...prev,
                                  [tr.track]: val,
                                }))
                              }
                              size="sm"
                              align="right"
                              options={[
                                { value: "1", label: "1 Day" },
                                { value: "2", label: "2 Days", badge: "Best" },
                                { value: "3", label: "3 Days" },
                                { value: "5", label: "5 Days" },
                              ]}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {tr.status === "DRAFT" && tr.autoQualifiedCount === 0 && (
                          <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950">
                            No discipline ratings submitted yet for {tr.badgeLabel}.{" "}
                            <button
                              type="button"
                              onClick={() => {
                                setAdminRateClass(
                                  tr.track === "SENIOR_11_12" ? "12th (Arts)" : "10th"
                                );
                                setActiveTab("rate");
                              }}
                              className="font-extrabold text-[#0F2942] underline"
                            >
                              Rate a class now →
                            </button>{" "}
                            (or ask Form Teachers to submit from their Discipline tab).
                          </div>
                        )}
                        {tr.status === "DRAFT" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack) || tr.autoQualifiedCount === 0}
                            onClick={() => void runAction(tr.track, "open_round1")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-50"
                          >
                            {busyTrack === `${tr.track}:open_round1` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Unlock className="h-3.5 w-3.5" />
                            )}
                            {tr.track === "SENIOR_11_12"
                              ? `Open Farewell Voting (${tr.autoQualifiedCount} Nominees)`
                              : `Open Round 1 Voting (${tr.autoQualifiedCount} Nominees)`}
                          </button>
                        )}

                        {tr.status === "ROUND1_OPEN" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack)}
                            onClick={() => void runAction(tr.track, "close_round1")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                          >
                            {busyTrack === `${tr.track}:close_round1` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            {tr.track === "SENIOR_11_12"
                              ? "Close Voting & Calculate #1 Winner"
                              : "Close Round 1 & Calculate Top 3"}
                          </button>
                        )}

                        {tr.status === "ROUND1_CLOSED" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack)}
                            onClick={() => void runAction(tr.track, "open_round2")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyTrack === `${tr.track}:open_round2` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            {tr.track === "SENIOR_11_12"
                              ? `Open Tie-Breaker Runoff (${tr.round2Finalists.length} Tied)`
                              : "Open Final Voting (Top 3 Finalists)"}
                          </button>
                        )}

                        {tr.status === "ROUND2_OPEN" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack)}
                            onClick={() => void runAction(tr.track, "close_round2")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                          >
                            {busyTrack === `${tr.track}:close_round2` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                            Close Final Voting &amp; Calculate #1
                          </button>
                        )}

                        {tr.status === "ROUND2_CLOSED" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack)}
                            onClick={() => void runAction(tr.track, "crown_winner")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition hover:bg-amber-300 disabled:opacity-50"
                          >
                            {busyTrack === `${tr.track}:crown_winner` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Crown className="h-4 w-4" />
                            )}
                            Publish &amp; Crown Winner in Hall of Fame
                          </button>
                        )}

                        {tr.status !== "DRAFT" && (
                          <button
                            type="button"
                            disabled={Boolean(busyTrack)}
                            onClick={() => void runAction(tr.track, "reset_track")}
                            title="Reset Track"
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: CLASS-BY-CLASS TOP 3 DISCIPLINE STANDINGS (Private to Admin & Principal!) */}
      {activeTab === "leaderboard" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "ALL", label: "All Classes" },
                { key: "SENIOR_11_12", label: "11th–12th Senior" },
                { key: "MAIN_N_10", label: "Nursery–10th Main" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setLbTrack(t.key)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                    lbTrack === t.key
                      ? "bg-[#0F2942] text-amber-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-52">
              <CustomSelect
                ariaLabel="Filter Period"
                value={lbMonth}
                onChange={setLbMonth}
                size="sm"
                align="right"
                options={[
                  { value: "ALL", label: "Full Session", badge: "All" },
                  ...availableMonths.map((m) => ({ value: m, label: m })),
                ]}
              />
            </div>
          </div>

          {lbLoading ? (
            <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
              Calculating class Top-3 discipline standings...
            </div>
          ) : classGroups.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs font-semibold text-slate-500">
              No discipline ratings submitted yet. Form Teachers can submit ratings from their <strong>Discipline</strong> tab.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {classGroups.map((grp) => (
                <div
                  key={grp.className}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                        <Users className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                          Class {grp.className}
                        </h3>
                        <p className="text-[10.5px] font-semibold text-slate-500">
                          {grp.ratedStudents} / {grp.totalStudents} students rated
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                      Top {grp.top3.length}
                    </span>
                  </div>

                  {grp.top3.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Awaiting Form Teacher ratings for Class {grp.className}.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {grp.top3.map((stu) => (
                        <div
                          key={stu.studentId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                                stu.rankInClass === 1
                                  ? "bg-amber-400 text-[#0F2942]"
                                  : stu.rankInClass === 2
                                    ? "bg-[#0F2942] text-amber-300"
                                    : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {stu.rankInClass}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-extrabold text-[#0F2942]">
                                {stu.studentName}
                              </p>
                              <p className="truncate text-[10px] text-slate-500">
                                Roll #{stu.rollNumber} • {stu.referenceId}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                              <Award className="h-3 w-3" />
                              Disc {stu.disciplinePct}%
                            </span>
                            <span className="rounded-lg bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600 ring-1 ring-slate-200">
                              {stu.academicPct !== null
                                ? `Marks ${stu.academicPct}%`
                                : "Marks —"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* TAB 3: ADMIN DIRECT CLASS RATING OVERRIDE */}
      {activeTab === "rate" && canManage && (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-extrabold text-[#0F2942]">
                Select Any Class to Rate Directly (Admin Access)
              </p>
              <p className="text-[11px] text-slate-500">
                Useful if a Form Teacher is on leave or unassigned — updates the same official monthly discipline records.
              </p>
            </div>
            <div className="w-full sm:w-56">
              <CustomSelect
                ariaLabel="Select Class to Rate"
                value={adminRateClass}
                onChange={setAdminRateClass}
                size="sm"
                align="right"
                options={CLASS_ORDER.map((c) => ({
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
          />
        </div>
      )}

      {/* TAB 4: WEEKLY QUIZ WINNERS LEADERBOARD */}
      {activeTab === "quiz" && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Weekly Daily Learning Quiz Leaders
              </h2>
              <p className="text-xs text-slate-500">
                Live leaderboard of students actively answering daily portal quiz questions.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
              {quizLeaders.length} Active
            </span>
          </div>

          {quizLoading ? (
            <div className="flex items-center justify-center py-10 text-xs font-semibold text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
              Loading quiz leaderboard...
            </div>
          ) : quizLeaders.length === 0 ? (
            <p className="py-10 text-center text-xs font-medium text-slate-500">
              No weekly quiz scores recorded yet.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {quizLeaders.slice(0, 20).map((q, idx) => (
                <div
                  key={q.studentId}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        idx === 0
                          ? "bg-amber-400 text-[#0F2942]"
                          : idx < 3
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[#0F2942]">
                        {q.studentName}
                      </p>
                      <p className="truncate text-[10.5px] text-slate-500">
                        Class {q.currentClass} • {q.referenceId}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-heading text-sm font-black text-[#0F2942]">
                      {q.points} pts
                    </p>
                    <p className="text-[10px] font-semibold text-emerald-700">
                      {q.correctCount}/{q.attemptedCount} correct
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
