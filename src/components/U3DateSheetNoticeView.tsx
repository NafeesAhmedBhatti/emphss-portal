"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";

export interface U3ExamDateColumn {
  day: string;
  date: string;
}

// 100% Verified from Official Principal Office Printed Date Sheet (Dec. 2026)
export const U3_EXAM_DATES: U3ExamDateColumn[] = [
  { day: "Tuesday", date: "01-12-2026" },
  { day: "Wednesday", date: "02-12-2026" },
  { day: "Thursday", date: "03-12-2026" },
  { day: "Friday", date: "04-12-2026" },
  { day: "Saturday", date: "05-12-2026" },
  { day: "Monday", date: "07-12-2026" },
  { day: "Tuesday", date: "08-12-2026" },
  { day: "Wednesday", date: "09-12-2026" },
];

export interface U3ClassScheduleRow {
  className: string;
  papers: Record<string, string>;
}

export const U3_CLASS_SCHEDULES: U3ClassScheduleRow[] = [
  {
    className: "10th",
    papers: {
      "01-12-2026": "Science",
      "02-12-2026": "Urdu",
      "03-12-2026": "Math",
      "04-12-2026": "English",
      "05-12-2026": "S.St",
      "07-12-2026": "—",
      "08-12-2026": "—",
      "09-12-2026": "—",
    },
  },
  {
    className: "9th",
    papers: {
      "01-12-2026": "English",
      "02-12-2026": "Math",
      "03-12-2026": "Science",
      "04-12-2026": "S.St",
      "05-12-2026": "Urdu",
      "07-12-2026": "—",
      "08-12-2026": "—",
      "09-12-2026": "—",
    },
  },
  {
    className: "8th",
    papers: {
      "01-12-2026": "Science",
      "02-12-2026": "S.St",
      "03-12-2026": "English",
      "04-12-2026": "Urdu",
      "05-12-2026": "Math",
      "07-12-2026": "—",
      "08-12-2026": "—",
      "09-12-2026": "—",
    },
  },
  {
    className: "7th",
    papers: {
      "01-12-2026": "Math",
      "02-12-2026": "Urdu",
      "03-12-2026": "S.St",
      "04-12-2026": "English",
      "05-12-2026": "Science",
      "07-12-2026": "Comp.",
      "08-12-2026": "Arabic",
      "09-12-2026": "—",
    },
  },
  {
    className: "6th",
    papers: {
      "01-12-2026": "Urdu",
      "02-12-2026": "Comp.",
      "03-12-2026": "Math",
      "04-12-2026": "Science",
      "05-12-2026": "English",
      "07-12-2026": "S.St",
      "08-12-2026": "Arabic",
      "09-12-2026": "—",
    },
  },
  {
    className: "5th",
    papers: {
      "01-12-2026": "S.St",
      "02-12-2026": "English",
      "03-12-2026": "Comp.",
      "04-12-2026": "Math",
      "05-12-2026": "Science",
      "07-12-2026": "Urdu",
      "08-12-2026": "Hindi",
      "09-12-2026": "Arabic",
    },
  },
  {
    className: "4th",
    papers: {
      "01-12-2026": "English",
      "02-12-2026": "Science",
      "03-12-2026": "Math",
      "04-12-2026": "Urdu",
      "05-12-2026": "S.St",
      "07-12-2026": "Comp",
      "08-12-2026": "Arabic",
      "09-12-2026": "Hindi",
    },
  },
];

export const U3_EXAMINERS = [
  "Mr. Khalid Latif Dar",
  "Mr. Ashraf Choudhary",
  "Mr. Nafees Ahmed Bhatti",
  "Mr. Mohammad Riyaz",
];

export function U3DateSheetNoticeView() {
  const [selectedClass, setSelectedClass] = useState<string>("ALL");

  const visibleRows =
    selectedClass === "ALL"
      ? U3_CLASS_SCHEDULES
      : U3_CLASS_SCHEDULES.filter((r) => r.className === selectedClass);

  return (
    <div className="space-y-5">
      {/* Intro Paragraph */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
        All students and parents of{" "}
        <strong className="text-[#0F2942]">
          English Medium Public Higher Secondary School (EMPHSS), Bawli
        </strong>{" "}
        are hereby informed that the{" "}
        <strong className="text-[#0F2942]">
          Unit-3 (U3) Examination (Dec. 2026)
        </strong>{" "}
        for{" "}
        <strong className="text-[#0F2942]">
          Classes 10th to 4th Only
        </strong>{" "}
        will commence from{" "}
        <strong className="text-[#0F2942]">
          Tuesday, 01 December 2026 at 09:00 A.M. Sharp
        </strong>
        .
      </div>

      {/* Quick Class Filter Pills */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Filter by Class (or Scroll Table Horizontally →):
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            <Clock className="h-3 w-3 text-amber-700" />
            Timing: 09:00 A.M.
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
            All Classes (10th–4th)
          </button>
          {U3_CLASS_SCHEDULES.map((row) => (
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

      {/* Clean Official Scrollable Date Sheet Table (Exact Match to Official Printed Date Sheet) */}
      <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#0F2942] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-400" />
            <span className="font-heading text-xs font-extrabold tracking-wide text-white uppercase sm:text-sm">
              Date Sheet for U3-Examination Dec. 2026 (Timing 09:00 A.M.)
            </span>
          </div>
          <span className="text-[11px] font-semibold text-amber-300">
            Swipe Left/Right on Mobile ↔
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-center text-xs sm:text-sm">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-[#0F2942]">
                <th className="sticky left-0 z-10 border-r border-slate-300 bg-slate-100 px-3.5 py-2.5 font-heading text-xs font-extrabold">
                  Date / Class
                </th>
                {U3_EXAM_DATES.map((d) => (
                  <th
                    key={d.date}
                    className="border-r border-slate-200 px-3 py-2.5 last:border-r-0"
                  >
                    <div className="font-heading text-xs font-extrabold text-[#0F2942]">
                      {d.day}
                    </div>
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
                  {U3_EXAM_DATES.map((d) => {
                    const subj = row.papers[d.date] || "—";
                    const isOff = subj === "—";
                    return (
                      <td
                        key={d.date}
                        className={`border-r border-slate-200 px-3 py-3 font-bold whitespace-nowrap last:border-r-0 ${
                          isOff
                            ? "text-slate-400"
                            : "text-[#0F2942]"
                        }`}
                      >
                        {subj}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Allotted Examination Faculty (Conducting Examiners) */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0F2942]" />
          <h4 className="font-heading text-xs font-extrabold text-[#0F2942] uppercase sm:text-sm">
            Allotted U3 Examination Faculty (Examiners)
          </h4>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          The following four teachers have been officially allotted by the
          School Office to conduct the U3 Examinations (Classes 10th to 4th):
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {U3_EXAMINERS.map((name, idx) => (
            <div
              key={name}
              className="flex items-center gap-2.5 rounded-xl border border-amber-200/90 bg-white px-3 py-2 shadow-2xs"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-[11px] font-extrabold text-amber-300">
                {idx + 1}
              </span>
              <span className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                {name}
              </span>
              <CheckCircle2 className="ml-auto h-3.5 w-3.5 text-emerald-600" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
