"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  EyeOff,
  Loader2,
  Pencil,
  Printer,
  Save,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { StudentReportCard } from "@/components/StudentReportCard";

interface AwardRollStudent {
  id: string;
  manualDbId?: string;
  isManual?: boolean;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  subjects: string;
}

// Remaining exams for Session 2026-27 (U3 & T2 first)
const EXAM_OPTIONS = ["U3", "T2"];

export function AwardRollClient({
  formTeacherClass,
}: {
  formTeacherClass: string;
}) {
  const [examName, setExamName] = useState("U3");
  const [section, setSection] = useState("A");
  const [maxMarks, setMaxMarks] = useState(50);
  const [maxMarksInput, setMaxMarksInput] = useState("50");
  const [passMarks, setPassMarks] = useState(17);
  const [passMarksInput, setPassMarksInput] = useState("17");
  const [sessionName, setSessionName] = useState("2026-27");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [students, setStudents] = useState<AwardRollStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, Record<string, string>>>(
    {}
  );
  const [isPublished, setIsPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [blankPrintMode, setBlankPrintMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  // Manual Unregistered Student Entry State (for students without an online ID Card)
  const [showManualForm, setShowManualForm] = useState(false);
  const [editingManualId, setEditingManualId] = useState<string>("");
  const [manualRoll, setManualRoll] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualFather, setManualFather] = useState("");
  const [manualBusy, setManualBusy] = useState(false);

  // Quick Marks Card Preview Modal inside Award Roll
  const [previewStudent, setPreviewStudent] = useState<AwardRollStudent | null>(
    null
  );

  function suggestNextRollNumber(list: AwardRollStudent[]): string {
    const used = new Set(list.map((s) => s.rollNumber));
    let r = 1;
    while (used.has(r) && r < 500) r += 1;
    return String(r);
  }

  async function handleSaveManualStudent(e: React.FormEvent) {
    e.preventDefault();
    setManualBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/teacher/award-roll", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: formTeacherClass,
          manualDbId: editingManualId || undefined,
          rollNumber: manualRoll,
          studentName: manualName,
          fatherName: manualFather,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to add student manually.");
        return;
      }
      const savedStu: AwardRollStudent = data.student;
      setStudents((prev) => {
        const filtered = prev.filter((p) => p.id !== savedStu.id);
        const next = [...filtered, savedStu].sort((a, b) => {
          if (a.rollNumber !== b.rollNumber) return a.rollNumber - b.rollNumber;
          return a.studentName.localeCompare(b.studentName);
        });
        setManualRoll(suggestNextRollNumber(next));
        return next;
      });
      setManualName("");
      setManualFather("");
      if (editingManualId) {
        setEditingManualId("");
        setShowManualForm(false);
        setSavedMsg(`Updated Roll No. ${savedStu.rollNumber} — ${savedStu.studentName}.`);
      } else {
        setSavedMsg(
          `Added Roll No. ${savedStu.rollNumber} — ${savedStu.studentName} to Class ${formTeacherClass} Award Roll! Now enter their marks and click Save Draft.`
        );
      }
    } catch {
      setError("Network error while saving manual student.");
    } finally {
      setManualBusy(false);
    }
  }

  async function handleDeleteManualStudent(stu: AwardRollStudent) {
    if (!stu.manualDbId) return;
    if (
      !window.confirm(
        `Remove manual entry "${stu.studentName}" (Roll No. ${stu.rollNumber}) from Class ${formTeacherClass} Award Roll?`
      )
    ) {
      return;
    }
    setManualBusy(true);
    try {
      const res = await fetch(
        `/api/teacher/award-roll?manualDbId=${encodeURIComponent(stu.manualDbId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setStudents((prev) => prev.filter((p) => p.id !== stu.id));
        setSavedMsg(`Removed manual entry "${stu.studentName}".`);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Unable to remove manual entry.");
      }
    } finally {
      setManualBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadRoll() {
      setLoading(true);
      setError("");
      setSavedMsg("");
      try {
        const res = await fetch(
          `/api/teacher/award-roll?className=${encodeURIComponent(
            formTeacherClass
          )}&examName=${encodeURIComponent(examName)}`
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load Award Roll.");
          setLoading(false);
          return;
        }
        const loadedMax = Number(data.maxMarksPerSubject) || 50;
        const loadedPass =
          Number(data.passMarksPerSubject) || Math.ceil(loadedMax * 0.33);
        setSessionName(data.session || "2026-27");
        setSection(data.section || "A");
        setMaxMarks(loadedMax);
        setMaxMarksInput(String(loadedMax));
        setPassMarks(loadedPass);
        setPassMarksInput(String(loadedPass));
        setSubjects(data.subjects || []);
        setStudents(data.students || []);
        setMarks(data.marks || {});
        setIsPublished(Boolean(data.isPublished));
      } catch {
        if (active) setError("Network error while loading Award Roll.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRoll();
    return () => {
      active = false;
    };
  }, [formTeacherClass, examName]);

  function handleMarkChange(studentId: string, subject: string, raw: string) {
    const val = raw.toUpperCase().trim();
    if (val !== "" && val !== "A" && val !== "AB") {
      const num = Number(val);
      if (Number.isNaN(num) || num < 0 || num > maxMarks) {
        return;
      }
    }
    setSavedMsg("");
    setMarks((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [subject]: val,
      },
    }));
  }

  async function handleSaveDraft(publishAction?: "publish" | "unpublish") {
    if (publishAction) {
      const confirmText =
        publishAction === "publish"
          ? `Publish Class ${formTeacherClass} (${examName}) Result Cards to all students now? Students will immediately see their marks and receive a notification.`
          : `Unpublish Class ${formTeacherClass} (${examName}) Result Cards? Students will see "Result Not Declared Yet" until you publish again.`;
      if (!window.confirm(confirmText)) return;
      setPublishing(true);
    } else {
      setSaving(true);
    }
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/teacher/award-roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: formTeacherClass,
          examName,
          section,
          maxMarksPerSubject: maxMarks,
          passMarksPerSubject: passMarks,
          subjects,
          marks,
          publishAction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save Award Roll.");
        return;
      }
      if (data.awardRoll) {
        setIsPublished(Boolean(data.awardRoll.isPublished));
      }
      if (publishAction === "publish") {
        setSavedMsg(
          `🎉 Class ${formTeacherClass} (${examName}) Result Published! Every student of Class ${formTeacherClass} can now view & download their official Marks Card.`
        );
      } else if (publishAction === "unpublish") {
        setSavedMsg(
          `Class ${formTeacherClass} (${examName}) Result is now hidden (Draft Mode). Students will see "Result Not Declared Yet".`
        );
      } else {
        setSavedMsg(
          `Draft saved for Class ${formTeacherClass} (${examName})!${
            isPublished
              ? " (Live Published Result cards also updated)"
              : " (Not visible to students until you tap Publish Result)"
          }`
        );
      }
    } catch {
      setError("Network error while saving Award Roll.");
    } finally {
      setSaving(false);
      setPublishing(false);
    }
  }

  const totalMaxPerStudent = subjects.length * maxMarks;

  // Calculations for each student and class summary
  const summary = useMemo(() => {
    const passThreshold = passMarks;
    const subjectStats = subjects.map((sub) => {
      let sum = 0;
      let passed = 0;
      let entered = 0;

      for (const stu of students) {
        const raw = (marks[stu.id]?.[sub] || "").trim().toUpperCase();
        if (raw === "AB") {
          entered += 1;
        } else if (raw !== "") {
          const n = Number(raw);
          if (!Number.isNaN(n)) {
            entered += 1;
            sum += n;
            if (n >= passThreshold) passed += 1;
          }
        }
      }

      const avgPct =
        entered > 0 && maxMarks > 0
          ? ((sum / (entered * maxMarks)) * 100).toFixed(2)
          : "0.00";
      const passPct =
        entered > 0 ? ((passed / entered) * 100).toFixed(2) : "0.00";

      return {
        subject: sub,
        avgPct: Number(avgPct),
        passPct: Number(passPct),
        entered,
      };
    });

    let totalObtainedAll = 0;
    let totalMaxAll = 0;

    for (const stu of students) {
      for (const sub of subjects) {
        const raw = (marks[stu.id]?.[sub] || "").trim().toUpperCase();
        if (raw !== "" && raw !== "AB") {
          const n = Number(raw);
          if (!Number.isNaN(n)) {
            totalObtainedAll += n;
            totalMaxAll += maxMarks;
          }
        } else if (raw === "AB") {
          totalMaxAll += maxMarks;
        }
      }
    }

    const overallPct =
      totalMaxAll > 0 ? ((totalObtainedAll / totalMaxAll) * 100).toFixed(2) : "0.00";

    const enteredSubjects = subjectStats.filter((s) => s.entered > 0);
    const bestSubject =
      enteredSubjects.length > 0
        ? enteredSubjects.reduce((a, b) => (b.avgPct > a.avgPct ? b : a)).subject
        : "-";
    const lowestSubject =
      enteredSubjects.length > 0
        ? enteredSubjects.reduce((a, b) => (b.avgPct < a.avgPct ? b : a)).subject
        : "-";

    return {
      subjectStats,
      totalObtainedAll,
      totalMaxAll,
      overallPct,
      bestSubject,
      lowestSubject,
    };
  }, [students, subjects, marks, maxMarks, passMarks]);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
        Loading Class {formTeacherClass} Award Roll...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls Bar (Hidden on Print) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {/* Compact 4-Column Row for Exam, Section, Max Marks, and Pass Marks */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-end sm:gap-2.5">
            <div className="min-w-0 sm:w-32">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Examination
              </label>
              <CustomSelect
                ariaLabel="Examination"
                value={examName}
                onChange={setExamName}
                size="sm"
                options={EXAM_OPTIONS.map((ex) => ({
                  value: ex,
                  label: ex,
                }))}
              />
            </div>

            <div className="min-w-0 sm:w-18">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Section
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-center text-xs font-bold text-[#0F2942] shadow-2xs outline-none focus:border-[#0F2942]"
              />
            </div>

            <div className="min-w-0 sm:w-24">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Max Marks
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={maxMarksInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setMaxMarksInput(digits);
                  setSavedMsg("");
                  const parsed = Number.parseInt(digits, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 1000) {
                    setMaxMarks(parsed);
                    if (passMarks > parsed) {
                      const nextPass = Math.ceil(parsed * 0.33);
                      setPassMarks(nextPass);
                      setPassMarksInput(String(nextPass));
                    }
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(maxMarksInput, 10);
                  const valid =
                    !Number.isNaN(parsed) && parsed >= 1 && parsed <= 1000
                      ? parsed
                      : maxMarks || 50;
                  setMaxMarks(valid);
                  setMaxMarksInput(String(valid));
                }}
                placeholder="e.g. 20"
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-center text-xs font-bold text-[#0F2942] shadow-2xs outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-amber-400/40"
              />
            </div>

            <div className="min-w-0 sm:w-24">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Pass Marks
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={passMarksInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setPassMarksInput(digits);
                  setSavedMsg("");
                  const parsed = Number.parseInt(digits, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= maxMarks) {
                    setPassMarks(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(passMarksInput, 10);
                  const valid =
                    !Number.isNaN(parsed) && parsed >= 1 && parsed <= maxMarks
                      ? parsed
                      : Math.min(passMarks, Math.ceil(maxMarks * 0.33));
                  setPassMarks(valid);
                  setPassMarksInput(String(valid));
                }}
                placeholder="e.g. 10"
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-2.5 py-2 text-center text-xs font-bold text-emerald-900 shadow-2xs outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-400/30"
              />
            </div>
          </div>

          {/* Mobile-Friendly Action Bar: Add Manual Student + Blank Sheet + Save Draft + Publish Result + Print/PDF */}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:border-t-0 lg:pt-0">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => {
                  setEditingManualId("");
                  setManualName("");
                  setManualFather("");
                  setManualRoll(suggestNextRollNumber(students));
                  setShowManualForm((prev) => !prev);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold shadow-2xs transition-colors sm:px-3.5 ${
                  showManualForm
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                    : "border-amber-300 bg-amber-50 text-[#0F2942] hover:bg-amber-100"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>+ Add Student</span>
              </button>

              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={blankPrintMode}
                  onChange={(e) => setBlankPrintMode(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                <span>Blank Sheet</span>
              </label>

              <button
                type="button"
                disabled={saving || publishing || students.length === 0}
                onClick={() => handleSaveDraft()}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F2942] shadow-2xs hover:bg-slate-50 disabled:opacity-50 sm:col-span-1 sm:px-3.5"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-amber-600" />
                )}
                <span>Save Draft</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              {isPublished ? (
                <button
                  type="button"
                  disabled={saving || publishing || students.length === 0}
                  onClick={() => handleSaveDraft("unpublish")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-extrabold text-amber-900 shadow-2xs hover:bg-amber-100 disabled:opacity-50 sm:px-3.5"
                  title="Hide result from students while making edits"
                >
                  {publishing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  )}
                  <span className="truncate">Published (Hide)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || publishing || students.length === 0}
                  onClick={() => handleSaveDraft("publish")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50 sm:px-4"
                  title="Save and publish Marks Card to students"
                >
                  {publishing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Award className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  )}
                  <span className="truncate">Publish Result</span>
                </button>
              )}

              <button
                type="button"
                disabled={students.length === 0}
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#163B5E] disabled:opacity-50 sm:px-3.5"
              >
                <Printer className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {savedMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* Inline Manual Student Entry Form (For Unregistered Students Without Online ID) */}
        {showManualForm && (
          <form
            onSubmit={handleSaveManualStudent}
            className="mt-3 rounded-2xl border border-amber-300 bg-amber-50/60 p-3.5 sm:p-4"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                  {editingManualId
                    ? "Edit Manual Student Entry"
                    : `Add Unregistered Student to Class ${formTeacherClass} Award Roll`}
                </h3>
                <p className="text-[11px] text-slate-600">
                  For students who haven&apos;t registered an online ID yet — enter Roll No., Student Name &amp; Father&apos;s Name to prepare their Award Roll &amp; Teacher Marks Card.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowManualForm(false);
                  setEditingManualId("");
                }}
                className="rounded-lg bg-white p-1.5 text-slate-500 shadow-2xs hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Roll No. *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  required
                  value={manualRoll}
                  onChange={(e) => setManualRoll(e.target.value)}
                  placeholder="e.g. 14"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Enter Student Full Name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-[#0F2942] outline-none placeholder:normal-case focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Father&apos;s Name *
                </label>
                <input
                  type="text"
                  required
                  value={manualFather}
                  onChange={(e) => setManualFather(e.target.value)}
                  placeholder="Enter Father's Name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-[#0F2942] outline-none placeholder:normal-case focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={manualBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {manualBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span>{editingManualId ? "Update" : "Add Row"}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Printable Official Black & White Award Roll Sheet */}
      {students.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-400 bg-white p-8 text-center text-sm text-neutral-700">
          <p>
            No students listed in <strong>Class {formTeacherClass}</strong> yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setManualRoll("1");
              setShowManualForm(true);
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-neutral-800"
          >
            <UserPlus className="h-4 w-4" />
            <span>+ Add Student Manually to Start Award Roll</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border-2 border-black bg-white p-4 text-black shadow-xs sm:p-6">
          {/* Official Pure Black & White Sheet Header */}
          <div className="border-b-2 border-black pb-3 text-center text-black">
            <h2 className="font-heading text-base font-extrabold tracking-wide text-black uppercase sm:text-lg">
              ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs font-bold text-black">
              <span>EXAMINATION: {examName}</span>
              <span>MAXIMUM MARKS: {maxMarks}</span>
              <span>PASS MARKS: {passMarks}</span>
              <span>SESSION: {sessionName}</span>
              <span>
                CLASS: {formTeacherClass} • SECTION: {section}
              </span>
              <span className="font-extrabold text-black underline">AWARD ROLL</span>
            </div>
          </div>

          {/* Pure Black & White Award Roll Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse border border-black text-xs text-black">
              <thead>
                <tr className="bg-white text-black">
                  <th className="border border-black px-2 py-2 text-center font-extrabold text-black">
                    Roll No.
                  </th>
                  <th className="sticky left-0 z-10 border border-black bg-white px-2.5 py-2 text-left font-extrabold text-black">
                    Student Name
                  </th>
                  <th className="border border-black px-2.5 py-2 text-left font-extrabold text-black">
                    Parentage
                  </th>
                  {subjects.map((sub) => (
                    <th
                      key={sub}
                      className="min-w-[68px] border border-black px-2 py-2 text-center font-extrabold text-black"
                    >
                      <div>{sub}</div>
                      <div className="text-[10px] font-bold text-black">
                        MM {maxMarks}
                      </div>
                    </th>
                  ))}
                  <th className="min-w-[74px] border border-black bg-white px-2 py-2 text-center font-extrabold text-black">
                    <div>Total Marks</div>
                    <div className="text-[10px] font-bold text-black">
                      MM {totalMaxPerStudent}
                    </div>
                  </th>
                  <th className="min-w-[74px] border border-black bg-white px-2 py-2 text-center font-extrabold text-black">
                    <div>Percentage</div>
                    <div className="text-[10px] font-bold text-black">
                      (%)
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((stu, idx) => {
                  let rowSum = 0;
                  let hasAnyMark = false;
                  for (const sub of subjects) {
                    const raw = (marks[stu.id]?.[sub] || "").trim();
                    if (raw !== "" && raw !== "AB") {
                      const n = Number(raw);
                      if (!Number.isNaN(n)) {
                        rowSum += n;
                        hasAnyMark = true;
                      }
                    }
                  }
                  const rowPct =
                    hasAnyMark && totalMaxPerStudent > 0
                      ? ((rowSum / totalMaxPerStudent) * 100).toFixed(2)
                      : "";

                  return (
                    <tr key={stu.id} className="bg-white hover:bg-neutral-50">
                      <td className="border border-black px-2 py-1.5 text-center font-bold text-black">
                        {stu.rollNumber || idx + 1}
                      </td>
                      <td className="sticky left-0 z-10 border border-black bg-white px-2.5 py-1.5 font-bold text-black">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <span>{stu.studentName}</span>
                            {stu.isManual && (
                              <span className="no-print ml-1.5 inline-block rounded border border-black bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-black">
                                Manual
                              </span>
                            )}
                          </div>
                          <div className="no-print flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              title="Open Marks Card"
                              onClick={() => setPreviewStudent(stu)}
                              className="rounded-md border border-neutral-400 bg-white p-1 text-black hover:bg-neutral-100"
                            >
                              <Award className="h-3 w-3" />
                            </button>
                            {stu.isManual && (
                              <>
                                <button
                                  type="button"
                                  title="Edit Name / Roll No."
                                  onClick={() => {
                                    setEditingManualId(stu.manualDbId || "");
                                    setManualRoll(String(stu.rollNumber));
                                    setManualName(stu.studentName);
                                    setManualFather(stu.fatherName);
                                    setShowManualForm(true);
                                  }}
                                  className="rounded-md border border-neutral-400 bg-white p-1 text-black hover:bg-neutral-100"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Remove Manual Row"
                                  onClick={() => handleDeleteManualStudent(stu)}
                                  className="rounded-md border border-neutral-400 bg-white p-1 text-black hover:bg-neutral-100"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="border border-black px-2.5 py-1.5 font-medium text-black">
                        {stu.fatherName}
                      </td>
                      {subjects.map((sub) => (
                        <td
                          key={sub}
                          className="border border-black p-1 text-center"
                        >
                          {blankPrintMode ? (
                            <div className="h-6 w-full" />
                          ) : (
                            <input
                              type="text"
                              value={marks[stu.id]?.[sub] ?? ""}
                              onChange={(e) =>
                                handleMarkChange(stu.id, sub, e.target.value)
                              }
                              placeholder="-"
                              className="w-full rounded bg-transparent py-1 text-center font-bold text-black outline-none focus:bg-neutral-100"
                            />
                          )}
                        </td>
                      ))}
                      <td className="border border-black bg-white px-2 py-1.5 text-center font-extrabold text-black">
                        {blankPrintMode
                          ? ""
                          : hasAnyMark
                          ? `${rowSum} / ${totalMaxPerStudent}`
                          : ""}
                      </td>
                      <td className="border border-black bg-white px-2 py-1.5 text-center font-extrabold text-black">
                        {blankPrintMode ? "" : rowPct ? `${rowPct}%` : ""}
                      </td>
                    </tr>
                  );
                })}

                {!blankPrintMode && (
                  <>
                    <tr className="bg-white font-bold text-black">
                      <td
                        colSpan={3}
                        className="border border-black px-2.5 py-2 text-right"
                      >
                        Pass Percentage (%)
                      </td>
                      {summary.subjectStats.map((st) => (
                        <td
                          key={st.subject}
                          className="border border-black px-2 py-2 text-center"
                        >
                          {st.entered > 0 ? `${st.passPct.toFixed(2)}%` : "-"}
                        </td>
                      ))}
                      <td
                        colSpan={2}
                        className="border border-black px-2 py-2"
                      />
                    </tr>
                    <tr className="bg-white font-bold text-black">
                      <td
                        colSpan={3}
                        className="border border-black px-2.5 py-2 text-right"
                      >
                        Subject Average (%)
                      </td>
                      {summary.subjectStats.map((st) => (
                        <td
                          key={st.subject}
                          className="border border-black px-2 py-2 text-center"
                        >
                          {st.entered > 0 ? `${st.avgPct.toFixed(2)}%` : "-"}
                        </td>
                      ))}
                      <td
                        colSpan={2}
                        className="border border-black px-2 py-2"
                      />
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>

          {/* Pure Black & White Class Summary */}
          {!blankPrintMode && (
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-black bg-white p-4 text-xs text-black sm:grid-cols-5">
              <div>
                <p className="font-semibold text-neutral-700">Total Students</p>
                <p className="font-extrabold text-black">{students.length}</p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Marks Obtained / Max</p>
                <p className="font-extrabold text-black">
                  {summary.totalObtainedAll} / {summary.totalMaxAll}
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Overall Class %</p>
                <p className="font-extrabold text-black">
                  {summary.overallPct}%
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Best Subject</p>
                <p className="font-extrabold text-black">{summary.bestSubject}</p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Lowest Subject</p>
                <p className="font-extrabold text-black">
                  {summary.lowestSubject}
                </p>
              </div>
            </div>
          )}

          {/* Official Signature Footer */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-6 px-2 pt-4 text-xs font-extrabold text-black">
            <span>PREPARED BY ____________________</span>
            <span>CHECKED BY ____________________</span>
            <span>PRINCIPAL ____________________</span>
          </div>
        </div>
      )}

      {/* Marks Card Preview Modal from Award Roll */}
      {previewStudent && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-4 shadow-2xl sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Marks Card — Roll No. {previewStudent.rollNumber} •{" "}
                {previewStudent.studentName}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewStudent(null)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <StudentReportCard referenceId={previewStudent.referenceId} />
          </div>
        </div>
      )}
    </div>
  );
}
