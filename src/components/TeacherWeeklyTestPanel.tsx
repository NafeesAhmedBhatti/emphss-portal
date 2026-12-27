"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Table2,
  Trash2,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import type {
  MasterWeeklyColumn,
  MasterWeeklyStudentRow,
  WeeklyTestStudentRow,
} from "@/lib/weekly-tests";

interface SavedWeeklyTestItem {
  id: string;
  session: string;
  className: string;
  subject: string;
  topic: string;
  testDate: string;
  monthKey: string;
  maxMarks: number;
  teacherId: string | null;
  teacherCode: string;
  teacherName: string;
  canEdit: boolean;
  marks: Array<{
    studentId: string;
    referenceId: string;
    studentName: string;
    rollNumber: number;
    marksObtained: number | null;
    isAbsent: boolean;
  }>;
}

interface WeeklyTestsResponse {
  session: string;
  todayIst: string;
  allowedClasses: string[];
  selectedClass: string;
  teacherSubjects: string[];
  formTeacherClass: string | null;
  isAdmin: boolean;
  schoolWideView?: boolean;
  canViewMasterSheet: boolean;
  students: WeeklyTestStudentRow[];
  tests: SavedWeeklyTestItem[];
  masterRoll: {
    columns: MasterWeeklyColumn[];
    rows: MasterWeeklyStudentRow[];
  };
  availableMonths: string[];
  error?: string;
}

const ADMIN_FALLBACK_SUBJECTS = [
  "English",
  "Mathematics",
  "Science",
  "Social Science",
  "Urdu",
  "Hindi",
  "Kashmiri",
  "Computer",
  "EVS",
  "Physics",
  "Chemistry",
  "Biology",
  "History",
  "Political Science",
  "Economics",
  "Education",
  "IP (Information Practice)",
  "Physical Education",
];

const MAX_MARKS_OPTIONS = [10, 15, 20, 25, 30, 40, 50];

function formatDateShort(ymd: string): string {
  const parts = String(ymd || "").split("-");
  if (parts.length !== 3) return ymd;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const m = Number(parts[1]) - 1;
  return `${parts[2]} ${months[m] || parts[1]} ${parts[0]}`;
}

function formatMonthLabel(ym: string): string {
  if (ym === "ALL") return "All Months";
  const [y, m] = ym.split("-");
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const idx = Number(m) - 1;
  return `${months[idx] || m} ${y}`;
}

function pctBadgeClass(pct: number | null): string {
  if (pct === null) return "bg-slate-100 text-slate-500";
  if (pct >= 80) return "bg-emerald-100 text-emerald-800";
  if (pct >= 60) return "bg-blue-100 text-blue-800";
  if (pct >= 40) return "bg-amber-100 text-amber-800";
  return "bg-rose-100 text-rose-800";
}

export function TeacherWeeklyTestPanel({
  initialClass,
  defaultView,
}: {
  initialClass?: string;
  defaultView?: "entry" | "master";
} = {}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<WeeklyTestsResponse | null>(null);
  const [selectedClass, setSelectedClass] = useState(initialClass || "");
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [viewMode, setViewMode] = useState<"entry" | "master">(
    defaultView || "entry"
  );

  // Entry form state
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [testDate, setTestDate] = useState("");
  const [maxMarks, setMaxMarks] = useState<number>(20);
  const [draftMarks, setDraftMarks] = useState<
    Record<string, { value: string; isAbsent: boolean }>
  >({});

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchWeeklyData = useCallback(
    async (cls: string, month: string) => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ scope: "teacher" });
        if (cls) params.set("className", cls);
        if (month && month !== "ALL") params.set("monthKey", month);
        const res = await fetch(`/api/weekly-tests?${params.toString()}`, {
          cache: "no-store",
        });
        const json: WeeklyTestsResponse = await res.json();
        if (!res.ok) {
          setError(json.error || "Unable to load weekly tests.");
          setData(null);
          return;
        }
        setData(json);
        if (!cls && json.selectedClass) {
          setSelectedClass(json.selectedClass);
        }
        setTestDate((prev) => prev || json.todayIst || new Date().toISOString().slice(0, 10));

        // Auto-select teacher's first assigned subject if not set
        const subOpts = json.isAdmin
          ? ADMIN_FALLBACK_SUBJECTS
          : json.teacherSubjects;
        setSubject((prev) =>
          prev && subOpts.some((s) => s.toLowerCase() === prev.toLowerCase())
            ? prev
            : subOpts[0] || ""
        );

        // If user is Principal/Monitor (schoolWideView && !isAdmin && no teacherSubjects), default to Master Roll
        if (
          !defaultView &&
          json.canViewMasterSheet &&
          !json.isAdmin &&
          json.teacherSubjects.length === 0
        ) {
          setViewMode("master");
        }
      } catch {
        setError("Network error while loading weekly tests.");
      } finally {
        setLoading(false);
      }
    },
    [defaultView]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchWeeklyData(selectedClass, selectedMonth), 0);
    return () => window.clearTimeout(timer);
  }, [selectedClass, selectedMonth, fetchWeeklyData]);

  const subjectOptions = useMemo(() => {
    if (!data) return [];
    if (data.isAdmin) return ADMIN_FALLBACK_SUBJECTS;
    return data.teacherSubjects;
  }, [data]);

  const canEnterMarks = Boolean(
    data && (data.isAdmin || data.teacherSubjects.length > 0)
  );

  function resetNewTestForm() {
    setEditingTestId(null);
    setTopic("");
    setMaxMarks(20);
    if (data?.todayIst) setTestDate(data.todayIst);
    setDraftMarks({});
    setError("");
    setSuccessMsg("");
  }

  function loadTestForEditing(test: SavedWeeklyTestItem) {
    if (!test.canEdit) return;
    setEditingTestId(test.id);
    setSubject(test.subject);
    setTopic(test.topic || "");
    setTestDate(test.testDate);
    setMaxMarks(test.maxMarks);
    const nextDraft: Record<string, { value: string; isAbsent: boolean }> = {};
    for (const m of test.marks) {
      nextDraft[m.studentId] = {
        value: m.isAbsent || m.marksObtained === null ? "" : String(m.marksObtained),
        isAbsent: m.isAbsent,
      };
    }
    setDraftMarks(nextDraft);
    setError("");
    setSuccessMsg("");
    setViewMode("entry");
  }

  function handleMarkInput(studentId: string, raw: string) {
    // Allow empty, integers, or 1 decimal place (e.g. 17.5)
    if (raw !== "" && !/^\d{0,3}(\.\d?)?$/.test(raw)) return;
    setDraftMarks((prev) => ({
      ...prev,
      [studentId]: { value: raw, isAbsent: false },
    }));
  }

  function handleToggleAbsent(studentId: string) {
    setDraftMarks((prev) => {
      const cur = prev[studentId] || { value: "", isAbsent: false };
      return {
        ...prev,
        [studentId]: {
          value: !cur.isAbsent ? "" : cur.value,
          isAbsent: !cur.isAbsent,
        },
      };
    });
  }

  async function handleSaveWeeklyTest(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !selectedClass) return;
    setError("");
    setSuccessMsg("");

    if (!subject) {
      setError("Please select your teaching subject.");
      return;
    }

    const entries = data.students.map((stu) => {
      const d = draftMarks[stu.id];
      return {
        studentId: stu.id,
        marksObtained: d && !d.isAbsent && d.value !== "" ? Number(d.value) : null,
        isAbsent: Boolean(d?.isAbsent),
      };
    });

    // Client-side range guard before sending
    for (const stu of data.students) {
      const d = draftMarks[stu.id];
      if (d && !d.isAbsent && d.value !== "") {
        const val = Number(d.value);
        if (!Number.isFinite(val) || val < 0 || val > maxMarks) {
          setError(
            `${stu.studentName}: marks (${d.value}) must be between 0 and ${maxMarks}.`
          );
          return;
        }
      }
    }

    const enteredAny = entries.some(
      (en) => en.isAbsent || en.marksObtained !== null
    );
    if (!enteredAny) {
      setError("Please enter marks (or mark AB) for at least one student.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/weekly-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingTestId || undefined,
          className: selectedClass,
          subject,
          topic: topic.trim(),
          testDate,
          maxMarks,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to save weekly test.");
        return;
      }
      setSuccessMsg(
        `Saved ${subject} Weekly Test (${formatDateShort(testDate)}) for ${json.savedCount} student(s)! Form Teacher Master Roll & Parent Progress Bars updated automatically.`
      );
      setEditingTestId(json.testId || null);
      await fetchWeeklyData(selectedClass, selectedMonth);
    } catch {
      setError("Network error while saving weekly test.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTest(test: SavedWeeklyTestItem) {
    if (!test.canEdit) return;
    if (
      !window.confirm(
        `Delete ${test.subject} Weekly Test (${formatDateShort(test.testDate)}) for Class ${test.className}? This will also remove it from the Master Roll and student progress.`
      )
    ) {
      return;
    }
    setDeletingId(test.id);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch(
        `/api/weekly-tests?id=${encodeURIComponent(test.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to delete weekly test.");
        return;
      }
      if (editingTestId === test.id) resetNewTestForm();
      setSuccessMsg(`Deleted ${test.subject} Weekly Test (${formatDateShort(test.testDate)}).`);
      await fetchWeeklyData(selectedClass, selectedMonth);
    } catch {
      setError("Network error while deleting weekly test.");
    } finally {
      setDeletingId(null);
    }
  }

  const enteredCount = useMemo(() => {
    if (!data) return 0;
    return data.students.filter((s) => {
      const d = draftMarks[s.id];
      return d && (d.isAbsent || d.value !== "");
    }).length;
  }, [data, draftMarks]);

  return (
    <div className="space-y-4">
      {/* Clean Compact Header Card */}
      <div className="no-print overflow-hidden rounded-3xl bg-gradient-to-br from-[#08192B] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                <ClipboardList className="h-3 w-3" />
                Session {data?.session || "2026-27"}
              </span>
              {data?.canViewMasterSheet && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200 uppercase">
                  <ShieldCheck className="h-3 w-3" />
                  {data.isAdmin
                    ? "Admin Access"
                    : data.formTeacherClass === selectedClass
                      ? `Form Teacher • ${selectedClass}`
                      : "Monitor"}
                </span>
              )}
            </div>
            <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Weekly Tests
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300">
              Enter your subject marks — auto-merges into the Form Teacher&apos;s Master Roll.
            </p>
          </div>

          {data && data.allowedClasses.length > 0 && (
            <div className="w-full shrink-0 sm:w-52">
              <label className="mb-1 block text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                Class / Section
              </label>
              <CustomSelect
                ariaLabel="Select Class for Weekly Tests"
                value={selectedClass}
                onChange={(val) => {
                  setSelectedClass(val);
                  setEditingTestId(null);
                  setDraftMarks({});
                  setSuccessMsg("");
                }}
                size="sm"
                options={data.allowedClasses.map((cls) => ({
                  value: cls,
                  label:
                    cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")
                      ? cls
                      : `Class ${cls}`,
                }))}
              />
            </div>
          )}
        </div>
      </div>

      {/* Crisp Segmented Mode Switcher (Matches Portal Theme — Clean & Balanced!) */}
      <div className="no-print grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          disabled={!canEnterMarks}
          onClick={() => setViewMode("entry")}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap transition-all disabled:opacity-45 sm:text-sm ${
            viewMode === "entry"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          <Edit3 className="h-3.5 w-3.5 shrink-0" />
          <span>Enter Marks</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode("master")}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold whitespace-nowrap transition-all sm:text-sm ${
            viewMode === "master"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
          }`}
        >
          <Table2 className="h-3.5 w-3.5 shrink-0" />
          <span>
            {data?.canViewMasterSheet ? "Class Master Roll" : "My Subject Roll"}
          </span>
        </button>
      </div>

      {/* Feedback Alerts */}
      {error && (
        <div className="no-print flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="no-print flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
          <p className="mt-2 text-xs font-semibold text-slate-500">
            Loading Weekly Test Register...
          </p>
        </div>
      ) : !data || data.allowedClasses.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="font-heading mt-2 text-base font-extrabold text-[#0F2942]">
            No Assigned Classes Found
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Please add your teaching classes and subjects inside{" "}
            <strong>My Profile &amp; ID Card</strong> to start recording Weekly
            Tests.
          </p>
        </div>
      ) : viewMode === "entry" ? (
        <div className="space-y-4">
          {!canEnterMarks ? (
            <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 text-xs text-amber-950">
              <p className="font-extrabold">Read-Only Monitoring Profile</p>
              <p className="mt-1">
                Switch to <strong>Class Master Roll</strong> above to view all
                auto-merged weekly test marks for Class {selectedClass}.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSaveWeeklyTest}
              className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
            >
              {/* Test Metadata Bar */}
              <div className="border-b border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-extrabold text-amber-300">
                      Class {selectedClass}
                    </span>
                    {editingTestId ? (
                      <span className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
                        Editing Saved Test
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-600">
                        New Weekly Test Entry
                      </span>
                    )}
                  </div>
                  {editingTestId && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const currentEditing = data.tests.find(
                          (x) => x.id === editingTestId
                        );
                        if (!currentEditing || !currentEditing.canEdit) return null;
                        return (
                          <button
                            type="button"
                            disabled={deletingId === currentEditing.id}
                            onClick={() => void handleDeleteTest(currentEditing)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            {deletingId === currentEditing.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>Delete Test</span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={resetNewTestForm}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>New Test</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#0F2942]">
                      Your Subject *
                    </label>
                    <CustomSelect
                      ariaLabel="Select Subject"
                      value={subject}
                      onChange={setSubject}
                      size="sm"
                      options={subjectOptions.map((s) => ({
                        value: s,
                        label: s,
                      }))}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#0F2942]">
                      Test Date *
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                      <input
                        type="date"
                        required
                        value={testDate}
                        onChange={(e) => setTestDate(e.target.value)}
                        className="h-9.5 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#0F2942]">
                      Max Marks *
                    </label>
                    <CustomSelect
                      ariaLabel="Maximum Marks"
                      value={String(maxMarks)}
                      onChange={(v) => setMaxMarks(Number(v) || 20)}
                      size="sm"
                      options={MAX_MARKS_OPTIONS.map((m) => ({
                        value: String(m),
                        label: `Out of ${m} Marks`,
                      }))}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold text-[#0F2942]">
                      Topic / Chapter (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. Ch. 3 Fractions"
                      className="h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                    />
                  </div>
                </div>
              </div>

              {/* Student Marks List */}
              {data.students.length === 0 ? (
                <div className="p-8 text-center text-xs font-semibold text-slate-500">
                  No active students found in Class {selectedClass}.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs sm:px-5">
                    <span className="font-bold text-slate-600">
                      Students: <strong>{data.students.length}</strong> •
                      Entered: <strong className="text-emerald-700">{enteredCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Lock className="h-3 w-3 text-amber-600" />
                      Only {subject || "your subject"} is editable by you
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {data.students.map((stu) => {
                      const d = draftMarks[stu.id] || {
                        value: "",
                        isAbsent: false,
                      };
                      const numVal =
                        !d.isAbsent && d.value !== "" ? Number(d.value) : null;
                      const pct =
                        numVal !== null && Number.isFinite(numVal) && maxMarks > 0
                          ? Math.round((numVal / maxMarks) * 100)
                          : null;
                      const isOver = numVal !== null && numVal > maxMarks;

                      return (
                        <div
                          key={stu.id}
                          className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 transition-colors hover:bg-slate-50/70 sm:px-5"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F2942]/8 text-xs font-extrabold text-[#0F2942]">
                              {stu.rollNumber}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                                {stu.studentName}
                              </p>
                              <p className="text-[10px] font-semibold text-slate-400">
                                {stu.referenceId}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={d.isAbsent}
                                value={d.isAbsent ? "AB" : d.value}
                                onChange={(e) =>
                                  handleMarkInput(stu.id, e.target.value)
                                }
                                placeholder={`0–${maxMarks}`}
                                aria-label={`Marks for ${stu.studentName}`}
                                className={`h-9 w-20 rounded-xl border px-2.5 text-center text-xs font-extrabold outline-none transition-all ${
                                  d.isAbsent
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : isOver
                                      ? "border-rose-400 bg-rose-50 text-rose-700"
                                      : "border-slate-300 bg-white text-[#0F2942] focus:border-[#0F2942]"
                                }`}
                              />
                              <span className="text-[11px] font-bold text-slate-400">
                                /{maxMarks}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleAbsent(stu.id)}
                              className={`h-9 rounded-xl px-2.5 text-[11px] font-extrabold transition-colors ${
                                d.isAbsent
                                  ? "bg-rose-600 text-white shadow-2xs"
                                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                              }`}
                            >
                              AB
                            </button>

                            <span
                              className={`hidden w-12 rounded-lg py-1 text-center text-[11px] font-extrabold sm:inline-block ${
                                d.isAbsent
                                  ? "bg-rose-100 text-rose-700"
                                  : pctBadgeClass(pct)
                              }`}
                            >
                              {d.isAbsent ? "AB" : pct !== null ? `${pct}%` : "—"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sticky Save Footer */}
                  <div className="flex flex-col items-stretch justify-between gap-2.5 border-t border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:px-5">
                    <p className="text-[11.5px] font-semibold text-slate-600">
                      Saving instantly merges into Class {selectedClass} Master
                      Roll &amp; updates student progress bars.
                    </p>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A1D32] via-[#0F2942] to-[#173D61] px-6 text-xs font-extrabold text-amber-300 shadow-md transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-50 sm:text-sm"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      <span>
                        {editingTestId
                          ? "Update Weekly Test"
                          : "Save Weekly Test"}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* Saved Weekly Tests Quick List for This Class */}
          {data.tests.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Recent Weekly Tests — Class {selectedClass} ({data.tests.length})
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.tests.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-start justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                          {t.subject}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          {formatDateShort(t.testDate)}
                        </span>
                        <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200">
                          Max {t.maxMarks}
                        </span>
                      </div>
                      {t.topic && (
                        <p className="mt-1 truncate text-xs font-bold text-[#0F2942]">
                          {t.topic}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        By {t.teacherName} • {t.marks.length} students marked
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {t.canEdit ? (
                        <>
                          <button
                            type="button"
                            onClick={() => loadTestForEditing(t)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === t.id}
                            onClick={() => void handleDeleteTest(t)}
                            aria-label="Delete weekly test"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            {deletingId === t.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            <span>Delete</span>
                          </button>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-500">
                          <Lock className="h-3 w-3 text-slate-400" />
                          <span>Locked</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* MASTER WEEKLY AWARD ROLL VIEW (Auto-Merged Across All Subject Teachers!) */
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                Class {selectedClass} —{" "}
                {data.canViewMasterSheet
                  ? "Master Weekly Award Roll"
                  : "My Subject Weekly Roll"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {data.canViewMasterSheet
                  ? "All subject teachers' weekly tests merge here automatically. Other teachers' columns are read-only."
                  : "Showing weekly tests recorded for your subject(s) in this class."}
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="w-40">
                <CustomSelect
                  ariaLabel="Filter by Month"
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  size="sm"
                  options={[
                    { value: "ALL", label: "All Months" },
                    ...data.availableMonths.map((ym) => ({
                      value: ym,
                      label: formatMonthLabel(ym),
                    })),
                  ]}
                />
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5 text-amber-600" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {data.masterRoll.columns.length === 0 ? (
            <div className="p-10 text-center">
              <Table2 className="mx-auto h-9 w-9 text-slate-300" />
              <p className="font-heading mt-2 text-sm font-extrabold text-[#0F2942]">
                No Weekly Tests Recorded Yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                As soon as any subject teacher saves a Weekly Test for Class{" "}
                {selectedClass}, it will automatically appear in this Master
                Award Roll.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[#0F2942]">
                    <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3 text-[11px] font-extrabold uppercase">
                      Roll
                    </th>
                    <th className="sticky left-11 z-10 min-w-[155px] border-r border-slate-200 bg-slate-50 px-3 py-3 text-[11px] font-extrabold uppercase">
                      Student Name
                    </th>
                    {data.masterRoll.columns.map((col) => {
                      const fullTest = data.tests.find((t) => t.id === col.id);
                      return (
                        <th
                          key={col.id}
                          className="min-w-[125px] border-r border-slate-100 px-3 py-2.5 align-top"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-extrabold text-[#0F2942]">
                              {col.subject}
                            </span>
                            {col.canEdit && fullTest ? (
                              <button
                                type="button"
                                onClick={() => loadTestForEditing(fullTest)}
                                title="Edit your subject test"
                                className="no-print inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-900 hover:bg-amber-200"
                              >
                                <Edit3 className="h-2.5 w-2.5" />
                                Edit
                              </button>
                            ) : (
                              <span
                                title="Read-only: belongs to another subject teacher"
                                className="inline-flex items-center gap-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                Locked
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10px] font-semibold text-slate-500">
                            {formatDateShort(col.testDate)} • /{col.maxMarks}
                          </p>
                          <p className="truncate text-[9.5px] font-medium text-slate-400">
                            {col.teacherName}
                          </p>
                        </th>
                      );
                    })}
                    <th className="bg-[#0F2942]/5 px-3 py-3 text-center text-[11px] font-extrabold text-[#0F2942] uppercase">
                      Weekly Avg
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.masterRoll.rows.map((row) => (
                    <tr
                      key={row.studentId}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="sticky left-0 z-10 bg-white px-3 py-2.5 font-extrabold text-[#0F2942]">
                        {row.rollNumber}
                      </td>
                      <td className="sticky left-11 z-10 border-r border-slate-200 bg-white px-3 py-2.5 font-bold text-[#0F2942]">
                        {row.studentName}
                      </td>
                      {data.masterRoll.columns.map((col) => {
                        const cell = row.cells[col.id];
                        return (
                          <td
                            key={col.id}
                            className="border-r border-slate-100 px-3 py-2.5 text-center"
                          >
                            {!cell ? (
                              <span className="text-slate-300">—</span>
                            ) : cell.isAbsent ? (
                              <span className="inline-block rounded-md bg-rose-100 px-2 py-0.5 text-[10.5px] font-extrabold text-rose-700">
                                AB
                              </span>
                            ) : (
                              <span className="font-extrabold text-[#0F2942]">
                                {cell.marksObtained}
                                <span className="font-medium text-slate-400">
                                  /{cell.maxMarks}
                                </span>
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="bg-[#0F2942]/[0.03] px-3 py-2.5 text-center">
                        <span
                          className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${pctBadgeClass(
                            row.averagePct
                          )}`}
                        >
                          {row.averagePct !== null ? `${row.averagePct}%` : "—"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
