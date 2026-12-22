"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Bus,
  Calendar,
  CalendarCheck2,
  ChevronDown,
  Clock,
  Home,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  User,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { CLASS_ORDER, formatDateDMY, formatDobDisplay, TRANSPORT_ROUTES } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { StudentReportCard } from "@/components/StudentReportCard";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";
import { QuickStaffEntryModal } from "@/components/QuickStaffEntryModal";
import type {
  PendingStudentItem,
  TeacherRecord,
  TeacherStudentLookupItem,
} from "@/components/TeacherPortalClient";

type MonitorSection = "students" | null;

interface TodayStaffEvent {
  teacherId: string;
  teacherName: string;
  kind?: string;
  detail: string;
}

interface TodayData {
  date: string;
  totalTeachers: number;
  totalTeachingAndOffice?: number;
  totalSupportStaff?: number;
  presentCount: number;
  absent: TodayStaffEvent[];
  late?: TodayStaffEvent[];
  early?: TodayStaffEvent[];
  lateOrHalf?: TodayStaffEvent[];
  supportStaff?: {
    id: string;
    fullName: string;
    staffCode: string;
    staffType: string;
  }[];
  pendingLeaves: {
    id: string;
    teacherName: string;
    leaveType: string;
    fromDate: string;
    toDate: string;
  }[];
  pendingStudentsCount: number;
  studentAttendance?: {
    totalActiveStudents: number;
    markedClasses: number;
    totalClasses: number;
    presentToday: number;
    absentToday: number;
    leaveToday: number;
    absentStudents: Array<{
      studentId: string;
      studentName: string;
      className: string;
      rollNumber: number;
      remark: string;
    }>;
    leaveStudents: Array<{
      studentId: string;
      studentName: string;
      className: string;
      rollNumber: number;
      remark: string;
    }>;
  };
}

interface StaffPerfSummaryItem {
  teacherId: string;
  fullName: string;
  teacherCode: string;
  roleSummary: string;
  overallScore: number;
  tier: string;
  punctualityScore: number;
  lateCount: number;
  earlyCount: number;
  totalFullDayLeaves: number;
  resultPassPct: number | null;
  resultAvgPct: number | null;
}

function scoreBarColor(score: number): string {
  if (score >= 90) return "bg-emerald-500";
  if (score >= 75) return "bg-[#0F2942]";
  if (score >= 60) return "bg-amber-500";
  return "bg-rose-500";
}

function tierBadgeStyle(tier: string): string {
  if (tier === "Excellent") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (tier === "Strong") return "bg-slate-100 text-[#0F2942] border-slate-200";
  if (tier === "Satisfactory") return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-rose-50 text-rose-700 border-rose-200";
}

export function SchoolMonitoringTab({
  viewerName,
  viewerRole,
  teachers,
  students,
  pendingStudents,
  isAdminViewer = false,
  activeTeacherId = "",
  onSelectTeacher,
  onNavigate,
}: {
  viewerName: string;
  viewerRole: string;
  teachers: TeacherRecord[];
  students: TeacherStudentLookupItem[];
  pendingStudents: PendingStudentItem[];
  isAdminViewer?: boolean;
  activeTeacherId?: string;
  onSelectTeacher?: (id: string) => void;
  onNavigate?: (
    tab:
      | "leave"
      | "leave-approvals"
      | "payroll"
      | "approvals"
      | "attendance"
      | "staff-performance"
      | "certificates"
      | "admissions"
      | "finance"
  ) => void;
}) {
  const [openSection, setOpenSection] = useState<MonitorSection>(null);
  const [donutFocus, setDonutFocus] = useState<"transport" | "local" | null>(null);
  const [donutAnimated, setDonutAnimated] = useState(false);
  const donutRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = donutRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const t = setTimeout(() => setDonutAnimated(true), 200);
      return () => clearTimeout(t);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setTimeout(() => setDonutAnimated(true), 150);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [universalQuery, setUniversalQuery] = useState("");
  const [searchLimit, setSearchLimit] = useState(8);
  const [dirLimit, setDirLimit] = useState(20);
  const [selectedClass, setSelectedClass] = useState("All");
  const [selectedTransport, setSelectedTransport] = useState("All");
  const [selectedRoute, setSelectedRoute] = useState("All");

  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<
    "profile" | "fees" | "progress" | "results"
  >("profile");
  const [reportCardStudent, setReportCardStudent] = useState<{
    referenceId: string;
    studentName: string;
  } | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [staffEntryOpen, setStaffEntryOpen] = useState(false);
  const [activeTodayDrawer, setActiveTodayDrawer] = useState<
    "absent" | "late" | "early" | null
  >(null);
  const todayDrawerRef = useRef<HTMLDivElement | null>(null);

  const toggleTodayDrawer = useCallback(
    (panel: "absent" | "late" | "early") => {
      setActiveTodayDrawer((prev) => {
        const next = prev === panel ? null : panel;
        if (next) {
          setTimeout(() => {
            todayDrawerRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "nearest",
            });
          }, 60);
        }
        return next;
      });
    },
    []
  );

  const isPrincipalViewer = /\bprincipal\b/i.test(viewerRole || "");
  const isRecordViewer =
    /(record|office|administrative)/i.test(viewerRole || "") &&
    !/(fee|accountant)/i.test(viewerRole || "") &&
    !isPrincipalViewer;
  // STRICT: Only Principal desks show school-wide teacher performance (never Record Office or Fee Desk, even in Admin preview!)
  const canViewAllStaffPerf = isPrincipalViewer;

  const deskTitle = isPrincipalViewer
    ? "Principal Monitoring Desk"
    : isRecordViewer
      ? "Record Office Desk"
      : /fee|account/i.test(viewerRole)
        ? "Fee & Accounts Desk"
        : "School Monitoring Desk";

  const [today, setToday] = useState<TodayData | null>(null);
  const [todayError, setTodayError] = useState(false);
  const [studentTodayDrawer, setStudentTodayDrawer] = useState<
    "absent" | "leave" | null
  >(null);
  const [perfList, setPerfList] = useState<StaffPerfSummaryItem[]>([]);
  const [perfOverview, setPerfOverview] = useState<{
    avgOverallScore: number;
    tierCounts: Record<string, number>;
  } | null>(null);

  const loadToday = useCallback((fresh = false) => {
    fetch(fresh ? "/api/monitor/today?fresh=1" : "/api/monitor/today", {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("today"))))
      .then((data) => {
        setToday(data);
        setTodayError(false);
      })
      .catch(() => setTodayError(true));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/monitor/today", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("today"))))
      .then((data) => {
        if (!cancelled) {
          setToday(data);
          setTodayError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setTodayError(true);
      });

    // STRICT: Only Principal & Admin load school-wide teacher performance
    if (canViewAllStaffPerf) {
      fetch("/api/teacher-performance", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          if (Array.isArray(data.teachers)) {
            setPerfList(data.teachers);
          }
          if (data.overview) {
            setPerfOverview({
              avgOverallScore: data.overview.avgOverallScore ?? 100,
              tierCounts: data.overview.tierCounts || {},
            });
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [canViewAllStaffPerf]);

  const perfById = useMemo(() => {
    const map: Record<string, StaffPerfSummaryItem> = {};
    for (const p of perfList) map[p.teacherId] = p;
    return map;
  }, [perfList]);

  const selectedTeacher = selectedTeacherId
    ? teachers.find((t) => t.id === selectedTeacherId) ?? null
    : null;

  const totalActiveStudents = students.length;
  const totalPendingStudents = pendingStudents.length;
  const localStudentsCount = useMemo(
    () => students.filter((s) => s.transportMode === "Local").length,
    [students]
  );
  const transportStudentsCount = useMemo(
    () => students.filter((s) => s.transportMode === "School Transport").length,
    [students]
  );

  const routeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      if (s.transportMode === "School Transport") {
        const key = (s.vehicleRoute?.trim() || "Unspecified Route").toUpperCase();
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return TRANSPORT_ROUTES.map((r) => ({
      route: r,
      count: map.get(r.toUpperCase()) ?? 0,
    }));
  }, [students]);

  const activeRoutesCount = useMemo(
    () => routeBreakdown.filter((r) => r.count > 0).length,
    [routeBreakdown]
  );

  const universalResults = useMemo(() => {
    const q = universalQuery.trim().toLowerCase();
    if (!q) return { matchedStudents: [], matchedTeachers: [] };

    const matchedStudents = students.filter((s) => {
      const dobRaw = (s.dateOfBirth || "").toLowerCase();
      const dobReversed = dobRaw.includes("-")
        ? dobRaw.split("-").reverse().join("-")
        : "";
      const rollStr = s.rollNumber ? `roll ${s.rollNumber}` : "";
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        dobRaw.includes(q) ||
        dobReversed.includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        (s.motherName || "").toLowerCase().includes(q) ||
        s.mobileNumber.includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.currentClass.toLowerCase().includes(q) ||
        rollStr.includes(q) ||
        (s.vehicleRoute || "").toLowerCase().includes(q)
      );
    });

    const matchedTeachers = teachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q) ||
        t.subjects.toLowerCase().includes(q) ||
        t.classesTaught.toLowerCase().includes(q) ||
        (t.formTeacherClass || "").toLowerCase().includes(q) ||
        (t.roleSummary || "").toLowerCase().includes(q)
    );

    return { matchedStudents, matchedTeachers };
  }, [universalQuery, students, teachers]);

  const filteredDirectory = useMemo(() => {
    return students.filter((s) => {
      if (selectedClass !== "All" && s.currentClass !== selectedClass) {
        return false;
      }
      if (selectedTransport !== "All" && s.transportMode !== selectedTransport) {
        return false;
      }
      if (
        selectedRoute !== "All" &&
        (s.vehicleRoute || "").trim().toUpperCase() !==
          selectedRoute.trim().toUpperCase()
      ) {
        return false;
      }
      return true;
    });
  }, [students, selectedClass, selectedTransport, selectedRoute]);

  function openStudent360(
    id: string,
    tab: "profile" | "fees" | "progress" | "results" = "profile"
  ) {
    setDrawerInitialTab(tab);
    setDrawerStudentId(id);
  }

  function jumpToFilteredStudents(opts: {
    cls?: string;
    transport?: string;
    route?: string;
  }) {
    setSelectedClass(opts.cls ?? "All");
    setSelectedTransport(opts.transport ?? "All");
    setSelectedRoute(opts.route ?? "All");
    setDirLimit(20);
    setOpenSection("students");
  }

  const todayLate = useMemo(() => {
    if (!today) return [];
    if (Array.isArray(today.late)) return today.late;
    return (today.lateOrHalf || []).filter((x) => x.kind === "LATE_ENTRY");
  }, [today]);

  const todayEarly = useMemo(() => {
    if (!today) return [];
    if (Array.isArray(today.early)) return today.early;
    return (today.lateOrHalf || []).filter((x) => x.kind !== "LATE_ENTRY");
  }, [today]);

  const perfPreview = useMemo(() => {
    if (!perfList.length) return [];
    const attention = perfList.filter((t) => t.tier === "Needs Attention").slice(0, 2);
    const top = perfList
      .filter((t) => !attention.some((a) => a.teacherId === t.teacherId))
      .slice(0, 4 - attention.length);
    return [...attention, ...top].slice(0, 4);
  }, [perfList]);

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-4 overflow-x-hidden">
      {/* 1. Compact Executive Header + Direct 1-Tap Staff Entry Action */}
      <div
        className={`overflow-hidden rounded-3xl border p-4 text-white shadow-md sm:p-5 ${
          isPrincipalViewer
            ? "border-amber-400/60 bg-gradient-to-r from-[#061423] via-[#0F2942] to-[#2C2008]"
            : "border-amber-400/35 bg-gradient-to-r from-[#081A2C] via-[#0F2942] to-[#163B5E]"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase">
                {isPrincipalViewer ? (
                  <Award className="h-3 w-3 shrink-0 text-amber-400" />
                ) : (
                  <ShieldCheck className="h-3 w-3 shrink-0 text-amber-400" />
                )}
                <span>{viewerName}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>
            <h1 className="font-heading mt-1.5 text-lg leading-tight font-extrabold text-white sm:text-2xl">
              {deskTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setStaffEntryOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#0F2942] shadow-sm transition-all hover:bg-amber-300 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Mark Staff Late / Early / Absent</span>
          </button>
        </div>

        {/* Admin Preview Mode Switcher */}
        {isAdminViewer && onSelectTeacher && teachers.length > 1 && (
          <div className="mt-3 flex flex-col gap-1.5 border-t border-white/15 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-bold text-amber-300">
              Admin Preview — Switch Staff Role:
            </span>
            <div className="w-full sm:w-64">
              <CustomSelect
                ariaLabel="Switch Faculty Profile"
                value={activeTeacherId}
                onChange={onSelectTeacher}
                size="sm"
                align="right"
                options={teachers.map((t) => ({
                  value: t.id,
                  label: t.fullName,
                  badge: t.teacherCode,
                  description: t.roleSummary || "Teaching Faculty",
                }))}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. COMPACT TODAY AT SCHOOL — Tap Absent / Late / Early to Expand & Scroll Smoothly */}
      <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
            Today at School
          </h2>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
            {today ? formatDateDMY(today.date) : "Today"}
          </span>
        </div>

        {todayError && (
          <p className="mt-2.5 rounded-xl bg-rose-50 p-2.5 text-xs font-semibold text-rose-700">
            Could not load today&apos;s attendance. Please refresh.
          </p>
        )}
        {!today && !todayError && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        )}

        {today && (
          <>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {/* Present (Display Only) */}
              <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/45 px-3 py-2">
                <div>
                  <span className="block text-[10.5px] font-bold text-emerald-800">
                    Present
                  </span>
                  <p className="font-heading text-lg leading-tight font-extrabold text-[#0F2942]">
                    {today.presentCount}
                    <span className="text-[11px] font-bold text-slate-400">
                      /{today.totalTeachers}
                    </span>
                  </p>
                </div>
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              </div>

              {/* Absent / On Leave (Tap to toggle drawer) */}
              <button
                type="button"
                onClick={() => toggleTodayDrawer("absent")}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition-all ${
                  activeTodayDrawer === "absent"
                    ? "border-rose-400 bg-rose-100/80 ring-2 ring-rose-300/60"
                    : "border-rose-200/80 bg-rose-50/45 hover:bg-rose-50"
                }`}
              >
                <div>
                  <span className="block text-[10.5px] font-bold text-rose-800">
                    Absent / Leave
                  </span>
                  <p className="font-heading text-lg leading-tight font-extrabold text-rose-700">
                    {today.absent.length}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <UserX className="h-4 w-4 shrink-0 text-rose-600" />
                  <ChevronDown
                    className={`h-3 w-3 text-rose-500 transition-transform ${
                      activeTodayDrawer === "absent" ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {/* Late Arrivals (Tap to toggle drawer) */}
              <button
                type="button"
                onClick={() => toggleTodayDrawer("late")}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition-all ${
                  activeTodayDrawer === "late"
                    ? "border-amber-400 bg-amber-100/80 ring-2 ring-amber-300/60"
                    : "border-amber-200/80 bg-amber-50/45 hover:bg-amber-50"
                }`}
              >
                <div>
                  <span className="block text-[10.5px] font-bold text-amber-900">
                    Late Arrivals
                  </span>
                  <p className="font-heading text-lg leading-tight font-extrabold text-amber-800">
                    {todayLate.length}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                  <ChevronDown
                    className={`h-3 w-3 text-amber-600 transition-transform ${
                      activeTodayDrawer === "late" ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {/* Early Exits (Tap to toggle drawer) */}
              <button
                type="button"
                onClick={() => toggleTodayDrawer("early")}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition-all ${
                  activeTodayDrawer === "early"
                    ? "border-sky-400 bg-sky-100/80 ring-2 ring-sky-300/60"
                    : "border-sky-200/80 bg-sky-50/45 hover:bg-sky-50"
                }`}
              >
                <div>
                  <span className="block text-[10.5px] font-bold text-sky-900">
                    Early Exits
                  </span>
                  <p className="font-heading text-lg leading-tight font-extrabold text-sky-800">
                    {todayEarly.length}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <LogOut className="h-4 w-4 shrink-0 text-sky-600" />
                  <ChevronDown
                    className={`h-3 w-3 text-sky-600 transition-transform ${
                      activeTodayDrawer === "early" ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* Expandable On-Demand Drawer (Closed by Default — Opens & Auto-Scrolls ONLY on Tap!) */}
            {activeTodayDrawer && (
              <div
                ref={todayDrawerRef}
                className={`mt-2.5 rounded-2xl border p-3 ${
                  activeTodayDrawer === "absent"
                    ? "border-rose-200 bg-rose-50/70"
                    : activeTodayDrawer === "late"
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-sky-200 bg-sky-50/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-[10.5px] font-extrabold tracking-wide uppercase ${
                      activeTodayDrawer === "absent"
                        ? "text-rose-800"
                        : activeTodayDrawer === "late"
                        ? "text-amber-900"
                        : "text-sky-900"
                    }`}
                  >
                    {activeTodayDrawer === "absent"
                      ? `Absent / On Leave Today (${today.absent.length})`
                      : activeTodayDrawer === "late"
                      ? `Late Arrivals Today (${todayLate.length})`
                      : `Early Exits Today (${todayEarly.length})`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTodayDrawer(null)}
                    className="rounded-lg bg-white/80 p-1 text-slate-500 hover:bg-white hover:text-[#0F2942]"
                    aria-label="Close list"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {(() => {
                  const list =
                    activeTodayDrawer === "absent"
                      ? today.absent
                      : activeTodayDrawer === "late"
                      ? todayLate
                      : todayEarly;
                  if (list.length === 0) {
                    return (
                      <p className="mt-1.5 text-xs font-semibold text-slate-600">
                        {activeTodayDrawer === "absent"
                          ? "All staff members are present today."
                          : activeTodayDrawer === "late"
                          ? "No late arrivals recorded today."
                          : "No early exits recorded today."}
                      </p>
                    );
                  }
                  return (
                    <div className="mt-2 divide-y divide-black/5 rounded-xl bg-white/85 px-2.5">
                      {list.map((a) => (
                        <button
                          key={a.teacherId + a.detail}
                          type="button"
                          onClick={() => setSelectedTeacherId(a.teacherId)}
                          className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs transition-colors hover:text-[#0F2942]"
                        >
                          <span className="truncate font-extrabold text-[#0F2942]">
                            {a.teacherName}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                            {a.detail}
                          </span>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Student Attendance Live Snapshot (Right inside Principal & Monitor Today Card!) */}
            {today.studentAttendance && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold tracking-wide text-[#0F2942] uppercase">
                    Students Today ({today.studentAttendance.markedClasses}/
                    {today.studentAttendance.totalClasses} Classes Marked)
                  </p>
                  {isPrincipalViewer && (
                    <button
                      type="button"
                      onClick={() => onNavigate?.("attendance")}
                      className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                    >
                      Attendance Desk →
                    </button>
                  )}
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/45 px-3 py-2">
                    <span className="block text-[10px] font-bold text-emerald-800">
                      Present
                    </span>
                    <p className="font-heading text-base font-extrabold text-[#0F2942]">
                      {today.studentAttendance.presentToday}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setStudentTodayDrawer((prev) =>
                        prev === "absent" ? null : "absent"
                      )
                    }
                    className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition ${
                      studentTodayDrawer === "absent"
                        ? "border-rose-400 bg-rose-100/80 ring-2 ring-rose-300/60"
                        : "border-rose-200/80 bg-rose-50/45 hover:bg-rose-50"
                    }`}
                  >
                    <div>
                      <span className="block text-[10px] font-bold text-rose-800">
                        Absent
                      </span>
                      <p className="font-heading text-base font-extrabold text-rose-700">
                        {today.studentAttendance.absentToday}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-rose-500 transition-transform ${
                        studentTodayDrawer === "absent" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setStudentTodayDrawer((prev) =>
                        prev === "leave" ? null : "leave"
                      )
                    }
                    className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-left transition ${
                      studentTodayDrawer === "leave"
                        ? "border-amber-400 bg-amber-100/80 ring-2 ring-amber-300/60"
                        : "border-amber-200/80 bg-amber-50/45 hover:bg-amber-50"
                    }`}
                  >
                    <div>
                      <span className="block text-[10px] font-bold text-amber-900">
                        Leave
                      </span>
                      <p className="font-heading text-base font-extrabold text-amber-800">
                        {today.studentAttendance.leaveToday}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-amber-600 transition-transform ${
                        studentTodayDrawer === "leave" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {studentTodayDrawer && (
                  <div
                    className={`mt-2 rounded-2xl border p-3 ${
                      studentTodayDrawer === "absent"
                        ? "border-rose-200 bg-rose-50/70"
                        : "border-amber-200 bg-amber-50/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-[10.5px] font-extrabold uppercase ${
                          studentTodayDrawer === "absent"
                            ? "text-rose-800"
                            : "text-amber-900"
                        }`}
                      >
                        {studentTodayDrawer === "absent"
                          ? `Students Absent Today (${today.studentAttendance.absentStudents.length})`
                          : `Students On Leave Today (${today.studentAttendance.leaveStudents.length})`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setStudentTodayDrawer(null)}
                        className="rounded-lg bg-white/80 p-1 text-slate-500 hover:bg-white"
                        aria-label="Close student list"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {(() => {
                      const items =
                        studentTodayDrawer === "absent"
                          ? today.studentAttendance.absentStudents
                          : today.studentAttendance.leaveStudents;
                      if (items.length === 0) {
                        return (
                          <p className="mt-1.5 text-xs font-semibold text-slate-600">
                            {today.studentAttendance.markedClasses === 0
                              ? "No classes have submitted roll call today yet."
                              : studentTodayDrawer === "absent"
                                ? "No students marked absent today."
                                : "No students on leave today."}
                          </p>
                        );
                      }
                      return (
                        <div className="mt-2 divide-y divide-black/5 rounded-xl bg-white/85 px-2.5">
                          {items.map((st) => (
                            <div
                              key={st.studentId}
                              className="flex items-center justify-between gap-2 py-2 text-xs"
                            >
                              <span className="truncate font-extrabold text-[#0F2942]">
                                {st.studentName}
                              </span>
                              <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                                Class {st.className} #{st.rollNumber}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Pending Leave Banner (Principal / Admin only) */}
            {canViewAllStaffPerf && today.pendingLeaves.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate?.("leave-approvals")}
                className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-left text-xs font-bold text-[#0F2942] transition-colors hover:bg-amber-100"
              >
                <span className="flex items-center gap-2">
                  <CalendarCheck2 className="h-4 w-4 text-amber-700" />
                  <span>
                    {today.pendingLeaves.length} Teacher Leave Request
                    {today.pendingLeaves.length === 1 ? "" : "s"} Pending
                    Approval
                  </span>
                </span>
                <span className="shrink-0 font-extrabold text-amber-800">
                  Review →
                </span>
              </button>
            )}
          </>
        )}
      </div>

      {/* 3. SINGLE UNIFIED SEARCH BAR (Student 360° with Fees/Progress/Marks + Teacher Lookup) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#0F2942]" />
          <input
            type="text"
            value={universalQuery}
            onChange={(e) => {
              setUniversalQuery(e.target.value);
              setSearchLimit(8);
            }}
            placeholder={
              isRecordViewer
                ? "Search student to check Fee Dues & 360° Record..."
                : /fee|account/i.test(viewerRole)
                ? "Search student by name, ID, class, or bus route..."
                : "Search student or teacher (name, ID, class)..."
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-10 text-xs font-bold text-[#0F2942] placeholder:font-medium placeholder:text-slate-400 focus:border-[#0F2942]/40 focus:bg-white focus:outline-none sm:text-sm"
          />
          {universalQuery && (
            <button
              type="button"
              aria-label="Clear Search"
              onClick={() => setUniversalQuery("")}
              className="absolute right-2.5 rounded-lg bg-slate-200/80 p-1 text-slate-600 hover:bg-slate-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Compact Paginated Search Results (Max 8 at a time — never a 173-card wall!) */}
        {universalQuery.trim() !== "" && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#0F2942]">
                Found {universalResults.matchedStudents.length} student
                {universalResults.matchedStudents.length === 1 ? "" : "s"}
                {universalResults.matchedTeachers.length > 0
                  ? ` · ${universalResults.matchedTeachers.length} staff`
                  : ""}
              </span>
            </div>

            {universalResults.matchedStudents.length === 0 &&
              universalResults.matchedTeachers.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  No match for &ldquo;{universalQuery}&rdquo;.
                </div>
              )}

            {universalResults.matchedStudents.length > 0 && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {universalResults.matchedStudents
                    .slice(0, searchLimit)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 transition-colors hover:border-[#0F2942]/40 hover:bg-white"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            openStudent360(
                              s.id,
                              isRecordViewer ? "fees" : "profile"
                            )
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#0F2942] text-amber-300">
                            {s.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={s.photoData}
                                alt={s.studentName}
                                loading="lazy"
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <span className="font-heading text-xs font-extrabold">
                                {s.studentName.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-heading truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                              {s.studentName}
                            </p>
                            <p className="truncate text-[11px] font-medium text-slate-500">
                              F: {s.fatherName}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                {s.currentClass}
                                {s.rollNumber ? ` • R${s.rollNumber}` : ""}
                              </span>
                              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                {s.referenceId}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => openStudent360(s.id, "fees")}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                          >
                            Fees
                          </button>
                          <button
                            type="button"
                            onClick={() => openStudent360(s.id, "progress")}
                            className="rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                          >
                            Progress
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                {universalResults.matchedStudents.length > searchLimit && (
                  <button
                    type="button"
                    onClick={() => setSearchLimit((n) => n + 10)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
                  >
                    Show more ({universalResults.matchedStudents.length - searchLimit} remaining)
                  </button>
                )}
              </div>
            )}

            {universalResults.matchedTeachers.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                  Teachers ({universalResults.matchedTeachers.length})
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {universalResults.matchedTeachers.slice(0, 6).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTeacherId(t.id)}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-[#0F2942]/40 hover:bg-white"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#0F2942]">
                          {t.fullName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {t.teacherCode} • {t.roleSummary || "Faculty"}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-extrabold text-amber-700">
                        View →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. PRINCIPAL-ONLY LIVE TEACHER PERFORMANCE PROGRESS BARS */}
      {canViewAllStaffPerf && perfList.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <TrendingUp className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Teacher Performance Snapshot
                </h2>
                <p className="text-[11px] text-slate-500">
                  60% Exam Results + 40% Punctuality • School Avg:{" "}
                  <strong className="text-[#0F2942]">
                    {perfOverview?.avgOverallScore ?? 0}%
                  </strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.("staff-performance")}
              className="rounded-xl bg-[#0F2942] px-3.5 py-2 text-[11.5px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
            >
              All {perfList.length} Staff →
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {perfPreview.map((t) => (
              <button
                key={t.teacherId}
                type="button"
                onClick={() => setSelectedTeacherId(t.teacherId)}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3 text-left transition-colors hover:border-[#0F2942]/35 hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-extrabold text-[#0F2942]">
                    {t.fullName}
                  </p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${tierBadgeStyle(
                      t.tier
                    )}`}
                  >
                    {t.overallScore}% • {t.tier}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className={`h-full rounded-full ${scoreBarColor(t.overallScore)}`}
                    style={{
                      width: `${Math.min(100, Math.max(4, t.overallScore))}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[10.5px] font-semibold text-slate-500">
                  Punctuality {t.punctualityScore}% •{" "}
                  {t.resultPassPct !== null
                    ? `Pass ${t.resultPassPct}%`
                    : "Awaiting Exam"}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5. SCHOOL STRENGTH & TRANSPORT VISUAL OVERVIEW (No Contradictory Teacher Count!) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* 3 Clean Student Strength Cards */}
        <div className="grid grid-cols-3 gap-2.5 lg:col-span-2 lg:grid-cols-1">
          <button
            type="button"
            onClick={() => jumpToFilteredStudents({})}
            className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-2xs transition-all ${
              openSection === "students" &&
              selectedTransport === "All" &&
              selectedClass === "All"
                ? "border-[#0F2942] bg-[#0F2942] text-white"
                : "border-slate-200 bg-white hover:border-[#0F2942]/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold opacity-75">
                Total Students
              </span>
              <Users className="h-4 w-4 text-amber-500" />
            </div>
            <p className="font-heading mt-1 text-2xl font-extrabold">
              {totalActiveStudents}
            </p>
            <p className="text-[10.5px] font-semibold opacity-75">
              {totalPendingStudents > 0
                ? `+${totalPendingStudents} pending`
                : "Browse list →"}
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              jumpToFilteredStudents({ transport: "School Transport" })
            }
            className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-2xs transition-all ${
              openSection === "students" &&
              selectedTransport === "School Transport"
                ? "border-[#0F2942] bg-[#0F2942] text-white"
                : "border-slate-200 bg-white hover:border-[#0F2942]/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold opacity-75">
                School Van
              </span>
              <Bus className="h-4 w-4 text-amber-600" />
            </div>
            <p className="font-heading mt-1 text-2xl font-extrabold">
              {transportStudentsCount}
            </p>
            <p className="text-[10.5px] font-semibold opacity-75">
              {activeRoutesCount} routes →
            </p>
          </button>

          <button
            type="button"
            onClick={() => jumpToFilteredStudents({ transport: "Local" })}
            className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-2xs transition-all ${
              openSection === "students" && selectedTransport === "Local"
                ? "border-[#0F2942] bg-[#0F2942] text-white"
                : "border-slate-200 bg-white hover:border-[#0F2942]/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold opacity-75">Local</span>
              <Home className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="font-heading mt-1 text-2xl font-extrabold">
              {localStudentsCount}
            </p>
            <p className="text-[10.5px] font-semibold opacity-75">
              Self / Walk →
            </p>
          </button>
        </div>

        {/* Transport vs Local Animated Donut */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-3">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
            Transport vs Local Breakdown
          </h3>
          <div
            ref={donutRef}
            className="mt-3 flex flex-col items-center gap-4 sm:flex-row"
          >
            {(() => {
              const pct = totalActiveStudents
                ? Math.round(
                    (transportStudentsCount / totalActiveStudents) * 100
                  )
                : 0;
              const localPct = totalActiveStudents ? 100 - pct : 0;
              const r = 50;
              const c = 2 * Math.PI * r;
              const shown = donutAnimated ? pct : 0;
              const shownLocal = donutAnimated ? localPct : 0;
              return (
                <button
                  type="button"
                  aria-label="View students on school transport"
                  onClick={() =>
                    jumpToFilteredStudents({ transport: "School Transport" })
                  }
                  onMouseEnter={() => setDonutFocus("transport")}
                  onMouseLeave={() => setDonutFocus(null)}
                  className="relative h-34 w-34 shrink-0 rounded-full transition-transform hover:scale-[1.03]"
                >
                  <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
                    <circle
                      cx="66"
                      cy="66"
                      r={r}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth={donutFocus === "local" ? 18 : 15}
                      strokeDasharray={`${(shownLocal / 100) * c} ${c}`}
                      strokeDashoffset={-(shown / 100) * c}
                      style={{
                        transition:
                          "stroke-dasharray 1.2s cubic-bezier(0.22,1,0.36,1)",
                      }}
                    />
                    <circle
                      cx="66"
                      cy="66"
                      r={r}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth={donutFocus === "transport" ? 18 : 15}
                      strokeLinecap="round"
                      strokeDasharray={`${(shown / 100) * c} ${c}`}
                      style={{
                        transition:
                          "stroke-dasharray 1.2s cubic-bezier(0.22,1,0.36,1)",
                      }}
                    />
                  </svg>
                  <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-heading text-xl font-extrabold text-[#0F2942]">
                      {donutFocus === "local" ? `${localPct}%` : `${pct}%`}
                    </span>
                    <span className="text-[10.5px] font-bold text-slate-500">
                      {donutFocus === "local" ? "local" : "on van"}
                    </span>
                  </span>
                </button>
              );
            })()}
            <div className="w-full min-w-0 flex-1 space-y-2 text-xs">
              <button
                type="button"
                onMouseEnter={() => setDonutFocus("transport")}
                onMouseLeave={() => setDonutFocus(null)}
                onClick={() =>
                  jumpToFilteredStudents({ transport: "School Transport" })
                }
                className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left hover:border-amber-300 hover:bg-white"
              >
                <span className="inline-flex items-center gap-2 font-bold text-[#0F2942]">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  School Van ({activeRoutesCount} routes)
                </span>
                <span className="font-extrabold text-[#0F2942]">
                  {transportStudentsCount} →
                </span>
              </button>
              <button
                type="button"
                onMouseEnter={() => setDonutFocus("local")}
                onMouseLeave={() => setDonutFocus(null)}
                onClick={() => jumpToFilteredStudents({ transport: "Local" })}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left hover:border-slate-300 hover:bg-white"
              >
                <span className="inline-flex items-center gap-2 font-bold text-[#0F2942]">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  Local Students
                </span>
                <span className="font-extrabold text-[#0F2942]">
                  {localStudentsCount} →
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 6. COLLAPSIBLE, PAGINATED STUDENT DIRECTORY (Only Opens When Tapped!) */}
      {openSection === "students" && (
        <div className="overflow-hidden rounded-3xl border-2 border-[#0F2942]/20 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Student Directory ({filteredDirectory.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Tap any student to open Fees, Progress Bar &amp; Marks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenSection(null)}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              <ChevronDown className="h-3.5 w-3.5 rotate-180" />
              Hide
            </button>
          </div>

          <div className="space-y-3 bg-slate-50/50 p-3.5 sm:p-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <CustomSelect
                ariaLabel="Filter by Class"
                value={selectedClass}
                onChange={(v) => {
                  setSelectedClass(v);
                  setDirLimit(20);
                }}
                size="sm"
                options={[
                  { value: "All", label: "All Classes" },
                  ...CLASS_ORDER.map((cls) => ({
                    value: cls,
                    label:
                      cls === "Nursery" ||
                      cls === "LKG" ||
                      cls.startsWith("UKG")
                        ? cls
                        : `Class ${cls}`,
                  })),
                ]}
              />

              <CustomSelect
                ariaLabel="Filter by Transport"
                value={
                  selectedRoute !== "All"
                    ? `ROUTE:${selectedRoute}`
                    : selectedTransport
                }
                onChange={(val) => {
                  if (val.startsWith("ROUTE:")) {
                    setSelectedTransport("School Transport");
                    setSelectedRoute(val.replace("ROUTE:", ""));
                  } else {
                    setSelectedTransport(val);
                    setSelectedRoute("All");
                  }
                  setDirLimit(20);
                }}
                size="sm"
                align="right"
                options={[
                  { value: "All", label: "All Transport & Local" },
                  { value: "Local", label: "Local Students Only" },
                  { value: "School Transport", label: "All School Van Students" },
                  ...TRANSPORT_ROUTES.map((r) => ({
                    value: `ROUTE:${r}`,
                    label: `Van Route: ${r}`,
                  })),
                ]}
              />
            </div>

            {filteredDirectory.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                No students match this filter.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {filteredDirectory.slice(0, dirLimit).map((s) => (
                    <div
                      key={s.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#0F2942] text-amber-300">
                          {s.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={s.photoData}
                              alt={s.studentName}
                              loading="lazy"
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-heading text-xs font-extrabold">
                              {s.studentName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-heading truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            {s.studentName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            F: {s.fatherName}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              {s.currentClass}
                              {s.rollNumber ? ` • R${s.rollNumber}` : ""}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              {s.referenceId}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => openStudent360(s.id, "fees")}
                          className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                        >
                          Fees
                        </button>
                        <button
                          type="button"
                          onClick={() => openStudent360(s.id, "progress")}
                          className="h-8 rounded-lg bg-[#0F2942] text-[11px] font-extrabold text-amber-300 hover:bg-[#163B5E]"
                        >
                          Progress
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReportCardStudent({
                              referenceId: s.referenceId,
                              studentName: s.studentName,
                            })
                          }
                          className="h-8 rounded-lg border border-amber-200 bg-amber-50 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
                        >
                          Marks Card
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px] text-slate-500">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-amber-600" />
                          {s.address || "—"}
                        </span>
                        {s.dateOfBirth && (
                          <span className="inline-flex shrink-0 items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDobDisplay(s.dateOfBirth)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {filteredDirectory.length > dirLimit && (
                  <button
                    type="button"
                    onClick={() => setDirLimit((n) => n + 20)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50"
                  >
                    Load 20 More ({filteredDirectory.length - dirLimit} left)
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Teacher Detail Drawer (Performance shown ONLY to Principal & Admin!) */}
      {selectedTeacher && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-6"
          onClick={() => setSelectedTeacherId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[#0F2942] text-amber-300">
                  {selectedTeacher.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedTeacher.photoData}
                      alt={selectedTeacher.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading truncate text-base font-extrabold text-[#0F2942]">
                    {selectedTeacher.fullName}
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    {selectedTeacher.teacherCode} •{" "}
                    {selectedTeacher.roleSummary || "Teaching Faculty"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Teacher Profile"
                onClick={() => setSelectedTeacherId(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Principal/Admin Only: Teacher Progress Bar right at the TOP! */}
            {canViewAllStaffPerf && perfById[selectedTeacher.id] && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                    Performance Progress
                  </p>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${tierBadgeStyle(
                      perfById[selectedTeacher.id].tier
                    )}`}
                  >
                    {perfById[selectedTeacher.id].overallScore}% •{" "}
                    {perfById[selectedTeacher.id].tier}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white">
                  <div
                    className={`h-full rounded-full ${scoreBarColor(
                      perfById[selectedTeacher.id].overallScore
                    )}`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(4, perfById[selectedTeacher.id].overallScore)
                      )}%`,
                    }}
                  />
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-white px-3 py-2">
                    <span className="text-slate-500">Punctuality (40%)</span>
                    <p className="font-extrabold text-[#0F2942]">
                      {perfById[selectedTeacher.id].punctualityScore}%{" "}
                      <span className="font-medium text-slate-500">
                        (L:{perfById[selectedTeacher.id].lateCount} • E:
                        {perfById[selectedTeacher.id].earlyCount})
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl bg-white px-3 py-2">
                    <span className="text-slate-500">Exam Marks (60%)</span>
                    <p className="font-extrabold text-[#0F2942]">
                      {perfById[selectedTeacher.id].resultPassPct !== null
                        ? `${perfById[selectedTeacher.id].resultPassPct}% Pass`
                        : "Awaiting Exam"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
              {[
                ["Subjects", selectedTeacher.subjects || "—"],
                ["Classes", selectedTeacher.classesTaught || "—"],
                [
                  "Form Teacher",
                  selectedTeacher.formTeacherClass
                    ? `Class ${selectedTeacher.formTeacherClass}`
                    : "—",
                ],
                ["Mobile", selectedTeacher.mobileNumber || "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">
                    {k}
                  </p>
                  <p className="mt-0.5 font-bold text-[#0F2942]">{v}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`tel:${selectedTeacher.mobileNumber}`}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300"
              >
                <Phone className="h-3.5 w-3.5" /> Call Teacher
              </a>
              {canViewAllStaffPerf && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTeacherId(null);
                    onNavigate?.("staff-performance");
                  }}
                  className="inline-flex h-9.5 items-center rounded-xl border border-slate-200 px-4 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50"
                >
                  Full Staff Performance →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1-Tap Staff Attendance Entry Modal (Teachers, Office, Drivers & Peons) */}
      <QuickStaffEntryModal
        open={staffEntryOpen}
        onClose={() => setStaffEntryOpen(false)}
        teachers={teachers.map((t) => ({
          id: t.id,
          fullName: t.fullName,
          teacherCode: t.teacherCode,
          roleSummary: t.roleSummary,
        }))}
        supportStaff={today?.supportStaff || []}
        onSaved={() => loadToday(true)}
      />

      {/* Student Marks Card Modal */}
      {reportCardStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setReportCardStudent(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Marks Card — {reportCardStudent.studentName} (
                {reportCardStudent.referenceId})
              </h3>
              <button
                type="button"
                aria-label="Close Marks Card"
                onClick={() => setReportCardStudent(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <StudentReportCard referenceId={reportCardStudent.referenceId} />
          </div>
        </div>
      )}

      {/* Upgraded Student 360° Drawer (Profile, Fees + Clearance, Progress Graph, Marks) */}
      <AdminStudent360Drawer
        studentId={drawerStudentId}
        initialTab={drawerInitialTab}
        onClose={() => setDrawerStudentId(null)}
        readOnly={true}
      />
    </div>
  );
}
