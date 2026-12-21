"use client";

import { useEffect, useState } from "react";
import { Bell, ChevronDown, ChevronUp, Lock, Pin } from "lucide-react";

interface StaffNotice {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
}

export function TeacherStaffNoticesBoard() {
  const [notices, setNotices] = useState<StaffNotice[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/teacher/notices", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { notices: [] }))
      .then((d) => {
        if (active) {
          setNotices(Array.isArray(d.notices) ? d.notices : []);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded) return null;

  // Compact single-line strip when no active circulars (keeps Home clutter-free!)
  if (notices.length === 0) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-extrabold text-[#0F2942]">
            Staff Notice Board
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
          No active circulars
        </span>
      </div>
    );
  }

  const visibleNotices = expanded ? notices : notices.slice(0, 1);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-100/70"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F2942] text-amber-300">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <h2 className="truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
            Staff Notice Board
          </h2>
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
            {notices.length}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold text-slate-600">
            <Lock className="h-2.5 w-2.5" />
            Staff Only
          </span>
          {notices.length > 1 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0F2942]">
              <span>{expanded ? "Less" : `+${notices.length - 1} more`}</span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
          )}
        </div>
      </button>

      <ul className="divide-y divide-slate-100">
        {visibleNotices.map((n) => (
          <li key={n.id} className="px-3.5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {n.isPinned && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                    <Pin className="h-2.5 w-2.5" />
                    Pinned
                  </span>
                )}
                <h3 className="truncate font-heading text-xs sm:text-sm font-extrabold text-[#0F2942]">
                  {n.title}
                </h3>
              </div>
              <span className="shrink-0 text-[10.5px] font-semibold text-slate-400">
                {new Date(n.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
              {n.content}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
