"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/IntentLink";
import {
  AlertCircle,
  ArrowDownAZ,
  CheckCircle2,
  Hash,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Unlock,
} from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";

interface RollStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
}

interface RollApiResponse {
  isAdmin: boolean;
  formTeacherClass: string | null;
  allowedClasses?: string[];
  selectedClass?: string;
  currentSession: string;
  rollNumbersLocked: boolean;
  canEdit: boolean;
  classCounts: Record<string, number>;
  students: RollStudent[];
  error?: string;
}

function formatClassLabel(c: string): string {
  if (c === "Nursery" || c === "LKG" || c.startsWith("UKG")) return c;
  return `Class ${c}`;
}

export function RollNumberManagerPanel({
  mode = "admin",
  fixedClass,
  allowedClasses: propAllowedClasses,
  initialClass,
  onSaved,
}: {
  mode?: "admin" | "teacher";
  fixedClass?: string;
  allowedClasses?: string[];
  initialClass?: string;
  onSaved?: () => void;
}) {
  const isTeacherMode = mode === "teacher" || Boolean(fixedClass);
  const initialCls =
    fixedClass ||
    initialClass ||
    (propAllowedClasses && propAllowedClasses[0]) ||
    CLASS_ORDER[0];

  const [selectedClass, setSelectedClass] = useState<string>(initialCls);
  const visibleClasses = useVisibleClassOptions();
  const [hasPickedInitialClass, setHasPickedInitialClass] = useState(
    Boolean(fixedClass || initialClass)
  );

  const [classFilter, setClassFilter] = useState(initialClass);
  if (initialClass !== classFilter) {
    setClassFilter(initialClass);
    if (isTeacherMode && initialClass) setSelectedClass(initialClass);
  }

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyAll, setBusyAll] = useState(false);

  const [isAdmin, setIsAdmin] = useState(!isTeacherMode);
  const [rollNumbersLocked, setRollNumbersLocked] = useState(true);
  const [canEdit, setCanEdit] = useState(!isTeacherMode);
  const [currentSession, setCurrentSession] = useState("2026-27");
  const [serverAllowedClasses, setServerAllowedClasses] = useState<string[]>(
    propAllowedClasses || []
  );
  const [classCounts, setClassCounts] = useState<Record<string, number>>({});
  const [students, setStudents] = useState<RollStudent[]>([]);

  // Draft roll numbers keyed by student.id (only used when canEdit === true)
  const [draftRolls, setDraftRolls] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [previewedAZ, setPreviewedAZ] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchClassData = useCallback(
    async (cls: string, autoPickPopulated = false) => {
      setLoading(true);
      setError("");
      setPreviewedAZ(false);
      try {
        const query = cls ? `?className=${encodeURIComponent(cls)}` : "";
        const res = await fetch(`/api/roll-numbers${query}`, {
          cache: "no-store",
        });
        const data: RollApiResponse = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load roll numbers.");
          setStudents([]);
          return;
        }

        const effectiveAdmin = Boolean(data.isAdmin) && !isTeacherMode;
        setIsAdmin(effectiveAdmin);
        setRollNumbersLocked(Boolean(data.rollNumbersLocked));
        setCanEdit(
          isTeacherMode
            ? Boolean(data.canEdit) && !Boolean(data.rollNumbersLocked)
            : Boolean(data.canEdit)
        );
        setCurrentSession(data.currentSession || "2026-27");
        if (Array.isArray(data.allowedClasses) && data.allowedClasses.length > 0) {
          setServerAllowedClasses(data.allowedClasses);
        }
        if (data.classCounts) setClassCounts(data.classCounts);

        // On first Admin load, if default class is empty, auto-switch to first populated class
        if (
          autoPickPopulated &&
          effectiveAdmin &&
          !fixedClass &&
          data.students.length === 0 &&
          data.classCounts
        ) {
          const firstPopulated = CLASS_ORDER.find(
            (c) => (data.classCounts[c] ?? 0) > 0
          );
          if (firstPopulated && firstPopulated !== cls) {
            setSelectedClass(firstPopulated);
            setHasPickedInitialClass(true);
            return;
          }
        }

        if (data.selectedClass && isTeacherMode && data.selectedClass !== cls) {
          setSelectedClass(data.selectedClass);
        }

        setHasPickedInitialClass(true);
        setStudents(data.students || []);
        const nextDraft: Record<string, string> = {};
        for (const s of data.students || []) {
          nextDraft[s.id] = String(s.rollNumber ?? 1);
        }
        setDraftRolls(nextDraft);
      } catch {
        setError("Network error while loading roll numbers.");
      } finally {
        setLoading(false);
      }
    },
    [fixedClass, isTeacherMode]
  );

  useEffect(() => {
    const cls = fixedClass || selectedClass;
    const timer = window.setTimeout(() => void fetchClassData(cls, !hasPickedInitialClass), 0);
    return () => window.clearTimeout(timer);
  }, [fixedClass, selectedClass, hasPickedInitialClass, fetchClassData]);

  const classOptionsList = useMemo(() => {
    if (!isTeacherMode) return visibleClasses;
    const source =
      propAllowedClasses && propAllowedClasses.length > 0
        ? propAllowedClasses
        : serverAllowedClasses;
    return source.length > 0 ? source : [selectedClass];
  }, [isTeacherMode, visibleClasses, propAllowedClasses, serverAllowedClasses, selectedClass]);

  const showClassDropdown = !fixedClass && classOptionsList.length > 1;

  // Validation (only relevant when canEdit === true)
  const validation = useMemo(() => {
    const counts = new Map<number, number>();
    const invalidIds = new Set<string>();
    const parsedMap = new Map<string, number>();

    for (const s of students) {
      const raw = (draftRolls[s.id] ?? "").trim();
      const num = Number.parseInt(raw, 10);
      if (!raw || !/^\d+$/.test(raw) || num < 1 || num > 200) {
        invalidIds.add(s.id);
      } else {
        parsedMap.set(s.id, num);
        counts.set(num, (counts.get(num) ?? 0) + 1);
      }
    }

    const duplicateNums = new Set<number>();
    for (const [num, cnt] of counts.entries()) {
      if (cnt > 1) duplicateNums.add(num);
    }

    const duplicateIds = new Set<string>();
    for (const [id, num] of parsedMap.entries()) {
      if (duplicateNums.has(num)) duplicateIds.add(id);
    }

    let changedCount = 0;
    for (const s of students) {
      const parsed = parsedMap.get(s.id);
      if (parsed !== undefined && parsed !== s.rollNumber) {
        changedCount += 1;
      }
    }

    return {
      invalidIds,
      duplicateIds,
      duplicateNums: Array.from(duplicateNums).sort((a, b) => a - b),
      changedCount,
      hasErrors: invalidIds.size > 0 || duplicateIds.size > 0,
    };
  }, [students, draftRolls]);

  const displayedStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? students.filter(
          (s) =>
            s.studentName.toLowerCase().includes(q) ||
            s.referenceId.toLowerCase().includes(q) ||
            s.fatherName.toLowerCase().includes(q) ||
            String(s.rollNumber).includes(q) ||
            (draftRolls[s.id] ?? "").includes(q)
        )
      : students;

    return [...list].sort((a, b) => {
      const ra = canEdit
        ? Number.parseInt(draftRolls[a.id] ?? "", 10)
        : a.rollNumber;
      const rb = canEdit
        ? Number.parseInt(draftRolls[b.id] ?? "", 10)
        : b.rollNumber;
      const safeA = Number.isNaN(ra) ? 999 : ra;
      const safeB = Number.isNaN(rb) ? 999 : rb;
      if (safeA !== safeB) return safeA - safeB;
      return a.studentName.localeCompare(b.studentName, "en", {
        sensitivity: "base",
      });
    });
  }, [students, search, draftRolls, canEdit]);

  function handlePreviewAZClass() {
    if (!canEdit || students.length === 0) return;
    const sorted = [...students].sort((a, b) =>
      a.studentName.localeCompare(b.studentName, "en", { sensitivity: "base" })
    );
    const nextDraft: Record<string, string> = {};
    sorted.forEach((stu, idx) => {
      nextDraft[stu.id] = String(idx + 1);
    });
    setDraftRolls(nextDraft);
    setPreviewedAZ(true);
    setError("");
    setSuccessMsg("");
  }

  function handleResetDraft() {
    const reset: Record<string, string> = {};
    for (const s of students) {
      reset[s.id] = String(s.rollNumber ?? 1);
    }
    setDraftRolls(reset);
    setPreviewedAZ(false);
    setError("");
    setSuccessMsg("");
  }

  async function handleSaveClass() {
    if (!canEdit || validation.hasErrors || students.length === 0) return;
    setSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const entries = students.map((s) => ({
        studentId: s.id,
        rollNumber: Number.parseInt(draftRolls[s.id] ?? "1", 10),
      }));
      const res = await fetch("/api/roll-numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_class",
          className: fixedClass || selectedClass,
          entries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save roll numbers.");
        return;
      }
      setPreviewedAZ(false);
      setSuccessMsg(
        data.updatedCount > 0
          ? `Saved! ${data.updatedCount} roll number${data.updatedCount === 1 ? "" : "s"} updated in ${formatClassLabel(fixedClass || selectedClass)}. ID Cards & Award Rolls synced live.`
          : `All roll numbers in ${formatClassLabel(fixedClass || selectedClass)} are already up to date.`
      );
      await fetchClassData(fixedClass || selectedClass, false);
      onSaved?.();
    } catch {
      setError("Network error while saving roll numbers.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAutoAZAllClasses() {
    if (!isAdmin) return;
    const totalActive = Object.values(classCounts).reduce((a, b) => a + b, 0);
    if (
      !window.confirm(
        `Auto Re-Number ALL active school classes alphabetically (A → Z: 1, 2, 3...)?\n\n• Affects ${totalActive} active student(s) across all classes.\n• Student ID Cards, Award Rolls & Fee Registers update automatically.\n• Marks remain 100% safe (linked to permanent Student ID).`
      )
    ) {
      return;
    }

    setBusyAll(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/roll-numbers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "auto_az_all" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to auto re-number all classes.");
        return;
      }
      setSuccessMsg(
        `Auto A→Z complete! Updated ${data.updatedStudents} student(s) across ${data.classesUpdated} class(es). ID Cards & Award Rolls synced automatically.`
      );
      await fetchClassData(selectedClass, false);
      onSaved?.();
    } catch {
      setError("Network error while re-numbering all classes.");
    } finally {
      setBusyAll(false);
    }
  }

  const activeClass = fixedClass || selectedClass;

  return (
    <div className="space-y-3.5">
      {/* Top Controls Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                <Hash className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {isTeacherMode
                    ? `Class Roll Numbers — ${formatClassLabel(activeClass)}`
                    : "Class Roll Number Register"}
                </span>
              </h2>
              {isAdmin && !isTeacherMode && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    rollNumbersLocked
                      ? "bg-amber-100 text-amber-900"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {rollNumbersLocked ? (
                    <>
                      <Lock className="h-2.5 w-2.5" />
                      Admin Only (Teachers Closed)
                    </>
                  ) : (
                    <>
                      <Unlock className="h-2.5 w-2.5" />
                      Teachers Open
                    </>
                  )}
                </span>
              )}
              {isTeacherMode && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    canEdit
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {canEdit ? "Edit Open by Admin" : "Official List"}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {isTeacherMode
                ? canEdit
                  ? `Session ${currentSession} • Admin opened roll editing for your Form Class. Tap Auto A→Z or type numbers, then Save.`
                  : `Session ${currentSession} • Official roll numbers set by School Admin. Search any student below to confirm their roll number.`
                : `Session ${currentSession} • Changes auto-sync to Student ID Cards, Award Rolls & Marks Cards with zero mark loss.`}
            </p>
          </div>

          {isAdmin && !isTeacherMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/admin/settings?tab=controls"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-extrabold text-[#0F2942] transition hover:bg-slate-100"
              >
                {rollNumbersLocked ? (
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                )}
                <span>
                  {rollNumbersLocked ? "Open for Teachers" : "Close for Teachers"}
                </span>
              </Link>
              <button
                type="button"
                disabled={busyAll || saving}
                onClick={handleAutoAZAllClasses}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-[11px] font-extrabold text-amber-300 shadow-2xs transition hover:bg-[#163B5E] disabled:opacity-50"
              >
                {busyAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>Auto A→Z (All Classes)</span>
              </button>
            </div>
          )}
        </div>

        {/* Filter & Action Toolbar */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
          {showClassDropdown && (
            <div className={canEdit ? "sm:col-span-4" : "sm:col-span-5"}>
              <CustomSelect
                ariaLabel="Select Class for Roll Numbers"
                value={selectedClass}
                onChange={(val) => {
                  setSelectedClass(val);
                  setSearch("");
                  setSuccessMsg("");
                  setError("");
                }}
                size="sm"
                options={classOptionsList.map((c) => ({
                  value: c,
                  label:
                    classCounts[c] !== undefined
                      ? `${formatClassLabel(c)} (${classCounts[c]})`
                      : formatClassLabel(c),
                  badge:
                    classCounts[c] !== undefined
                      ? `${classCounts[c]}`
                      : undefined,
                }))}
              />
            </div>
          )}

          <div
            className={`relative ${
              showClassDropdown
                ? canEdit
                  ? "sm:col-span-4"
                  : "sm:col-span-7"
                : canEdit
                ? "sm:col-span-5"
                : "sm:col-span-12"
            }`}
          >
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, ID or roll..."
              className="h-9 w-full rounded-xl border border-slate-300 bg-white pr-2.5 pl-8 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
            />
          </div>

          {canEdit && (
            <div
              className={`grid grid-cols-2 gap-1.5 ${
                showClassDropdown ? "sm:col-span-4" : "sm:col-span-7"
              }`}
            >
              <button
                type="button"
                disabled={loading || students.length === 0 || saving}
                onClick={handlePreviewAZClass}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] transition hover:bg-amber-100 disabled:opacity-50"
              >
                <ArrowDownAZ className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>Auto A→Z</span>
              </button>
              <button
                type="button"
                disabled={
                  loading ||
                  saving ||
                  students.length === 0 ||
                  validation.hasErrors ||
                  validation.changedCount === 0
                }
                onClick={handleSaveClass}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 text-[11px] font-extrabold text-white shadow-2xs transition hover:bg-emerald-700 disabled:opacity-45"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  Save
                  {validation.changedCount > 0
                    ? ` (${validation.changedCount})`
                    : ""}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Preview Banner / Duplicate Warning */}
        {canEdit && previewedAZ && validation.changedCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11.5px] text-[#0F2942]">
            <span className="font-semibold">
              Previewing A→Z order ({validation.changedCount} change
              {validation.changedCount === 1 ? "" : "s"}). Review or adjust
              numbers below, then tap <strong>Save</strong>.
            </span>
            <button
              type="button"
              onClick={handleResetDraft}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10.5px] font-extrabold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        )}

        {canEdit && validation.hasErrors && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              {validation.duplicateNums.length > 0
                ? `Duplicate Roll No(s): ${validation.duplicateNums.map((n) => `#${n}`).join(", ")}. Each student needs a unique number.`
                : "Every roll number must be between 1 and 200."}
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Student Roll List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:rounded-3xl sm:p-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
            {formatClassLabel(activeClass)} Students ({students.length})
          </p>
          {canEdit && validation.changedCount > 0 && (
            <button
              type="button"
              onClick={handleResetDraft}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-200"
            >
              <RotateCcw className="h-3 w-3" /> Discard {validation.changedCount}
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
            Loading {formatClassLabel(activeClass)}...
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
            No active students found in{" "}
            <strong>{formatClassLabel(activeClass)}</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {displayedStudents.map((s) => {
              const draftVal = draftRolls[s.id] ?? "";
              const isDup = canEdit && validation.duplicateIds.has(s.id);
              const isInvalid = canEdit && validation.invalidIds.has(s.id);
              const isChanged =
                canEdit &&
                !isInvalid &&
                Number.parseInt(draftVal, 10) !== s.rollNumber;

              return (
                <div
                  key={s.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition ${
                    isDup || isInvalid
                      ? "border-rose-300 bg-rose-50/60"
                      : isChanged
                      ? "border-amber-300 bg-amber-50/50"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-[#0F2942]">
                      {s.studentName}
                    </p>
                    <p className="truncate text-[10.5px] text-slate-500">
                      S/D of {s.fatherName} •{" "}
                      <span className="font-mono font-semibold text-slate-600">
                        {s.referenceId}
                      </span>
                    </p>
                  </div>

                  {canEdit ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {isChanged && !isDup && (
                        <span className="text-[10px] font-bold text-amber-700">
                          #{s.rollNumber}→
                        </span>
                      )}
                      <label className="sr-only" htmlFor={`roll-${s.id}`}>
                        Roll number for {s.studentName}
                      </label>
                      <input
                        id={`roll-${s.id}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        disabled={saving || busyAll}
                        value={draftVal}
                        onChange={(e) => {
                          const cleaned = e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 3);
                          setDraftRolls((prev) => ({
                            ...prev,
                            [s.id]: cleaned,
                          }));
                          setSuccessMsg("");
                        }}
                        className={`h-9 w-16 rounded-lg border text-center font-heading text-sm font-black outline-none transition disabled:bg-slate-100 disabled:text-slate-500 ${
                          isDup || isInvalid
                            ? "border-rose-400 bg-white text-rose-700 ring-1 ring-rose-300"
                            : isChanged
                            ? "border-amber-400 bg-white text-[#0F2942]"
                            : "border-slate-300 bg-white text-[#0F2942] focus:border-[#0F2942]"
                        }`}
                      />
                    </div>
                  ) : (
                    <span className="inline-flex h-8 min-w-[2.75rem] shrink-0 items-center justify-center rounded-lg bg-[#0F2942] px-2 font-heading text-xs font-black text-amber-300">
                      #{s.rollNumber}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
