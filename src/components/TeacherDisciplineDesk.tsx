"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Info,
  Loader2,
  Lock,
  Save,
  Search,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import {
  formatDateDMY,
  formatMonthYear,
  getCurrentIstMonth,
  getSessionMonths,
} from "@/lib/constants";
import {
  MAX_PERFECT_20_PER_CLASS,
  MAX_SCORE_19_PER_CLASS,
  RATING_GUIDELINES,
  validateClassRatingCaps,
} from "@/lib/discipline-awards";

interface ClassStudentRow {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  rollNumber: number;
  currentClass: string;
  photoData: string | null;
  attendanceInfo?: {
    hasAttendance: boolean;
    present: number;
    absent: number;
    leave: number;
    workingDays: number;
    pct: number | null;
    autoRegularity: number | null;
  };
  rating: {
    uniform: number;
    behavior: number;
    discipline: number;
    regularity: number;
    totalScore: number;
    note: string;
    isLocked: boolean;
    ratedByName?: string;
    updatedAt: string;
  } | null;
}

interface RatingAuditRow {
  id: string;
  studentId: string;
  changedByName: string;
  changedByRole: string;
  reason: string;
  previousJson: string;
  updatedJson: string;
  createdAt: string;
}

interface DraftScores {
  uniform: number | null;
  behavior: number | null;
  discipline: number | null;
  regularity: number | null;
  note: string;
  dirty?: boolean;
}

const PILLARS: Array<{
  key: "uniform" | "behavior" | "discipline" | "regularity";
  label: string;
  hint: string;
}> = [
  { key: "uniform", label: "Uniform", hint: "Neatness & dress code" },
  { key: "behavior", label: "Behavior", hint: "Respect & politeness" },
  { key: "discipline", label: "Discipline", hint: "Class & school conduct" },
  { key: "regularity", label: "Regularity", hint: "Attendance & punctuality" },
];

function isDraftComplete(d?: DraftScores): boolean {
  if (!d) return false;
  return (
    d.uniform !== null &&
    d.behavior !== null &&
    d.discipline !== null &&
    d.regularity !== null
  );
}

function isDraftStarted(d?: DraftScores, hasAutoRegularity = false): boolean {
  if (!d) return false;
  return (
    d.uniform !== null ||
    d.behavior !== null ||
    d.discipline !== null ||
    (!hasAutoRegularity && d.regularity !== null) ||
    d.note.trim().length > 0
  );
}

function needsLowRemark(d?: DraftScores): boolean {
  if (!d) return false;
  const vals = [d.uniform, d.behavior, d.discipline, d.regularity].filter(
    (v): v is number => v !== null
  );
  if (vals.length === 0) return false;
  return Math.min(...vals) <= 2;
}

export function TeacherDisciplineDesk({
  formTeacherClass,
  sessionYear = "2026-27",
  isAdminMode = false,
}: {
  formTeacherClass: string;
  sessionYear?: string;
  isAdminMode?: boolean;
}) {
  const [monthKey, setMonthKey] = useState<string>(() => getSessionMonths(sessionYear).find(m=>m.ym===getCurrentIstMonth())?.ym || getSessionMonths(sessionYear)[0].ym);
  const [students, setStudents] = useState<ClassStudentRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftScores>>({});
  const [isMonthLocked, setIsMonthLocked] = useState(false);
  const [lockedBy, setLockedBy] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<RatingAuditRow[]>([]);
  const [showGuide, setShowGuide] = useState(true);
  const [showAudit, setShowAudit] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const [unlockReason, setUnlockReason] = useState("");
  const [showUnlockBox, setShowUnlockBox] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locking, setLocking] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const monthOptions = useMemo(() => {
    const months = [...getSessionMonths(sessionYear)];
    // Also ensure session-end March (e.g. March 2027 for 2026-27, March 2028 for 2027-28) is available
    const match = String(sessionYear || "").match(/^(\d{4})-/);
    if (match) {
      const endMarchYm = `${Number.parseInt(match[1], 10) + 1}-03`;
      if (!months.some((m) => m.ym === endMarchYm)) {
        months.push({ ym: endMarchYm, label: "March" });
      }
    }
    const cur = getCurrentIstMonth();
    const list = months.map((m) => ({
      value: m.ym,
      label: formatMonthYear(m.ym),
      badge: m.ym === cur ? "Current" : undefined,
    }));
    if (!list.some((m) => m.value === cur)) {
      list.unshift({
        value: cur,
        label: formatMonthYear(cur),
        badge: "Current",
      });
    }
    return list;
  }, [sessionYear]);

  async function reloadClassData(targetMonth = monthKey) {
    setLoading(true);
    setFeedback(null);
    try {
      const r = await fetch(
        `/api/discipline?scope=my-class&month=${encodeURIComponent(targetMonth)}&className=${encodeURIComponent(formTeacherClass)}`,
        { cache: "no-store" }
      );
      const data = await r.json();
      const rows: ClassStudentRow[] = Array.isArray(data.students)
        ? data.students
        : [];
      setStudents(rows);
      setIsMonthLocked(Boolean(data.isMonthLocked));
      setLockedBy(data.lockedBy || null);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);

      const nextDrafts: Record<string, DraftScores> = {};
      for (const s of rows) {
        const autoReg =
          s.attendanceInfo?.hasAttendance &&
          s.attendanceInfo.autoRegularity !== null
            ? s.attendanceInfo.autoRegularity
            : null;
        if (s.rating) {
          nextDrafts[s.id] = {
            uniform: s.rating.uniform,
            behavior: s.rating.behavior,
            discipline: s.rating.discipline,
            regularity: autoReg !== null && !s.rating.isLocked ? autoReg : s.rating.regularity,
            note: s.rating.note || "",
            dirty: false,
          };
        } else if (autoReg !== null) {
          nextDrafts[s.id] = {
            uniform: null,
            behavior: null,
            discipline: null,
            regularity: autoReg,
            note: "",
            dirty: false,
          };
        }
      }
      setDrafts(nextDrafts);
    } catch {
      setFeedback({ type: "err", text: "Unable to load class roster." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer=window.setTimeout(()=>void reloadClassData(monthKey),0);
    return ()=>window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey, formTeacherClass]);

  const canEditScores = !isMonthLocked || isAdminMode;

  // Toggle / explicit click ONLY — ZERO automatic defaults on other criteria!
  // Regularity is strictly unchangeable when derived from recorded Student Attendance.
  function togglePillar(
    studentId: string,
    pillar: "uniform" | "behavior" | "discipline" | "regularity",
    value: number
  ) {
    if (!canEditScores) return;
    const stu = students.find((s) => s.id === studentId);
    const hasAutoReg = Boolean(
      stu?.attendanceInfo?.hasAttendance &&
        stu.attendanceInfo.autoRegularity !== null
    );
    if (pillar === "regularity" && hasAutoReg) {
      return;
    }
    const autoRegVal = hasAutoReg ? stu!.attendanceInfo!.autoRegularity : null;
    setDrafts((prev) => {
      const cur: DraftScores = prev[studentId] || {
        uniform: null,
        behavior: null,
        discipline: null,
        regularity: autoRegVal,
        note: "",
      };
      // Clicking the already-selected score UNTICKS it cleanly!
      const nextVal = cur[pillar] === value ? null : value;
      const updated: DraftScores = {
        ...cur,
        [pillar]: nextVal,
        regularity: hasAutoReg ? autoRegVal : pillar === "regularity" ? nextVal : cur.regularity,
        dirty: true,
      };

      // Instant client-side guardrail for strict Role-Model caps (Max 3 at 20/20, Max 5 at 19/20)
      if (isDraftComplete(updated)) {
        const nextTotal =
          (updated.uniform || 0) +
          (updated.behavior || 0) +
          (updated.discipline || 0) +
          (updated.regularity || 0);
        const savedPrevTotal = stu?.rating?.totalScore;
        if (nextTotal === 20 && savedPrevTotal !== 20) {
          let other20 = 0;
          for (const s of students) {
            if (s.id === studentId) continue;
            const d = prev[s.id];
            if (isDraftComplete(d)) {
              const t = (d.uniform || 0) + (d.behavior || 0) + (d.discipline || 0) + (d.regularity || 0);
              if (t === 20) other20 += 1;
            }
          }
          if (other20 >= MAX_PERFECT_20_PER_CLASS) {
            setFeedback({
              type: "err",
              text: `Strict Cap: Max ${MAX_PERFECT_20_PER_CLASS} students per class can receive 20/20 (Role Model). Rate other strong students 19/20 or 18/20.`,
            });
            return prev;
          }
        }
        if (nextTotal === 19 && savedPrevTotal !== 19) {
          let other19 = 0;
          for (const s of students) {
            if (s.id === studentId) continue;
            const d = prev[s.id];
            if (isDraftComplete(d)) {
              const t = (d.uniform || 0) + (d.behavior || 0) + (d.discipline || 0) + (d.regularity || 0);
              if (t === 19) other19 += 1;
            }
          }
          if (other19 >= MAX_SCORE_19_PER_CLASS) {
            setFeedback({
              type: "err",
              text: `Strict Cap: Max ${MAX_SCORE_19_PER_CLASS} students per class can receive 19/20. Rate other strong students 18/20 or below.`,
            });
            return prev;
          }
        }
      }

      if (!isDraftStarted(updated, hasAutoReg) && !hasAutoReg) {
        const copy = { ...prev };
        delete copy[studentId];
        return copy;
      }
      return { ...prev, [studentId]: updated };
    });
  }

  function setNote(studentId: string, note: string) {
    if (!canEditScores) return;
    const stu = students.find((s) => s.id === studentId);
    const hasAutoReg = Boolean(
      stu?.attendanceInfo?.hasAttendance &&
        stu.attendanceInfo.autoRegularity !== null
    );
    const autoRegVal = hasAutoReg ? stu!.attendanceInfo!.autoRegularity : null;
    setDrafts((prev) => {
      const cur: DraftScores = prev[studentId] || {
        uniform: null,
        behavior: null,
        discipline: null,
        regularity: autoRegVal,
        note: "",
      };
      const updated: DraftScores = { ...cur, note, dirty: true };
      if (!isDraftStarted(updated, hasAutoReg) && !hasAutoReg) {
        const copy = { ...prev };
        delete copy[studentId];
        return copy;
      }
      return { ...prev, [studentId]: updated };
    });
  }

  // Compute completeness and validation status across all students
  const completeStudents = students.filter((s) => isDraftComplete(drafts[s.id]));
  const incompleteStarted = students.filter((s) => {
    const hasAutoReg = Boolean(
      s.attendanceInfo?.hasAttendance && s.attendanceInfo.autoRegularity !== null
    );
    return isDraftStarted(drafts[s.id], hasAutoReg) && !isDraftComplete(drafts[s.id]);
  });
  const missingLowRemarks = completeStudents.filter((s) => {
    const d = drafts[s.id];
    return needsLowRemark(d) && (d?.note || "").trim().length < 10;
  });

  const perfect20Count = completeStudents.filter((s) => {
    const d = drafts[s.id];
    return (
      (d.uniform || 0) +
        (d.behavior || 0) +
        (d.discipline || 0) +
        (d.regularity || 0) ===
      20
    );
  }).length;
  const score19Count = completeStudents.filter((s) => {
    const d = drafts[s.id];
    return (
      (d.uniform || 0) +
        (d.behavior || 0) +
        (d.discipline || 0) +
        (d.regularity || 0) ===
      19
    );
  }).length;

  async function handleSaveAll() {
    if (incompleteStarted.length > 0) {
      setFeedback({
        type: "err",
        text: `${incompleteStarted[0].studentName} has incomplete criteria. Rate all 4 criteria explicitly or untick them before saving.`,
      });
      return;
    }
    if (missingLowRemarks.length > 0) {
      setFeedback({
        type: "err",
        text: `${missingLowRemarks[0].studentName} has a low rating (1 or 2). Please enter an explanatory remark (at least 10 characters).`,
      });
      return;
    }
    if (completeStudents.length === 0) {
      setFeedback({
        type: "err",
        text: "Explicitly rate all 4 criteria (1–5) for at least one student before saving.",
      });
      return;
    }
    if (isMonthLocked && isAdminMode && correctionReason.trim().length < 8) {
      setFeedback({
        type: "err",
        text: "This month is finalized. Enter a documented correction reason (at least 8 characters) to audit this change.",
      });
      return;
    }

    const existingScores = new Map<string, number>();
    for (const s of students) {
      if (s.rating) existingScores.set(s.id, s.rating.totalScore);
    }
    const incomingScores = new Map<string, number>();
    for (const s of completeStudents) {
      const d = drafts[s.id];
      incomingScores.set(
        s.id,
        (d.uniform || 0) + (d.behavior || 0) + (d.discipline || 0) + (d.regularity || 0)
      );
    }
    const capRes = validateClassRatingCaps(existingScores, incomingScores);
    if (!capRes.valid) {
      setFeedback({ type: "err", text: capRes.error });
      return;
    }

    const payload = completeStudents.map((s) => ({
      studentId: s.id,
      uniform: drafts[s.id].uniform,
      behavior: drafts[s.id].behavior,
      discipline: drafts[s.id].discipline,
      regularity: drafts[s.id].regularity,
      note: (drafts[s.id].note || "").trim(),
    }));

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/discipline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          monthKey,
          className: formTeacherClass,
          correctionReason: correctionReason.trim(),
          ratings: payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Unable to save ratings.",
        });
        return;
      }
      setCorrectionReason("");
      await reloadClassData(monthKey);
      setFeedback({
        type: "ok",
        text: `Saved explicit ratings for ${data.savedCount} student${data.savedCount === 1 ? "" : "s"} in Class ${formTeacherClass}.`,
      });
    } catch {
      setFeedback({ type: "err", text: "Network error while saving ratings." });
    } finally {
      setSaving(false);
    }
  }

  async function handleLockMonth() {
    if (
      !window.confirm(
        `Finalize and lock ${formatMonthYear(monthKey)} assessments for Class ${formTeacherClass}? Locked assessments cannot be changed without an audited Admin correction.`
      )
    ) {
      return;
    }
    setLocking(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/discipline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lock_month",
          monthKey,
          className: formTeacherClass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Unable to lock month." });
        return;
      }
      await reloadClassData(monthKey);
      setFeedback({
        type: "ok",
        text: `Finalized & locked ${data.lockedCount} assessments for ${formatMonthYear(monthKey)}.`,
      });
    } finally {
      setLocking(false);
    }
  }

  async function handleUnlockMonth() {
    if (unlockReason.trim().length < 8) {
      setFeedback({
        type: "err",
        text: "Enter a documented reason (at least 8 characters) to unlock this finalized month.",
      });
      return;
    }
    setLocking(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/discipline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unlock_month",
          monthKey,
          className: formTeacherClass,
          reason: unlockReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Unable to unlock month." });
        return;
      }
      setUnlockReason("");
      setShowUnlockBox(false);
      await reloadClassData(monthKey);
      setFeedback({
        type: "ok",
        text: `${formatMonthYear(monthKey)} unlocked for audited correction.`,
      });
    } finally {
      setLocking(false);
    }
  }

  const savedCount = students.filter((s) => Boolean(s.rating)).length;
  const pctDone =
    students.length > 0
      ? Math.round((completeStudents.length / students.length) * 100)
      : 0;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
    );
  }, [students, search]);

  return (
    <div className="space-y-3">
      {/* Compact Navy Executive Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                <ShieldCheck className="h-3 w-3" />
                {isAdminMode
                  ? `Admin Rating • Class ${formTeacherClass}`
                  : `Form Teacher • Class ${formTeacherClass}`}
              </span>
              {isMonthLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                  <Lock className="h-2.5 w-2.5" />
                  Finalized
                </span>
              )}
            </div>
            <h2 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
              Monthly Discipline Rating
            </h2>
          </div>
          <div className="w-full shrink-0 sm:w-44">
            <CustomSelect
              ariaLabel="Select Rating Month"
              value={monthKey}
              onChange={setMonthKey}
              size="sm"
              align="right"
              options={monthOptions}
            />
          </div>
        </div>

        {/* Compact Progress Strip */}
        <div className="mt-2.5 rounded-xl border border-white/12 bg-white/8 px-3 py-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-200">
              {completeStudents.length} / {students.length} Complete
              {incompleteStarted.length > 0 && (
                <span className="ml-1.5 text-amber-300">
                  • {incompleteStarted.length} Incomplete
                </span>
              )}
            </span>
            <span className="text-amber-300">{pctDone}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${pctDone}%` }}
              className="h-full rounded-full bg-amber-400 transition-all duration-300"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
            <span
              className={`rounded-full px-2 py-0.5 ${
                perfect20Count > MAX_PERFECT_20_PER_CLASS
                  ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/40"
                  : perfect20Count === MAX_PERFECT_20_PER_CLASS
                    ? "bg-amber-400/25 text-amber-200"
                    : "bg-white/12 text-slate-200"
              }`}
            >
              20/20 Role Models: {perfect20Count}/{MAX_PERFECT_20_PER_CLASS}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 ${
                score19Count > MAX_SCORE_19_PER_CLASS
                  ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/40"
                  : score19Count === MAX_SCORE_19_PER_CLASS
                    ? "bg-amber-400/25 text-amber-200"
                    : "bg-white/12 text-slate-200"
              }`}
            >
              19/20 Top Conduct: {score19Count}/{MAX_SCORE_19_PER_CLASS}
            </span>
          </div>
        </div>
      </div>

      {/* Clear 1–5 Scoring Guidelines Card (Collapsible on Mobile) */}
      <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-[11px] font-extrabold text-[#0F2942]"
        >
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-amber-600" />
            1–5 Rating Scale Guide (Tap any score again to untick)
          </span>
          <span className="text-[10px] font-bold text-slate-400">
            {showGuide ? "Hide" : "Show"}
          </span>
        </button>
        {showGuide && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2 sm:grid-cols-5">
            {RATING_GUIDELINES.map((g) => (
              <div
                key={g.score}
                className={`rounded-xl border px-2 py-1.5 text-[10.5px] ${
                  g.score <= 2
                    ? "border-rose-200 bg-rose-50/70 text-rose-900"
                    : g.score === 3
                      ? "border-amber-200 bg-amber-50/70 text-amber-950"
                      : "border-emerald-200 bg-emerald-50/60 text-emerald-950"
                }`}
              >
                <p className="font-extrabold">
                  {g.score} — {g.short}
                </p>
                <p className="mt-0.5 text-[9.5px] leading-tight opacity-85">
                  {g.label}
                </p>
              </div>
            ))}
            <p className="col-span-2 mt-0.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 sm:col-span-5">
              <strong className="text-[#0F2942]">Strict Nominee Rule:</strong>{" "}
              ≥85% conduct and <strong>Zero Red-Flag</strong> (any 1 or 2 rating disqualifies Student of the Year nomination). When daily attendance is active, Regularity locks automatically from attendance %.
            </p>
          </div>
        )}
      </div>

      {/* Locked Month Banner */}
      {isMonthLocked && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-950 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <Lock className="h-3.5 w-3.5 text-emerald-700" />
              <span>
                Finalized &amp; locked{lockedBy ? ` by ${lockedBy}` : ""}.
                {!isAdminMode && " Contact Admin for audited corrections."}
              </span>
            </div>
            {isAdminMode && (
              <button
                type="button"
                onClick={() => setShowUnlockBox((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] hover:bg-emerald-100"
              >
                <Unlock className="h-3 w-3" />
                Unlock Month
              </button>
            )}
          </div>
          {isAdminMode && showUnlockBox && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="Documented reason to unlock (min 8 chars)..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
              <button
                type="button"
                disabled={locking}
                onClick={() => void handleUnlockMonth()}
                className="rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300 disabled:opacity-50"
              >
                {locking ? "Unlocking..." : "Confirm Unlock"}
              </button>
            </div>
          )}
          {isAdminMode && !showUnlockBox && (
            <input
              type="text"
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Admin audit correction reason (required if editing locked ratings)..."
              className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
            />
          )}
        </div>
      )}

      {/* Compact Search & Action Bar */}
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roll #, name, or ID..."
            className="w-full rounded-xl border border-slate-300 py-1.5 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canEditScores && (
            <button
              type="button"
              disabled={saving || completeStudents.length === 0}
              onClick={() => void handleSaveAll()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-2xs transition hover:bg-[#163B5E] disabled:opacity-50 sm:flex-none"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save ({completeStudents.length})
            </button>
          )}
          {!isMonthLocked && savedCount > 0 && (
            <button
              type="button"
              disabled={locking}
              onClick={() => void handleLockMonth()}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              Finalize
            </button>
          )}
          {auditLogs.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAudit((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
            >
              <History className="h-3.5 w-3.5" />
              Log ({auditLogs.length})
            </button>
          )}
        </div>
      </div>

      {showAudit && auditLogs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-[11px] space-y-1.5">
          <p className="font-extrabold text-[#0F2942] uppercase tracking-wider text-[10px]">
            Assessment Audit Trail ({formatMonthYear(monthKey)})
          </p>
          {auditLogs.slice(0, 8).map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-1.5"
            >
              <p className="font-bold text-[#0F2942]">
                {a.changedByName}{" "}
                <span className="font-normal text-slate-500">
                  ({a.changedByRole}) • {formatDateDMY(a.createdAt)}
                </span>
              </p>
              <p className="text-slate-600">{a.reason}</p>
            </div>
          ))}
        </div>
      )}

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

      {/* Compact Student Rating Cards */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading Class {formTeacherClass}...
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs font-semibold text-slate-500">
          No active students found in Class {formTeacherClass}.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {filteredStudents.map((stu) => {
            const d = drafts[stu.id];
            const hasAutoReg = Boolean(
              stu.attendanceInfo?.hasAttendance &&
                stu.attendanceInfo.autoRegularity !== null
            );
            const complete = isDraftComplete(d);
            const started = isDraftStarted(d, hasAutoReg);
            const lowNeedsNote =
              complete &&
              needsLowRemark(d) &&
              (d?.note || "").trim().length < 10;
            const total = complete
              ? (d.uniform || 0) +
                (d.behavior || 0) +
                (d.discipline || 0) +
                (d.regularity || 0)
              : null;
            const pct = total !== null ? Math.round((total / 20) * 100) : null;

            return (
              <div
                key={stu.id}
                className={`rounded-2xl border bg-white p-3 shadow-2xs transition ${
                  lowNeedsNote
                    ? "border-rose-300 bg-rose-50/20"
                    : started && !complete
                      ? "border-amber-300 bg-amber-50/20"
                      : complete
                        ? "border-emerald-200/90"
                        : "border-slate-200"
                }`}
              >
                {/* Compact Student Header */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[#0F2942] text-[10px] font-extrabold text-amber-300">
                      {stu.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={stu.photoData}
                          alt={stu.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        stu.studentName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        #{stu.rollNumber} • {stu.studentName}
                      </p>
                      <p className="truncate text-[10px] font-medium text-slate-500">
                        {stu.referenceId} • S/D of {stu.fatherName}
                      </p>
                    </div>
                  </div>
                  {pct !== null ? (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                      {total}/20 ({pct}%)
                    </span>
                  ) : started ? (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                      Rate all 4
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      Unrated
                    </span>
                  )}
                </div>

                {/* 4 Pillars: Uniform, Behavior, Discipline (1–5) + Regularity (Auto-Locked from Attendance!) */}
                <div className="mt-2 space-y-1.5">
                  {PILLARS.map((p) => {
                    const isLockedRegularity = p.key === "regularity" && hasAutoReg;
                    const currentVal = isLockedRegularity
                      ? stu.attendanceInfo?.autoRegularity ?? null
                      : d
                        ? d[p.key]
                        : null;
                    return (
                      <div
                        key={p.key}
                        className={`flex items-center justify-between gap-2 ${
                          isLockedRegularity
                            ? "rounded-xl border border-emerald-200/80 bg-emerald-50/45 px-2 py-1.5"
                            : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="flex items-center gap-1 text-[11px] font-extrabold text-[#0F2942]">
                            <span>{p.label}</span>
                            {isLockedRegularity && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                                <Lock className="h-2.5 w-2.5" />
                                Auto ({stu.attendanceInfo?.pct}% • {stu.attendanceInfo?.present}/{stu.attendanceInfo?.workingDays}d)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {([1, 2, 3, 4, 5] as const).map((num) => {
                            const active = currentVal === num;
                            const g = RATING_GUIDELINES[num - 1];
                            return (
                              <button
                                key={num}
                                type="button"
                                disabled={!canEditScores || isLockedRegularity}
                                title={
                                  isLockedRegularity
                                    ? `Auto-locked from Attendance (${stu.attendanceInfo?.pct}% → ${currentVal}/5)`
                                    : `${num} — ${g.label}${active ? " (tap to untick)" : ""}`
                                }
                                onClick={() => togglePillar(stu.id, p.key, num)}
                                className={`h-7 w-7 rounded-lg text-xs font-extrabold transition-all active:scale-95 ${
                                  isLockedRegularity
                                    ? active
                                      ? "cursor-not-allowed bg-emerald-700 text-white shadow-2xs"
                                      : "cursor-not-allowed border border-emerald-200/70 bg-white/70 text-slate-300"
                                    : active
                                      ? num >= 4
                                        ? "bg-[#0F2942] text-amber-300 shadow-2xs disabled:opacity-50"
                                        : num === 3
                                          ? "bg-amber-500 text-white shadow-2xs disabled:opacity-50"
                                          : "bg-rose-600 text-white shadow-2xs disabled:opacity-50"
                                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#0F2942]/40 hover:bg-white disabled:opacity-50"
                                }`}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Remark Input (Mandatory when any criterion is 1 or 2) */}
                <input
                  type="text"
                  disabled={!canEditScores}
                  value={d?.note || ""}
                  onChange={(e) => setNote(stu.id, e.target.value)}
                  placeholder={
                    needsLowRemark(d)
                      ? "Required remark (10+ chars) explaining 1 or 2 rating..."
                      : "Optional short remark..."
                  }
                  className={`mt-2 w-full rounded-xl border px-2.5 py-1.5 text-[11px] outline-none disabled:opacity-60 ${
                    lowNeedsNote
                      ? "border-rose-300 bg-rose-50 text-rose-900 placeholder:text-rose-500 focus:border-rose-500"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 focus:border-[#0F2942] focus:bg-white"
                  }`}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
