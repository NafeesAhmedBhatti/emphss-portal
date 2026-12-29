"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Search,
  Trash2,
  User,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import {
  HomeworkPhotoLightbox,
  type HomeworkLightboxState,
} from "@/components/HomeworkPhotoLightbox";
import { formatDateDMY } from "@/lib/constants";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";

interface HomeworkItem {
  id: string;
  className: string;
  subject: string;
  topic: string;
  instructions: string;
  photoData?: string | null;
  photos?: string[];
  assignedDate: string;
  dueDate: string | null;
  teacherName: string;
  completedCount?: number;
  createdAt: string;
}

function getHomeworkPhotos(hw: HomeworkItem): string[] {
  if (Array.isArray(hw.photos) && hw.photos.length > 0) return hw.photos;
  return hw.photoData ? [hw.photoData] : [];
}

export function AdminHomeworkMonitorClient() {
  const visibleClasses = useVisibleClassOptions();
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<HomeworkLightboxState | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/homework", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => {
        if (active) setItems(Array.isArray(d.items) ? d.items : []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(id: string) {
    if (!window.confirm("Remove this homework post permanently?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/homework?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setItems((prev) => prev.filter((x) => x.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (classFilter !== "All" && item.className !== classFilter) return false;
      if (q) {
        return `${item.className} ${item.subject} ${item.topic} ${item.teacherName}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [items, classFilter, search]);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
          <BookOpen className="h-3 w-3" />
          Academics Monitor
        </span>
        <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
          School Homework Diary ({items.length})
        </h1>
        <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
          Inspect daily homework assigned across all classes and track student completion counts.
        </p>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs sm:flex-row sm:items-center sm:p-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject, topic, or teacher..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
          />
        </div>
        <div className="w-full sm:w-52">
          <CustomSelect
            ariaLabel="Filter Homework by Class"
            value={classFilter}
            onChange={setClassFilter}
            size="sm"
            align="right"
            options={[
              { value: "All", label: "All Classes" },
              ...visibleClasses.map((c) => ({
                value: c,
                label:
                  c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                    ? c
                    : `Class ${c}`,
              })),
            ]}
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading homework diary...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs font-semibold text-slate-500">
          No homework entries found for the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((hw) => {
            const hwPhotos = getHomeworkPhotos(hw);
            return (
            <div
              key={hw.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                      {hw.className.startsWith("Class ") ||
                      hw.className === "Nursery" ||
                      hw.className === "LKG" ||
                      hw.className.startsWith("UKG")
                        ? hw.className
                        : `Class ${hw.className}`}
                    </span>
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
                      {hw.subject}
                    </span>
                    {hwPhotos.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                        <ImageIcon className="h-3 w-3" />
                        {hwPhotos.length} {hwPhotos.length === 1 ? "Photo" : "Photos"}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === hw.id}
                    onClick={() => void handleDelete(hw.id)}
                    title="Delete Homework"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <h3 className="font-heading mt-2 text-sm font-extrabold text-[#0F2942]">
                  {hw.topic}
                </h3>
                {hw.instructions && (
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-slate-600">
                    {hw.instructions}
                  </p>
                )}

                {hwPhotos.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {hwPhotos.map((src, idx) => (
                      <button
                        key={`${hw.id}-adm-p-${idx}`}
                        type="button"
                        onClick={() =>
                          setLightbox({
                            photos: hwPhotos,
                            index: idx,
                            title: `${hw.className} • ${hw.subject} — ${hw.topic}`,
                          })
                        }
                        className="group relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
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
                          <span className="absolute bottom-0.5 right-0.5 rounded bg-slate-900/75 px-1 text-[9px] font-bold text-white">
                            {idx + 1}/{hwPhotos.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-amber-600" />
                  {hw.teacherName}
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateDMY(hw.assignedDate)}
                  </span>
                  {typeof hw.completedCount === "number" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      {hw.completedCount} Done
                    </span>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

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
