"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Image as ImageIcon,
  Loader2,
  Plus,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CLASS_ORDER, formatDateDMY, getSubjectsForClass } from "@/lib/constants";
import { compressHomeworkPhotoFile } from "@/lib/compress-photo";
import { MAX_HOMEWORK_PHOTOS } from "@/lib/homework-photos";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";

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
  photos?: string[];
  assignedDate: string;
  dueDate: string | null;
  teacherName: string;
  canDelete: boolean;
  completedCount: number;
  completions: CompletionRow[];
}

function getItemPhotos(hw: { photos?: string[]; photoData: string | null }): string[] {
  if (Array.isArray(hw.photos) && hw.photos.length > 0) return hw.photos;
  return hw.photoData ? [hw.photoData] : [];
}

interface TeacherHomeworkPanelProps {
  allowedClasses: string[];
  isAdmin: boolean;
}

export default function TeacherHomeworkPanel({
  allowedClasses,
  isAdmin,
}: TeacherHomeworkPanelProps) {
  const classOptions = CLASS_ORDER.filter(cls => isAdmin || allowedClasses.includes(cls));
  const [selectedClass, setClassName] = useState("");
  const className = classOptions.find(cls => cls === selectedClass) ?? classOptions[0] ?? "";
  const subjectList = getSubjectsForClass(className);
  const [chosenSubject, setSubject] = useState(subjectList[0] || "English");
  const subject = subjectList.includes(chosenSubject) ? chosenSubject : subjectList[0] || "English";
  const [assignedDate, setAssignedDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [compressingProgress, setCompressingProgress] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{
    photos: string[];
    index: number;
    title: string;
  } | null>(null);

  const [items, setItems] = useState<TeacherHomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const compressing = compressingProgress !== null;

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
    const timer = window.setTimeout(() => void loadHomework(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function handlePhotosPick(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = MAX_HOMEWORK_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setFeedback({
        type: "err",
        text: `Maximum ${MAX_HOMEWORK_PHOTOS} photos allowed per homework.`,
      });
      return;
    }

    const picked = Array.from(fileList);
    const toProcess = picked.slice(0, remainingSlots);
    const skippedCount = picked.length - toProcess.length;

    setFeedback(null);
    const newlyCompressed: string[] = [];
    let failedCount = 0;

    try {
      for (let i = 0; i < toProcess.length; i += 1) {
        setCompressingProgress(
          toProcess.length > 1
            ? `Processing photo ${i + 1}/${toProcess.length}...`
            : "Processing photo..."
        );
        try {
          const compressed = await compressHomeworkPhotoFile(toProcess[i]);
          newlyCompressed.push(compressed);
        } catch {
          failedCount += 1;
        }
      }

      if (newlyCompressed.length > 0) {
        setPhotos((prev) =>
          [...prev, ...newlyCompressed].slice(0, MAX_HOMEWORK_PHOTOS)
        );
      }

      if (failedCount > 0 || skippedCount > 0) {
        const notes: string[] = [];
        if (skippedCount > 0) {
          notes.push(
            `Only ${MAX_HOMEWORK_PHOTOS} photos can be attached per homework (${skippedCount} extra skipped).`
          );
        }
        if (failedCount > 0) {
          notes.push(
            `${failedCount} file(s) could not be read — please choose JPG, PNG, or WebP images.`
          );
        }
        setFeedback({ type: "err", text: notes.join(" ") });
      }
    } finally {
      setCompressingProgress(null);
    }
  }

  function handleRemovePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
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
          photos,
          photoData: photos[0] ?? null,
          assignedDate,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to post homework." });
      } else {
        const countLabel =
          photos.length > 1
            ? ` with ${photos.length} photos`
            : photos.length === 1
              ? " with 1 photo"
              : "";
        setFeedback({
          type: "ok",
          text: `Homework${countLabel} sent to ${className} & notification dispatched!`,
        });
        setTopic("");
        setInstructions("");
        setDueDate("");
        setPhotos([]);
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
      {className && <form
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
            <RoyalDatePicker
              ariaLabel="Homework Assigned Date"
              value={assignedDate}
              onChange={setAssignedDate}
              size="sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Submission Date (Optional)
            </label>
            <RoyalDatePicker
              ariaLabel="Homework Submission Date"
              value={dueDate}
              onChange={setDueDate}
              min={assignedDate}
              placeholder="Optional"
              clearable
              size="sm"
              align="right"
            />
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

        {/* Optional Multi-Photo Attachment (up to 6 photos at once) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {photos.length < MAX_HOMEWORK_PHOTOS && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 active:scale-[0.98] transition">
                  {compressing ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
                  ) : photos.length > 0 ? (
                    <Plus className="h-4 w-4 text-amber-600" />
                  ) : (
                    <Camera className="h-4 w-4 text-amber-600" />
                  )}
                  <span>
                    {compressing
                      ? compressingProgress
                      : photos.length > 0
                        ? `Add More Photos (${photos.length}/${MAX_HOMEWORK_PHOTOS})`
                        : `Attach Photos (Up to ${MAX_HOMEWORK_PHOTOS})`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={compressing}
                    className="hidden"
                    onChange={(e) => {
                      void handlePhotosPick(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}

              {photos.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">
                  <ImageIcon className="h-3 w-3" />
                  {photos.length}/{MAX_HOMEWORK_PHOTOS} Selected
                </span>
              )}

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPhotos([])}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear All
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

          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 pt-1">
              {photos.map((src, idx) => (
                <div
                  key={`${idx}-${src.slice(-16)}`}
                  className="group relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        photos,
                        index: idx,
                        title: topic.trim() || `${subject} Homework Preview`,
                      })
                    }
                    className="h-full w-full block"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Homework attachment ${idx + 1}`}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                  </button>
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    title={`Remove photo ${idx + 1}`}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow-sm hover:bg-rose-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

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
      </form>}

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
            const hwPhotos = getItemPhotos(hw);
            return (
              <div
                key={hw.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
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
                      {hwPhotos.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                          <ImageIcon className="h-3 w-3" />
                          {hwPhotos.length} {hwPhotos.length === 1 ? "Photo" : "Photos"}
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

                    {hwPhotos.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 pt-0.5">
                        {hwPhotos.map((src, idx) => (
                          <button
                            key={`${hw.id}-p-${idx}`}
                            type="button"
                            onClick={() =>
                              setLightbox({
                                photos: hwPhotos,
                                index: idx,
                                title: `${hw.className} • ${hw.subject} — ${hw.topic}`,
                              })
                            }
                            className="group relative h-16 w-16 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              loading="lazy"
                              decoding="async"
                              src={src}
                              alt={`${hw.topic} photo ${idx + 1}`}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                            {hwPhotos.length > 1 && (
                              <span className="absolute bottom-1 right-1 rounded bg-slate-900/75 px-1 text-[9px] font-bold text-white">
                                {idx + 1}/{hwPhotos.length}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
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
                    {hw.canDelete && <button
                      type="button"
                      onClick={() => handleDelete(hw.id)}
                      title="Delete Homework"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>}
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

      {/* Multi-Photo Zoom Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4 backdrop-blur-xs"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#0F2942]">
                  {lightbox.title}
                </p>
                {lightbox.photos.length > 1 && (
                  <p className="text-[11px] font-semibold text-slate-500">
                    Photo {lightbox.index + 1} of {lightbox.photos.length}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center justify-center rounded-2xl bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightbox.photos[lightbox.index]}
                alt={`${lightbox.title} (${lightbox.index + 1})`}
                className="max-h-[72vh] w-full rounded-2xl object-contain"
              />
              {lightbox.photos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index:
                                (prev.index - 1 + prev.photos.length) %
                                prev.photos.length,
                            }
                          : null
                      )
                    }
                    className="absolute left-2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() =>
                      setLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index + 1) % prev.photos.length,
                            }
                          : null
                      )
                    }
                    className="absolute right-2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {lightbox.photos.length > 1 && (
              <div className="mt-2.5 flex justify-center gap-1.5 overflow-x-auto pb-1">
                {lightbox.photos.map((thumb, idx) => (
                  <button
                    key={`lb-${idx}`}
                    type="button"
                    onClick={() =>
                      setLightbox((prev) => (prev ? { ...prev, index: idx } : null))
                    }
                    className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      idx === lightbox.index
                        ? "border-[#0F2942] ring-2 ring-amber-400/60"
                        : "border-slate-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt={`Thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
