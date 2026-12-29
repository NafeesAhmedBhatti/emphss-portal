"use client";

import { useState } from "react";
import { Award, BarChart3, ClipboardList, Crown, Trophy } from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import { AwardRollClient } from "@/components/AwardRollClient";
import { ClassMarksCardsPanel } from "@/components/ClassMarksCardsPanel";
import { HallOfFameClient } from "@/components/HallOfFameClient";
import { AdminBoardResultsClient } from "@/components/AdminBoardResultsClient";
import { TeacherWeeklyTestPanel } from "@/components/TeacherWeeklyTestPanel";

interface SavedRollSummary {
  className: string;
  examName: string;
  updatedAt: string;
}

export function AdminAwardRollsClient({
  classStudentCounts,
  savedRolls,
  initialClass,
  currentSession,
  initialView = "award-roll",
}: {
  classStudentCounts: Record<string, number>;
  savedRolls: SavedRollSummary[];
  initialClass: string;
  currentSession:string;
  initialView?:
    | "award-roll"
    | "weekly-tests"
    | "marks-cards"
    | "board-results"
    | "hall-of-fame";
}) {
  const [selectedClass, setSelectedClass] = useState(initialClass);
  const visibleClasses = useVisibleClassOptions(
    Object.entries(classStudentCounts)
      .filter(([, count]) => count > 0)
      .map(([cls]) => cls)
  );
  const [viewMode, setViewMode] = useState<
    "award-roll" | "weekly-tests" | "marks-cards" | "board-results" | "hall-of-fame"
  >(initialView);

  const savedForSelected = savedRolls.filter(
    (r) => r.className === selectedClass
  );

  return (
    <div className="space-y-3.5">
      <div className="no-print rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-3.5 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              Examinations &amp; Results
            </span>
            <h1 className="font-heading mt-1 text-base font-extrabold tracking-tight text-white sm:text-xl">
              Award Rolls, Marks Cards &amp; Hall of Fame
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              Enter exam marks, print official Marks Cards, or review live Hall of Fame toppers.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/15 bg-white/10 p-1 sm:grid-cols-5">
              <button
                type="button"
                onClick={() => setViewMode("award-roll")}
                className={`inline-flex h-8.5 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition-all sm:px-2.5 sm:text-xs ${
                  viewMode === "award-roll"
                    ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                <span>Award Roll</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("weekly-tests")}
                className={`inline-flex h-8.5 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition-all sm:px-2.5 sm:text-xs ${
                  viewMode === "weekly-tests"
                    ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                <span>Weekly</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("marks-cards")}
                className={`inline-flex h-8.5 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition-all sm:px-2.5 sm:text-xs ${
                  viewMode === "marks-cards"
                    ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>Marks</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board-results")}
                className={`inline-flex h-8.5 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition-all sm:px-2.5 sm:text-xs ${
                  viewMode === "board-results"
                    ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Crown className="h-3.5 w-3.5 shrink-0" />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("hall-of-fame")}
                className={`inline-flex h-8.5 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-extrabold whitespace-nowrap transition-all sm:px-2.5 sm:text-xs ${
                  viewMode === "hall-of-fame"
                    ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                    : "text-white hover:bg-white/15"
                }`}
              >
                <Trophy className="h-3.5 w-3.5 shrink-0" />
                <span>Toppers</span>
              </button>
            </div>

            {viewMode !== "hall-of-fame" &&
              viewMode !== "board-results" &&
              viewMode !== "weekly-tests" && (
              <div className="w-full sm:w-56">
                <CustomSelect
                  ariaLabel="Select Class for Award Roll"
                  value={selectedClass}
                  onChange={setSelectedClass}
                  size="sm"
                  align="right"
                  options={visibleClasses.map((cls) => {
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
            )}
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
      ) : viewMode === "weekly-tests" ? (
        <TeacherWeeklyTestPanel
          key={`wt-${selectedClass}`}
          initialClass={selectedClass}
          defaultView="master"
        />
      ) : viewMode === "marks-cards" ? (
        <ClassMarksCardsPanel
          key={`mc-${selectedClass}`}
          availableClasses={[selectedClass]}
          defaultClass={selectedClass}
        />
      ) : viewMode === "board-results" ? (
        <AdminBoardResultsClient currentSession={currentSession} />
      ) : (
        <HallOfFameClient />
      )}
    </div>
  );
}
