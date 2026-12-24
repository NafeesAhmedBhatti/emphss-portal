"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Search,
  Sparkles,
  Trophy,
  User,
  Vote,
  X,
} from "lucide-react";
import type { AwardTrack } from "@/lib/discipline-awards";

interface SafeWinnerCard {
  id: string;
  studentName: string;
  currentClass: string;
  photoData: string | null;
}

interface SafeNomineeCard extends SafeWinnerCard {
  badge?: { label: string; tone: string };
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
  nominees?: SafeNomineeCard[];
  winner?: SafeWinnerCard | null;
  runnerUps?: SafeWinnerCard[];
  announcedAt?: string | null;
}

function formatPublicHallClass(rawClass: string): string {
  return String(rawClass || "")
    .replace(
      /\s*\((?:Section\s*[A-Z0-9]+|Medical|Non-Medical|Arts|Combined|Commerce)[^)]*\)/gi,
      ""
    )
    .replace(/\s*[-–]\s*Sec(?:tion)?\s*[A-Z0-9]+$/i, "")
    .trim();
}

function getWingDisplayTitle(track: AwardTrack, fallbackTitle: string): string {
  if (track === "JUNIOR_N_3") return "Junior Wing";
  if (track === "MIDDLE_4_10") return "Middle Wing";
  if (track === "SENIOR_11_12") return "Senior Wing";
  return fallbackTitle.replace(/\s*Student of the Year/i, "").trim() || "School Wing";
}

function formatCountdown(iso?: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Closing";
  const hrs = Math.floor(ms / 3600000);
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  if (days > 0) return `${days}d ${remHrs}h left`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return `${hrs}h ${mins}m left`;
}

/**
 * Hall of Fame 3-Wing Student of the Year Arena:
 * - Public guests ONLY see officially CROWNED Winners (name, class, photo — ZERO fatherName, referenceId, rollNumber, or private discipline scores!)
 * - Logged-in Active Students & Teachers see Live Voting Arena across all 3 Wings (Junior N–3rd, Middle 4th–10th, Senior 11th–12th).
 * - ZERO live vote counts or private scores exposed to voters (100% confidential & fair).
 */
export function HallOfFameVotingArena({
  onHasCrownedChange, onVisibility, requestedSession="",
}: {
  requestedSession?: string;
  onVisibility?: (visible:boolean)=>void;
  onHasCrownedChange?: (hasCrowned: boolean) => void;
} = {}) {
  const [sessionYear, setSessionYear] = useState("2026-27");
  const [viewerRole, setViewerRole] = useState<string>("guest");
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackPublicPayload[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [classFilterByTrack, setClassFilterByTrack] = useState<
    Record<string, string>
  >({});
  const [searchByTrack, setSearchByTrack] = useState<Record<string, string>>(
    {}
  );
  const [confirmTarget, setConfirmTarget] = useState<{
    track: AwardTrack;
    trackTitle: string;
    round: number;
    nominee: SafeNomineeCard;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackWing, setFeedbackWing] = useState<AwardTrack>();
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
      const isDemo =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("demo") === "1";
      const res = await fetch(
        isDemo ? "/api/awards/campaigns?demo=1" : "/api/awards/campaigns?session="+encodeURIComponent(requestedSession),
        {
          cache: "no-store",
          headers: getStudentHeaders(),
        }
      );
      if (!res.ok) return;
      const data = await res.json();
      setSessionYear(data.session || "2026-27");
      setViewerRole(data.viewerRole || "guest");
      setViewerId(data.viewerId || null);
      setTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } finally {
      setLoaded(true);
    }
  }, [requestedSession]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleConfirmVote() {
    if (!confirmTarget) return;
    setFeedbackWing(confirmTarget.track);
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
          round: confirmTarget.round,
          session: sessionYear,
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
        text: `Your confidential vote for ${confirmTarget.nominee.studentName} has been recorded!`,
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

  useEffect(() => {
    if (loaded) {
      onHasCrownedChange?.(crownedTracks.length > 0);
    }
  }, [loaded, crownedTracks.length, onHasCrownedChange]);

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

  useEffect(()=>{ onVisibility?.(crownedTracks.length+liveVotingTracks.length>0); },[onVisibility,crownedTracks.length,liveVotingTracks.length]);
  if (!loaded || (crownedTracks.length === 0 && liveVotingTracks.length === 0)) {
    return null;
  }

  return (
    <div id="voting" className="space-y-5 scroll-mt-24">
      {/* 1. OFFICIAL CROWNED WINNERS — Royal Ivory & Gold VIP Stage (Visually Distinct From Navy Cards!) */}
      {crownedTracks.length > 0 && (
        <section className="space-y-3">
          {/* Clean Light Section Title Bar — Zero Hyphen Wrap on Mobile! */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-[#0F2942] shadow-xs">
                <Crown className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading truncate text-base leading-tight font-black text-[#0F2942] sm:text-lg">
                  Student of the Year
                </h2>
                <p className="truncate text-[11px] font-semibold text-amber-700">
                  Crowned Champions
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-amber-900">
              {sessionYear}
            </span>
          </div>

          <div
            className={`grid gap-3.5 ${
              crownedTracks.length === 3
                ? "md:grid-cols-3"
                : crownedTracks.length === 2
                  ? "md:grid-cols-2"
                  : "grid-cols-1"
            }`}
          >
            {crownedTracks.map((tr) => {
              const w = tr.winner!;
              const wingLabel = getWingDisplayTitle(tr.track, tr.title);
              return (
                <div
                  key={`crowned-${tr.track}`}
                  className="relative overflow-hidden rounded-3xl border-2 border-amber-300/95 bg-gradient-to-b from-[#FFFDF5] via-white to-[#FFF7E2] shadow-md transition-transform duration-200 hover:-translate-y-0.5"
                >
                  {/* Gleaming Gold Top Crown Strip */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />

                  <div className="p-4 text-center sm:p-5">
                    {/* Crisp Wing + Range Pill Row */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide whitespace-nowrap text-amber-300 uppercase">
                        <Crown className="h-3 w-3 text-amber-400" />
                        {wingLabel}
                      </span>
                      <span className="rounded-full border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-amber-900">
                        {tr.badgeLabel}
                      </span>
                    </div>

                    {/* Centered VIP Royal Portrait (Auto-pulls student's R2 photo!) */}
                    <div className="relative mx-auto mt-3.5 h-20 w-20 sm:h-24 sm:w-24">
                      <div className="h-full w-full overflow-hidden rounded-full border-3 border-amber-400 bg-gradient-to-br from-amber-50 to-white shadow-md ring-4 ring-amber-200/70">
                        {w.photoData ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={w.photoData}
                            alt={w.studentName}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0F2942]/5 to-amber-100/60 text-amber-600">
                            <Trophy className="h-8 w-8 sm:h-9 sm:w-9" />
                          </div>
                        )}
                      </div>
                      <span className="absolute -right-0.5 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-400 to-amber-500 text-[#0F2942] shadow-sm">
                        <Crown className="h-3.5 w-3.5" />
                      </span>
                    </div>

                    {/* Clean Direct Name, Title & Section-Free Class */}
                    <p className="mt-2.5 text-[10px] font-extrabold tracking-widest text-amber-700 uppercase">
                      Student of the Year
                    </p>
                    <h3 className="font-heading mt-0.5 truncate text-base font-black text-[#0F2942] sm:text-lg">
                      {w.studentName}
                    </h3>
                    <span className="mt-1 inline-block rounded-full bg-[#0F2942]/8 px-3 py-0.5 text-xs font-extrabold text-[#0F2942]">
                      Class {formatPublicHallClass(w.currentClass)}
                    </span>

                    {/* Clean Runner-Ups Strip (Zero Sections!) */}
                    {tr.runnerUps && tr.runnerUps.length > 0 && (
                      <div className="mt-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-[11px] leading-snug text-slate-700">
                        <span className="font-extrabold text-amber-900">
                          Runner-Ups:{" "}
                        </span>
                        <span className="font-semibold text-[#0F2942]">
                          {tr.runnerUps
                            .map(
                              (r) =>
                                `${r.studentName} (${formatPublicHallClass(r.currentClass)})`
                            )
                            .join(" • ")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. LIVE AUTHENTICATED VOTING ARENA (Logged-In Students & Teachers Only!) */}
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
            className="overflow-hidden rounded-2xl border-2 border-amber-300/80 bg-white shadow-sm sm:rounded-3xl"
          >
            {/* Compact Royal Navy Arena Banner */}
            <div className="bg-gradient-to-br from-[#0F2942] via-[#143758] to-[#0B2034] p-4 text-white sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black tracking-wider text-[#0F2942] uppercase">
                    {isFinale ? (
                      <>
                        <Crown className="h-3 w-3" /> Round 2 Finale
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3" /> Round 1 Voting
                      </>
                    )}
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
                    {tr.badgeLabel}
                  </span>
                </div>
                {tr.closesAt && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-200">
                    <Clock className="h-3 w-3" />
                    {formatCountdown(tr.closesAt)}
                  </span>
                )}
              </div>

              <h2 className="font-heading mt-1.5 text-base font-black text-white sm:text-xl">
                {tr.title}
              </h2>
              <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
                {isFinale
                  ? "Vote for 1 of the Top 3 Finalists. Student vote = 1 point. Teacher vote = 3 points."
                  : "Vote for 1 deserving nominee to advance to the Top 3 Grand Finale. Student vote = 1 point. Teacher vote = 3 points."}
              </p>

              {votedNominee && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-extrabold text-emerald-100">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  <span>
                    Vote Recorded: {votedNominee.studentName} (Class{" "}
                    {votedNominee.currentClass})
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3 p-3.5 sm:p-5">
              {voteFeedback && feedbackWing === tr.track && (
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                    voteFeedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{voteFeedback.text}</span>
                </div>
              )}

              {/* Search + Class Filter Pills */}
              {!isFinale && nominees.length > 6 && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) =>
                        setSearchByTrack((prev) => ({
                          ...prev,
                          [tr.track]: e.target.value,
                        }))
                      }
                      placeholder="Search nominee by name or class..."
                      className="w-full rounded-xl border border-slate-300 py-1.5 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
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
                      className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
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
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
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

              {/* Compact Nominee Cards (Zero PII, Zero Raw Discipline Scores, Zero Vote Counts!) */}
              <div
                className={`grid gap-2.5 ${
                  isFinale
                    ? "grid-cols-1 md:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                }`}
              >
                {filteredNominees.map((nom) => {
                  const isMyVote = tr.myVotedNomineeId === nom.id;
                  const isSelf =
                    viewerRole === "student" && viewerId === nom.id;
                  const canClickVote =
                    Boolean(tr.canVote) && !tr.myVotedNomineeId && !isSelf;

                  return (
                    <div
                      key={nom.id}
                      className={`flex flex-col justify-between rounded-2xl border p-3 transition-all ${
                        isMyVote
                          ? "border-emerald-400 bg-emerald-50/40 ring-1 ring-emerald-300"
                          : isFinale
                            ? "border-amber-300 bg-gradient-to-b from-amber-50/50 to-white shadow-2xs"
                            : "border-slate-200 bg-slate-50/40 hover:border-[#0F2942]/35 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 bg-[#0F2942] text-amber-300 ${
                            isFinale
                              ? "h-12 w-12 border-amber-400"
                              : "h-11 w-11 border-slate-200"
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
                            <User className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="inline-block rounded bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                              Class {formatPublicHallClass(nom.currentClass)}
                            </span>
                            {nom.badge?.label && (
                              <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-800">
                                {nom.badge.label}
                              </span>
                            )}
                          </div>
                          <h3 className="font-heading mt-1 truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            {nom.studentName}
                          </h3>
                        </div>
                      </div>

                      <div className="mt-2.5">
                        {isMyVote ? (
                          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-1.5 text-xs font-extrabold text-white">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Voted ✓
                          </div>
                        ) : isSelf ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-100 py-1.5 text-center text-[11px] font-bold text-slate-500">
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
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2 text-xs font-extrabold text-amber-300 shadow-2xs transition hover:bg-[#163B5E] active:scale-[0.99]"
                          >
                            <Vote className="h-3.5 w-3.5" />
                            {isFinale ? "Cast Final Vote" : "Vote"}
                          </button>
                        ) : (
                          <div className="rounded-xl border border-slate-200 bg-slate-100 py-1.5 text-center text-[11px] font-bold text-slate-400">
                            {tr.myVotedNomineeId
                              ? "Vote Recorded"
                              : "Admin Preview"}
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
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 uppercase">
                  Confirm Round {confirmTarget.round} Vote
                </span>
                <h3 className="font-heading mt-1 text-base font-extrabold text-[#0F2942]">
                  Vote for {confirmTarget.nominee.studentName}?
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmTarget(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              You are casting your confidential vote for{" "}
              <strong className="text-[#0F2942]">
                {confirmTarget.nominee.studentName} (Class{" "}
                {confirmTarget.nominee.currentClass})
              </strong>{" "}
              in <strong>{confirmTarget.trackTitle}</strong>. You may cast only{" "}
              <strong>1 vote per round per wing</strong> and votes cannot be
              changed once submitted.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmTarget(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmVote()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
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
 * Compact 1-tap banner shown inside Student Corner ONLY when any wing has LIVE voting open.
 */
export function StudentLiveVotingBanner() {
  const [liveInfo, setLiveInfo] = useState<{
    openCount: number;
    unvotedCount: number;
    firstTitle: string;
    firstRound: number;
    firstClosesAt: string | null;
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
        const openTracks = (d.tracks as TrackPublicPayload[]).filter(
          (t) =>
            (t.status === "ROUND1_OPEN" || t.status === "ROUND2_OPEN") &&
            (t.nominees?.length || 0) > 0
        );
        if (openTracks.length > 0) {
          const unvoted = openTracks.filter((t) => !t.myVotedNomineeId);
          const primary = unvoted[0] || openTracks[0];
          setLiveInfo({
            openCount: openTracks.length,
            unvotedCount: unvoted.length,
            firstTitle: primary.title,
            firstRound: primary.activeRound || 1,
            firstClosesAt: primary.closesAt || null,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!liveInfo) return null;

  return (
    <a
      href="/hall-of-fame#voting"
      className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-[#0F2942] via-[#15395B] to-[#0F2942] px-3.5 py-2.5 text-white shadow-sm transition hover:brightness-110"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
          <Trophy className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-amber-300">
            {liveInfo.openCount > 1
              ? `${liveInfo.openCount} Wings Live for Voting`
              : `${liveInfo.firstRound === 2 ? "Finale" : "Round 1"} Live — ${liveInfo.firstTitle}`}
          </p>
          <p className="truncate text-[10.5px] text-slate-200">
            {liveInfo.unvotedCount === 0
              ? "Your votes are recorded! View in Hall of Fame."
              : `${formatCountdown(liveInfo.firstClosesAt)} • Tap to cast your official vote`}
          </p>
        </div>
      </div>
      <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942]">
        {liveInfo.unvotedCount === 0 ? "View →" : "Vote →"}
      </span>
    </a>
  );
}
