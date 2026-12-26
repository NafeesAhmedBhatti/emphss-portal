"use client";

import { useEffect, useState } from "react";
import {
  Award,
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
  const [subjectFilter, setSubjectFilter] = useState("ALL");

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
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-xs">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h3 className="font-heading mt-3 text-base font-extrabold text-[#0F2942] sm:text-lg">
          Weekly Test Progress
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
          Respected Parent, no weekly tests have been recorded for{" "}
          <strong>
            Class {data?.student?.currentClass || "this class"}
          </strong>{" "}
          yet in Session {data?.session || "2026-27"}. As soon as teachers save
          weekly test marks, your child&apos;s live subject-wise bar chart and
          scores will appear here automatically.
        </p>
      </div>
    );
  }

  const filteredTimeline =
    subjectFilter === "ALL"
      ? progress.recentTests
      : progress.recentTests.filter((t) => t.subject === subjectFilter);

  return (
    <div className="space-y-4">
      {/* Top Parent-Friendly Summary KPIs */}
      <div className="overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-xs">
        <div className="bg-gradient-to-r from-[#08192B] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                <Sparkles className="h-3 w-3" />
                Live Weekly Progress • Session {data?.session}
              </span>
              <h2 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
                Weekly Class Test Performance
              </h2>
            </div>
            {progress.overallAveragePct !== null && (
              <div className="rounded-2xl border border-amber-400/35 bg-white/10 px-3.5 py-2 text-right">
                <p className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                  Overall Avg
                </p>
                <p className="font-heading text-xl font-black text-amber-300 leading-none mt-0.5">
                  {progress.overallAveragePct}%
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-4 sm:p-5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              Weekly Average
            </p>
            <p className="font-heading mt-1 text-lg font-black text-[#0F2942]">
              {progress.overallAveragePct !== null
                ? `${progress.overallAveragePct}%`
                : "—"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              Tests Taken
            </p>
            <p className="font-heading mt-1 text-lg font-black text-[#0F2942]">
              {progress.totalTestsTaken}
              {progress.totalAbsent > 0 && (
                <span className="ml-1 text-[11px] font-bold text-rose-600">
                  ({progress.totalAbsent} AB)
                </span>
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              Strongest Subject
            </p>
            <p className="font-heading mt-1 truncate text-sm font-black text-emerald-700 sm:text-base">
              {progress.bestSubject
                ? `${progress.bestSubject.subject}`
                : "—"}
            </p>
            {progress.bestSubject && (
              <p className="text-[10.5px] font-bold text-slate-500">
                {progress.bestSubject.percentage}% avg
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
              Latest Score
            </p>
            <p className="font-heading mt-1 text-sm font-black text-[#0F2942] sm:text-base">
              {progress.latestTest
                ? progress.latestTest.isAbsent
                  ? "Absent"
                  : `${progress.latestTest.marksObtained}/${progress.latestTest.maxMarks}`
                : "—"}
            </p>
            {progress.latestTest && (
              <p className="truncate text-[10.5px] font-bold text-slate-500">
                {progress.latestTest.subject}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Parent-Friendly Subject-Wise Bar Graph */}
      {progress.subjectBars.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <BarChart3 className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Subject-Wise Progress Bar Chart
                </h3>
                <p className="text-[11px] text-slate-500">
                  Average score across all weekly tests in each subject
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                80%+ Excellent
              </span>
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-800">
                60–79% Good
              </span>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-800">
                &lt;60% Practice
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {progress.subjectBars.map((bar) => {
              const style = getBandStyles(bar.band);
              return (
                <div key={bar.subject} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {bar.subject}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                      >
                        {style.label}
                      </span>
                      {bar.trend === "up" ? (
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-700">
                          <TrendingUp className="h-3 w-3" />
                          Improving
                        </span>
                      ) : bar.trend === "down" ? (
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-rose-600">
                          <TrendingDown className="h-3 w-3" />
                          Needs Focus
                        </span>
                      ) : bar.testsCount > 1 ? (
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-slate-500">
                          <Minus className="h-3 w-3" />
                          Steady
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {bar.obtainedTotal}/{bar.maxTotal} ({bar.testsCount}{" "}
                        {bar.testsCount === 1 ? "test" : "tests"})
                      </span>
                      <span
                        className={`font-heading text-sm font-black ${style.pctText}`}
                      >
                        {bar.percentage}%
                      </span>
                    </div>
                  </div>

                  {/* Clean Animated Horizontal Progress Bar */}
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${style.bar}`}
                      style={{
                        width: `${Math.max(4, Math.min(100, bar.percentage))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chronological Weekly Tests History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-[#0F2942]" />
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              All Weekly Test Results ({filteredTimeline.length})
            </h3>
          </div>

          {progress.subjectBars.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSubjectFilter("ALL")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  subjectFilter === "ALL"
                    ? "bg-[#0F2942] text-amber-300"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All
              </button>
              {progress.subjectBars.map((b) => (
                <button
                  key={b.subject}
                  type="button"
                  onClick={() => setSubjectFilter(b.subject)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    subjectFilter === b.subject
                      ? "bg-[#0F2942] text-amber-300"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {b.subject}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {filteredTimeline.map((item) => {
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
                className="flex flex-wrap items-center justify-between gap-2.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                      {item.subject}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      {formatDateShort(item.testDate)}
                    </span>
                  </div>
                  {item.topic && (
                    <p className="mt-1 text-xs font-bold text-[#0F2942]">
                      Topic: {item.topic}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Conducted by {item.teacherName}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.isAbsent ? (
                    <span className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-700">
                      Absent
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-[#0F2942]">
                        {item.marksObtained}
                        <span className="text-xs font-semibold text-slate-400">
                          /{item.maxMarks}
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold ${style.badge}`}
                      >
                        {item.percentage !== null && item.percentage >= 80 && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {item.percentage}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
          <Award className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            Weekly tests track regular class progress separately from official
            Term / Unit Exam Marks Cards.
          </span>
        </p>
      </div>
    </div>
  );
}
