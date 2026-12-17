"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  History,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  CLASS_ORDER,
  getNextClass,
  PASSED_OUT_STATUS,
} from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";

interface ActiveStudentItem {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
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

function suggestNextSession(current: string): string {
  const match = current.match(/^(\d{4})-(\d{2})$/);
  if (!match) return "2027-28";
  const start = Number.parseInt(match[1], 10) + 1;
  const end = String((start + 1) % 100).padStart(2, "0");
  return `${start}-${end}`;
}

export function AdminPromotionClient({
  currentSession,
  activeStudents: initialActiveStudents,
  logs: initialLogs,
}: {
  currentSession: string;
  activeStudents: ActiveStudentItem[];
  logs: PromotionLogItem[];
}) {
  const router = useRouter();
  const [students, setStudents] = useState<ActiveStudentItem[]>(
    initialActiveStudents
  );
  const [logs, setLogs] = useState<PromotionLogItem[]>(initialLogs);
  const [mode, setMode] = useState<"manual_class" | "auto_all">("manual_class");

  // Counts per class
  const classCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of CLASS_ORDER) map[c] = 0;
    for (const s of students) {
      map[s.currentClass] = (map[s.currentClass] ?? 0) + 1;
    }
    return map;
  }, [students]);

  const initialPopulatedClass = useMemo(() => {
    return (
      CLASS_ORDER.find((c) => (classCounts[c] ?? 0) > 0) ?? CLASS_ORDER[0]
    );
  }, [classCounts]);

  // MODE 1 (Manual Class-Wise Promotion) State
  const [fromClass, setFromClass] = useState<string>(initialPopulatedClass);
  const [targetClass, setTargetClass] = useState<string>(() =>
    getNextClass(initialPopulatedClass)
  );
  const [excludedIdsInClass, setExcludedIdsInClass] = useState<string[]>([]);
  const [classSearch, setClassSearch] = useState("");

  // MODE 2 (Automatic All-Classes Promotion) State
  const [toSession, setToSession] = useState(() =>
    suggestNextSession(currentSession)
  );
  const [heldBackIds, setHeldBackIds] = useState<string[]>([]);
  const [autoSearch, setAutoSearch] = useState("");

  const [promoting, setPromoting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Students belonging to the currently selected `fromClass`
  const studentsInFromClass = useMemo(() => {
    return students.filter((s) => s.currentClass === fromClass);
  }, [students, fromClass]);

  const filteredClassStudents = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return studentsInFromClass;
    return studentsInFromClass.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber ?? "").includes(q) ||
        s.fatherName.toLowerCase().includes(q)
    );
  }, [studentsInFromClass, classSearch]);

  const excludedSet = useMemo(
    () => new Set(excludedIdsInClass),
    [excludedIdsInClass]
  );

  const selectedIdsForClassPromotion = useMemo(() => {
    return studentsInFromClass
      .filter((s) => !excludedSet.has(s.id))
      .map((s) => s.id);
  }, [studentsInFromClass, excludedSet]);

  function handleChangeFromClass(nextFrom: string) {
    setFromClass(nextFrom);
    setTargetClass(getNextClass(nextFrom));
    setExcludedIdsInClass([]);
    setClassSearch("");
    setError("");
    setSuccessMsg("");
  }

  function toggleStudentInClass(id: string) {
    setExcludedIdsInClass((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function selectAllInClass() {
    setExcludedIdsInClass([]);
  }

  function deselectAllInClass() {
    setExcludedIdsInClass(studentsInFromClass.map((s) => s.id));
  }

  async function handleManualClassPromote() {
    if (selectedIdsForClassPromotion.length === 0) {
      setError("Please select at least one student to promote.");
      return;
    }
    if (fromClass === targetClass) {
      setError("Target class must be different from the current class.");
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
          mode: "manual_class",
          fromClass,
          targetClass,
          studentIds: selectedIdsForClassPromotion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to promote selected students.");
        setPromoting(false);
        return;
      }

      const promotedIdSet = new Set<string>(data.promotedIds || []);
      if (targetClass === PASSED_OUT_STATUS) {
        setStudents((prev) => prev.filter((s) => !promotedIdSet.has(s.id)));
      } else {
        setStudents((prev) =>
          prev.map((s) =>
            promotedIdSet.has(s.id) ? { ...s, currentClass: targetClass } : s
          )
        );
      }

      if (data.log) {
        setLogs((prev) => [data.log, ...prev]);
      }

      setExcludedIdsInClass([]);
      setSuccessMsg(
        `Successfully promoted ${
          selectedIdsForClassPromotion.length
        } student(s) from Class ${fromClass} to ${
          targetClass === PASSED_OUT_STATUS
            ? "Passed Out (Graduated)"
            : `Class ${targetClass}`
        }!`
      );
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPromoting(false);
    }
  }

  // Automatic All-Classes Memoized Helpers
  const heldBackSet = useMemo(() => new Set(heldBackIds), [heldBackIds]);

  const autoCounts = useMemo(() => {
    let promoted = 0;
    let passedOut = 0;
    let heldBack = 0;

    for (const s of students) {
      if (heldBackSet.has(s.id)) {
        heldBack += 1;
      } else if (getNextClass(s.currentClass) === PASSED_OUT_STATUS) {
        passedOut += 1;
      } else {
        promoted += 1;
      }
    }
    return { promoted, passedOut, heldBack };
  }, [students, heldBackSet]);

  const filteredAutoStudents = useMemo(() => {
    const q = autoSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        s.currentClass.toLowerCase().includes(q)
    );
  }, [students, autoSearch]);

  function toggleHoldBack(id: string) {
    setHeldBackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleAutoPromoteAll() {
    if (students.length === 0) return;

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
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to promote students.");
        setPromoting(false);
        return;
      }

      setSuccessMsg(
        `All classes promoted! Promoted: ${data.summary.promotedCount}, Passed Out: ${data.summary.passedOutCount}, Held Back: ${data.summary.heldBackCount}.`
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
    const suggested = getNextClass(fromClass);
    return [
      ...CLASS_ORDER.map((c) => ({
        value: c,
        label:
          c === "Nursery" || c === "LKG" || c.startsWith("UKG") ? c : `Class ${c}`,
        badge: c === suggested ? "Next Class" : undefined,
      })),
      {
        value: PASSED_OUT_STATUS,
        label: "Passed Out (Graduated)",
        badge: suggested === PASSED_OUT_STATUS ? "Recommended" : "12th Exit",
      },
    ];
  }, [fromClass]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div>
          <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
            Academic Session Transition
          </span>
          <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
            Student Class Promotion Center
          </h1>
          <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
            Promote students directly class-by-class (Select Class → Select
            Students → Promote) or run 1-click Automatic All-Class Promotion.
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-200">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
            Auto-Scheduled: Every year on 15th March, all students automatically
            advance to the next class.
          </p>
        </div>

        {/* Mode Switcher Tabs: Manual Class-Wise vs Automatic All Classes */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-white/10 p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("manual_class");
              setError("");
              setSuccessMsg("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
              mode === "manual_class"
                ? "bg-amber-400 text-[#0F2942] shadow-xs"
                : "text-white hover:bg-white/15"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Class-Wise
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("auto_all");
              setError("");
              setSuccessMsg("");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all ${
              mode === "auto_all"
                ? "bg-amber-400 text-[#0F2942] shadow-xs"
                : "text-white hover:bg-white/15"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto All Classes
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 sm:text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 sm:text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* =====================================================================
          MODE 1: DIRECT CLASS-WISE PROMOTION (Select Class -> Select Students -> Promote To)
         ===================================================================== */}
      {mode === "manual_class" && (
        <div className="space-y-5">
          {/* 3-Step Visual Progress Strip */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs">
            {[
              { step: "Step 1", label: "Select Class", active: true },
              {
                step: "Step 2",
                label: `Select Students (${selectedIdsForClassPromotion.length})`,
                active: selectedIdsForClassPromotion.length > 0,
              },
              {
                step: "Step 3",
                label: `Promote → ${targetClass || "Next"}`,
                active: Boolean(targetClass) && selectedIdsForClassPromotion.length > 0,
              },
            ].map((item) => (
              <div
                key={item.step}
                className={`rounded-xl px-3 py-2 text-center transition-colors ${
                  item.active
                    ? "bg-[#0F2942] text-white"
                    : "bg-slate-50 text-slate-500"
                }`}
              >
                <p
                  className={`text-[10px] font-extrabold uppercase ${
                    item.active ? "text-amber-300" : "text-slate-400"
                  }`}
                >
                  {item.step}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-bold sm:text-xs">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          {/* Quick Class Selection Chips */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:p-4">
            <p className="mb-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              1. Quick Select Current Class:
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
              {CLASS_ORDER.map((cls) => {
                const count = classCounts[cls] ?? 0;
                const active = fromClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => handleChangeFromClass(cls)}
                    className={`rounded-xl px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs font-bold truncate transition-all ${
                      active
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : count > 0
                        ? "border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                        : "border border-slate-100 bg-slate-50/50 text-slate-400 hover:bg-slate-100"
                    }`}
                  >
                    {cls}{" "}
                    <span
                      className={
                        active
                          ? "text-white"
                          : count > 0
                          ? "text-amber-700"
                          : "text-slate-400"
                      }
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: From Class -> Target Class + Direct Promote Action Bar */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 uppercase">
                    Current Class (From)
                  </label>
                  <CustomSelect
                    ariaLabel="Select Current Class"
                    value={fromClass}
                    onChange={handleChangeFromClass}
                    options={CLASS_ORDER.map((c) => ({
                      value: c,
                      label:
                        c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                          ? c
                          : `Class ${c}`,
                      badge: `${classCounts[c] ?? 0} Students`,
                    }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-emerald-700 uppercase">
                    Promote Selected Students To
                  </label>
                  <CustomSelect
                    ariaLabel="Promote To Class"
                    value={targetClass}
                    onChange={setTargetClass}
                    options={targetClassOptions}
                  />
                </div>
              </div>

              <div className="lg:col-span-5">
                <button
                  type="button"
                  disabled={
                    promoting ||
                    selectedIdsForClassPromotion.length === 0 ||
                    fromClass === targetClass
                  }
                  onClick={handleManualClassPromote}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-xs font-bold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-50 sm:text-sm"
                >
                  {promoting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Promoting Students...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="h-4 w-4 text-amber-400" />
                      Promote {selectedIdsForClassPromotion.length} Student
                      {selectedIdsForClassPromotion.length === 1 ? "" : "s"} →{" "}
                      {targetClass === PASSED_OUT_STATUS
                        ? "Passed Out"
                        : targetClass}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Student Selection List for Selected Class */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    Students in Class {fromClass} ({studentsInFromClass.length})
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    {selectedIdsForClassPromotion.length} Selected for Promotion
                  </span>
                  {excludedIdsInClass.length > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      {excludedIdsInClass.length} Stay in {fromClass}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllInClass}
                    disabled={studentsInFromClass.length === 0}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-slate-100 disabled:opacity-50"
                  >
                    Select All ({studentsInFromClass.length})
                  </button>
                  <button
                    type="button"
                    onClick={deselectAllInClass}
                    disabled={studentsInFromClass.length === 0}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                  >
                    Unselect All
                  </button>
                  <div className="relative flex-1 sm:w-48 sm:flex-initial">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={classSearch}
                      onChange={(e) => setClassSearch(e.target.value)}
                      placeholder="Search roll no, name..."
                      className="w-full rounded-lg border border-slate-300 py-1.5 pr-2.5 pl-8 text-xs outline-none focus:border-[#0F2942]"
                    />
                  </div>
                </div>
              </div>

              {studentsInFromClass.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center text-sm text-slate-500">
                  No active students found in Class{" "}
                  <strong>{fromClass}</strong>. Select another class above.
                </div>
              ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredClassStudents.map((s) => {
                    const isSelected = !excludedSet.has(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-xs transition-all ${
                          isSelected
                            ? "border-emerald-300 bg-emerald-50/40 shadow-2xs"
                            : "border-slate-200 bg-slate-50/70 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleStudentInClass(s.id)}
                            className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0F2942]"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                Roll #{s.rollNumber ?? 1}
                              </span>
                              <span className="truncate font-bold text-[#0F2942]">
                                {s.studentName}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {s.referenceId} • Father: {s.fatherName}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              <Check className="h-3 w-3" />→ {targetClass}
                            </span>
                          ) : (
                            <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Hold in {fromClass}
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 2: AUTOMATIC FULL-SCHOOL PROMOTION (1-CLICK ALL CLASSES)
         ===================================================================== */}
      {mode === "auto_all" && (
        <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-5">
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Automatic All-Class Promotion
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Automatically moves every active student to their next class
              (Nursery → LKG → ... → 12th → Passed Out) in one click.
            </p>

            <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-slate-50 p-3 sm:gap-3 sm:p-4">
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-semibold text-slate-500 uppercase sm:text-[11px]">
                  Current Session
                </p>
                <p className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                  {currentSession}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 sm:h-5 sm:w-5" />
              <div className="min-w-0 flex-1">
                <label className="block text-[10.5px] font-semibold text-slate-500 uppercase sm:text-[11px]">
                  Target Session
                </label>
                <input
                  type="text"
                  value={toSession}
                  onChange={(e) => setToSession(e.target.value)}
                  placeholder="2027-28"
                  className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-heading text-sm font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center sm:gap-2.5">
              <div className="rounded-xl bg-emerald-50 p-2.5 sm:p-3">
                <p className="text-[11px] font-semibold text-emerald-700 sm:text-xs">
                  Promote
                </p>
                <p className="font-heading mt-1 text-xl font-extrabold text-emerald-800 sm:text-2xl">
                  {autoCounts.promoted}
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 p-2.5 sm:p-3">
                <p className="text-[11px] font-semibold text-[#0F2942] sm:text-xs">
                  Pass Out
                </p>
                <p className="font-heading mt-1 text-xl font-extrabold text-[#0F2942] sm:text-2xl">
                  {autoCounts.passedOut}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-2.5 sm:p-3">
                <p className="text-[11px] font-semibold text-amber-800 sm:text-xs">
                  Hold Back
                </p>
                <p className="font-heading mt-1 text-xl font-extrabold text-amber-800 sm:text-2xl">
                  {autoCounts.heldBack}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={promoting || students.length === 0}
              onClick={handleAutoPromoteAll}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-3 text-xs font-bold text-white shadow-md hover:bg-[#163B5E] disabled:opacity-50 sm:px-5 sm:py-3.5 sm:text-sm"
            >
              {promoting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <TrendingUp className="h-4 w-4 text-amber-400" />
              )}
              Promote All School Classes Now
            </button>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Exceptions (Optional Hold Back)
                </h2>
                <p className="text-xs text-slate-500">
                  Check any student who should stay in their current class.
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={autoSearch}
                  onChange={(e) => setAutoSearch(e.target.value)}
                  placeholder="Filter student..."
                  className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-[#0F2942]"
                />
              </div>
            </div>

            {students.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-500">
                No active students found.
              </p>
            ) : (
              <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                {filteredAutoStudents.map((s) => {
                  const isHeldBack = heldBackSet.has(s.id);
                  const nextCls = isHeldBack
                    ? s.currentClass
                    : getNextClass(s.currentClass);
                  return (
                    <label
                      key={s.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                        isHeldBack
                          ? "border-amber-300 bg-amber-50/70"
                          : "border-slate-100 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isHeldBack}
                          onChange={() => toggleHoldBack(s.id)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <div>
                          <p className="font-bold text-[#0F2942]">
                            {s.studentName}
                          </p>
                          <p className="text-slate-500">
                            {s.referenceId} • Roll #{s.rollNumber ?? 1} • Father:{" "}
                            {s.fatherName}
                          </p>
                        </div>
                      </div>

                      <div className="text-right font-semibold">
                        <span className="text-slate-500">{s.currentClass}</span>
                        <span className="mx-1.5 text-amber-600">→</span>
                        <span
                          className={
                            isHeldBack ? "text-amber-700" : "text-emerald-700"
                          }
                        >
                          {nextCls}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Promotion History Log */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="font-heading flex items-center gap-2 text-base font-extrabold text-[#0F2942]">
          <History className="h-5 w-5 text-amber-600" />
          Promotion History
        </h2>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No promotions have been executed yet.
          </p>
        ) : (
          <>
          <ul className="mt-4 space-y-2.5 md:hidden">
            {logs.map((log) => (
              <li
                key={log.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#0F2942]">
                    {log.fromSession} → {log.toSession}
                  </p>
                  <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                    {new Date(log.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] font-bold text-emerald-700">Promoted</p>
                    <p className="text-base font-extrabold text-emerald-700">{log.promotedCount}</p>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] font-bold text-blue-700">Passed Out</p>
                    <p className="text-base font-extrabold text-blue-700">{log.passedOutCount}</p>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-[10px] font-bold text-amber-700">Held Back</p>
                    <p className="text-base font-extrabold text-amber-700">{log.heldBackCount}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">Promotion Transition</th>
                  <th className="py-2.5 pr-4">Promoted</th>
                  <th className="py-2.5 pr-4">Passed Out</th>
                  <th className="py-2.5 pr-4">Held Back</th>
                  <th className="py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 pr-4 font-bold text-[#0F2942]">
                      {log.fromSession} → {log.toSession}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-emerald-700">
                      {log.promotedCount}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-blue-700">
                      {log.passedOutCount}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-amber-700">
                      {log.heldBackCount}
                    </td>
                    <td className="py-3 text-slate-500">
                      {new Date(log.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>
  );
}
