"use client";

import { useState } from "react";
import { Award, ClipboardList } from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { AwardRollClient } from "@/components/AwardRollClient";
import { ClassMarksCardsPanel } from "@/components/ClassMarksCardsPanel";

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
  const [viewMode, setViewMode] = useState<"award-roll" | "marks-cards">(
    "award-roll"
  );

  const savedForSelected = savedRolls.filter(
    (r) => r.className === selectedClass
  );

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
            Examinations &amp; Results
          </span>
          <h1 className="font-heading mt-1.5 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
            School Examination Award Rolls &amp; Marks Cards
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Select any Class to manage Award Rolls (including manual students)
            or open Roll-Number-wise Marks Cards.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setViewMode("award-roll")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${
                viewMode === "award-roll"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Award Roll</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("marks-cards")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${
                viewMode === "marks-cards"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-white hover:bg-white/15"
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              <span>Marks Cards</span>
            </button>
          </div>

          <div className="w-full sm:w-56">
            <label className="mb-1 block text-[11px] font-bold tracking-wide text-amber-200 uppercase">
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
      </div>

      {savedForSelected.length > 0 && viewMode === "award-roll" && (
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

      {viewMode === "award-roll" ? (
        <AwardRollClient
          key={selectedClass}
          formTeacherClass={selectedClass}
        />
      ) : (
        <ClassMarksCardsPanel
          key={`mc-${selectedClass}`}
          availableClasses={[selectedClass]}
          defaultClass={selectedClass}
        />
      )}
    </div>
  );
}
