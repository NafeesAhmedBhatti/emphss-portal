"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CLASS_ORDER, formatDateDMY, getSubjectsForClass } from "@/lib/constants";
import { compressStudentPhotoFile } from "@/lib/compress-photo";
import { CustomSelect } from "@/components/CustomSelect";

interface CompletionRow {
  studentId: string;
  referenceId: string;
  studentName: string;
  rollNumber: number;
  completedAt: string;
}

interface TeacherHomeworkItem {
  id: string;
  className: string;
  subject: string;
  topic: string;
  instructions: string;
  photoData: string | null;
  assignedDate: string;
  dueDate: string | null;
  teacherName: string;
  completedCount: number;
  completions: CompletionRow[];
}

interface TeacherHomeworkPanelProps {
  allowedClasses: string[];
  schoolWide?: boolean;
}

export default function TeacherHomeworkPanel({
  allowedClasses,
  schoolWide = false,
}: TeacherHomeworkPanelProps) {
  const classOptions = schoolWide
    ? [...CLASS_ORDER]
    : allowedClasses.length > 0
      ? allowedClasses
      : [...CLASS_ORDER];

  const [className, setClassName] = useState(classOptions[0] || "Class 6th");
  const subjectList = getSubjectsForClass(className);
  const [subject, setSubject] = useState(subjectList[0] || "English");
  const [assignedDate, setAssignedDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [items, setItems] = useState<TeacherHomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const subs = getSubjectsForClass(className);
    if (subs.length > 0 && !subs.includes(subject)) {
      setSubject(subs[0]);
    }
  }, [className, subject]);

  async function loadHomework() {
    setLoading(true);
    try {
      const res = await fetch("/api/homework", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHomework();
  }, []);

  async function handlePhotoPick(file: File | null) {
    if (!file) return;
    setCompressing(true);
    setFeedback(null);
    try {
      const compressed = await compressStudentPhotoFile(file);
      setPhotoData(compressed);
    } catch {
      setFeedback({ type: "err", text: "Could not process image. Try a JPG/PNG." });
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/homework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className,
          subject,
          topic,
          instructions,
          photoData,
          assignedDate,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to post homework." });
      } else {
        setFeedback({
          type: "ok",
          text: `Homework sent to ${className} & notification dispatched!`,
        });
        setTopic("");
        setInstructions("");
        setDueDate("");
        setPhotoData(null);
        await loadHomework();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this homework assignment?")) return;
    const res = await fetch(`/api/homework?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      {/* Assign Class Homework Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Assign Class Homework
            </h2>
            <p className="text-xs text-slate-500">
              Sends directly to all ID-registered students of the selected class with a short alert
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Class
            </label>
            <CustomSelect
              ariaLabel="Select Class"
              value={className}
              onChange={(val) => setClassName(val)}
              options={classOptions.map((c) => ({ value: c, label: c }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Subject
            </label>
            <CustomSelect
              ariaLabel="Select Subject"
              value={subject}
              onChange={(val) => setSubject(val)}
              options={subjectList.map((s) => ({ value: s, label: s }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Homework Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-600" />
              <input
                type="date"
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
                className="h-10.5 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-bold text-[#0F2942] shadow-2xs transition-colors focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Submission Date (Optional)
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-600" />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10.5 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-bold text-[#0F2942] shadow-2xs transition-colors focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
            Topic / Heading (Shown in Student Notification)
          </label>
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Chapter 5: Fractions — Exercise 5.2 (Notebook Work)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
            Homework Instructions (Write in Notebook / Prepare for Test)
          </label>
          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Write clear instructions for students & parents (e.g., Write Q1 to Q5 neatly in Maths fair notebook and learn tables 2 to 15)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#0F2942] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Optional Photo Attachment */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100">
              {compressing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4 text-amber-600" />
              )}
              <span>{photoData ? "Change Photo" : "Attach Worksheet / Board Photo"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoPick(e.target.files?.[0] ?? null)}
              />
            </label>
            {photoData && (
              <button
                type="button"
                onClick={() => setPhotoData(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || compressing}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-amber-300 shadow-sm hover:bg-[#163B5E] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Send Homework to {className}</span>
          </button>
        </div>

        {photoData && (
          <div className="pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoData}
              alt="Homework attachment preview"
              className="max-h-40 rounded-2xl border border-slate-200 object-cover"
            />
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      {/* Posted Homework History & Student Completion Tracker */}
      <div className="space-y-3">
        <h3 className="font-heading text-sm font-extrabold text-[#0F2942] px-1">
          Recent Class Homework &amp; Student Completion ({items.length})
        </h3>

        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#0F2942]" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            No homework posted yet for your classes.
          </div>
        ) : (
          items.map((hw) => {
            const isExpanded = expandedId === hw.id;
            return (
              <div
                key={hw.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                        {hw.className}
                      </span>
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10.5px] font-bold text-blue-800">
                        {hw.subject}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-500">
                        <Calendar className="h-3 w-3" />
                        {formatDateDMY(hw.assignedDate)}
                      </span>
                      {hw.dueDate && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-700">
                          <Clock className="h-3 w-3" />
                          Due {formatDateDMY(hw.dueDate)}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold text-[#0F2942]">
                      {hw.topic}
                    </h4>
                    {hw.instructions && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {hw.instructions}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : hw.id)
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{hw.completedCount} Done</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(hw.id)}
                      title="Delete Homework"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    {hw.completions.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        No students have marked this homework completed yet.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {hw.completions.map((c) => (
                          <span
                            key={c.studentId}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[11px] font-bold text-emerald-900"
                          >
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            #{c.rollNumber} {c.studentName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
