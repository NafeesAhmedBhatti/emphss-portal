"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Loader2,
  Minus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { savedStudentToken } from "@/lib/student-device";
import type { StudentWeeklyProgressSummary } from "@/lib/weekly-tests";

interface StudentWeeklyApiResponse {
  session: string;
  student: {
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber: number;
  } | null;
  progress: StudentWeeklyProgressSummary;
  error?: string;
}

function formatDateShort(ymd: string): string {
  const parts = String(ymd || "").split("-");
  if (parts.length !== 3) return ymd;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const m = Number(parts[1]) - 1;
  return `${parts[2]} ${months[m] || parts[1]} ${parts[0]}`;
}

function getBandStyles(band: "excellent" | "good" | "practice") {
  if (band === "excellent") {
    return {
      bar: "from-emerald-500 to-teal-400",
      badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
      label: "Excellent",
      pctText: "text-emerald-700",
    };
  }
  if (band === "good") {
    return {
      bar: "from-[#0F2942] to-[#2563EB]",
      badge: "border-blue-200 bg-blue-50 text-blue-800",
      label: "Good",
      pctText: "text-[#0F2942]",
    };
  }
  return {
    bar: "from-amber-500 to-rose-500",
    badge: "border-rose-200 bg-rose-50 text-rose-800",
    label: "Needs Practice",
    pctText: "text-rose-700",
  };
}

export function StudentWeeklyTestProgress({
  demoPayload,
}: {
  demoPayload?: StudentWeeklyApiResponse;
} = {}) {
  const [loading, setLoading] = useState(!demoPayload);
  const [data, setData] = useState<StudentWeeklyApiResponse | null>(
    demoPayload || null
  );
  const [error, setError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("ALL");
  const [allViewMode, setAllViewMode] = useState<"chart" | "list">("chart");

  useEffect(() => {
    if (demoPayload) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = savedStudentToken();
        const res = await fetch("/api/weekly-tests?scope=student", {
          cache: "no-store",
          headers: token ? { "x-emphss-student-token": token } : undefined,
        });
        const json: StudentWeeklyApiResponse = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load weekly test progress.");
        } else {
          setData(json);
        }
      } catch {
        if (active) setError("Network error while loading weekly test progress.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [demoPayload]);

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
        <p className="mt-2 text-xs font-semibold text-slate-500">
          Loading Weekly Test Progress...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-center text-xs font-bold text-rose-800">
        {error}
      </div>
    );
  }

  const progress = data?.progress;
  if (!progress || progress.totalTestsScheduled === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-xs sm:p-9">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-xs">
          <BarChart3 className="h-5 w-5" />
        </div>
        <h3 className="font-heading mt-3 text-base font-extrabold text-[#0F2942]">
          Weekly Test Progress
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
          Respected Parent, no weekly tests have been recorded for{" "}
          <strong>Class {data?.student?.currentClass || "this class"}</strong>{" "}
          yet in Session {data?.session || "2026-27"}. Scores and subject bars
          will appear here automatically once teachers save a test.
        </p>
      </div>
    );
  }

  const activeSubjectBar =
    selectedSubject === "ALL"
      ? null
      : progress.subjectBars.find((b) => b.subject === selectedSubject) || null;

  const filteredTests =
    selectedSubject === "ALL"
      ? progress.recentTests
      : progress.recentTests.filter((t) => t.subject === selectedSubject);

  return (
    <div className="overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-xs">
      {/* Compact Royal Navy Header (Clean on Mobile & Desktop!) */}
      <div className="bg-gradient-to-r from-[#08192B] via-[#0F2942] to-[#163B5E] px-4 py-3.5 text-white sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              <Sparkles className="h-2.5 w-2.5 shrink-0" />
              Session {data?.session}
            </span>
            <h2 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
              Weekly Test Progress
            </h2>
          </div>

          {progress.overallAveragePct !== null && (
            <div className="shrink-0 rounded-2xl border border-amber-400/35 bg-white/10 px-3 py-1.5 text-center">
              <p className="text-[9.5px] font-bold tracking-wider text-amber-200 uppercase">
                Average
              </p>
              <p className="font-heading text-lg leading-tight font-black text-amber-300 sm:text-xl">
                {progress.overallAveragePct}%
              </p>
            </div>
          )}
        </div>

        {/* Clean 1-Line Quick Summary Strip (Zero Multi-Card Rush) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/12 pt-2.5 text-[11px] text-slate-200">
          <span>
            <strong className="text-white">{progress.totalTestsTaken}</strong>{" "}
            {progress.totalTestsTaken === 1 ? "Test" : "Tests"}
            {progress.totalAbsent > 0 && (
              <span className="text-rose-300"> ({progress.totalAbsent} AB)</span>
            )}
          </span>
          {progress.bestSubject && (
            <>
              <span className="text-white/30">•</span>
              <span>
                Best:{" "}
                <strong className="text-emerald-300">
                  {progress.bestSubject.subject} ({progress.bestSubject.percentage}%)
                </strong>
              </span>
            </>
          )}
          {progress.latestTest && (
            <>
              <span className="text-white/30">•</span>
              <span>
                Latest:{" "}
                <strong className="text-amber-300">
                  {progress.latestTest.isAbsent
                    ? `${progress.latestTest.subject} (AB)`
                    : `${progress.latestTest.subject} ${progress.latestTest.marksObtained}/${progress.latestTest.maxMarks}`}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Single Clean Body: Subject Dropdown + Chart / Test List */}
      <div className="space-y-4 p-4 sm:p-6">
        {/* Top Controls: Subject Dropdown + Simple Chart/Tests Toggle */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-56">
            <CustomSelect
              ariaLabel="Filter Weekly Tests by Subject"
              value={selectedSubject}
              onChange={setSelectedSubject}
              size="sm"
              options={[
                {
                  value: "ALL",
                  label: `All Subjects (${progress.subjectBars.length})`,
                },
                ...progress.subjectBars.map((b) => ({
                  value: b.subject,
                  label: `${b.subject} • ${b.percentage}%`,
                })),
              ]}
            />
          </div>

          {selectedSubject === "ALL" && (
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setAllViewMode("chart")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all ${
                  allViewMode === "chart"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                <span>Bar Chart</span>
              </button>
              <button
                type="button"
                onClick={() => setAllViewMode("list")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all ${
                  allViewMode === "list"
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "text-slate-600 hover:text-[#0F2942]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Test Scores</span>
              </button>
            </div>
          )}
        </div>

        {/* VIEW A: All Subjects -> Clean Bar Chart (Tap any subject to see its tests!) */}
        {selectedSubject === "ALL" && allViewMode === "chart" ? (
          <div className="space-y-3.5">
            {progress.subjectBars.map((bar) => {
              const style = getBandStyles(bar.band);
              return (
                <button
                  key={bar.subject}
                  type="button"
                  onClick={() => setSelectedSubject(bar.subject)}
                  className="block w-full rounded-2xl border border-slate-100 bg-slate-50/60 p-3 text-left transition-all hover:border-[#0F2942]/25 hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {bar.subject}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                      >
                        {style.label}
                      </span>
                      {bar.trend === "up" ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                          <TrendingUp className="h-3 w-3" />
                          Improving
                        </span>
                      ) : bar.trend === "down" ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600">
                          <TrendingDown className="h-3 w-3" />
                          Focus
                        </span>
                      ) : bar.testsCount > 1 ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500">
                          <Minus className="h-3 w-3" />
                          Steady
                        </span>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-baseline gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {bar.obtainedTotal}/{bar.maxTotal}
                      </span>
                      <span
                        className={`font-heading text-sm font-black ${style.pctText}`}
                      >
                        {bar.percentage}%
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${style.bar}`}
                      style={{
                        width: `${Math.max(4, Math.min(100, bar.percentage))}%`,
                      }}
                    />
                  </div>
                </button>
              );
            })}

            <p className="text-center text-[11px] font-medium text-slate-400">
              Tap any subject bar to view its individual test dates &amp; marks.
            </p>
          </div>
        ) : (
          /* VIEW B: Specific Subject (Bar + Dated Scores) OR All Subjects Test History */
          <div className="space-y-3.5">
            {activeSubjectBar && (() => {
              const style = getBandStyles(activeSubjectBar.band);
              return (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-sm font-extrabold text-[#0F2942]">
                        {activeSubjectBar.subject}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                      >
                        {style.label}
                      </span>
                    </div>
                    <span className={`font-heading text-base font-black ${style.pctText}`}>
                      {activeSubjectBar.percentage}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${style.bar}`}
                      style={{
                        width: `${Math.max(4, Math.min(100, activeSubjectBar.percentage))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                    Total: {activeSubjectBar.obtainedTotal}/{activeSubjectBar.maxTotal} across{" "}
                    {activeSubjectBar.testsCount}{" "}
                    {activeSubjectBar.testsCount === 1 ? "test" : "tests"}
                  </p>
                </div>
              );
            })()}

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 px-3.5">
              {filteredTests.map((item) => {
                const band =
                  item.percentage === null
                    ? "practice"
                    : item.percentage >= 80
                      ? "excellent"
                      : item.percentage >= 60
                        ? "good"
                        : "practice";
                const style = getBandStyles(band);

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedSubject === "ALL" && (
                          <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                            {item.subject}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {formatDateShort(item.testDate)}
                        </span>
                      </div>
                      {item.topic && (
                        <p className="mt-0.5 truncate text-xs font-bold text-[#0F2942]">
                          {item.topic}
                        </p>
                      )}
                      <p className="text-[10.5px] text-slate-400">
                        {item.teacherName}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.isAbsent ? (
                        <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700">
                          Absent
                        </span>
                      ) : (
                        <>
                          <span className="text-xs font-black text-[#0F2942] sm:text-sm">
                            {item.marksObtained}
                            <span className="text-[11px] font-semibold text-slate-400">
                              /{item.maxMarks}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${style.badge}`}
                          >
                            {item.percentage !== null && item.percentage >= 80 && (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {item.percentage}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
