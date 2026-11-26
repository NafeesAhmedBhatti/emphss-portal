"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Bus,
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
} from "lucide-react";
import { CLASS_ORDER, TRANSPORT_ROUTES } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";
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
}: {
  viewerName: string;
  viewerRole: string;
  teachers: TeacherRecord[];
  students: TeacherStudentLookupItem[];
  pendingStudents: PendingStudentItem[];
}) {
  // Accordion drawer state — all closed by default so the screen fits cleanly on mobile without endless scrolling
  const [openSection, setOpenSection] = useState<MonitorSection>(null);

  const [selectedClass, setSelectedClass] = useState<string>("All");
  const [selectedTransport, setSelectedTransport] = useState<string>("All");
  const [selectedRoute, setSelectedRoute] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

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
    const officialSet = new Set(TRANSPORT_ROUTES.map((r) => r.toUpperCase()));
    const official = TRANSPORT_ROUTES.map((r) => ({
      route: r,
      count: map.get(r.toUpperCase()) ?? 0,
    }));
    const custom = Array.from(map.entries())
      .filter(([upper]) => !officialSet.has(upper))
      .map(([route, count]) => ({ route, count }));
    return [...official, ...custom];
  }, [students]);

  const activeRoutesCount = useMemo(
    () => routeBreakdown.filter((r) => r.count > 0).length,
    [routeBreakdown]
  );

  // Village / Area breakdown (Where students come from)
  const villageBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      const village = (s.address || "Bawli").trim().toUpperCase();
      if (village) {
        map.set(village, (map.get(village) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([village, count]) => ({ village, count }));
  }, [students]);

  // Filtered students for directory drawer
  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.mobileNumber.includes(q) ||
        (s.vehicleRoute || "").toLowerCase().includes(q)
      );
    });
  }, [
    students,
    selectedClass,
    selectedTransport,
    selectedRoute,
    searchQuery,
  ]);

  function jumpToFilteredStudents(opts: {
    cls?: string;
    transport?: string;
    route?: string;
    query?: string;
  }) {
    setSelectedClass(opts.cls ?? "All");
    setSelectedTransport(opts.transport ?? "All");
    setSelectedRoute(opts.route ?? "All");
    setSearchQuery(opts.query ?? "");
    setOpenSection("students");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* 1. Compact Mobile-First Executive Header */}
      <div
        className={`overflow-hidden rounded-3xl border p-4 text-white shadow-md sm:p-5 ${
          isPrincipalViewer
            ? "border-amber-400/70 bg-gradient-to-r from-[#061423] via-[#0F2942] to-[#3B2806]"
            : "border-amber-400/40 bg-gradient-to-r from-[#081A2C] via-[#0F2942] to-[#163B5E]"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase">
              {isPrincipalViewer ? (
                <Award className="h-3 w-3 shrink-0 text-amber-400" />
              ) : (
                <ShieldCheck className="h-3 w-3 shrink-0 text-amber-400" />
              )}
              <span className="truncate">
                {isPrincipalViewer
                  ? "Principal Monitoring Desk"
                  : "Office & Admin Monitoring"}
              </span>
            </div>
            <h1 className="font-heading mt-1.5 truncate text-lg font-extrabold text-white sm:text-xl">
              {viewerName}
            </h1>
            <p className="text-[11px] text-slate-300 sm:text-xs">
              Tap any summary card or dropdown below to inspect live school
              records.
            </p>
          </div>

          <span className="shrink-0 rounded-xl border border-amber-400/40 bg-white/10 px-3 py-1.5 text-center">
            <span className="block text-[9px] font-bold tracking-wider text-amber-200 uppercase">
              Live Sync
            </span>
            <span className="font-heading text-xs font-extrabold text-emerald-300">
              ● Active
            </span>
          </span>
        </div>
      </div>

      {/* 2. Interactive 2x2 Summary KPI Grid (Tapping any KPI directly opens its drawer!) */}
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
            className={`mt-0.5 truncate text-[10.5px] font-semibold ${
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
            className={`mt-0.5 truncate text-[10.5px] font-semibold ${
              openSection === "transport" ? "text-slate-200" : "text-slate-500"
            }`}
          >
            {activeRoutesCount} van route(s) →
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            jumpToFilteredStudents({ transport: "Local" })
          }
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
            className={`mt-0.5 truncate text-[10.5px] font-semibold ${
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
            className={`mt-0.5 truncate text-[10.5px] font-semibold ${
              openSection === "faculty" ? "text-slate-200" : "text-emerald-700"
            }`}
          >
            Tap to view staff →
          </p>
        </button>
      </div>

      {/* 3. Clean Collapsible Accordion Drawers (One-Tap Expand / Collapse for Easy Mobile Viewing) */}
      <div className="space-y-3">
        {/* DRAWER 1: Faculty & Staff Login Roster */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => toggleSection("faculty")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Teachers &amp; Staff Login List
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {pinVerifiedFacultyCount} of {activeFacultyCount} teachers
                  logged in &amp; PIN set
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                {teachers.length} Staff
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform ${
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
                          <p className="font-heading mt-0.5 truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            {t.fullName}
                          </p>
                          <p className="truncate text-[10.5px] font-semibold text-slate-500">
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

        {/* DRAWER 2: Transport & Area / Village Summary (How Many Students Come By Van & From Which Village) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => toggleSection("transport")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Bus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Transport Routes &amp; Village Count
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {transportStudentsCount} on school van • {localStudentsCount}{" "}
                  local students
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900">
                {transportStudentsCount} Van
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform ${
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
            <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 p-3.5 sm:p-4">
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

              {/* Where students come from (Villages) */}
              <div className="border-t border-slate-200/70 pt-3">
                <p className="mb-2 flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                  <MapPin className="h-3.5 w-3.5 text-amber-600" />
                  Students by Village / Area (Tap any village)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {villageBreakdown.map((v) => (
                    <button
                      key={v.village}
                      type="button"
                      onClick={() =>
                        jumpToFilteredStudents({ query: v.village })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:border-[#0F2942]"
                    >
                      <span>{v.village}</span>
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                        {v.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* DRAWER 3: Class-Wise Student Strength */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => toggleSection("classes")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Class-Wise Student Count
                </h2>
                <p className="truncate text-xs text-slate-500">
                  Nursery to Class 12th ({populatedClassesCount} active classes)
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-extrabold text-sky-900">
                {totalActiveStudents} Total
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform ${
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
              <p className="mb-2.5 text-[11px] font-semibold text-slate-500">
                Tap any class below to view all students of that class:
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {classBreakdown.map((item) => (
                  <button
                    key={item.cls}
                    type="button"
                    onClick={() => jumpToFilteredStudents({ cls: item.cls })}
                    className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                      item.count > 0
                        ? "border-slate-200 bg-white shadow-2xs hover:border-[#0F2942]"
                        : "border-slate-200/60 bg-slate-100/60 opacity-60"
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-500 uppercase">
                      {item.cls}
                    </span>
                    <span className="font-heading mt-0.5 text-base font-extrabold text-[#0F2942]">
                      {item.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* DRAWER 4: Student Directory & Search */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => toggleSection("students")}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                <Search className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Search &amp; View Student Records
                </h2>
                <p className="truncate text-xs text-slate-500">
                  Filter by class, van route, village, or student name
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                {filteredDirectory.length} Shown
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-transform ${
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
              {/* Compact Filter Bar */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, village, mobile..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-[#0F2942]"
                  />
                </div>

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
                        cls === "Nursery" || cls === "LKG" || cls === "UKG"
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
                selectedRoute !== "All" ||
                searchQuery.trim() !== "") && (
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
                      setSearchQuery("");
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
                      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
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
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0F2942]">
                                {s.referenceId}
                              </span>
                              <span className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                                {s.currentClass}
                                {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                              </span>
                            </div>
                            <p className="font-heading mt-0.5 truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                              {s.studentName}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500">
                              F: {s.fatherName}
                            </p>
                          </div>
                        </div>

                        <a
                          href={`tel:${s.mobileNumber}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title={`Call ${s.mobileNumber}`}
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[10.5px]">
                        <span className="truncate font-semibold text-slate-600">
                          <MapPin className="mr-0.5 inline h-3 w-3 text-amber-600" />
                          {s.address}
                        </span>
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
      </div>
    </div>
  );
}
