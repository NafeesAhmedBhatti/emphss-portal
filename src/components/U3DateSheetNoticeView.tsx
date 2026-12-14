"use client";

import { useMemo, useState } from "react";
import { Calendar, Clock } from "lucide-react";
import {
  parseDateSheetContent,
  type ParsedDateSheet,
} from "@/lib/datesheet-parser";

// Default Verified Date Sheet: U3 Examination – December 2026 (Classes LKG to 3rd)
const DEFAULT_LKG_TO_3RD_SHEET: ParsedDateSheet = {
  timing: "09:00 AM",
  dates: [
    { day: "Thursday", date: "10-12-2026" },
    { day: "Friday", date: "11-12-2026" },
    { day: "Saturday", date: "12-12-2026" },
    { day: "Monday", date: "14-12-2026" },
    { day: "Tuesday", date: "15-12-2026" },
    { day: "Wednesday", date: "16-12-2026" },
    { day: "Thursday", date: "17-12-2026" },
  ],
  classes: [
    {
      className: "LKG",
      papers: {
        "10-12-2026": "Math",
        "11-12-2026": "Science",
        "12-12-2026": "Urdu",
        "14-12-2026": "English",
        "15-12-2026": "Hindi",
        "16-12-2026": "—",
        "17-12-2026": "—",
      },
    },
    {
      className: "UKG",
      papers: {
        "10-12-2026": "Science",
        "11-12-2026": "English",
        "12-12-2026": "Math",
        "14-12-2026": "Urdu",
        "15-12-2026": "Hindi",
        "16-12-2026": "—",
        "17-12-2026": "—",
      },
    },
    {
      className: "1st",
      papers: {
        "10-12-2026": "Urdu",
        "11-12-2026": "English",
        "12-12-2026": "Science",
        "14-12-2026": "Math",
        "15-12-2026": "Arabic",
        "16-12-2026": "Hindi",
        "17-12-2026": "—",
      },
    },
    {
      className: "2nd",
      papers: {
        "10-12-2026": "Math",
        "11-12-2026": "Science",
        "12-12-2026": "Urdu",
        "14-12-2026": "English",
        "15-12-2026": "Arabic",
        "16-12-2026": "S.St",
        "17-12-2026": "Hindi",
      },
    },
    {
      className: "3rd",
      papers: {
        "10-12-2026": "English",
        "11-12-2026": "Urdu",
        "12-12-2026": "Science",
        "14-12-2026": "Math",
        "15-12-2026": "S.St",
        "16-12-2026": "Arabic",
        "17-12-2026": "Hindi",
      },
    },
  ],
};

export function U3DateSheetNoticeView({
  title,
  content,
}: {
  title?: string;
  content?: string;
}) {
  const sheet = useMemo(() => {
    if (content) {
      const parsed = parseDateSheetContent(content);
      if (parsed) return parsed;
    }
    return DEFAULT_LKG_TO_3RD_SHEET;
  }, [content]);

  const [selectedClass, setSelectedClass] = useState<string>("ALL");

  const visibleRows =
    selectedClass === "ALL"
      ? sheet.classes
      : sheet.classes.filter((r) => r.className === selectedClass);

  const classRangeLabel =
    sheet.classes.length >= 2
      ? `${sheet.classes[0].className}–${sheet.classes[sheet.classes.length - 1].className}`
      : sheet.classes[0]?.className || "";

  return (
    <div className="space-y-5">
      {/* Quick Class Filter Pills */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Filter by Class:
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            <Clock className="h-3 w-3 text-amber-700" />
            Timing: {sheet.timing}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedClass("ALL")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              selectedClass === "ALL"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            All Classes ({classRangeLabel})
          </button>
          {sheet.classes.map((row) => (
            <button
              key={row.className}
              type="button"
              onClick={() => setSelectedClass(row.className)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                selectedClass === row.className
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Class {row.className}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Colorful Scrollable Date Sheet Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#0F2942] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-400" />
            <span className="font-heading text-xs font-extrabold tracking-wide text-white uppercase sm:text-sm">
              {title || `Date Sheet (Timing: ${sheet.timing})`}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-amber-300">
            Swipe Left/Right on Mobile ↔
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-center text-xs sm:text-sm">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-[#0F2942]">
                <th className="sticky left-0 z-10 border-r border-slate-300 bg-slate-100 px-3.5 py-2.5 font-heading text-xs font-extrabold">
                  Class / Date
                </th>
                {sheet.dates.map((d) => (
                  <th
                    key={d.date}
                    className="border-r border-slate-200 px-3 py-2.5 last:border-r-0"
                  >
                    {d.day && (
                      <div className="font-heading text-xs font-extrabold text-[#0F2942]">
                        {d.day}
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px] font-bold whitespace-nowrap text-slate-600">
                      {d.date}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleRows.map((row, idx) => (
                <tr
                  key={row.className}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}
                >
                  <td className="sticky left-0 z-10 border-r border-slate-300 bg-[#0F2942] px-3.5 py-3 font-heading text-xs font-extrabold whitespace-nowrap text-amber-300 sm:text-sm">
                    {row.className}
                  </td>
                  {sheet.dates.map((d) => {
                    const subj = row.papers[d.date] ?? "—";
                    const isBlank = subj === "—";
                    return (
                      <td
                        key={d.date}
                        className={`border-r border-slate-200 px-3 py-3 font-bold last:border-r-0 ${
                          isBlank
                            ? "text-slate-300"
                            : "text-[#0F2942]"
                        }`}
                      >
                        {isBlank ? (
                          "—"
                        ) : (
                          <span className="inline-block rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-[#0F2942] ring-1 ring-amber-200/80">
                            {subj}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
