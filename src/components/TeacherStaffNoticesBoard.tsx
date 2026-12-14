"use client";

import { useEffect, useState } from "react";
import { Bell, Lock, Pin } from "lucide-react";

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

  return (
    <div className="overflow-hidden rounded-3xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-white to-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-amber-100 bg-[#0F2942] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-amber-400" />
          <h2 className="font-heading text-xs font-extrabold tracking-wide uppercase sm:text-sm">
            Staff Notice Board (Teachers Only)
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
          <Lock className="h-3 w-3" />
          Private
        </span>
      </div>

      {notices.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">
          No private staff notices right now. Admin notices for teachers (reporting dates, result deadlines, meetings) will appear here.
        </p>
      ) : (
        <ul className="divide-y divide-amber-100/80">
          {notices.map((n) => (
            <li key={n.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {n.isPinned && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                      <Pin className="h-2.5 w-2.5" />
                      Pinned
                    </span>
                  )}
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    {n.title}
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-400">
                  {new Date(n.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700 sm:text-sm">
                {n.content}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
