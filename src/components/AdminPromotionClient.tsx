"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  GraduationCap,
  Hash,
  History,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  CLASS_ORDER,
  getVisibleClassOptions,
  getNextClass,
  nextAcademicSession,
  PASSED_OUT_STATUS,
} from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { RollNumberManagerPanel } from "@/components/RollNumberManagerPanel";
import { TenthStreamUpgradePanel } from "@/components/TenthStreamUpgradePanel";
import { AlumniBatchesPanel } from "@/components/AlumniBatchesPanel";
import { isClassTenth } from "@/lib/roll-number-plan";

const ALL_12TH_CLASS = "ALL_12TH";

function formatShortStream(cls: string): string {
  const s = cls.toLowerCase();
  if (s.includes("med + non-med") || s.includes("combined")) return "Med + Non-Med";
  if (s.includes("non-medical")) return "Non-Medical";
  if (s.includes("medical")) return "Medical";
  if (s.includes("arts")) return "Arts";
  return cls;
}

interface ActiveStudentItem {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
  academicYear: string;
}

interface PromotionLogItem {
  id: string;
  fromSession: string;
  toSession: string;
  promotedCount: number;
  heldBackCount: number;
  passedOutCount: number;
  createdAt: string;
}

export function AdminPromotionClient({
  currentSession,
  activeStudents: initialActiveStudents,
  logs: initialLogs,
  initialSection = "promote",
}: {
  currentSession: string;
  activeStudents: ActiveStudentItem[];
  logs: PromotionLogItem[];
  initialSection?: "promote" | "streams" | "rolls" | "alumni";
}) {
  const router = useRouter();
  const [section, setSection] = useState<"promote" | "streams" | "rolls" | "alumni">(
    initialSection
  );
  const [revokeAndFreeIds, setRevokeAndFreeIds] = useState(false);
  const [autoRenumber, setAutoRenumber] = useState(true);
  const [justPassedOut, setJustPassedOut] = useState(false);
  const [students, setStudents] = useState<ActiveStudentItem[]>(
    initialActiveStudents
  );
  const [sourceRoster, setSourceRoster] = useState(initialActiveStudents);
  if (sourceRoster !== initialActiveStudents) {
    setSourceRoster(initialActiveStudents);
    setStudents(initialActiveStudents);
  }
  const [logs, setLogs] = useState<PromotionLogItem[]>(initialLogs);
  const [mode, setMode] = useState<"manual_class" | "auto_all">("manual_class");

  const classCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of CLASS_ORDER) map[c] = 0;
    let total12th = 0;
    for (const s of students) {
      map[s.currentClass] = (map[s.currentClass] ?? 0) + 1;
      if (s.currentClass.startsWith("12th")) total12th += 1;
    }
    map[ALL_12TH_CLASS] = total12th;
    return map;
  }, [students]);

  const visibleClasses = useMemo(
    () => getVisibleClassOptions(students.map((s) => s.currentClass)),
    [students]
  );

  const fromClassOptions = useMemo(() => {
    const nonTwelfth = visibleClasses.filter((c) => !c.startsWith("12th")).map((c) => ({
      value: c,
      label:
        c === "Nursery" || c === "LKG" || c.startsWith("UKG")
          ? `${c} (${classCounts[c] ?? 0})`
          : `Class ${c} (${classCounts[c] ?? 0})`,
      badge: `${classCounts[c] ?? 0} Stu`,
    }));
    const total12th = classCounts[ALL_12TH_CLASS] ?? 0;
    return [
      ...nonTwelfth,
      {
        value: ALL_12TH_CLASS,
        label: `Class 12th — All Streams (${total12th})`,
        badge: `${total12th} Stu`,
      },
    ];
  }, [classCounts, visibleClasses]);

  const initialPopulatedClass = useMemo(() => {
    const nonTwelfth = CLASS_ORDER.filter((c) => !c.startsWith("12th")).find(
      (c) => (classCounts[c] ?? 0) > 0
    );
    if (nonTwelfth) return nonTwelfth;
    if ((classCounts[ALL_12TH_CLASS] ?? 0) > 0) return ALL_12TH_CLASS;
    return CLASS_ORDER[0];
  }, [classCounts]);

  const [fromClass, setFromClass] = useState<string>(initialPopulatedClass);
  const [allowSectionSplit, setAllowSectionSplit] = useState(false);
  const [targetClass, setTargetClass] = useState<string>(() =>
    initialPopulatedClass === ALL_12TH_CLASS
      ? PASSED_OUT_STATUS
      : getNextClass(initialPopulatedClass)
  );
  const [excludedIdsInClass, setExcludedIdsInClass] = useState<string[]>([]);
  const [classSearch, setClassSearch] = useState("");

  const toSession = nextAcademicSession(currentSession);
  const eligible = useMemo(() => students.filter(s => s.academicYear < toSession), [students, toSession]);
  const [heldBackIds, setHeldBackIds] = useState<string[]>([]);
  const [autoSearch, setAutoSearch] = useState("");

  const [promoting, setPromoting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const studentsInFromClass = useMemo(
    () =>
      fromClass === ALL_12TH_CLASS
        ? students.filter((s) => s.currentClass.startsWith("12th"))
        : students.filter((s) => s.currentClass === fromClass),
    [students, fromClass]
  );

  const filteredClassStudents = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return studentsInFromClass;
    return studentsInFromClass.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber ?? "").includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.currentClass.toLowerCase().includes(q)
    );
  }, [studentsInFromClass, classSearch]);

  const excludedSet = useMemo(
    () => new Set(excludedIdsInClass),
    [excludedIdsInClass]
  );

  const selectedIdsForClassPromotion = useMemo(
    () =>
      studentsInFromClass
        .filter((s) => !excludedSet.has(s.id))
        .map((s) => s.id),
    [studentsInFromClass, excludedSet]
  );

  function handleChangeFromClass(nextFrom: string) {
    setFromClass(nextFrom);
    setTargetClass(
      nextFrom === ALL_12TH_CLASS ? PASSED_OUT_STATUS : getNextClass(nextFrom)
    );
    setExcludedIdsInClass([]);
    setClassSearch("");
    setError("");
    setSuccessMsg("");
    setJustPassedOut(false);
  }

  function toggleStudentInClass(id: string) {
    setExcludedIdsInClass((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleManualClassPromote() {
    if (selectedIdsForClassPromotion.length === 0) {
      setError("Select at least one student to promote.");
      return;
    }
    if (fromClass === targetClass) {
      setError("Target class must be different from the current class.");
      return;
    }
    const fromLabel =
      fromClass === ALL_12TH_CLASS
        ? "Class 12th (All Streams)"
        : `Class ${fromClass}`;
    if (
      !window.confirm(
        `Promote ${selectedIdsForClassPromotion.length} student(s) from ${fromLabel} to ${
          targetClass === PASSED_OUT_STATUS
            ? "Passed Out (12th Alumni)"
            : `Class ${targetClass}${
                autoRenumber ? "\n• Roll Numbers will auto re-number (A → Z)" : ""
              }`
        }?`
      )
    ) {
      return;
    }

    setPromoting(true);
    setError("");
    setSuccessMsg("");
    setJustPassedOut(false);
    try {
      const res = await fetch("/api/admin/promotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "manual_class",
          fromClass,
          targetClass,
          studentIds: selectedIdsForClassPromotion,
          revokeAndFreeIds:
            targetClass === PASSED_OUT_STATUS ? revokeAndFreeIds : false,
          autoRenumber:
            targetClass === PASSED_OUT_STATUS ? false : autoRenumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to promote selected students.");
        return;
      }

      const promotedIdSet = new Set<string>(data.promotedIds || []);
      const updatedRolls: Record<string, number> = data.updatedRolls || {};
      if (targetClass === PASSED_OUT_STATUS) {
        setStudents((prev) => prev.filter((s) => !promotedIdSet.has(s.id)));
      } else {
        setStudents((prev) =>
          prev.map((s) => {
            const nextClass = promotedIdSet.has(s.id)
              ? targetClass
              : s.currentClass;
            const nextRoll =
              typeof updatedRolls[s.id] === "number"
                ? updatedRolls[s.id]
                : s.rollNumber;
            return promotedIdSet.has(s.id) || nextRoll !== s.rollNumber
              ? { ...s, currentClass: nextClass, rollNumber: nextRoll }
              : s;
          })
        );
      }
      if (data.log) {
        setLogs((prev) => [data.log, ...prev]);
      }

      setExcludedIdsInClass([]);
      if (targetClass === PASSED_OUT_STATUS) {
        setJustPassedOut(true);
      }
      setSuccessMsg(
        `Promoted ${selectedIdsForClassPromotion.length} student(s) from ${fromLabel} → ${
          targetClass === PASSED_OUT_STATUS
            ? "Passed Out (moved to 12th Alumni tab with stream tags preserved)"
            : `${targetClass}${
                data.summary?.autoRenumbered
                  ? " • Roll Nos auto-numbered A→Z"
                  : ""
              }`
        }.`
      );
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPromoting(false);
    }
  }

  const heldBackSet = useMemo(() => new Set(heldBackIds), [heldBackIds]);

  const autoCounts = useMemo(() => {
    let promoted = 0;
    let passedOut = 0;
    let heldBack = 0;
    let pendingTenth = 0;
    for (const s of eligible) {
      if (heldBackSet.has(s.id)) heldBack += 1;
      else if (isClassTenth(s.currentClass)) pendingTenth += 1;
      else if (getNextClass(s.currentClass) === PASSED_OUT_STATUS)
        passedOut += 1;
      else promoted += 1;
    }
    return { promoted, passedOut, heldBack, pendingTenth };
  }, [eligible, heldBackSet]);

  const filteredAutoStudents = useMemo(() => {
    const q = autoSearch.trim().toLowerCase();
    if (!q) return eligible;
    return eligible.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        s.currentClass.toLowerCase().includes(q)
    );
  }, [eligible, autoSearch]);

  function toggleHoldBack(id: string) {
    setHeldBackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleAutoPromoteAll() {
    if (students.length === 0) return;
    if (
      !window.confirm(
        `Promote ALL school classes from ${currentSession} to ${toSession}?\n• Promote: ${autoCounts.promoted}\n• Pass Out (12th): ${autoCounts.passedOut}\n• Hold Back: ${autoCounts.heldBack}${
          autoRenumber ? "\n• Roll Numbers: Auto Re-Number (A → Z) in every class" : ""
        }`
      )
    ) {
      return;
    }

    setPromoting(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/admin/promotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "auto_all",
          toSession,
          heldBackStudentIds: heldBackIds,
          autoRenumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to promote students.");
        return;
      }

      if (data.summary?.passedOutCount > 0) {
        setJustPassedOut(true);
      }
      setSuccessMsg(
        `All classes promoted! Promoted: ${data.summary.promotedCount}, Passed Out: ${data.summary.passedOutCount}, Held Back: ${data.summary.heldBackCount}.${
          autoRenumber
            ? ` Roll Nos auto-numbered A→Z (${data.summary.renumberedClasses ?? 0} class(es) updated).`
            : ""
        }${
          data.summary.skippedTenthCount > 0
            ? ` Class 10th (${data.summary.skippedTenthCount} student(s)) kept safe — assign their streams in the 10th → 11th tab!`
            : ""
        }`
      );
      setHeldBackIds([]);
      if (data.log) {
        setLogs((prev) => [data.log, ...prev]);
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPromoting(false);
    }
  }

  const targetClassOptions = useMemo(() => {
    const suggested =
      fromClass === ALL_12TH_CLASS
        ? PASSED_OUT_STATUS
        : getNextClass(fromClass);
    const extraTargets: string[] = [];
    if (suggested && suggested !== PASSED_OUT_STATUS) {
      extraTargets.push(suggested);
    }
    if (allowSectionSplit && fromClass !== ALL_12TH_CLASS) {
      const bases = Array.from(
        new Set([
          fromClass.split(" (")[0],
          ...(suggested && suggested !== PASSED_OUT_STATUS
            ? [suggested.split(" (")[0]]
            : []),
        ])
      ).filter((b) => b && !b.startsWith("11th") && !b.startsWith("12th"));
      for (const b of bases) {
        extraTargets.push(b, `${b} (Section A)`, `${b} (Section B)`);
      }
    }
    const baseVisible = getVisibleClassOptions([
      ...students.map((s) => s.currentClass),
      ...extraTargets,
    ]);
    const targetList = Array.from(
      new Set([...baseVisible, ...extraTargets])
    )
      .filter((c) => (CLASS_ORDER as readonly string[]).includes(c))
      .sort(
        (a, b) =>
          (CLASS_ORDER as readonly string[]).indexOf(a) -
          (CLASS_ORDER as readonly string[]).indexOf(b)
      );
    return [
      ...targetList.map((c) => ({
        value: c,
        label:
          c === "Nursery" || c === "LKG" || c.startsWith("UKG")
            ? c
            : `Class ${c}`,
        badge: c === suggested ? "Next" : undefined,
      })),
      {
        value: PASSED_OUT_STATUS,
        label: "Passed Out (Graduated)",
        badge: suggested === PASSED_OUT_STATUS ? "Next" : "12th Exit",
      },
    ];
  }, [fromClass, students, allowSectionSplit]);

  return (
    <div className="space-y-4">
      {/* Compact Executive Navy Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              Session {currentSession} • Manual Admin Control
            </span>
            <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
              {section === "rolls"
                ? "Roll Number Register"
                : section === "streams"
                ? "10th → 11th Stream Selection"
                : section === "alumni"
                ? "12th Alumni Batches"
                : "Class Promotion & ID Rollover"}
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              {section === "rolls"
                ? "Assign or Auto Re-Number (A→Z) roll numbers cleanly. ID Cards & Award Rolls sync automatically."
                : section === "streams"
                ? "Assign Medical, Non-Medical, Combined or Arts streams & exact subjects for Class 10th students."
                : section === "alumni"
                ? "Passed Out Class 12th batches with stream tags & photos — Logout & Free EMPHSS IDs anytime in 1 click."
                : "Promote classes & update Digital ID Cards — promote all Class 12th streams together into 12th Alumni."}
            </p>
          </div>

          {/* Primary 4-Section Switcher: Promotion | 10th->11th | Roll Nos | 12th Alumni */}
          <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-white/15 bg-white/10 p-1 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setSection("promote");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:text-xs ${
                section === "promote"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              <span>Promote</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection("streams");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:text-xs ${
                section === "streams"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>10th→11th</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection("rolls");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:text-xs ${
                section === "rolls"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <Hash className="h-3.5 w-3.5 shrink-0" />
              <span>Roll Nos</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSection("alumni");
                setError("");
                setSuccessMsg("");
              }}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold whitespace-nowrap transition sm:text-xs ${
                section === "alumni"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>12th Alumni</span>
            </button>
          </div>
        </div>
      </div>

      {/* SEPARATE SECTIONS: ALUMNI vs ROLL NUMBERS vs 10th->11th STREAMS vs CLASS PROMOTION */}
      {section === "alumni" ? (
        <AlumniBatchesPanel />
      ) : section === "rolls" ? (
        <RollNumberManagerPanel onSaved={() => router.refresh()} />
      ) : section === "streams" ? (
        <TenthStreamUpgradePanel onPromoted={() => router.refresh()} />
      ) : (
        <>
          {/* Promotion Sub-Mode Switcher + Quick Roll No. Link */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("manual_class");
                  setError("");
                  setSuccessMsg("");
                }}
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold whitespace-nowrap transition ${
                  mode === "manual_class"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span>Class-Wise</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("auto_all");
                  setError("");
                  setSuccessMsg("");
                }}
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold whitespace-nowrap transition ${
                  mode === "auto_all"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Auto All</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSection("rolls")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-amber-100"
            >
              <Hash className="h-3.5 w-3.5 text-amber-700" />
              <span>Re-Number Roll Nos →</span>
            </button>
          </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          {justPassedOut && (
            <button
              type="button"
              onClick={() => setSection("alumni")}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 text-[11px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
            >
              <span>Open 12th Alumni →</span>
            </button>
          )}
        </div>
      )}

      {/* MODE 1: CLEAN STEP-BY-STEP CLASS-WISE PROMOTION */}
      {mode === "manual_class" && (
        <div className="space-y-3.5">
          {/* Step 1 & 2: Pick From Class -> Target Class + Action Button */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                  1. Current Class (From)
                </label>
                <CustomSelect
                  ariaLabel="Select Current Class"
                  value={fromClass}
                  onChange={handleChangeFromClass}
                  size="sm"
                  options={fromClassOptions}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-[10.5px] font-extrabold tracking-wide text-emerald-700 uppercase">
                    2. Promote Selected To
                  </label>
                  {fromClass !== ALL_12TH_CLASS &&
                    !fromClass.startsWith("10th") &&
                    !fromClass.startsWith("11th") &&
                    !fromClass.startsWith("12th") && (
                      <button
                        type="button"
                        onClick={() => setAllowSectionSplit((p) => !p)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold transition ${
                          allowSectionSplit
                            ? "border-amber-400 bg-amber-100 text-amber-950"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#0F2942]/40 hover:text-[#0F2942]"
                        }`}
                      >
                        {allowSectionSplit
                          ? "✓ Sec A / B Unlocked"
                          : "+ Split / Merge Sec A & B"}
                      </button>
                    )}
                </div>
                <CustomSelect
                  ariaLabel="Promote To Class"
                  value={targetClass}
                  onChange={setTargetClass}
                  size="sm"
                  options={targetClassOptions}
                />
              </div>
            </div>

            {targetClass === PASSED_OUT_STATUS ? (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/70 px-3 py-2.5 text-xs text-[#0F2942]">
                <input
                  type="checkbox"
                  checked={revokeAndFreeIds}
                  onChange={(e) => setRevokeAndFreeIds(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0F2942]"
                />
                <span>
                  <strong>Auto-Logout &amp; Free EMPHSS IDs immediately</strong>{" "}
                  — Optional: tick only if you want to close their portal IDs
                  right now. Leave unchecked to move them into the{" "}
                  <strong>12th Alumni</strong> tab first (with stream tags &amp;
                  photos intact) and Logout &amp; Free IDs anytime later.
                </span>
              </label>
            ) : (
              <div className="space-y-2">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-xs text-[#0F2942]">
                  <input
                    type="checkbox"
                    checked={autoRenumber}
                    onChange={(e) => setAutoRenumber(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0F2942]"
                  />
                  <span>
                    <strong>Auto Re-Number Roll Nos (A→Z)</strong> —
                    Automatically assigns clean Roll #1, #2, #3... (A→Z) in{" "}
                    <strong>{targetClass}</strong> right after promotion (zero
                    duplicate roll numbers on ID Cards &amp; Award Rolls).
                  </span>
                </label>

                {(classCounts[targetClass] ?? 0) > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-950">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <span>
                      <strong>Tip:</strong> {targetClass} already has{" "}
                      <strong>{classCounts[targetClass]}</strong> active
                      student(s). Promote higher classes first (12th → Nursery)
                      so older students move up before new ones arrive.
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={
                promoting ||
                selectedIdsForClassPromotion.length === 0 ||
                fromClass === targetClass
              }
              onClick={handleManualClassPromote}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-50 sm:text-sm"
            >
              {promoting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Promoting...</span>
                </>
              ) : (
                <>
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span>
                    Promote {selectedIdsForClassPromotion.length} Student
                    {selectedIdsForClassPromotion.length === 1 ? "" : "s"} →{" "}
                    {targetClass === PASSED_OUT_STATUS
                      ? "Passed Out"
                      : targetClass}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Step 3: Clean Compact Student Checklist */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  3. Review Students ({studentsInFromClass.length})
                </h2>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                  {selectedIdsForClassPromotion.length} Promote
                </span>
                {excludedIdsInClass.length > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-900">
                    {excludedIdsInClass.length} Hold
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setExcludedIdsInClass([])}
                  disabled={studentsInFromClass.length === 0}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100 disabled:opacity-50"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExcludedIdsInClass(studentsInFromClass.map((s) => s.id))
                  }
                  disabled={studentsInFromClass.length === 0}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  None
                </button>
                <div className="relative flex-1 sm:w-44 sm:flex-initial">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    placeholder="Search roll or name..."
                    className="w-full rounded-lg border border-slate-300 py-1.5 pr-2.5 pl-8 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>
            </div>

            {studentsInFromClass.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
                No active students in{" "}
                <strong>
                  {fromClass === ALL_12TH_CLASS
                    ? "Class 12th (All Streams)"
                    : fromClass}
                </strong>
                . Pick another class above.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredClassStudents.map((s) => {
                  const isSelected = !excludedSet.has(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                        isSelected
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-slate-200 bg-slate-50 opacity-75"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleStudentInClass(s.id)}
                          className="h-4 w-4 shrink-0 rounded accent-[#0F2942]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-extrabold text-[#0F2942]">
                              #{s.rollNumber ?? 1} • {s.studentName}
                            </p>
                            {fromClass === ALL_12TH_CLASS && (
                              <span className="rounded bg-[#0F2942]/10 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#0F2942]">
                                {formatShortStream(s.currentClass)}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[10.5px] text-slate-500">
                            S/D of {s.fatherName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          isSelected
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-2.5 w-2.5" /> Promote
                          </>
                        ) : (
                          "Hold"
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: CLEAN AUTOMATIC ALL-CLASSES PROMOTION */}
      {mode === "auto_all" && (
        <div className="grid gap-3.5 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5 lg:col-span-5">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                1-Click Full-School Transition
              </h2>
              <p className="mt-0.5 text-[11.5px] text-slate-500">
                Students already assigned to {toSession} stay in their class. {students.length - eligible.length} already assigned.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[9.5px] font-bold text-slate-500 uppercase">
                  From
                </p>
                <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                  {currentSession}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
              <div className="min-w-0 flex-1">
                <label className="block text-[9.5px] font-bold text-slate-500 uppercase">
                  To Session
                </label>
                <p className="font-heading text-sm font-extrabold text-[#0F2942]">{toSession}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 py-2 text-center">
              <div className="px-1">
                <p className="text-[9.5px] font-bold text-emerald-700 uppercase">
                  Promote
                </p>
                <p className="font-heading text-base font-black text-emerald-800">
                  {autoCounts.promoted}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[9.5px] font-bold text-[#0F2942] uppercase">
                  Pass Out
                </p>
                <p className="font-heading text-base font-black text-[#0F2942]">
                  {autoCounts.passedOut}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[9.5px] font-bold text-amber-800 uppercase">
                  Hold Back
                </p>
                <p className="font-heading text-base font-black text-amber-800">
                  {autoCounts.heldBack}
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-[11.5px] text-[#0F2942]">
              <input
                type="checkbox"
                checked={autoRenumber}
                onChange={(e) => setAutoRenumber(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0F2942]"
              />
              <span>
                <strong>Auto Re-Number Roll Nos (A→Z) in every class</strong> —
                Sets clean Roll #1, #2, #3... automatically across all promoted
                classes (zero duplicate roll numbers).
              </span>
            </label>

            {autoCounts.passedOut > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-[11px] font-medium text-[#0F2942]">
                All <strong>{autoCounts.passedOut} Class 12th</strong> graduates
                will move cleanly into the <strong>12th Alumni</strong> tab with
                their stream tags &amp; photos intact — you can click{" "}
                <strong>Logout &amp; Free IDs</strong> there whenever ready.
              </div>
            )}

            {autoCounts.pendingTenth > 0 && (
              <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs text-rose-900">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    <strong>Step Required First:</strong>{" "}
                    <strong>{autoCounts.pendingTenth} Class 10th</strong>{" "}
                    student{autoCounts.pendingTenth === 1 ? " is" : "s are"}{" "}
                    still waiting for 11th Stream Selection. Promote Class 10th
                    first so Class 9th doesn&apos;t mix into old Class 10th!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("streams")}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0F2942] px-3 text-[11px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Open 10th → 11th Tab First →</span>
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={
                promoting ||
                eligible.length === 0 ||
                autoCounts.pendingTenth > 0
              }
              onClick={handleAutoPromoteAll}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E] disabled:opacity-50"
            >
              {promoting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <TrendingUp className="h-4 w-4" />
              )}
              <span>Promote All School Classes</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5 lg:col-span-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Hold Back Exceptions (Optional)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tick any student who should repeat their current class.
                </p>
              </div>
              <div className="relative w-full sm:w-48">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={autoSearch}
                  onChange={(e) => setAutoSearch(e.target.value)}
                  placeholder="Search student or class..."
                  className="w-full rounded-xl border border-slate-300 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#0F2942]"
                />
              </div>
            </div>

            {eligible.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No students awaiting promotion.
              </p>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
                {filteredAutoStudents.slice(0, 80).map((s) => {
                  const isHeldBack = heldBackSet.has(s.id);
                  const nextCls = isHeldBack
                    ? s.currentClass
                    : getNextClass(s.currentClass);
                  return (
                    <label
                      key={s.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs ${
                        isHeldBack
                          ? "border-amber-300 bg-amber-50/70"
                          : "border-slate-100 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isHeldBack}
                          onChange={() => toggleHoldBack(s.id)}
                          className="h-4 w-4 shrink-0 rounded accent-[#0F2942]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-[#0F2942]">
                            {s.studentName}
                          </p>
                          <p className="truncate text-[10.5px] text-slate-500">
                            {s.currentClass} • #{s.rollNumber ?? 1}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          isHeldBack
                            ? "bg-amber-200/80 text-amber-950"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        → {nextCls === PASSED_OUT_STATUS ? "Pass Out" : nextCls}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Promotion History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:rounded-3xl sm:p-5">
        <h2 className="font-heading flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942]">
          <History className="h-4 w-4 text-amber-600" />
          Promotion History ({logs.length})
        </h2>
        {logs.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No promotions have been executed yet.
          </p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#0F2942]">
                    {log.fromSession} → {log.toSession}
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    {new Date(log.createdAt).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold">
                  <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800">
                    +{log.promotedCount} Promoted
                  </span>
                  {log.passedOutCount > 0 && (
                    <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[#0F2942]">
                      {log.passedOutCount} Pass Out
                    </span>
                  )}
                  {log.heldBackCount > 0 && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                      {log.heldBackCount} Held
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
