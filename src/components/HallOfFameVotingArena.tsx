"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Vote,
  X,
} from "lucide-react";
import type { AwardTrack } from "@/lib/discipline-awards";

interface NomineeCard {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  photoData: string | null;
  disciplinePct: number;
  uniformPct: number;
  behaviorPct: number;
  disciplinePillarPct: number;
  regularityPct: number;
  badge: { label: string; tone: string };
}

interface TrackPublicPayload {
  track: AwardTrack;
  title: string;
  badgeLabel: string;
  status: string;
  activeRound?: number | null;
  closesAt?: string | null;
  canVote?: boolean;
  myVotedNomineeId?: string | null;
  nominees?: NomineeCard[];
  winner?: NomineeCard | null;
  runnerUps?: NomineeCard[];
  announcedAt?: string | null;
}

function formatCountdown(iso?: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Voting Closed";
  const hrs = Math.floor(ms / 3600000);
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  if (days > 0) return `Ends in ${days}d ${remHrs}h`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return `Ends in ${hrs}h ${mins}m`;
}

/**
 * Hall of Fame Student of the Year Arena:
 * - Public guests ONLY see officially CROWNED Winners (zero voting race UI!)
 * - Logged-in Active Students & Teachers see Live Voting Arena when Round 1 or Round 2 is OPEN!
 * - Zero month start dates or live vote counts shown to voters (100% fair & anti-bandwagon).
 */
export function HallOfFameVotingArena() {
  const [sessionYear, setSessionYear] = useState("2026-27");
  const [viewerRole, setViewerRole] = useState<string>("guest");
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackPublicPayload[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [classFilterByTrack, setClassFilterByTrack] = useState<Record<string, string>>({});
  const [searchByTrack, setSearchByTrack] = useState<Record<string, string>>({});
  const [confirmTarget, setConfirmTarget] = useState<{
    track: AwardTrack;
    trackTitle: string;
    round: number;
    nominee: NomineeCard;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [voteFeedback, setVoteFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  function getStudentHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      try {
        const tok = window.localStorage.getItem("emphss_student_token");
        if (tok) headers["x-emphss-student-token"] = tok;
      } catch {
        // ignore storage errors
      }
    }
    return headers;
  }

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/awards/campaigns", {
        cache: "no-store",
        headers: getStudentHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setSessionYear(data.session || "2026-27");
      setViewerRole(data.viewerRole || "guest");
      setViewerId(data.viewerId || null);
      setTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleConfirmVote() {
    if (!confirmTarget) return;
    setSubmitting(true);
    setVoteFeedback(null);
    try {
      const res = await fetch("/api/awards/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getStudentHeaders(),
        },
        body: JSON.stringify({
          track: confirmTarget.track,
          nomineeStudentId: confirmTarget.nominee.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVoteFeedback({
          type: "err",
          text: data.error || "Unable to submit your vote.",
        });
        setConfirmTarget(null);
        return;
      }
      setVoteFeedback({
        type: "ok",
        text: `Your vote for ${confirmTarget.nominee.studentName} has been safely recorded!`,
      });
      setConfirmTarget(null);
      await loadData();
    } catch {
      setVoteFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  const crownedTracks = useMemo(
    () => tracks.filter((t) => t.status === "CROWNED" && t.winner),
    [tracks]
  );

  const liveVotingTracks = useMemo(
    () =>
      viewerRole !== "guest"
        ? tracks.filter(
            (t) =>
              (t.status === "ROUND1_OPEN" || t.status === "ROUND2_OPEN") &&
              (t.nominees?.length || 0) > 0
          )
        : [],
    [tracks, viewerRole]
  );

  if (!loaded || (crownedTracks.length === 0 && liveVotingTracks.length === 0)) {
    return null;
  }

  return (
    <div id="voting" className="space-y-6 scroll-mt-24">
      {/* 1. OFFICIAL CROWNED WINNERS (Visible to Everyone on Hall of Fame!) */}
      {crownedTracks.length > 0 && (
        <div
          className={`grid gap-4 ${
            crownedTracks.length > 1 ? "md:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {crownedTracks.map((tr) => {
            const w = tr.winner!;
            return (
              <div
                key={`crowned-${tr.track}`}
                className="relative overflow-hidden rounded-3xl border-2 border-amber-400/80 bg-gradient-to-br from-[#0F2942] via-[#133556] to-[#0B2034] p-5 text-white shadow-lg sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[10.5px] font-black tracking-wider text-[#0F2942] uppercase">
                    <Crown className="h-3.5 w-3.5" />
                    {tr.title} • {sessionYear}
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                    {tr.badgeLabel}
                  </span>
                </div>

                <div className="mt-4 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-3 border-amber-400 bg-white/10 shadow-md">
                    {w.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={w.photoData}
                        alt={w.studentName}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-amber-300">
                        <Trophy className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-xl font-black tracking-tight text-white sm:text-2xl">
                      {w.studentName}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-amber-200">
                      Class {w.currentClass} • Roll #{w.rollNumber} • S/D of {w.fatherName}
                    </p>
                    <div className="mt-2.5 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-extrabold text-emerald-200">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Discipline Score: {w.disciplinePct}% ({w.badge.label})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. LIVE AUTHENTICATED VOTING ARENA (STRICTLY Logged-In Students & Teachers Only!) */}
      {liveVotingTracks.map((tr) => {
        const isFinale = tr.activeRound === 2;
        const nominees = tr.nominees || [];
        const classFilter = classFilterByTrack[tr.track] || "All";
        const search = searchByTrack[tr.track] || "";
        const uniqueClasses = Array.from(
          new Set(nominees.map((n) => n.currentClass))
        );
        const filteredNominees = isFinale
          ? nominees
          : nominees.filter((n) => {
              if (classFilter !== "All" && n.currentClass !== classFilter) {
                return false;
              }
              if (search.trim()) {
                const q = search.trim().toLowerCase();
                return (
                  n.studentName.toLowerCase().includes(q) ||
                  n.currentClass.toLowerCase().includes(q)
                );
              }
              return true;
            });

        const votedNominee = tr.myVotedNomineeId
          ? nominees.find((n) => n.id === tr.myVotedNomineeId) || null
          : null;

        return (
          <section
            key={`live-${tr.track}`}
            className="overflow-hidden rounded-3xl border-2 border-amber-300/80 bg-white shadow-md"
          >
            {/* Royal Navy Arena Banner */}
            <div className="bg-gradient-to-br from-[#0F2942] via-[#143758] to-[#0B2034] p-5 text-white sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-0.5 text-[10.5px] font-black tracking-wider text-[#0F2942] uppercase">
                    {isFinale ? (
                      <>
                        <Crown className="h-3.5 w-3.5" /> Grand Finale Voting
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" /> Round 1 School Voting
                      </>
                    )}
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-200">
                    {tr.badgeLabel}
                  </span>
                </div>
                {tr.closesAt && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-extrabold text-emerald-200">
                    <Clock className="h-3.5 w-3.5" />
                    {formatCountdown(tr.closesAt)}
                  </span>
                )}
              </div>

              <h2 className="font-heading mt-2 text-lg font-black text-white sm:text-2xl">
                {tr.title}
              </h2>
              <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                {isFinale
                  ? "Vote for 1 of the Top 3 Finalists to crown the official winner! Every verified vote counts."
                  : "Vote for the most disciplined, punctual & well-behaved student to advance to the Top 3 Grand Finale."}
              </p>

              {votedNominee && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-2 text-xs font-extrabold text-emerald-100">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  <span>
                    Vote Recorded: You supported {votedNominee.studentName} (Class{" "}
                    {votedNominee.currentClass})
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-4 p-4 sm:p-6">
              {voteFeedback && (
                <div
                  className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
                    voteFeedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{voteFeedback.text}</span>
                </div>
              )}

              {/* Round 1 Search + Class Filter Pills */}
              {!isFinale && nominees.length > 6 && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) =>
                        setSearchByTrack((prev) => ({
                          ...prev,
                          [tr.track]: e.target.value,
                        }))
                      }
                      placeholder="Search nominee by student name or class..."
                      className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setClassFilterByTrack((prev) => ({
                          ...prev,
                          [tr.track]: "All",
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        classFilter === "All"
                          ? "bg-[#0F2942] text-amber-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      All ({nominees.length})
                    </button>
                    {uniqueClasses.map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() =>
                          setClassFilterByTrack((prev) => ({
                            ...prev,
                            [tr.track]: cls,
                          }))
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                          classFilter === cls
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        Class {cls}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Nominee / Finalist Cards Grid */}
              <div
                className={`grid gap-3.5 ${
                  isFinale
                    ? "grid-cols-1 md:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                }`}
              >
                {filteredNominees.map((nom) => {
                  const isMyVote = tr.myVotedNomineeId === nom.id;
                  const isSelf = viewerRole === "student" && viewerId === nom.id;
                  const canClickVote =
                    Boolean(tr.canVote) && !tr.myVotedNomineeId && !isSelf;

                  return (
                    <div
                      key={nom.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                        isMyVote
                          ? "border-emerald-400 bg-emerald-50/40 ring-1 ring-emerald-300"
                          : isFinale
                            ? "border-amber-300 bg-gradient-to-b from-amber-50/50 to-white shadow-xs"
                            : "border-slate-200 bg-slate-50/40 hover:border-[#0F2942]/35 hover:bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-[#0F2942] text-amber-300 ${
                              isFinale
                                ? "h-16 w-16 border-amber-400"
                                : "h-12 w-12 border-slate-200"
                            }`}
                          >
                            {nom.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={nom.photoData}
                                alt={nom.studentName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <User className="h-6 w-6" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="inline-block rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                              Class {nom.currentClass}
                            </span>
                            <h3 className="font-heading mt-1 truncate text-sm font-extrabold text-[#0F2942]">
                              {nom.studentName}
                            </h3>
                            <p className="truncate text-[10.5px] font-medium text-slate-500">
                              S/D of {nom.fatherName}
                            </p>
                          </div>
                        </div>

                        {/* Discipline Score Bar (Zero month labels!) */}
                        <div className="mt-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                          <div className="flex items-center justify-between text-[11px] font-extrabold">
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                              Discipline Score
                            </span>
                            <span className="text-[#0F2942]">
                              {nom.disciplinePct}% • {nom.badge.label}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{ width: `${nom.disciplinePct}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-[#0F2942] to-amber-500"
                            />
                          </div>

                          {isFinale && (
                            <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2 text-[10px] font-bold text-slate-600">
                              <span>Uniform: {nom.uniformPct}%</span>
                              <span>Behavior: {nom.behaviorPct}%</span>
                              <span>Discipline: {nom.disciplinePillarPct}%</span>
                              <span>Regularity: {nom.regularityPct}%</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        {isMyVote ? (
                          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-extrabold text-white">
                            <CheckCircle2 className="h-4 w-4" />
                            Voted ✓
                          </div>
                        ) : isSelf ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-100 py-2 text-center text-[11px] font-bold text-slate-500">
                            Your Own Nomination
                          </div>
                        ) : canClickVote ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                track: tr.track,
                                trackTitle: tr.title,
                                round: tr.activeRound || 1,
                                nominee: nom,
                              })
                            }
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-extrabold text-amber-300 shadow-2xs transition hover:bg-[#163B5E] active:scale-[0.99]"
                          >
                            <Vote className="h-3.5 w-3.5" />
                            {isFinale ? "Cast Final Vote" : "Vote for Student"}
                          </button>
                        ) : (
                          <div className="rounded-xl border border-slate-200 bg-slate-100 py-2 text-center text-[11px] font-bold text-slate-400">
                            {tr.myVotedNomineeId
                              ? "Vote Already Cast"
                              : "Viewing as Admin"}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}

      {/* 1-Tap Vote Confirmation Modal */}
      {confirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !submitting && setConfirmTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 uppercase">
                  Confirm Round {confirmTarget.round} Vote
                </span>
                <h3 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942]">
                  Vote for {confirmTarget.nominee.studentName}?
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              You are voting for{" "}
              <strong className="text-[#0F2942]">
                {confirmTarget.nominee.studentName} (Class{" "}
                {confirmTarget.nominee.currentClass})
              </strong>{" "}
              in <strong>{confirmTarget.trackTitle}</strong>. Each student/teacher can cast{" "}
              <strong>1 vote per round</strong> and votes cannot be changed later.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmTarget(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmVote()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Vote className="h-3.5 w-3.5" />
                )}
                Confirm Vote
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact 1-tap banner shown inside Student Corner ONLY when Round 1 or Round 2 voting is LIVE.
 * Renders nothing (0px) when voting is closed.
 */
export function StudentLiveVotingBanner() {
  const [liveTrack, setLiveTrack] = useState<{
    title: string;
    activeRound: number;
    closesAt: string | null;
    voted: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const headers: Record<string, string> = {};
    if (typeof window !== "undefined") {
      try {
        const tok = window.localStorage.getItem("emphss_student_token");
        if (tok) headers["x-emphss-student-token"] = tok;
      } catch {
        // ignore
      }
    }
    fetch("/api/awards/campaigns", { cache: "no-store", headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d || !Array.isArray(d.tracks)) return;
        const open = d.tracks.find(
          (t: TrackPublicPayload) =>
            (t.status === "ROUND1_OPEN" || t.status === "ROUND2_OPEN") &&
            (t.nominees?.length || 0) > 0
        );
        if (open) {
          setLiveTrack({
            title: open.title,
            activeRound: open.activeRound || 1,
            closesAt: open.closesAt || null,
            voted: Boolean(open.myVotedNomineeId),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!liveTrack) return null;

  return (
    <a
      href="/hall-of-fame#voting"
      className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-[#0F2942] via-[#15395B] to-[#0F2942] px-4 py-3 text-white shadow-sm transition hover:brightness-110"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
          <Trophy className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-amber-300 sm:text-sm">
            {liveTrack.activeRound === 2 ? "Grand Finale Voting LIVE" : "Round 1 Voting LIVE"} — {liveTrack.title}
          </p>
          <p className="truncate text-[11px] text-slate-200">
            {liveTrack.voted
              ? "Your vote is recorded! Tap to view finalists in Hall of Fame."
              : `${formatCountdown(liveTrack.closesAt)} • Tap to cast your official vote in Hall of Fame`}
          </p>
        </div>
      </div>
      <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-[#0F2942]">
        {liveTrack.voted ? "View Arena →" : "Vote Now →"}
      </span>
    </a>
  );
}
