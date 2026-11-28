"use client";

import { useState } from "react";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export interface U3ExamDateColumn {
  day: string;
  shortDay: string;
  date: string;
  displayDate: string;
}

// 100% Verified from Official Principal Office Printed Date Sheet (Dec. 2026)
export const U3_EXAM_DATES: U3ExamDateColumn[] = [
  {
    day: "Tuesday",
    shortDay: "Tue",
    date: "01-12-2026",
    displayDate: "01 Dec 2026",
  },
  {
    day: "Wednesday",
    shortDay: "Wed",
    date: "02-12-2026",
    displayDate: "02 Dec 2026",
  },
  {
    day: "Thursday",
    shortDay: "Thu",
    date: "03-12-2026",
    displayDate: "03 Dec 2026",
  },
  {
    day: "Friday",
    shortDay: "Fri",
    date: "04-12-2026",
    displayDate: "04 Dec 2026",
  },
  {
    day: "Saturday",
    shortDay: "Sat",
    date: "05-12-2026",
    displayDate: "05 Dec 2026",
  },
  {
    day: "Monday",
    shortDay: "Mon",
    date: "07-12-2026",
    displayDate: "07 Dec 2026",
  },
  {
    day: "Tuesday",
    shortDay: "Tue",
    date: "08-12-2026",
    displayDate: "08 Dec 2026",
  },
  {
    day: "Wednesday",
    shortDay: "Wed",
    date: "09-12-2026",
    displayDate: "09 Dec 2026",
  },
];

export interface U3ClassScheduleRow {
  className: string;
  totalPapers: number;
  // Exact papers keyed by date ("01-12-2026" ... "09-12-2026")
  papers: Record<string, string>;
}

// Triple-Checked against Principal's Official U3 Date Sheet Image:
// 10th: Tue 01-12 Science | Wed 02-12 Urdu | Thu 03-12 Math | Fri 04-12 English | Sat 05-12 S.St | Mon 07-12 — | Tue 08-12 — | Wed 09-12 —
// 9th : Tue 01-12 English | Wed 02-12 Math | Thu 03-12 Science | Fri 04-12 S.St | Sat 05-12 Urdu | Mon 07-12 — | Tue 08-12 — | Wed 09-12 —
// 8th : Tue 01-12 Science | Wed 02-12 S.St | Thu 03-12 English | Fri 04-12 Urdu | Sat 05-12 Math | Mon 07-12 — | Tue 08-12 — | Wed 09-12 —
// 7th : Tue 01-12 Math    | Wed 02-12 Urdu | Thu 03-12 S.St    | Fri 04-12 English | Sat 05-12 Science | Mon 07-12 Comp. | Tue 08-12 Arabic | Wed 09-12 —
// 6th : Tue 01-12 Urdu    | Wed 02-12 Comp.| Thu 03-12 Math    | Fri 04-12 Science | Sat 05-12 English | Mon 07-12 S.St  | Tue 08-12 Arabic | Wed 09-12 —
// 5th : Tue 01-12 S.St    | Wed 02-12 English | Thu 03-12 Comp. | Fri 04-12 Math | Sat 05-12 Science | Mon 07-12 Urdu | Tue 08-12 Hindi | Wed 09-12 Arabic
// 4th : Tue 01-12 English | Wed 02-12 Science | Thu 03-12 Math  | Fri 04-12 Urdu | Sat 05-12 S.St    | Mon 07-12 Comp | Tue 08-12 Arabic | Wed 09-12 Hindi
export const U3_CLASS_SCHEDULES: U3ClassScheduleRow[] = [
  {
    className: "10th",
    totalPapers: 5,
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
    totalPapers: 5,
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
    totalPapers: 5,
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
    totalPapers: 7,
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
    totalPapers: 7,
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
    totalPapers: 8,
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
    totalPapers: 8,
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

function getSubjectBadgeStyle(subject: string): string {
  const s = subject.toLowerCase();
  if (s === "—") {
    return "border-slate-200 bg-slate-100 text-slate-400";
  }
  if (s.includes("science")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-900";
  }
  if (s.includes("math")) {
    return "border-blue-200 bg-blue-50 text-blue-900";
  }
  if (s.includes("english")) {
    return "border-indigo-200 bg-indigo-50 text-indigo-900";
  }
  if (s.includes("s.st")) {
    return "border-amber-200 bg-amber-50 text-amber-900";
  }
  if (s.includes("urdu")) {
    return "border-purple-200 bg-purple-50 text-purple-900";
  }
  if (s.includes("comp")) {
    return "border-cyan-200 bg-cyan-50 text-cyan-900";
  }
  if (s.includes("arabic")) {
    return "border-teal-200 bg-teal-50 text-teal-900";
  }
  if (s.includes("hindi")) {
    return "border-rose-200 bg-rose-50 text-rose-900";
  }
  return "border-slate-200 bg-slate-50 text-[#0F2942]";
}

export function U3DateSheetNoticeView({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [selectedClass, setSelectedClass] = useState<string>("ALL");

  const activeClassRow = U3_CLASS_SCHEDULES.find(
    (r) => r.className === selectedClass
  );

  return (
    <div className="space-y-4">
      {/* Top Official Summary Banner */}
      <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wide text-[#0F2942] uppercase">
            <Sparkles className="h-3 w-3" />
            Final U3 Date Sheet • Dec 2026
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-white/10 px-3 py-0.5 text-[11px] font-bold text-amber-200">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            Timing: 09:00 A.M.
          </span>
        </div>

        <h3 className="font-heading mt-2.5 text-base font-extrabold text-white sm:text-lg">
          Date Sheet for U3-Examination Dec. 2026 (Classes 10th to 4th Only)
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">
          First paper commences on{" "}
          <strong className="text-amber-300">
            Tuesday, 01 December 2026 at 09:00 A.M.
          </strong>{" "}
          This U3 Examination is strictly for{" "}
          <strong className="text-amber-300">
            Classes 10th, 9th, 8th, 7th, 6th, 5th, and 4th
          </strong>
          .
        </p>

        {/* Quick Class Filter Pills for Mobile & Parents */}
        <div className="mt-3.5 border-t border-white/12 pt-3">
          <p className="mb-2 text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase">
            Tap Your Class to View Your Exact Date-Wise Papers:
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedClass("ALL")}
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all ${
                selectedClass === "ALL"
                  ? "bg-amber-400 text-[#0F2942] shadow-xs"
                  : "border border-white/15 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              All Classes (10th–4th)
            </button>
            {U3_CLASS_SCHEDULES.map((row) => (
              <button
                key={row.className}
                type="button"
                onClick={() => setSelectedClass(row.className)}
                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all ${
                  selectedClass === row.className
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "border border-white/15 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                Class {row.className}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* VIEW A: Single Class Mobile Card View (When a specific class 10th..4th is selected) */}
      {activeClassRow ? (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-white shadow-sm">
          <div className="flex items-center justify-between bg-[#0F2942] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-amber-400" />
              <div>
                <h4 className="font-heading text-sm font-extrabold text-white sm:text-base">
                  Class {activeClassRow.className} — Official U3 Date Sheet
                </h4>
                <p className="text-[11px] text-amber-200">
                  Timing: 09:00 A.M. • Total {activeClassRow.totalPapers} Papers
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedClass("ALL")}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-white/25"
            >
              Show Full Sheet
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {U3_EXAM_DATES.map((d, idx) => {
              const subject = activeClassRow.papers[d.date] || "—";
              const isNoPaper = subject === "—";
              return (
                <div
                  key={d.date}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    isNoPaper ? "bg-slate-50/60 opacity-65" : "bg-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] font-heading text-xs font-extrabold text-amber-300">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {d.day} • {d.date}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        {d.displayDate} • 09:00 A.M.
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold shadow-2xs sm:text-sm ${getSubjectBadgeStyle(
                      subject
                    )}`}
                  >
                    {!isNoPaper && <BookOpen className="h-3.5 w-3.5" />}
                    <span>{isNoPaper ? "No Exam (Off)" : subject}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* VIEW B: All Classes View — Mobile Class Cards + Full Official Printable Matrix Table */
        <div className="space-y-4">
          {/* Mobile-Friendly Class-by-Class Cards (Visible on Mobile Screens so zero horizontal confusion!) */}
          <div className="grid gap-3 md:hidden">
            {U3_CLASS_SCHEDULES.map((row) => (
              <div
                key={row.className}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#0F2942] to-[#173E63] px-3.5 py-2.5 text-white">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-amber-400 px-2.5 py-0.5 font-heading text-xs font-extrabold text-[#0F2942]">
                      Class {row.className}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-200">
                      {row.totalPapers} Subjects • 09:00 A.M.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedClass(row.className)}
                    className="text-[11px] font-bold text-amber-300 underline"
                  >
                    Focus Class
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-2.5">
                  {U3_EXAM_DATES.map((d) => {
                    const subj = row.papers[d.date] || "—";
                    if (subj === "—") return null;
                    return (
                      <div
                        key={d.date}
                        className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-slate-500">
                          <span>{d.day}</span>
                          <span className="text-[#0F2942]">{d.date.slice(0, 5)}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span
                            className={`inline-block rounded-lg border px-2 py-0.5 text-xs font-extrabold ${getSubjectBadgeStyle(
                              subj
                            )}`}
                          >
                            {subj}
                          </span>
                          <span className="text-[9.5px] font-semibold text-slate-400">
                            {d.date}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Complete Official Principal Office Table (Exact Match to Printed Sheet) */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#0F2942]" />
                <span className="font-heading text-xs font-extrabold text-[#0F2942] uppercase sm:text-sm">
                  Official Master Date Sheet Table (Classes 10th to 4th)
                </span>
              </div>
              <span className="text-[11px] font-bold text-amber-700">
                01-12-2026 to 09-12-2026 • Sunday 06-12-2026 Holiday
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#0F2942] bg-[#0F2942] text-white">
                    <th className="sticky left-0 z-10 bg-[#0F2942] px-3 py-2.5 font-heading text-xs font-extrabold text-amber-300">
                      Date / Class
                    </th>
                    {U3_EXAM_DATES.map((d) => (
                      <th
                        key={d.date}
                        className="border-l border-white/15 px-2.5 py-2.5 text-center"
                      >
                        <div className="font-heading text-xs font-extrabold text-amber-300">
                          {d.day}
                        </div>
                        <div className="mt-0.5 text-[11px] font-bold whitespace-nowrap text-white">
                          {d.date}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {U3_CLASS_SCHEDULES.map((row, rIdx) => (
                    <tr
                      key={row.className}
                      className={rIdx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}
                    >
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-[#0F2942] px-3 py-2.5 font-heading text-xs font-extrabold whitespace-nowrap text-white">
                        Class {row.className}
                      </td>
                      {U3_EXAM_DATES.map((d) => {
                        const subj = row.papers[d.date] || "—";
                        return (
                          <td
                            key={d.date}
                            className="border-l border-slate-200 px-2 py-2.5 text-center"
                          >
                            <span
                              className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${getSubjectBadgeStyle(
                                subj
                              )}`}
                            >
                              {subj}
                            </span>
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
      )}

      {/* Allotted Examination Faculty / Committee Section */}
      {!compact && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F2942]" />
            <h4 className="font-heading text-xs font-extrabold text-[#0F2942] uppercase sm:text-sm">
              Allotted U3 Examination Faculty (Conducting Examiners)
            </h4>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            The following teachers have been officially allotted by the Office
            of the Principal to conduct the U3 Examinations (Classes 10th to
            4th):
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
      )}
    </div>
  );
}
