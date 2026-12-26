"use client";

import { useEffect, useMemo, useState } from "react";
import { cachedFetchJson, invalidateClientFetchCache } from "@/lib/client-fetch";
import { savedStudentToken } from "@/lib/student-device";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Download,
  Image as ImageIcon,
  Loader2,
  User,
  X,
} from "lucide-react";

interface StudentHomeworkItem {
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
  createdAt: string;
  completedByMe: boolean;
  completedAt: string | null;
}

function getHomeworkPhotos(hw: StudentHomeworkItem): string[] {
  if (Array.isArray(hw.photos) && hw.photos.length > 0) return hw.photos;
  return hw.photoData ? [hw.photoData] : [];
}

function formatDateLabel(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-");
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const mIdx = Number(m) - 1;
  return `${d} ${months[mIdx] || m} ${y}`;
}

export default function StudentHomeworkPanel() {
  const [items, setItems] = useState<StudentHomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [zoomGallery, setZoomGallery] = useState<{
    photos: string[];
    index: number;
    title: string;
    subject: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError("");
      try {
        const token = savedStudentToken();
        const headers = token ? { "x-emphss-student-token": token } : undefined;
        const data = await cachedFetchJson<{
          items?: StudentHomeworkItem[];
          error?: string;
        }>("/api/homework?scope=student", { ttlMs: 30_000, headers });
        if (cancelled) return;
        if (!data) {
          const res = await fetch("/api/homework?scope=student", {
            cache: "no-store",
            headers,
          });
          const fallback = await res.json().catch(() => ({}));
          if (cancelled) return;
          if (!res.ok) {
            setError(fallback.error || "Unable to load class homework.");
            setItems([]);
          } else {
            setItems(Array.isArray(fallback.items) ? fallback.items : []);
          }
        } else {
          setItems(Array.isArray(data.items) ? data.items : []);
        }
      } catch {
        if (!cancelled) setError("Network error while loading homework.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const hw of items) set.add(hw.subject);
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    if (subjectFilter === "ALL") return items;
    return items.filter((hw) => hw.subject === subjectFilter);
  }, [items, subjectFilter]);

  const completedCount = useMemo(
    () => items.filter((i) => i.completedByMe).length,
    [items]
  );

  async function handleToggleComplete(hwId: string) {
    setTogglingId(hwId);
    try {
      const token = savedStudentToken();
      const res = await fetch("/api/homework/complete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "x-emphss-student-token": token } : {}),
        },
        body: JSON.stringify({ homeworkId: hwId }),
      });
      const data = await res.json();
      if (res.ok) {
        invalidateClientFetchCache("/api/homework?scope=student");
        setItems((prev) =>
          prev.map((item) =>
            item.id === hwId
              ? {
                  ...item,
                  completedByMe: Boolean(data.completedByMe),
                  completedAt: data.completedAt ?? null,
                }
              : item
          )
        );
      }
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
        <p className="mt-2 text-xs font-medium text-slate-500">
          Loading Class Homework Diary...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Header Summary */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Class Homework Diary
              </h2>
              <p className="text-[11px] text-slate-500">
                Complete in your notebook &amp; tick Done so your teacher knows
              </p>
            </div>
          </div>
          {items.length > 0 && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-extrabold text-emerald-700">
              {completedCount}/{items.length} Done
            </span>
          )}
        </div>

        {/* Subject Filter Pills */}
        {subjects.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setSubjectFilter("ALL")}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                subjectFilter === "ALL"
                  ? "bg-[#0F2942] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All ({items.length})
            </button>
            {subjects.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSubjectFilter(sub)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  subjectFilter === sub
                    ? "bg-[#0F2942] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Homework Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <BookOpen className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-700">
            No Homework Assigned Yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            When your class teacher posts new homework, it will appear right here with a notification.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((hw) => {
            const hwPhotos = getHomeworkPhotos(hw);
            return (
            <div
              key={hw.id}
              className={`rounded-3xl border bg-white p-4 shadow-xs transition ${
                hw.completedByMe
                  ? "border-emerald-200 bg-emerald-50/20"
                  : "border-slate-200"
              }`}
            >
              {/* Top Meta Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-[#0F2942] px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                    {hw.subject}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    {formatDateLabel(hw.assignedDate)}
                  </span>
                  {hw.dueDate && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                      <Clock className="h-3 w-3" />
                      Due: {formatDateLabel(hw.dueDate)}
                    </span>
                  )}
                  {hwPhotos.length > 1 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10.5px] font-bold text-blue-800">
                      <ImageIcon className="h-3 w-3" />
                      {hwPhotos.length} Photos
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <User className="h-3 w-3" />
                  {hw.teacherName}
                </span>
              </div>

              {/* Topic & Instructions */}
              <h3 className="mt-2.5 text-sm sm:text-base font-extrabold text-[#0F2942]">
                {hw.topic}
              </h3>
              {hw.instructions && (
                <p className="mt-1.5 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                  {hw.instructions}
                </p>
              )}

              {/* Optional Attached Photo(s) */}
              {hwPhotos.length === 1 && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setZoomGallery({
                        photos: hwPhotos,
                        index: 0,
                        title: `${hw.subject} — ${hw.topic}`,
                        subject: hw.subject,
                      })
                    }
                    className="group relative block w-full max-w-xs overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      src={hwPhotos[0]}
                      alt={hw.topic}
                      className="max-h-52 w-full object-cover transition group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                      <ImageIcon className="h-3 w-3" />
                      Tap to Zoom
                    </span>
                  </button>
                </div>
              )}

              {hwPhotos.length > 1 && (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {hwPhotos.map((src, idx) => (
                    <button
                      key={`${hw.id}-img-${idx}`}
                      type="button"
                      onClick={() =>
                        setZoomGallery({
                          photos: hwPhotos,
                          index: idx,
                          title: `${hw.subject} — ${hw.topic}`,
                          subject: hw.subject,
                        })
                      }
                      className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-left"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        loading="lazy"
                        decoding="async"
                        fetchPriority="low"
                        src={src}
                        alt={`${hw.topic} photo ${idx + 1}`}
                        className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                        {idx + 1}/{hwPhotos.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Action: Mark Completed in Notebook */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={togglingId === hw.id}
                  onClick={() => handleToggleComplete(hw.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition active:scale-[0.98] disabled:opacity-60 ${
                    hw.completedByMe
                      ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                      : "border border-slate-300 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                  }`}
                >
                  {togglingId === hw.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : hw.completedByMe ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-400" />
                  )}
                  <span>
                    {hw.completedByMe
                      ? "Completed in Notebook ✓"
                      : "Mark Done in Notebook"}
                  </span>
                </button>

                {hwPhotos.length === 1 && (
                  <a
                    href={hwPhotos[0]}
                    download={`EMPHSS-Homework-${hw.subject}.jpg`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save Photo</span>
                  </a>
                )}

                {hwPhotos.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setZoomGallery({
                        photos: hwPhotos,
                        index: 0,
                        title: `${hw.subject} — ${hw.topic}`,
                        subject: hw.subject,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-amber-600" />
                    <span>View {hwPhotos.length} Photos</span>
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Multi-Photo Zoom Modal */}
      {zoomGallery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4 backdrop-blur-xs"
          onClick={() => setZoomGallery(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0F2942] truncate">
                  {zoomGallery.title}
                </p>
                {zoomGallery.photos.length > 1 && (
                  <p className="text-[11px] font-semibold text-slate-500">
                    Photo {zoomGallery.index + 1} of {zoomGallery.photos.length}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={zoomGallery.photos[zoomGallery.index]}
                  download={`EMPHSS-Homework-${zoomGallery.subject}-${zoomGallery.index + 1}.jpg`}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => setZoomGallery(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex items-center justify-center rounded-2xl bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomGallery.photos[zoomGallery.index]}
                alt={`${zoomGallery.title} (${zoomGallery.index + 1})`}
                className="max-h-[70vh] w-full rounded-2xl object-contain"
              />
              {zoomGallery.photos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setZoomGallery((prev) =>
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
                      setZoomGallery((prev) =>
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

            {zoomGallery.photos.length > 1 && (
              <div className="mt-2.5 flex justify-center gap-1.5 overflow-x-auto pb-1">
                {zoomGallery.photos.map((thumb, idx) => (
                  <button
                    key={`stu-lb-${idx}`}
                    type="button"
                    onClick={() =>
                      setZoomGallery((prev) =>
                        prev ? { ...prev, index: idx } : null
                      )
                    }
                    className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      idx === zoomGallery.index
                        ? "border-[#0F2942] ring-2 ring-amber-400/60"
                        : "border-slate-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt={`Photo ${idx + 1}`}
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
