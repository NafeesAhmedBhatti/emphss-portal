"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Image as ImageIcon,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { CLASS_ORDER, formatDateDMY, getSubjectsForClass } from "@/lib/constants";
import {
  prepareHdHomeworkPhotoBlob,
  type PreparedHdHomeworkPhoto,
} from "@/lib/compress-photo";
import {
  MAX_HOMEWORK_PHOTOS,
  type SignedHomeworkUpload,
} from "@/lib/homework-photos";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import {
  HomeworkPhotoLightbox,
  type HomeworkLightboxState,
} from "@/components/HomeworkPhotoLightbox";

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
  teacherId?: string;
  formTeacherClass?: string | null;
  canMonitorAll?: boolean;
}

export default function TeacherHomeworkPanel({
  allowedClasses,
  isAdmin,
  teacherId,
  formTeacherClass,
  canMonitorAll = false,
}: TeacherHomeworkPanelProps) {
  // Respect the active teacher's assigned classes even when Admin previews their profile!
  const classOptions = CLASS_ORDER.filter((cls) =>
    teacherId && allowedClasses.length > 0
      ? allowedClasses.includes(cls)
      : isAdmin || allowedClasses.includes(cls)
  );
  const [selectedClass, setClassName] = useState("");
  const className =
    classOptions.find((cls) => cls === selectedClass) ?? classOptions[0] ?? "";
  const subjectList = getSubjectsForClass(className);
  const [chosenSubject, setSubject] = useState(subjectList[0] || "English");
  const subject = subjectList.includes(chosenSubject)
    ? chosenSubject
    : subjectList[0] || "English";
  const [assignedDate, setAssignedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [draftPhotos, setDraftPhotos] = useState<PreparedHdHomeworkPhoto[]>([]);
  const draftPhotosRef = useRef<PreparedHdHomeworkPhoto[]>([]);
  const [compressingProgress, setCompressingProgress] = useState<string | null>(
    null
  );
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<HomeworkLightboxState | null>(null);
  const [monitorView, setMonitorView] = useState<"mine" | "all">(
    canMonitorAll ? "all" : "mine"
  );

  const [items, setItems] = useState<TeacherHomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingPhotoHwId, setUpdatingPhotoHwId] = useState<string | null>(null);
  const [updatingPhotoMsg, setUpdatingPhotoMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const compressing = compressingProgress !== null;

  useEffect(() => {
    draftPhotosRef.current = draftPhotos;
  }, [draftPhotos]);

  useEffect(() => {
    return () => {
      for (const p of draftPhotosRef.current) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  async function loadHomework(
    activeTeacherId = teacherId,
    activeView = canMonitorAll ? monitorView : "mine"
  ) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (activeTeacherId) qs.set("teacherId", activeTeacherId);
      if (canMonitorAll) qs.set("view", activeView);
      const endpoint = qs.toString()
        ? `/api/homework?${qs.toString()}`
        : "/api/homework";
      const res = await fetch(endpoint, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const view = canMonitorAll ? monitorView : "mine";
    const timer = window.setTimeout(() => void loadHomework(teacherId, view), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, canMonitorAll, monitorView]);

  async function handlePhotosPick(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = MAX_HOMEWORK_PHOTOS - draftPhotos.length;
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
    const prepared: PreparedHdHomeworkPhoto[] = [];
    let failedCount = 0;

    try {
      for (let i = 0; i < toProcess.length; i += 1) {
        setCompressingProgress(
          toProcess.length > 1
            ? `Preparing HD photo ${i + 1}/${toProcess.length}...`
            : "Preparing HD photo..."
        );
        try {
          const item = await prepareHdHomeworkPhotoBlob(toProcess[i]);
          prepared.push(item);
        } catch {
          failedCount += 1;
        }
      }

      if (prepared.length > 0) {
        setDraftPhotos((prev) =>
          [...prev, ...prepared].slice(0, MAX_HOMEWORK_PHOTOS)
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
    setDraftPhotos((prev) => {
      const removed = prev[index];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((_, idx) => idx !== index);
    });
  }

  function clearAllDraftPhotos() {
    setDraftPhotos((prev) => {
      for (const p of prev) URL.revokeObjectURL(p.previewUrl);
      return [];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setUploadStatus(null);
    try {
      const uploadedPhotos: SignedHomeworkUpload[] = [];
      const fallbackDataUrls: string[] = [];

      // Upload each photo individually as raw HD binary to Cloudflare R2 (zero blur, zero 4.5MB bundle limit!)
      for (let i = 0; i < draftPhotos.length; i += 1) {
        const photo = draftPhotos[i];
        setUploadStatus(
          draftPhotos.length > 1
            ? `Uploading HD photo ${i + 1}/${draftPhotos.length}...`
            : "Uploading HD photo..."
        );
        const fd = new FormData();
        fd.append("file", photo.blob, photo.fileName);
        const upRes = await fetch("/api/homework/upload", {
          method: "POST",
          body: fd,
        });
        const upJson = await upRes.json().catch(() => ({}));
        if (!upRes.ok) {
          setFeedback({
            type: "err",
            text:
              upJson.error ||
              `Photo ${i + 1} failed to upload. Please try again.`,
          });
          return;
        }
        if (upJson.uploaded) {
          uploadedPhotos.push(upJson.uploaded as SignedHomeworkUpload);
        } else if (typeof upJson.fallbackDataUrl === "string") {
          fallbackDataUrls.push(upJson.fallbackDataUrl);
        }
      }

      setUploadStatus("Sending homework...");
      const res = await fetch("/api/homework", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className,
          subject,
          topic,
          instructions,
          uploadedPhotos,
          photos: fallbackDataUrls,
          assignedDate,
          dueDate: dueDate || null,
          ...(isAdmin && teacherId ? { teacherId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Failed to post homework.",
        });
      } else {
        const totalAttached = uploadedPhotos.length + fallbackDataUrls.length;
        const countLabel =
          totalAttached > 1
            ? ` with ${totalAttached} HD photos`
            : totalAttached === 1
              ? " with 1 HD photo"
              : "";
        setFeedback({
          type: "ok",
          text: `Homework${countLabel} sent to ${className} & notification dispatched!`,
        });
        setTopic("");
        setInstructions("");
        setDueDate("");
        clearAllDraftPhotos();
        await loadHomework(teacherId, canMonitorAll ? monitorView : "mine");
      }
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
      setUploadStatus(null);
    }
  }

  async function handleReplaceExistingPhotos(
    hw: TeacherHomeworkItem,
    fileList: FileList | null
  ) {
    if (!fileList || fileList.length === 0) return;
    const picked = Array.from(fileList).slice(0, MAX_HOMEWORK_PHOTOS);
    setUpdatingPhotoHwId(hw.id);
    setFeedback(null);
    try {
      const uploadedPhotos: SignedHomeworkUpload[] = [];
      const fallbackDataUrls: string[] = [];

      for (let i = 0; i < picked.length; i += 1) {
        setUpdatingPhotoMsg(
          picked.length > 1
            ? `Uploading Full HD ${i + 1}/${picked.length}...`
            : "Uploading Full HD..."
        );
        const prepared = await prepareHdHomeworkPhotoBlob(picked[i]);
        try {
          const fd = new FormData();
          fd.append("file", prepared.blob, prepared.fileName);
          const upRes = await fetch("/api/homework/upload", {
            method: "POST",
            body: fd,
          });
          const upJson = await upRes.json().catch(() => ({}));
          if (!upRes.ok) {
            setFeedback({
              type: "err",
              text: upJson.error || `Photo ${i + 1} failed to upload.`,
            });
            return;
          }
          if (upJson.uploaded) {
            uploadedPhotos.push(upJson.uploaded as SignedHomeworkUpload);
          } else if (typeof upJson.fallbackDataUrl === "string") {
            fallbackDataUrls.push(upJson.fallbackDataUrl);
          }
        } finally {
          URL.revokeObjectURL(prepared.previewUrl);
        }
      }

      setUpdatingPhotoMsg("Saving HD photos...");
      const res = await fetch("/api/homework", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: hw.id,
          uploadedPhotos,
          photos: fallbackDataUrls,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Could not update homework photos.",
        });
        return;
      }

      const freshPhotos = Array.isArray(json.photos) ? json.photos : [];
      setItems((prev) =>
        prev.map((item) =>
          item.id === hw.id
            ? {
                ...item,
                photoData: freshPhotos[0] ?? null,
                photos: freshPhotos,
              }
            : item
        )
      );
      setFeedback({
        type: "ok",
        text: `${hw.className} (${hw.subject}) homework updated with ${freshPhotos.length} original Full HD ${freshPhotos.length === 1 ? "photo" : "photos"}!`,
      });
    } catch {
      setFeedback({
        type: "err",
        text: "Could not read or upload the selected image. Please choose JPG, PNG, or WebP.",
      });
    } finally {
      setUpdatingPhotoHwId(null);
      setUpdatingPhotoMsg(null);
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

  const cleanFormClass =
    formTeacherClass && formTeacherClass !== "None" ? formTeacherClass : null;
  const scopeSubtitle =
    canMonitorAll && monitorView === "all"
      ? "Monitoring all classes across school"
      : cleanFormClass
        ? `Showing only your posted homework & Form Class (${cleanFormClass}) diary`
        : "Showing only homework posted by you";

  return (
    <div className="space-y-5">
      {/* Assign Class Homework Form */}
      {className && (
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
                Sends directly to all ID-registered students of the selected
                class with Full-HD readable photo support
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
              placeholder="Write clear instructions for students & parents (e.g., Write Q1 to Q5 neatly in fair notebook and revise)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Crystal-Clear Full-HD Multi-Photo Attachment (up to 6 photos) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {draftPhotos.length < MAX_HOMEWORK_PHOTOS && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 active:scale-[0.98] transition">
                    {compressing ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
                    ) : draftPhotos.length > 0 ? (
                      <Plus className="h-4 w-4 text-amber-600" />
                    ) : (
                      <Camera className="h-4 w-4 text-amber-600" />
                    )}
                    <span>
                      {compressing
                        ? compressingProgress
                        : draftPhotos.length > 0
                          ? `Add More HD Photos (${draftPhotos.length}/${MAX_HOMEWORK_PHOTOS})`
                          : `Attach HD Photos (Up to ${MAX_HOMEWORK_PHOTOS})`}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={compressing || saving}
                      className="hidden"
                      onChange={(e) => {
                        void handlePhotosPick(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}

                {draftPhotos.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                    <ImageIcon className="h-3 w-3" />
                    {draftPhotos.length}/{MAX_HOMEWORK_PHOTOS} Full HD Ready
                  </span>
                )}

                {draftPhotos.length > 1 && (
                  <button
                    type="button"
                    onClick={clearAllDraftPhotos}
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
                <span>
                  {uploadStatus || `Send Homework to ${className}`}
                </span>
              </button>
            </div>

            {draftPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 pt-1">
                {draftPhotos.map((p, idx) => (
                  <div
                    key={p.previewUrl}
                    className="group relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          photos: draftPhotos.map((x) => x.previewUrl),
                          index: idx,
                          title: topic.trim() || `${subject} Homework Preview`,
                          downloadPrefix: `EMPHSS-${subject}`,
                        })
                      }
                      className="h-full w-full block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.previewUrl}
                        alt={`Homework attachment ${idx + 1}`}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    </button>
                    <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/80 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                      {idx + 1} · HD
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
        </form>
      )}

      {/* Posted Homework History & Student Completion Tracker */}
      <div className="space-y-3">
        {feedback && (
          <div
            className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Recent Class Homework &amp; Student Completion ({items.length})
            </h3>
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {scopeSubtitle}
            </p>
          </div>
          {canMonitorAll && (
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setMonitorView("mine")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  monitorView === "mine"
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                My Homework
              </button>
              <button
                type="button"
                onClick={() => setMonitorView("all")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  monitorView === "all"
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                All School
              </button>
            </div>
          )}
        </div>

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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5 min-w-0 flex-1">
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
                          {hwPhotos.length}{" "}
                          {hwPhotos.length === 1 ? "Photo" : "Photos"}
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
                                downloadPrefix: `EMPHSS-${hw.subject}`,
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

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0 shrink-0">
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
                    {hw.canDelete && (
                      <label
                        title="Replace with original Full HD photos (keeps topic & Done counts)"
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 ${
                          updatingPhotoHwId === hw.id ? "opacity-70 pointer-events-none" : ""
                        }`}
                      >
                        {updatingPhotoHwId === hw.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Camera className="h-3.5 w-3.5 text-amber-700" />
                        )}
                        <span>
                          {updatingPhotoHwId === hw.id
                            ? updatingPhotoMsg || "Updating..."
                            : "Update HD Photo"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={updatingPhotoHwId !== null}
                          className="hidden"
                          onChange={(e) => {
                            void handleReplaceExistingPhotos(hw, e.target.files);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                    {hw.canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(hw.id)}
                        title="Delete Homework"
                        className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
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

      {/* Interactive Full-HD Multi-Photo Zoom Lightbox */}
      <HomeworkPhotoLightbox
        lightbox={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={(idx) =>
          setLightbox((prev) => (prev ? { ...prev, index: idx } : null))
        }
      />
    </div>
  );
}
