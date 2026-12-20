"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  Home,
  LayoutGrid,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { CLASS_ORDER, formatDobDisplay, TRANSPORT_ROUTES } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
import { StudentReportCard } from "@/components/StudentReportCard";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";
import type {
  PendingStudentItem,
  TeacherRecord,
  TeacherStudentLookupItem,
} from "@/components/TeacherPortalClient";

type MonitorSection = "faculty" | "transport" | "classes" | "students" | null;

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
  onNavigate?: (tab: "leave" | "payroll" | "approvals" | "staff-performance") => void;
}) {
  // Accordion drawer state — all closed by default so the screen fits cleanly on mobile without endless scrolling
  const [openSection, setOpenSection] = useState<MonitorSection>(null);

  // Top Universal Instant Search Bar (Searches Any Student or Teacher across the Entire School)
  const [universalQuery, setUniversalQuery] = useState<string>("");

  const [selectedClass, setSelectedClass] = useState<string>("All");
  const [reportCardStudent, setReportCardStudent] = useState<{
    referenceId: string;
    studentName: string;
  } | null>(null);
  const [selectedTransport, setSelectedTransport] = useState<string>("All");
  const [selectedRoute, setSelectedRoute] = useState<string>("All");

  const isPrincipalViewer =
    /\bprincipal\b/i.test(viewerRole) && !/\bvice\s*principal\b/i.test(viewerRole);

  function toggleSection(sec: Exclude<MonitorSection, null>) {
    setOpenSection((prev) => (prev === sec ? null : sec));
  }

  // Core KPI Counts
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
  const activeFacultyCount = useMemo(
    () => teachers.filter((t) => t.isActive).length,
    [teachers]
  );
  const pinVerifiedFacultyCount = useMemo(
    () => teachers.filter((t) => t.hasPin).length,
    [teachers]
  );

  // Class-wise counts
  const classBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      counts.set(s.currentClass, (counts.get(s.currentClass) ?? 0) + 1);
    }
    return CLASS_ORDER.map((cls) => ({
      cls,
      count: counts.get(cls) ?? 0,
    }));
  }, [students]);

  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [today, setToday] = useState<{
    date: string;
    totalTeachers: number;
    presentCount: number;
    absent: { teacherId: string; teacherName: string; detail: string }[];
    lateOrHalf: { teacherId: string; teacherName: string; kind: string; detail: string }[];
    pendingLeaves: { id: string; teacherName: string; leaveType: string; fromDate: string; toDate: string }[];
    pendingStudentsCount: number;
  } | null>(null);
  const [todayError, setTodayError] = useState(false);
  const [teacherPerf, setTeacherPerf] = useState<Record<string, {
    overallScore: number; tier: string; punctualityScore: number;
    lateCount: number; earlyCount: number; totalFullDayLeaves: number;
    resultPassPct: number | null; resultAvgPct: number | null;
  }>>({});

  useEffect(() => {
    let cancelled = false;
    fetch("/api/monitor/today", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("today"))))
      .then((data) => { if (!cancelled) setToday(data); })
      .catch(() => { if (!cancelled) setTodayError(true); });
    fetch("/api/teacher-performance", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.teachers) return;
        const map: typeof teacherPerf = {};
        for (const t of data.teachers) map[t.teacherId] = t;
        setTeacherPerf(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedTeacher = selectedTeacherId
    ? teachers.find((t) => t.id === selectedTeacherId) ?? null
    : null;

  const populatedClassesCount = useMemo(
    () => classBreakdown.filter((c) => c.count > 0).length,
    [classBreakdown]
  );

  // Transport route counts
  const routeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      if (s.transportMode === "School Transport") {
        const key = (s.vehicleRoute?.trim() || "Unspecified Route").toUpperCase();
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    const official = TRANSPORT_ROUTES.map((r) => ({
      route: r,
      count: map.get(r.toUpperCase()) ?? 0,
    }));
    return official;
  }, [students]);

  const activeRoutesCount = useMemo(
    () => routeBreakdown.filter((r) => r.count > 0).length,
    [routeBreakdown]
  );

  // Top Universal Instant Search Results (Matches Student Name, ID, DOB, Father/Mother Name, Mobile, Village, Class, Roll, or Teacher Name/ID/Subject)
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

    const matchedTeachers = teachers.filter((t) => {
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q) ||
        t.subjects.toLowerCase().includes(q) ||
        t.classesTaught.toLowerCase().includes(q) ||
        (t.formTeacherClass || "").toLowerCase().includes(q) ||
        (t.roleSummary || "").toLowerCase().includes(q) ||
        (t.address || "").toLowerCase().includes(q)
      );
    });

    return { matchedStudents, matchedTeachers };
  }, [universalQuery, students, teachers]);

  // Filtered students for directory drawer (strictly class & transport dropdowns — no duplicate search bar inside drawer)
  const filteredDirectory = useMemo(() => {
    return students.filter((s) => {
      if (selectedClass !== "All" && s.currentClass !== selectedClass) {
        return false;
      }
      if (
        selectedTransport !== "All" &&
        s.transportMode !== selectedTransport
      ) {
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

  function jumpToFilteredStudents(opts: {
    cls?: string;
    transport?: string;
    route?: string;
    query?: string;
  }) {
    if (opts.query) {
      setUniversalQuery(opts.query);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSelectedClass(opts.cls ?? "All");
    setSelectedTransport(opts.transport ?? "All");
    setSelectedRoute(opts.route ?? "All");
    setOpenSection("students");
  }

  return (
    <div className="mx-auto max-w-6xl min-w-0 overflow-x-hidden space-y-4">
      {/* 1. Compact Mobile-First Executive Header + Admin Quick Teacher Switcher */}
      <div
        className={`overflow-hidden rounded-3xl border p-4 text-white shadow-md sm:p-5 ${
          isPrincipalViewer
            ? "border-amber-400/70 bg-gradient-to-r from-[#061423] via-[#0F2942] to-[#3B2806]"
            : "border-amber-400/40 bg-gradient-to-r from-[#081A2C] via-[#0F2942] to-[#163B5E]"
        }`}
      >
        <div className="flex items-start justify-between gap-2.5 sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase">
              {isPrincipalViewer ? (
                <Award className="h-3 w-3 shrink-0 text-amber-400" />
              ) : (
                <ShieldCheck className="h-3 w-3 shrink-0 text-amber-400" />
              )}
              <span>
                {isPrincipalViewer
                  ? "Principal Monitoring Desk"
                  : "Office & Admin Monitoring"}
              </span>
            </div>
            <h1 className="font-heading mt-1.5 text-lg leading-snug font-extrabold text-white sm:text-xl">
              {viewerName}
            </h1>
            <p className="mt-0.5 text-xs leading-relaxed break-words text-slate-300 sm:text-[13px]">
              Search any student or teacher below, or tap any summary card to
              inspect live school records.
            </p>
          </div>

          <span className="shrink-0 rounded-xl border border-amber-400/40 bg-white/10 px-2.5 py-1.5 text-center">
            <span className="block text-[8.5px] font-bold tracking-wider text-amber-200 uppercase">
              Live Sync
            </span>
            <span className="font-heading text-[11px] font-extrabold text-emerald-300">
              ● Active
            </span>
          </span>
        </div>

        {/* If Admin is previewing a teacher's Monitoring Desk, show a sleek Teacher Switcher right inside the header */}
        {isAdminViewer && onSelectTeacher && teachers.length > 1 && (
          <div className="mt-3.5 flex flex-col gap-1.5 border-t border-white/15 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-bold text-amber-300">
              Admin Preview Mode — Switch Faculty Profile:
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

      {/* Aaj School Mein — today at a glance (marked exceptions only) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
            Aaj School Mein
          </h2>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
            {today ? today.date : "Aaj"}
          </span>
        </div>
        <p className="mt-1 max-w-full text-[13px] leading-relaxed break-words whitespace-normal text-slate-600">
          Ye mark kiye gaye absent / late / half-day aur approved leave par
          based hai. Jiska koi entry nahi, wo present mana gaya hai.
        </p>
        {todayError && (
          <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
            Aaj ki jaankari load nahi ho payi. Page refresh karke dekhein.
          </p>
        )}
        {!today && !todayError && (
          <p className="mt-3 text-xs font-semibold text-slate-500">Load ho raha hai…</p>
        )}
        {today && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
                <p className="text-xs font-bold text-emerald-800">Teachers Present</p>
                <p className="font-heading mt-1 text-2xl font-extrabold text-[#0F2942]">
                  {today.presentCount}
                  <span className="text-sm text-slate-500"> / {today.totalTeachers}</span>
                </p>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
                <p className="text-xs font-bold text-rose-800">Marked Absent / Leave Par</p>
                <p className="font-heading mt-1 text-2xl font-extrabold text-[#0F2942]">{today.absent.length}</p>
              </div>
              <button type="button" onClick={() => onNavigate?.("payroll")} className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-left transition-colors hover:bg-amber-100">
                <p className="text-xs font-bold text-amber-900">Late / Half-Day Aaj</p>
                <p className="font-heading mt-1 text-2xl font-extrabold text-[#0F2942]">{today.lateOrHalf.length}</p>
                <p className="text-[11px] font-bold text-amber-800">Payroll mein dekhein →</p>
              </button>
              <button type="button" onClick={() => onNavigate?.("leave")} className="rounded-2xl border border-[#0F2942]/20 bg-slate-50 p-3.5 text-left transition-colors hover:bg-slate-100">
                <p className="text-xs font-bold text-[#0F2942]">Leave Approval Pending</p>
                <p className="font-heading mt-1 text-2xl font-extrabold text-[#0F2942]">{today.pendingLeaves.length}</p>
                <p className="text-[11px] font-bold text-slate-600">
                  {today.pendingStudentsCount > 0 ? `+ ${today.pendingStudentsCount} student approval • ` : ""}Leave Desk →
                </p>
              </button>
            </div>
            {(today.absent.length > 0 || today.lateOrHalf.length > 0 || today.pendingLeaves.length > 0) && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {today.absent.length > 0 && (
                  <div className="rounded-2xl bg-rose-50/70 p-3">
                    <p className="text-xs font-extrabold text-rose-800">Absent / Approved Leave</p>
                    {today.absent.map((a) => (
                      <button key={a.teacherId + a.detail} type="button" onClick={() => setSelectedTeacherId(a.teacherId)} className="mt-1 block text-left text-xs font-semibold text-slate-700 hover:underline">
                        {a.teacherName} — {a.detail}
                      </button>
                    ))}
                  </div>
                )}
                {today.lateOrHalf.length > 0 && (
                  <div className="rounded-2xl bg-amber-50/80 p-3">
                    <p className="text-xs font-extrabold text-amber-900">Late Aaye / Half-Day</p>
                    {today.lateOrHalf.map((a) => (
                      <button key={a.teacherId + a.kind} type="button" onClick={() => setSelectedTeacherId(a.teacherId)} className="mt-1 block text-left text-xs font-semibold text-slate-700 hover:underline">
                        {a.teacherName} — {a.kind === "LATE_ENTRY" ? "Late" : "Half-Day"} {a.detail}
                      </button>
                    ))}
                  </div>
                )}
                {today.pendingLeaves.length > 0 && (
                  <div className="rounded-2xl bg-slate-100/80 p-3">
                    <p className="text-xs font-extrabold text-[#0F2942]">Leave Approval Ke Liye</p>
                    {today.pendingLeaves.map((l) => (
                      <p key={l.id} className="mt-1 text-xs font-semibold text-slate-700">
                        {l.teacherName} — {l.leaveType} ({l.fromDate} se {l.toDate})
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
            {today.absent.length === 0 && today.lateOrHalf.length === 0 && today.pendingLeaves.length === 0 && (
              <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                Aaj koi absent, late ya pending leave mark nahi hai — sab theek hai.
              </p>
            )}
          </>
        )}
      </div>

      {/* 2. HIGHLIGHTED UNIVERSAL SEARCH BAR */}
      <div className="rounded-2xl border-2 border-amber-400 bg-white p-2.5 shadow-sm ring-2 ring-amber-400/15 sm:p-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#0F2942]" />
          <input
            type="text"
            value={universalQuery}
            onChange={(e) => setUniversalQuery(e.target.value)}
            placeholder="Naam, Student ID, Roll No. ya Mobile likhein..."
            className="w-full rounded-xl border-2 border-[#0F2942]/25 bg-slate-50/70 py-2.5 pr-9 pl-10 text-xs font-bold text-[#0F2942] placeholder:font-medium placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none sm:text-sm"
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
        <p className="mt-1.5 px-1 text-xs leading-relaxed break-words whitespace-normal font-medium text-slate-600">
          Instant Lookup: Type student name, ID (e.g. EMPHSS-007), Date of
          Birth, father&apos;s name, mobile, village, or teacher name.
        </p>

        {/* Live Universal Search Results */}
        {universalQuery.trim() !== "" && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#0F2942]">
                Found {universalResults.matchedStudents.length} Student(s) &amp;{" "}
                {universalResults.matchedTeachers.length} Staff Member(s)
              </span>
              <button
                type="button"
                onClick={() => setUniversalQuery("")}
                className="text-[11px] font-extrabold text-rose-600 hover:underline"
              >
                Close Search
              </button>
            </div>

            {universalResults.matchedStudents.length === 0 &&
              universalResults.matchedTeachers.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                  No student or teacher found matching &ldquo;{universalQuery}
                  &rdquo;.
                </div>
              )}

            {/* Matched Students */}
            {universalResults.matchedStudents.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                  Matching Students ({universalResults.matchedStudents.length})
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {universalResults.matchedStudents.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-400">
                            {s.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={s.photoData}
                                alt={s.studentName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="rounded bg-white px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#0F2942] shadow-2xs">
                                {s.referenceId}
                              </span>
                              <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                                Class {s.currentClass}
                                {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setDrawerStudentId(s.id)}
                              className="font-heading mt-0.5 block text-left text-xs font-extrabold text-[#0F2942] hover:text-amber-700 hover:underline sm:text-sm"
                            >
                              {s.studentName}
                            </button>
                            <p className="text-[10.5px] text-slate-600">
                              Father: <strong>{s.fatherName}</strong>
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setReportCardStudent({
                                referenceId: s.referenceId,
                                studentName: s.studentName,
                              })
                            }
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-100"
                            title="View Student Marks Card"
                          >
                            <Award className="h-3.5 w-3.5 text-amber-600" />
                            <span>Marks Card</span>
                          </button>
                          <a
                            href={`tel:${s.mobileNumber}`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title={`Call ${s.mobileNumber}`}
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-200/70 pt-2 text-[10.5px]">
                        <div className="flex flex-wrap items-center gap-2 text-slate-600">
                          {s.dateOfBirth && (
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <Calendar className="h-3 w-3 text-[#0F2942]" />
                              DOB: {formatDobDisplay(s.dateOfBirth)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-0.5 font-semibold">
                            <MapPin className="h-3 w-3 text-amber-600" />
                            {s.address}
                          </span>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 font-bold ${
                            s.transportMode === "School Transport"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200/80 text-slate-700"
                          }`}
                        >
                          {s.transportMode === "School Transport"
                            ? `Van: ${s.vehicleRoute || "Transport"}`
                            : "Local"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Matched Teachers */}
            {universalResults.matchedTeachers.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10.5px] font-extrabold tracking-wider text-slate-400 uppercase">
                  Matching Teachers &amp; Staff (
                  {universalResults.matchedTeachers.length})
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {universalResults.matchedTeachers.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 shadow-2xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-400">
                          {t.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={t.photoData}
                              alt={t.fullName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <User className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                              {t.teacherCode}
                            </span>
                            <span className="rounded bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-slate-700">
                              {t.roleSummary || "Faculty"}
                            </span>
                          </div>
                          <button type="button" onClick={() => setSelectedTeacherId(t.id)} className="font-heading mt-0.5 block text-left text-xs font-extrabold text-[#0F2942] hover:text-amber-700 hover:underline sm:text-sm">
                            {t.fullName}
                          </button>
                          <p className="text-[10.5px] text-slate-600">
                            {t.formTeacherClass
                              ? `Form Teacher: Class ${t.formTeacherClass} • `
                              : ""}
                            {t.subjects}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`tel:${t.mobileNumber}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        title={`Call ${t.fullName}`}
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Interactive 2x2 Summary KPI Grid (Tapping any KPI directly opens its drawer!) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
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
          <div className="flex w-full items-center justify-between">
            <span
              className={`text-[11px] font-bold ${
                openSection === "students" &&
                selectedTransport === "All" &&
                selectedClass === "All"
                  ? "text-amber-300"
                  : "text-slate-500"
              }`}
            >
              Total Students
            </span>
            <Users
              className={`h-4 w-4 ${
                openSection === "students" &&
                selectedTransport === "All" &&
                selectedClass === "All"
                  ? "text-amber-400"
                  : "text-[#0F2942]"
              }`}
            />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold">
            {totalActiveStudents}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              openSection === "students" &&
              selectedTransport === "All" &&
              selectedClass === "All"
                ? "text-slate-200"
                : "text-amber-700"
            }`}
          >
            {totalPendingStudents > 0
              ? `+${totalPendingStudents} pending`
              : "Tap to view list →"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleSection("transport")}
          className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-2xs transition-all ${
            openSection === "transport"
              ? "border-[#0F2942] bg-[#0F2942] text-white"
              : "border-slate-200 bg-white hover:border-[#0F2942]/40"
          }`}
        >
          <div className="flex w-full items-center justify-between">
            <span
              className={`text-[11px] font-bold ${
                openSection === "transport" ? "text-amber-300" : "text-slate-500"
              }`}
            >
              On Transport
            </span>
            <Bus
              className={`h-4 w-4 ${
                openSection === "transport" ? "text-amber-400" : "text-amber-600"
              }`}
            />
          </div>
          <p
            className={`font-heading mt-1.5 text-2xl font-extrabold ${
              openSection === "transport" ? "text-white" : "text-amber-700"
            }`}
          >
            {transportStudentsCount}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              openSection === "transport" ? "text-slate-200" : "text-slate-500"
            }`}
          >
            {activeRoutesCount} van route(s) →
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
          <div className="flex w-full items-center justify-between">
            <span
              className={`text-[11px] font-bold ${
                openSection === "students" && selectedTransport === "Local"
                  ? "text-amber-300"
                  : "text-slate-500"
              }`}
            >
              Local Students
            </span>
            <Home
              className={`h-4 w-4 ${
                openSection === "students" && selectedTransport === "Local"
                  ? "text-amber-400"
                  : "text-emerald-600"
              }`}
            />
          </div>
          <p
            className={`font-heading mt-1.5 text-2xl font-extrabold ${
              openSection === "students" && selectedTransport === "Local"
                ? "text-white"
                : "text-emerald-700"
            }`}
          >
            {localStudentsCount}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              openSection === "students" && selectedTransport === "Local"
                ? "text-slate-200"
                : "text-slate-500"
            }`}
          >
            Self / Walking →
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleSection("faculty")}
          className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left shadow-2xs transition-all ${
            openSection === "faculty"
              ? "border-[#0F2942] bg-[#0F2942] text-white"
              : "border-slate-200 bg-white hover:border-[#0F2942]/40"
          }`}
        >
          <div className="flex w-full items-center justify-between">
            <span
              className={`text-[11px] font-bold ${
                openSection === "faculty" ? "text-amber-300" : "text-slate-500"
              }`}
            >
              Teachers Active
            </span>
            <UserCheck
              className={`h-4 w-4 ${
                openSection === "faculty" ? "text-amber-400" : "text-[#0F2942]"
              }`}
            />
          </div>
          <p className="font-heading mt-1.5 text-2xl font-extrabold">
            {pinVerifiedFacultyCount}/{activeFacultyCount}
          </p>
          <p
            className={`mt-0.5 text-[10.5px] font-semibold ${
              openSection === "faculty" ? "text-slate-200" : "text-emerald-700"
            }`}
          >
            Tap to view staff →
          </p>
        </button>
      </div>

      {/* 4. Single Active Panel View — Only Shows the Exact Section Tapped Above (Zero Duplicate Clutter!) */}
      <div className="space-y-3">
        {/* DRAWER 1: Faculty & Staff Login Roster */}
        {openSection === "faculty" && (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942]/20 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleSection("faculty")}
            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-4 sm:py-3.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400 sm:h-10 sm:w-10">
                <GraduationCap className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-base">
                  Teachers &amp; Staff Login List
                </h2>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-500 sm:text-xs">
                  {pinVerifiedFacultyCount} of {activeFacultyCount} teachers
                  logged in &amp; PIN set
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap text-emerald-800 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {teachers.length} Staff
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform ${
                  openSection === "faculty"
                    ? "rotate-180 bg-[#0F2942] text-amber-400"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </span>
            </div>
          </button>

          {openSection === "faculty" && (
            <div className="border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {teachers.map((t) => {
                  const isPrin =
                    /\bprincipal\b/i.test(t.roleSummary || "") &&
                    !/\bvice\s*principal\b/i.test(t.roleSummary || "");
                  return (
                    <div
                      key={t.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border bg-white p-3 shadow-2xs ${
                        isPrin ? "border-amber-300" : "border-slate-200/80"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
                          {t.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={t.photoData}
                              alt={t.fullName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <User className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                              {t.teacherCode}
                            </span>
                            <span
                              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                                t.hasPin
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {t.hasPin ? (
                                <>
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  PIN Set
                                </>
                              ) : (
                                <>
                                  <Clock className="h-2.5 w-2.5" />
                                  Pending
                                </>
                              )}
                            </span>
                          </div>
                          <button type="button" onClick={() => setSelectedTeacherId(t.id)} className="font-heading mt-0.5 block text-left text-xs font-extrabold text-[#0F2942] hover:text-amber-700 hover:underline sm:text-sm">
                            {t.fullName}
                          </button>
                          <p className="text-[10.5px] font-semibold text-slate-500">
                            {t.formTeacherClass
                              ? `Form Teacher: Class ${t.formTeacherClass}`
                              : t.roleSummary || "Teaching Faculty"}
                          </p>
                        </div>
                      </div>

                      <a
                        href={`tel:${t.mobileNumber}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        title={`Call ${t.fullName}`}
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        )}

        {/* DRAWER 2: Transport Route Summary */}
        {openSection === "transport" && (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942]/20 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleSection("transport")}
            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-4 sm:py-3.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 sm:h-10 sm:w-10">
                <Bus className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-base">
                  Transport Routes Summary
                </h2>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-500 sm:text-xs">
                  {transportStudentsCount} on school van • {localStudentsCount}{" "}
                  local students
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap text-amber-900 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {transportStudentsCount} Van
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform ${
                  openSection === "transport"
                    ? "rotate-180 bg-[#0F2942] text-amber-400"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </span>
            </div>
          </button>

          {openSection === "transport" && (
            <div className="border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4">
              {/* Van Routes */}
              <div>
                <p className="mb-2 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  School Van / Bus Routes (Tap to view students)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {routeBreakdown.map(({ route, count }) => (
                    <button
                      key={route}
                      type="button"
                      onClick={() =>
                        jumpToFilteredStudents({
                          transport: "School Transport",
                          route,
                        })
                      }
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-bold text-[#0F2942] shadow-2xs hover:border-[#0F2942]"
                    >
                      <span>{route}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          count > 0
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {count} student{count === 1 ? "" : "s"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        )}

        {/* DRAWER 3: Class-Wise Student Strength */}
        {openSection === "classes" && (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942]/20 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleSection("classes")}
            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-4 sm:py-3.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800 sm:h-10 sm:w-10">
                <LayoutGrid className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-base">
                  Class-Wise Student Count
                </h2>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-500 sm:text-xs">
                  Nursery to Class 12th ({populatedClassesCount} active classes)
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap text-sky-900 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {totalActiveStudents} Total
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform ${
                  openSection === "classes"
                    ? "rotate-180 bg-[#0F2942] text-amber-400"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </span>
            </div>
          </button>

          {openSection === "classes" && (
            <div className="border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4">
              {(() => {
                const maxClsCount = Math.max(
                  1,
                  ...classBreakdown.map((c) => c.count)
                );
                const prePrimaryCount = classBreakdown
                  .filter(
                    (c) =>
                      c.cls === "Nursery" ||
                      c.cls === "LKG" ||
                      c.cls.startsWith("UKG")
                  )
                  .reduce((acc, c) => acc + c.count, 0);
                const primaryMiddleCount = classBreakdown
                  .filter((c) =>
                    ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].some(
                      (p) => c.cls.startsWith(p)
                    )
                  )
                  .reduce((acc, c) => acc + c.count, 0);
                const higherSecCount = classBreakdown
                  .filter((c) =>
                    ["9th", "10th", "11th", "12th"].some((p) =>
                      c.cls.startsWith(p)
                    )
                  )
                  .reduce((acc, c) => acc + c.count, 0);

                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-white px-3 py-2">
                        <div>
                          <p className="text-[10px] font-extrabold text-amber-800 uppercase">
                            Pre-Primary
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Nursery – UKG
                          </p>
                        </div>
                        <span className="font-heading text-lg font-extrabold text-[#0F2942]">
                          {prePrimaryCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-white px-3 py-2">
                        <div>
                          <p className="text-[10px] font-extrabold text-sky-800 uppercase">
                            Primary &amp; Middle
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Class 1st – 8th
                          </p>
                        </div>
                        <span className="font-heading text-lg font-extrabold text-[#0F2942]">
                          {primaryMiddleCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-3 py-2">
                        <div>
                          <p className="text-[10px] font-extrabold text-emerald-800 uppercase">
                            Higher Secondary
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Class 9th – 12th
                          </p>
                        </div>
                        <span className="font-heading text-lg font-extrabold text-[#0F2942]">
                          {higherSecCount}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] font-semibold text-slate-500">
                      Tap any class card below to inspect all students of that class:
                    </p>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {classBreakdown.map((item) => {
                        const label =
                          item.cls === "Nursery" ||
                          item.cls === "LKG" ||
                          item.cls.startsWith("UKG")
                            ? item.cls
                            : `Class ${item.cls}`;
                        return (
                          <button
                            key={item.cls}
                            type="button"
                            onClick={() =>
                              jumpToFilteredStudents({ cls: item.cls })
                            }
                            className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                              item.count > 0
                                ? "border-slate-200 bg-white shadow-2xs hover:border-[#0F2942] hover:bg-amber-50/30"
                                : "border-slate-200/60 bg-slate-100/60 opacity-60"
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-xs font-extrabold text-[#0F2942]">
                                {label}
                              </span>
                              <span className="text-[10.5px] font-semibold text-slate-500">
                                {item.count === 1
                                  ? "1 Student"
                                  : `${item.count} Students`}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-xl px-2.5 py-1 font-heading text-sm font-extrabold ${
                                item.count > 0
                                  ? "bg-[#0F2942] text-amber-300"
                                  : "bg-slate-200 text-slate-500"
                              }`}
                            >
                              {item.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
        )}

        {/* DRAWER 4: Browse Student Records by Class & Transport (No Redundant Search Bar Inside) */}
        {openSection === "students" && (
        <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942]/20 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => toggleSection("students")}
            className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-4 sm:py-3.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 sm:h-10 sm:w-10">
                <Users className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-heading text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-base">
                  All Student Records Directory
                </h2>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-500 sm:text-xs">
                  Filter students by class or school transport route
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold whitespace-nowrap text-emerald-800 sm:px-2.5 sm:py-1 sm:text-[11px]">
                {filteredDirectory.length} Shown
              </span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform ${
                  openSection === "students"
                    ? "rotate-180 bg-[#0F2942] text-amber-400"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <ChevronDown className="h-4 w-4" />
              </span>
            </div>
          </button>

          {openSection === "students" && (
            <div className="space-y-3.5 border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4">
              {/* 2-Column Class & Transport Filter Bar (No Search Input Inside Drawer) */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <CustomSelect
                  ariaLabel="Filter by Class"
                  value={selectedClass}
                  onChange={setSelectedClass}
                  size="sm"
                  options={[
                    { value: "All", label: "All Classes" },
                    ...CLASS_ORDER.map((cls) => ({
                      value: cls,
                      label:
                        cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")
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
                  }}
                  size="sm"
                  align="right"
                  options={[
                    { value: "All", label: "All Transport & Local" },
                    { value: "Local", label: "Local Students Only" },
                    {
                      value: "School Transport",
                      label: "All School Van Students",
                    },
                    ...TRANSPORT_ROUTES.map((r) => ({
                      value: `ROUTE:${r}`,
                      label: `Van Route: ${r}`,
                    })),
                  ]}
                />
              </div>

              {(selectedClass !== "All" ||
                selectedTransport !== "All" ||
                selectedRoute !== "All") && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                  <span className="font-semibold text-amber-900">
                    Showing {filteredDirectory.length} filtered student(s)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClass("All");
                      setSelectedTransport("All");
                      setSelectedRoute("All");
                    }}
                    className="font-extrabold text-[#0F2942] underline"
                  >
                    Clear Filters
                  </button>
                </div>
              )}

              {filteredDirectory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  No students match the selected filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {filteredDirectory.map((s) => (
                    <div
                      key={s.id}
                      style={{ contentVisibility: "auto", containIntrinsicSize: "170px" }}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                    >
                      {/* Top Row: Photo + Full-Width Student Name & Parent Details (Never Squeezed) */}
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
                          {s.photoData ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={s.photoData}
                              alt={s.studentName}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <User className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              {s.currentClass}
                              {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                              {s.referenceId}
                            </span>
                          </div>
                          <p className="font-heading mt-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                            {s.studentName}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-600">
                            F: {s.fatherName}
                          </p>
                        </div>
                      </div>

                      {/* Clean 2-Button Action Bar */}
                      <div className="mt-3 grid grid-cols-2 gap-2 border-y border-slate-100 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setReportCardStudent({
                              referenceId: s.referenceId,
                              studentName: s.studentName,
                            })
                          }
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 active:scale-95"
                          title="View Student Marks Card"
                        >
                          <Award className="h-4 w-4 text-amber-600" />
                          <span>Marks Card</span>
                        </button>
                        <a
                          href={`tel:${s.mobileNumber}`}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 active:scale-95"
                          title={`Call ${s.mobileNumber}`}
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="truncate">{s.mobileNumber}</span>
                        </a>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2 text-[10.5px]">
                        <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-600">
                          {s.dateOfBirth && (
                            <span className="inline-flex items-center gap-0.5">
                              <Calendar className="h-3 w-3 text-[#0F2942]" />
                              {formatDobDisplay(s.dateOfBirth)}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="h-3 w-3 text-amber-600" />
                            {s.address}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${
                            s.transportMode === "School Transport"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {s.transportMode === "School Transport"
                            ? `Van: ${s.vehicleRoute || "Transport"}`
                            : "Local"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Transport vs Local + Class strength visualization */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">Gaadi Par vs Local Bacche</h3>
          <div className="mt-3 flex h-5 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="bg-amber-400" style={{ width: `${totalActiveStudents ? Math.round((transportStudentsCount / totalActiveStudents) * 100) : 0}%` }} />
            <div className="bg-[#0F2942]" style={{ width: `${totalActiveStudents ? Math.round((localStudentsCount / totalActiveStudents) * 100) : 0}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] font-bold text-slate-700">
            <span>🟡 Gaadi: {transportStudentsCount} ({totalActiveStudents ? Math.round((transportStudentsCount / totalActiveStudents) * 100) : 0}%)</span>
            <span>🔵 Local: {localStudentsCount} ({totalActiveStudents ? Math.round((localStudentsCount / totalActiveStudents) * 100) : 0}%)</span>
            <span>Kul: {totalActiveStudents}</span>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">Class-Wise Bacche</h3>
          <div className="mt-3 space-y-1.5">
            {classBreakdown.filter((c) => c.count > 0).map((c) => {
              const max = Math.max(...classBreakdown.map((x) => x.count), 1);
              return (
                <button key={c.cls} type="button" onClick={() => jumpToFilteredStudents({ cls: c.cls })} className="flex w-full items-center gap-2 text-left">
                  <span className="w-28 shrink-0 text-xs leading-tight font-bold break-words whitespace-normal text-slate-700 sm:w-36 sm:text-[13px]">{c.cls}</span>
                  <span className="h-4 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-[#0F2942]" style={{ width: `${Math.round((c.count / max) * 100)}%` }} />
                  </span>
                  <span className="w-10 shrink-0 text-right text-[13px] font-extrabold text-[#0F2942]">{c.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Teacher detail drawer: biodata + performance (no salary) */}
      {selectedTeacher && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-6">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-slate-400">
                  {selectedTeacher.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={selectedTeacher.photoData} alt={selectedTeacher.fullName} className="h-full w-full object-cover" />
                  ) : (<User className="h-6 w-6" />)}
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading truncate text-base font-extrabold text-[#0F2942]">{selectedTeacher.fullName}</h3>
                  <p className="text-xs font-semibold text-slate-500">{selectedTeacher.teacherCode} • {selectedTeacher.roleSummary || "Teaching Faculty"}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedTeacherId(null)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 sm:text-[13px]">
              {[
                ["Subjects", selectedTeacher.subjects || "—"],
                ["Classes", selectedTeacher.classesTaught || "—"],
                ["Form Teacher", selectedTeacher.formTeacherClass ? `Class ${selectedTeacher.formTeacherClass}` : "—"],
                ["Qualification", selectedTeacher.qualification || "—"],
                ["Mobile", selectedTeacher.mobileNumber || "—"],
                ["Address", selectedTeacher.address || "—"],
                ["Father", selectedTeacher.fatherName || "—"],
                ["Mother", selectedTeacher.motherName || "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-extrabold tracking-wide text-slate-400 uppercase">{k}</p>
                  <p className="mt-0.5 font-bold text-[#0F2942]">{v}</p>
                </div>
              ))}
            </div>
            {teacherPerf[selectedTeacher.id] ? (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Performance — {teacherPerf[selectedTeacher.id].overallScore}/100 ({teacherPerf[selectedTeacher.id].tier})
                </p>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, Math.max(0, teacherPerf[selectedTeacher.id].overallScore))}%` }} />
                </div>
                <p className="mt-2 text-xs leading-relaxed font-semibold text-slate-600">
                  Punctuality {teacherPerf[selectedTeacher.id].punctualityScore}/100 • Late {teacherPerf[selectedTeacher.id].lateCount} • Half-day {teacherPerf[selectedTeacher.id].earlyCount} • Full-day leave {teacherPerf[selectedTeacher.id].totalFullDayLeaves}
                  {teacherPerf[selectedTeacher.id].resultPassPct !== null ? ` • Result pass ${teacherPerf[selectedTeacher.id].resultPassPct}%` : ""}
                  {teacherPerf[selectedTeacher.id].resultAvgPct !== null ? ` • Average ${teacherPerf[selectedTeacher.id].resultAvgPct}%` : ""}
                </p>
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs font-semibold text-slate-500">Performance jaankari load ho rahi hai ya abhi uplabdh nahi hai.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`tel:${selectedTeacher.mobileNumber}`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-400"><Phone className="h-4 w-4" /> Call Karein</a>
              <button type="button" onClick={() => { setSelectedTeacherId(null); onNavigate?.("staff-performance"); }} className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-extrabold text-[#0F2942] hover:bg-slate-50">Poori Staff Performance →</button>
            </div>
          </div>
        </div>
      )}

      {/* Student Marks Card Modal */}
      {reportCardStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-6">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Marks Card — {reportCardStudent.studentName} ({reportCardStudent.referenceId})
              </h3>
              <button
                type="button"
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
      <AdminStudent360Drawer
        studentId={drawerStudentId}
        onClose={() => setDrawerStudentId(null)}
        readOnly={true}
      />
    </div>
  );
}
