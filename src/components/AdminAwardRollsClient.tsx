"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { AwardRollClient } from "@/components/AwardRollClient";

interface SavedRollSummary {
  className: string;
  examName: string;
  updatedAt: string;
}

export function AdminAwardRollsClient({
  classStudentCounts,
  savedRolls,
  initialClass,
}: {
  classStudentCounts: Record<string, number>;
  savedRolls: SavedRollSummary[];
  initialClass: string;
}) {
  const [selectedClass, setSelectedClass] = useState(initialClass);

  const savedForSelected = savedRolls.filter(
    (r) => r.className === selectedClass
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
              <ClipboardList className="h-4 w-4" />
            </div>
            <h1 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-xl">
              School Examination Award Rolls
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Select any Class and Examination (U3, T2) to view, edit, publish,
            or print the official Roll-Number-wise Award Roll.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label className="mb-1 block text-[11px] font-bold tracking-wide text-slate-500 uppercase">
            Select Class
          </label>
          <CustomSelect
            ariaLabel="Select Class for Award Roll"
            value={selectedClass}
            onChange={setSelectedClass}
            size="sm"
            align="right"
            options={CLASS_ORDER.map((cls) => {
              const count = classStudentCounts[cls] ?? 0;
              return {
                value: cls,
                label:
                  cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")
                    ? cls
                    : `Class ${cls}`,
                badge: `${count} Stu`,
              };
            })}
          />
        </div>
      </div>

      {/* Quick Class Switcher Chips */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
        <span className="mr-1 text-[11px] font-bold text-slate-500">
          Classes:
        </span>
        {CLASS_ORDER.map((cls) => {
          const count = classStudentCounts[cls] ?? 0;
          const active = selectedClass === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => setSelectedClass(cls)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                active
                  ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                  : count > 0
                  ? "border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                  : "text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              }`}
            >
              {cls}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      {savedForSelected.length > 0 && (
        <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-900">
          <span className="font-bold">Saved Exams for Class {selectedClass}:</span>
          {savedForSelected.map((r) => (
            <span
              key={r.examName}
              className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#0F2942] shadow-2xs"
            >
              {r.examName}
            </span>
          ))}
        </div>
      )}

      <AwardRollClient
        key={selectedClass}
        formTeacherClass={selectedClass}
      />
    </div>
  );
}
