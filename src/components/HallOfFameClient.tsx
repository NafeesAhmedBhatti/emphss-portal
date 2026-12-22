"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Clock,
  Crown,
  GraduationCap,
  Loader2,
  Medal,
  Trophy,
  User,
} from "lucide-react";
import type {
  ClassToppersGroup,
  TopperEntry,
} from "@/app/api/hall-of-fame/route";
import {
  getCurrentAcademicSession,
  getExamTabsForSession,
} from "@/lib/constants";
import { HallOfFameVotingArena } from "@/components/HallOfFameVotingArena";
import { BoardResultsShowcase } from "@/components/BoardResultsShowcase";

function getSchoolTopperStyle(rank: 1 | 2 | 3) {
  if (rank === 1) {
    return {
      badge: "🥇 1st Position",
      conicAura:
        "bg-[conic-gradient(from_0deg,#f59e0b_0deg,#fde047_90deg,#fbbf24_180deg,#d97706_270deg,#f59e0b_360deg)]",
      cardBg: "bg-gradient-to-br from-amber-50/90 via-white to-amber-50/50",
      topStrip: "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500",
      pill: "bg-gradient-to-r from-amber-400 to-amber-500 text-[#0F2942]",
      photoBorder: "border-amber-400",
    };
  }
  if (rank === 2) {
    return {
      badge: "🥈 2nd Position",
      conicAura:
        "bg-[conic-gradient(from_90deg,#0F2942_0deg,#38bdf8_120deg,#94a3b8_240deg,#0F2942_360deg)]",
      cardBg: "bg-gradient-to-br from-slate-50/95 via-white to-sky-50/40",
      topStrip: "bg-gradient-to-r from-[#0F2942] via-slate-500 to-[#163B5E]",
      pill: "bg-[#0F2942] text-amber-300",
      photoBorder: "border-[#0F2942]",
    };
  }
  return {
    badge: "🥉 3rd Position",
    conicAura:
      "bg-[conic-gradient(from_180deg,#d97706_0deg,#fb923c_120deg,#fbbf24_240deg,#d97706_360deg)]",
    cardBg: "bg-gradient-to-br from-orange-50/60 via-white to-amber-50/35",
    topStrip: "bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500",
    pill: "bg-amber-100 text-amber-950 border border-amber-300",
    photoBorder: "border-amber-500",
  };
}

function getClassTopperStyle(rank: 1 | 2 | 3) {
  if (rank === 1) {
    return {
      badge: "🥇 1st Position",
      cardBorder:
        "border-amber-300 bg-gradient-to-br from-amber-50/75 via-white to-amber-50/35",
      topStrip: "bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500",
      pill: "bg-gradient-to-r from-amber-400 to-amber-500 text-[#0F2942]",
      photoBorder: "border-amber-400",
    };
  }
  if (rank === 2) {
    return {
      badge: "🥈 2nd Position",
      cardBorder:
        "border-slate-300 bg-gradient-to-br from-slate-50/90 via-white to-sky-50/35",
      topStrip: "bg-gradient-to-r from-[#0F2942] via-slate-500 to-[#163B5E]",
      pill: "bg-[#0F2942] text-amber-300",
      photoBorder: "border-[#0F2942]",
    };
  }
  return {
    badge: "🥉 3rd Position",
    cardBorder:
      "border-amber-200/90 bg-gradient-to-br from-orange-50/50 via-white to-amber-50/30",
    topStrip: "bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500",
    pill: "bg-amber-100 text-amber-950 border border-amber-300",
    photoBorder: "border-amber-500",
  };
}

export function HallOfFameClient() {
  const [session, setSession] = useState(() => getCurrentAcademicSession());
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const examTabs = getExamTabsForSession(session);
  const [selectedExam, setSelectedExam] = useState<string>("U3");
  const [loading, setLoading] = useState(true);
  const [examFullLabel, setExamFullLabel] = useState("Unit Test 3 (U3)");
  const [publishedExams, setPublishedExams] = useState<string[]>([]);
  const [overallToppers, setOverallToppers] = useState<TopperEntry[]>([]);
  const [classGroups, setClassGroups] = useState<ClassToppersGroup[]>([]);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("All");

  useEffect(() => {
    let active = true;
    async function loadHallOfFame() {
      setLoading(true);
      try {
        const sessionQs = selectedSession
          ? `&session=${encodeURIComponent(selectedSession)}`
          : "";
        const res = await fetch(
          `/api/hall-of-fame?examName=${encodeURIComponent(selectedExam)}${sessionQs}`
        );
        const data = await res.json();
        if (!active) return;
        const resolvedSess = data.session || getCurrentAcademicSession();
        setSession(resolvedSess);
        if (Array.isArray(data.availableSessions) && data.availableSessions.length > 0) {
          setAvailableSessions(data.availableSessions);
        } else {
          setAvailableSessions([resolvedSess]);
        }
        setExamFullLabel(data.examFullLabel || `Examination (${selectedExam})`);
        setPublishedExams(
          Array.isArray(data.publishedExams) ? data.publishedExams : []
        );
        setOverallToppers(
          Array.isArray(data.overallSchoolToppers)
            ? data.overallSchoolToppers
            : []
        );
        setClassGroups(
          Array.isArray(data.classGroups) ? data.classGroups : []
        );
      } catch {
        // ignore network errors
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHallOfFame();
    return () => {
      active = false;
    };
  }, [selectedExam, selectedSession]);

  const visibleClassGroups =
    selectedClassFilter === "All"
      ? classGroups
      : classGroups.filter((g) => g.className === selectedClassFilter);

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-7">
      {/* Compact Mobile-First Royal Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-amber-400/85 bg-gradient-to-br from-[#061525] via-[#0F2942] to-[#173E63] p-4 text-white shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-3.5 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full drop-shadow-md sm:h-16 sm:w-16">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                <Trophy className="h-3 w-3 shrink-0 text-amber-400" />
                <span>EMPHSS Bawli • Hall of Fame</span>
              </div>
              <h1 className="font-heading mt-1 text-lg leading-tight font-extrabold tracking-tight text-white sm:text-2xl lg:text-3xl">
                School Toppers &amp; Star Achievers
              </h1>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-200 sm:text-xs">
                Official Automatic Merit List from Published Award Rolls •
                Session {session}
              </p>
            </div>
          </div>

          {/* Action + Session Switcher + Exam Tabs */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {availableSessions.length > 1 && (
              <select
                aria-label="Select Hall of Fame Session"
                value={selectedSession || session}
                onChange={(e) => {
                  const nextSess = e.target.value;
                  setSelectedSession(nextSess);
                  setSelectedClassFilter("All");
                  const nextTabs = getExamTabsForSession(nextSess);
                  if (!nextTabs.some((t) => t.code === selectedExam)) {
                    setSelectedExam(nextTabs[0]?.code || "U3");
                  }
                }}
                className="h-10 rounded-xl border border-amber-300/50 bg-[#0B2034] px-3 text-xs font-extrabold text-amber-200 outline-none focus:border-amber-300"
              >
                {availableSessions.map((s) => (
                  <option key={s} value={s} className="bg-[#0F2942] text-white">
                    Session {s}
                  </option>
                ))}
              </select>
            )}
            <div
              className={`grid gap-1.5 rounded-2xl border border-white/15 bg-white/8 p-1 ${
                examTabs.length > 2 ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2"
              }`}
            >
              {examTabs.map((tab) => {
                const isSelected = selectedExam === tab.code;
                const isPublished = publishedExams.includes(tab.code);
                return (
                  <button
                    key={tab.code}
                    type="button"
                    onClick={() => {
                      setSelectedExam(tab.code);
                      setSelectedClassFilter("All");
                    }}
                    className={`relative inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap transition-all ${
                      isSelected
                        ? "bg-amber-400 text-[#0F2942] shadow-sm"
                        : "text-white hover:bg-white/15"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {isPublished && (
                      <span
                        title="Result Published"
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isSelected ? "bg-[#0F2942]" : "bg-emerald-400"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <Link
              href="/results"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/50 bg-amber-400/15 px-3.5 py-2.5 text-xs font-extrabold whitespace-nowrap text-amber-200 backdrop-blur-xs transition-all hover:bg-amber-400/25"
            >
              <Award className="h-3.5 w-3.5 text-amber-300" />
              <span>Check My Marks Card</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Student of the Year Live Voting Arena (Logged-In Students & Teachers Only) + Crowned Winners */}
      <HallOfFameVotingArena />

      {/* VIP JKBOSE Board Results Showcase (10th, 11th & 12th Position Holders & Distinctions) */}
      <BoardResultsShowcase />

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-14 text-sm text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
          Loading School &amp; Class Toppers...
        </div>
      ) : overallToppers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-amber-300 bg-white p-7 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Clock className="h-6 w-6" />
          </div>
          <span className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-extrabold text-amber-900 uppercase">
            {selectedExam === "T2"
              ? "Examination Not Conducted Yet"
              : "Upcoming Examination • Merit List Awaiting Result"}
          </span>
          <h2 className="font-heading mt-2 text-base font-extrabold text-[#0F2942] sm:text-xl">
            {selectedExam === "T2"
              ? "Final / Term 2 Examination (T2) Will Be Conducted After Unit Test 3 (U3)"
              : "Unit Test 3 (U3) Toppers List — Awaiting Exam & Result Declaration"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
            {selectedExam === "T2" ? (
              <>
                The <strong>Final / Term 2 Examination (T2)</strong> has not been
                conducted yet. Currently, <strong>Unit Test 3 (U3)</strong> is
                the upcoming school examination. Once T2 is conducted and
                published, the T2 Hall of Fame will appear here automatically!
              </>
            ) : (
              <>
                As soon as <strong>Unit Test 3 (U3)</strong> is conducted and
                Class Form Teachers publish their Award Rolls, the Whole School
                Top 3 and Class-Wise Top 3 Position Holders will appear here
                automatically with 100% accuracy!
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          {/* SECTION 1: WHOLE SCHOOL TOP 3 CHAMPIONS (CLEAN WHITE/GOLD EXECUTIVE CARDS + ANIMATED GOLDEN BORDER RING) */}
          <section className="space-y-3">
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
              {/* Executive Navy & Gold Section Header (Matching the Class-Wise Cards You Loved!) */}
              <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-[#0F2942] shadow-2xs">
                    <Crown className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-heading text-sm font-extrabold text-white sm:text-base">
                      Whole School Top 3 Position Holders
                    </h2>
                    <p className="text-[10.5px] text-amber-200">
                      {examFullLabel} • Ranked across {classGroups.length}{" "}
                      published class(es)
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                  School Top 3
                </span>
              </div>

              {/* 3 Animated Golden-Bordered Clean Executive Cards */}
              <div className="grid gap-3 p-3.5 sm:gap-4 sm:p-4 md:grid-cols-3">
                {overallToppers.map((stu) => {
                  const st = getSchoolTopperStyle(stu.rank);
                  return (
                    <div
                      key={`${stu.studentId}-overall`}
                      className="relative overflow-hidden rounded-2xl p-[2px] shadow-md transition-transform duration-300 hover:-translate-y-0.5"
                    >
                      {/* Animated Rotating Golden Conic Border (Only on School's Top 3!) */}
                      <div
                        aria-hidden="true"
                        className={`emphss-ring-spin-slow pointer-events-none absolute -inset-[130%] ${st.conicAura} opacity-95`}
                      />

                      <div
                        className={`relative overflow-hidden rounded-[14px] ${st.cardBg} p-3.5`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${st.pill}`}
                          >
                            {st.badge}
                          </span>
                          <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                            Class {stu.currentClass} • Roll {stu.rollNumber}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center gap-3">
                          <div
                            className={`h-13 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${st.photoBorder}`}
                          >
                            {stu.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                loading="lazy" decoding="async" fetchPriority="low"
                                src={stu.photoData}
                                alt={stu.studentName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <User className="h-5 w-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold tracking-wide text-amber-800">
                              {stu.referenceId}
                            </p>
                            <h3 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                              {stu.studentName}
                            </h3>
                            <p className="truncate text-[11px] font-medium text-slate-600">
                              Father: <strong>{stu.fatherName}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-slate-200/80 pt-2.5 text-center">
                          <div className="rounded-xl border border-slate-200/80 bg-white px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-slate-400 uppercase">
                              Marks
                            </p>
                            <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                              {stu.totalObtained}/{stu.totalMax}
                            </p>
                          </div>
                          <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-amber-800 uppercase">
                              Percent
                            </p>
                            <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                              {stu.percentage}%
                            </p>
                          </div>
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-2 py-1 shadow-2xs">
                            <p className="text-[8.5px] font-extrabold text-emerald-800 uppercase">
                              Grade
                            </p>
                            <p className="font-heading text-xs font-extrabold text-emerald-800">
                              {stu.grade}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 2: CLASS-WISE TOP 3 (CLEAN EXECUTIVE CARDS WITHOUT ANIMATION) */}
          <section className="space-y-3.5 pt-1">
            <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:p-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold tracking-wider text-amber-700 uppercase">
                  <GraduationCap className="h-3.5 w-3.5 text-amber-600" />
                  Class-By-Class Merit List
                </span>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-xl">
                  Class-Wise Top 3 Position Holders
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedClassFilter("All")}
                  className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                    selectedClassFilter === "All"
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  All Classes ({classGroups.length})
                </button>
                {classGroups.map((g) => (
                  <button
                    key={g.className}
                    type="button"
                    onClick={() => setSelectedClassFilter(g.className)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition-colors sm:px-3 sm:text-xs ${
                      selectedClassFilter === g.className
                        ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                        : "border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                    }`}
                  >
                    Class {g.className}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {visibleClassGroups.map((group) => (
                <div
                  key={group.className}
                  className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-[#0F2942] shadow-2xs">
                        <Medal className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-heading text-sm font-extrabold text-white sm:text-base">
                          Class {group.className} — Top 3 Toppers
                        </h3>
                        <p className="text-[10.5px] text-amber-200">
                          {examFullLabel} • Max Marks: {group.totalMax}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                      Top {group.toppers.length}
                    </span>
                  </div>

                  {group.toppers.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-500">
                      No students in Class {group.className} have completed full
                      passing marks across all subjects yet.
                    </div>
                  ) : (
                    <div className="grid gap-3 p-3.5 sm:gap-4 sm:p-4 md:grid-cols-3">
                      {group.toppers.map((stu) => {
                        const cs = getClassTopperStyle(stu.rank);
                        return (
                          <div
                            key={`${group.className}-${stu.studentId}`}
                            className={`relative overflow-hidden rounded-2xl border p-3.5 shadow-xs transition-colors ${cs.cardBorder}`}
                          >
                            <div
                              className={`absolute top-0 right-0 left-0 h-1 ${cs.topStrip}`}
                            />

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${cs.pill}`}
                              >
                                {cs.badge}
                              </span>
                              <span className="rounded-md bg-[#0F2942]/8 px-2 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                                Roll No. {stu.rollNumber}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-3">
                              <div
                                className={`h-13 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-white shadow-2xs ${cs.photoBorder}`}
                              >
                                {stu.photoData ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    loading="lazy" decoding="async" fetchPriority="low"
                                    src={stu.photoData}
                                    alt={stu.studentName}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                                    <User className="h-5 w-5" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-extrabold tracking-wide text-amber-800">
                                  {stu.referenceId}
                                </p>
                                <h4 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                                  {stu.studentName}
                                </h4>
                                <p className="truncate text-[11px] font-medium text-slate-600">
                                  Father: <strong>{stu.fatherName}</strong>
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-slate-200/80 pt-2.5 text-center">
                              <div className="rounded-xl border border-slate-200/80 bg-white px-2 py-1 shadow-2xs">
                                <p className="text-[8.5px] font-extrabold text-slate-400 uppercase">
                                  Marks
                                </p>
                                <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                                  {stu.totalObtained}/{stu.totalMax}
                                </p>
                              </div>
                              <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-2 py-1 shadow-2xs">
                                <p className="text-[8.5px] font-extrabold text-amber-800 uppercase">
                                  Percent
                                </p>
                                <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                                  {stu.percentage}%
                                </p>
                              </div>
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-2 py-1 shadow-2xs">
                                <p className="text-[8.5px] font-extrabold text-emerald-800 uppercase">
                                  Grade
                                </p>
                                <p className="font-heading text-xs font-extrabold text-emerald-800">
                                  {stu.grade}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
