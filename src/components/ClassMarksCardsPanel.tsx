"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListOrdered,
  Loader2,
  Search,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { StudentReportCard } from "@/components/StudentReportCard";

interface MarksRosterStudent {
  id: string;
  manualDbId?: string;
  isManual?: boolean;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
}

export function ClassMarksCardsPanel({
  availableClasses,
  defaultClass,
}: {
  availableClasses: string[];
  defaultClass?: string;
}) {
  const initialCls =
    defaultClass && availableClasses.includes(defaultClass)
      ? defaultClass
      : availableClasses[0] || "";

  const [selectedClass, setSelectedClass] = useState(initialCls);
  const [roster, setRoster] = useState<MarksRosterStudent[]>([]);
  const [selectedRefId, setSelectedRefId] = useState<string>("");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (defaultClass && availableClasses.includes(defaultClass)) {
      setSelectedClass(defaultClass);
    } else if (
      availableClasses.length > 0 &&
      !availableClasses.includes(selectedClass)
    ) {
      setSelectedClass(availableClasses[0]);
    }
  }, [defaultClass, availableClasses, selectedClass]);

  useEffect(() => {
    if (!selectedClass) return;
    let active = true;
    async function loadRoster() {
      setLoading(true);
      setError("");
      setSelectedRefId("");
      try {
        const res = await fetch(
          `/api/teacher/award-roll?className=${encodeURIComponent(
            selectedClass
          )}&examName=U3`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load class student list.");
          setRoster([]);
          return;
        }
        setRoster(Array.isArray(data.students) ? data.students : []);
      } catch {
        if (active) setError("Network error while loading student list.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRoster();
    return () => {
      active = false;
    };
  }, [selectedClass]);

  const filteredRoster = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (s) =>
        String(s.rollNumber).includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        (!s.isManual && s.referenceId.toLowerCase().includes(q))
    );
  }, [roster, searchText]);

  const selectedIndex = roster.findIndex(
    (s) => s.referenceId === selectedRefId
  );
  const selectedStudent =
    selectedIndex >= 0 ? roster[selectedIndex] : null;

  if (availableClasses.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Award className="mx-auto h-10 w-10 text-slate-300" />
        <p className="font-heading mt-3 text-base font-bold text-slate-700">
          No Assigned Classes Found
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Select your assigned classes in &ldquo;My Profile &amp; ID Card&rdquo; to
          view Roll-Number-wise student Marks Cards.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Control Card: Class Dropdown + Roll-Number-Wise Student Marks Card Dropdown */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <Award className="h-4 w-4" />
              </div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                Class Marks Cards (Roll Number Wise)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Select any student by <strong>Roll Number</strong> to open, print, or download their Marks Card — including students manually entered in the Award Roll.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          {availableClasses.length > 1 && (
            <div className="sm:col-span-4">
              <label className="mb-1 block text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Select Class
              </label>
              <CustomSelect
                ariaLabel="Select Class for Marks Cards"
                value={selectedClass}
                onChange={setSelectedClass}
                size="sm"
                options={availableClasses.map((cls) => ({
                  value: cls,
                  label:
                    cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")
                      ? cls
                      : `Class ${cls}`,
                }))}
              />
            </div>
          )}

          <div
            className={
              availableClasses.length > 1 ? "sm:col-span-8" : "sm:col-span-12"
            }
          >
            <label className="mb-1 block text-[11px] font-bold tracking-wide text-slate-500 uppercase">
              Select Student by Roll Number ({roster.length} Students in Class{" "}
              {selectedClass})
            </label>
            <CustomSelect
              ariaLabel="Select Student by Roll Number"
              value={selectedRefId}
              onChange={setSelectedRefId}
              size="sm"
              placeholder="Choose Roll No. & Student Name to Open Marks Card..."
              options={[
                {
                  value: "",
                  label: "— View Complete Roll-Number List —",
                  badge: `${roster.length} Total`,
                },
                ...roster.map((stu) => ({
                  value: stu.referenceId,
                  label: `Roll No. ${stu.rollNumber} — ${stu.studentName}`,
                  description: `Father: ${stu.fatherName}`,
                  badge: stu.isManual ? "Manual Copy" : stu.referenceId,
                })),
              ]}
            />
          </div>
        </div>

        {/* Quick Prev / Next Roll Navigation Bar when a Student Marks Card is Open */}
        {selectedStudent && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-md bg-[#0F2942] px-2 py-0.5 font-extrabold text-amber-300">
                Roll No. {selectedStudent.rollNumber}
              </span>
              <span className="font-extrabold text-[#0F2942]">
                {selectedStudent.studentName}
              </span>
              {selectedStudent.isManual ? (
                <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
                  Manual Entry • Teacher Copy
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  ID Linked ({selectedStudent.referenceId})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedRefId("")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <ListOrdered className="h-3.5 w-3.5" />
                <span>All Roll Nos.</span>
              </button>
              <button
                type="button"
                disabled={selectedIndex <= 0}
                onClick={() => {
                  if (selectedIndex > 0) {
                    setSelectedRefId(roster[selectedIndex - 1].referenceId);
                  }
                }}
                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={selectedIndex >= roster.length - 1}
                onClick={() => {
                  if (selectedIndex < roster.length - 1) {
                    setSelectedRefId(roster[selectedIndex + 1].referenceId);
                  }
                }}
                className="inline-flex items-center gap-0.5 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
          Loading Class {selectedClass} Roll-Number Roster...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {error}
        </div>
      ) : selectedStudent ? (
        /* Single Selected Student's Official Marks Card */
        <div className="mx-auto max-w-2xl">
          <StudentReportCard
            key={selectedStudent.referenceId}
            referenceId={selectedStudent.referenceId}
          />
        </div>
      ) : roster.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No students in Class <strong>{selectedClass}</strong> yet. Add students in the{" "}
          <strong>Award Roll</strong> tab (or approve registered students) to view Marks Cards here.
        </div>
      ) : (
        /* Clean, Compact Roll-Number-Wise Student List (NO bulky wall of cards!) */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-col justify-between gap-2.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-xs font-extrabold text-[#0F2942]">
              Class {selectedClass} Roll-Number List — Tap any student to open Marks Card
            </p>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Filter by Roll No. or Name..."
                className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#0F2942]"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredRoster.map((stu) => (
              <button
                key={stu.id}
                type="button"
                onClick={() => setSelectedRefId(stu.referenceId)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-amber-50/40 active:bg-amber-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] font-heading text-xs font-extrabold text-amber-300 shadow-2xs">
                    {stu.rollNumber}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {stu.studentName}
                      </span>
                      {stu.isManual ? (
                        <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                          Manual • Teacher Copy
                        </span>
                      ) : (
                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          {stu.referenceId}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-500">
                      Father: <strong className="font-semibold text-slate-700">{stu.fatherName}</strong>
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-[#0F2942]">
                  <Award className="h-3.5 w-3.5 text-amber-600" />
                  <span className="hidden sm:inline">Open Marks Card</span>
                  <span className="sm:hidden">Open</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
