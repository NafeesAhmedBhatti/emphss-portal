"use client";

import { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  Bus,
  CheckCircle2,
  Clock,
  GraduationCap,
  Home,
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
  const [selectedClass, setSelectedClass] = useState<string>("All");
  const [selectedTransport, setSelectedTransport] = useState<string>("All");
  const [selectedRoute, setSelectedRoute] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const isPrincipalViewer =
    /\bprincipal\b/i.test(viewerRole) && !/\bvice\s*principal\b/i.test(viewerRole);

  // KPI Metrics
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

  // Village / Location distribution (Where students come from)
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
      .slice(0, 12)
      .map(([village, count]) => ({ village, count }));
  }, [students]);

  // Filtered students for live read-only directory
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

  return (
    <div className="space-y-6">
      {/* Executive Monitoring Banner */}
      <div
        className={`overflow-hidden rounded-3xl border p-5 text-white shadow-md sm:p-6 ${
          isPrincipalViewer
            ? "border-amber-400/70 bg-gradient-to-r from-[#061423] via-[#0F2942] to-[#3B2806]"
            : "border-amber-400/40 bg-gradient-to-r from-[#081A2C] via-[#0F2942] to-[#163B5E]"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold tracking-wide text-amber-300 uppercase">
              {isPrincipalViewer ? (
                <Award className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>
                {isPrincipalViewer
                  ? "Principal Executive Monitoring Desk"
                  : "Office & Administrative Monitoring Desk"}
              </span>
            </div>
            <h1 className="font-heading mt-2 text-xl font-extrabold text-white sm:text-2xl">
              EMPHSS Bawli — Live School Record &amp; Faculty Monitor
            </h1>
            <p className="mt-1 text-xs text-slate-200 sm:text-sm">
              Logged in as <strong className="text-amber-300">{viewerName}</strong> (
              {viewerRole}) • Real-time read-only monitoring synced directly with
              School Administration.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs backdrop-blur-2xs sm:self-center">
            <BarChart3 className="h-4 w-4 text-amber-400" />
            <div>
              <p className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                Live Sync Status
              </p>
              <p className="font-extrabold text-white">
                Connected to Admin DB
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Active Students
            </span>
            <Users className="h-4 w-4 text-[#0F2942]" />
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            {totalActiveStudents}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-amber-700">
            {totalPendingStudents > 0
              ? `${totalPendingStudents} pending class approval`
              : "All submissions verified"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Faculty Logged In
            </span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-emerald-700 sm:text-3xl">
            {pinVerifiedFacultyCount} / {activeFacultyCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            PIN-activated teacher profiles
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Local Students
            </span>
            <Home className="h-4 w-4 text-sky-600" />
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            {localStudentsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Walking / Self commute
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              School Transport
            </span>
            <Bus className="h-4 w-4 text-amber-600" />
          </div>
          <p className="font-heading mt-2 text-2xl font-extrabold text-amber-700 sm:text-3xl">
            {transportStudentsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Across {routeBreakdown.filter((r) => r.count > 0).length} active van
            route(s)
          </p>
        </div>
      </div>

      {/* SECTION 1: Faculty Portal Registration & Login Status */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading flex items-center gap-2 text-base font-extrabold text-[#0F2942] sm:text-lg">
              <GraduationCap className="h-5 w-5 text-amber-600" />
              Faculty Portal Registration &amp; Login Roster ({teachers.length})
            </h2>
            <p className="text-xs text-slate-500">
              Monitor which teachers have logged in, created their ID card, and
              assigned their Form Teacher class.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 sm:self-center">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            {pinVerifiedFacultyCount} Active on Portal
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teachers.map((t) => {
            const isPrin =
              /\bprincipal\b/i.test(t.roleSummary || "") &&
              !/\bvice\s*principal\b/i.test(t.roleSummary || "");
            return (
              <div
                key={t.id}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-all ${
                  isPrin
                    ? "border-amber-300 bg-amber-50/40"
                    : "border-slate-200/80 bg-slate-50/60"
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-400">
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

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      {t.teacherCode}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        t.hasPin
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {t.hasPin ? (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Logged In &amp; PIN Set
                        </>
                      ) : (
                        <>
                          <Clock className="h-2.5 w-2.5" />
                          Pending PIN
                        </>
                      )}
                    </span>
                  </div>

                  <p className="font-heading mt-1 truncate text-sm font-extrabold text-[#0F2942]">
                    {t.fullName}
                  </p>
                  <p className="truncate text-[11px] font-semibold text-amber-800">
                    {t.roleSummary || "Teaching Faculty"} • {t.qualification}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-1.5 text-[11px] text-slate-600">
                    <span className="font-bold text-[#0F2942]">
                      {t.formTeacherClass
                        ? `Form Teacher: ${t.formTeacherClass}`
                        : "Subject / Office"}
                    </span>
                    <a
                      href={`tel:${t.mobileNumber}`}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                    >
                      <Phone className="h-3 w-3 text-emerald-600" />
                      {t.mobileNumber}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: Class-Wise Strength + Transport & Village Distribution */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Class-Wise Strength */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Class-Wise Student Strength
              </h2>
              <p className="text-xs text-slate-500">
                Tap any class below to filter the student directory.
              </p>
            </div>
            {selectedClass !== "All" && (
              <button
                type="button"
                onClick={() => setSelectedClass("All")}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#0F2942] hover:bg-slate-200"
              >
                Show All Classes
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {classBreakdown.map((item) => {
              const active = selectedClass === item.cls;
              return (
                <button
                  key={item.cls}
                  type="button"
                  onClick={() =>
                    setSelectedClass((prev) =>
                      prev === item.cls ? "All" : item.cls
                    )
                  }
                  className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                    active
                      ? "border-[#0F2942] bg-[#0F2942] text-white shadow-xs"
                      : "border-slate-200/80 bg-slate-50/70 hover:border-[#0F2942]/40 hover:bg-white"
                  }`}
                >
                  <span
                    className={`text-[10.5px] font-bold tracking-wide uppercase ${
                      active ? "text-amber-300" : "text-slate-500"
                    }`}
                  >
                    {item.cls}
                  </span>
                  <span
                    className={`font-heading mt-0.5 text-lg font-extrabold ${
                      active ? "text-white" : "text-[#0F2942]"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Where Students Are From (Top Villages / Locations) */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="font-heading flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-slate-500 uppercase">
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              Student Area / Village Breakdown
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {villageBreakdown.length === 0 ? (
                <span className="text-xs text-slate-400">
                  No student village records yet.
                </span>
              ) : (
                villageBreakdown.map((v) => (
                  <button
                    key={v.village}
                    type="button"
                    onClick={() =>
                      setSearchQuery((prev) =>
                        prev.toUpperCase() === v.village ? "" : v.village
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      searchQuery.toUpperCase() === v.village
                        ? "border-[#0F2942] bg-[#0F2942] text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                    }`}
                  >
                    <span>{v.village}</span>
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-900">
                      {v.count}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Transport Route Summary */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading flex items-center gap-2 text-base font-extrabold text-[#0F2942]">
              <Bus className="h-5 w-5 text-amber-600" />
              Transport Route Monitor
            </h2>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
              Total: {transportStudentsCount}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Tap any route to view students commuting from that stop.
          </p>

          <div className="mt-4 space-y-2">
            {routeBreakdown.map(({ route, count }) => {
              const active =
                selectedRoute.toUpperCase() === route.toUpperCase();
              return (
                <button
                  key={route}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setSelectedRoute("All");
                      setSelectedTransport("All");
                    } else {
                      setSelectedTransport("School Transport");
                      setSelectedRoute(route);
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all sm:text-sm ${
                    active
                      ? "border-[#0F2942] bg-[#0F2942] text-white shadow-xs"
                      : "border-slate-200/70 bg-slate-50 hover:border-[#0F2942]/40 hover:bg-white"
                  }`}
                >
                  <span
                    className={`font-bold ${
                      active ? "text-white" : "text-slate-800"
                    }`}
                  >
                    {route}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      active
                        ? "bg-amber-400 text-[#0F2942]"
                        : count > 0
                        ? "bg-[#0F2942] text-amber-300"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {count} student{count === 1 ? "" : "s"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 3: Clean Read-Only All-School Student Directory */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
              All-School Student Directory ({filteredDirectory.length})
            </h2>
            <p className="text-xs text-slate-500">
              Complete read-only record of students across all classes, villages,
              and transport routes.
            </p>
          </div>
          {(selectedClass !== "All" ||
            selectedTransport !== "All" ||
            selectedRoute !== "All" ||
            searchQuery.trim() !== "") && (
            <button
              type="button"
              onClick={() => {
                setSelectedClass("All");
                setSelectedTransport("All");
                setSelectedRoute("All");
                setSearchQuery("");
              }}
              className="self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0F2942] hover:bg-slate-100 sm:self-center"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, village, ID, mobile..."
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-[#0F2942]"
            />
          </div>

          <CustomSelect
            ariaLabel="Filter by Class"
            value={selectedClass}
            onChange={setSelectedClass}
            size="sm"
            options={[
              { value: "All", label: "All Classes (Nursery – 12th)" },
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
            ariaLabel="Filter by Commute Mode"
            value={selectedTransport}
            onChange={(val) => {
              setSelectedTransport(val);
              if (val === "Local") setSelectedRoute("All");
            }}
            size="sm"
            options={[
              { value: "All", label: "All Transport Modes" },
              { value: "Local", label: "Local (Walking / Self)" },
              { value: "School Transport", label: "School Transport (Van)" },
            ]}
          />

          <CustomSelect
            ariaLabel="Filter by Van Route"
            value={selectedRoute}
            onChange={(val) => {
              setSelectedRoute(val);
              if (val !== "All") setSelectedTransport("School Transport");
            }}
            size="sm"
            align="right"
            options={[
              { value: "All", label: "All Van Routes" },
              ...TRANSPORT_ROUTES.map((r) => ({
                value: r,
                label: `Route: ${r}`,
              })),
            ]}
          />
        </div>

        {/* Clean Student Monitoring Grid */}
        {filteredDirectory.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center text-xs text-slate-500">
            No students match the selected class, village, or route filter.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDirectory.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400">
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
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                        {s.referenceId}
                      </span>
                      <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        Class {s.currentClass}
                        {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                      </span>
                    </div>
                    <p className="font-heading mt-1 truncate text-sm font-extrabold text-[#0F2942]">
                      {s.studentName}
                    </p>
                    <a
                      href={`tel:${s.mobileNumber}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F2942] hover:underline"
                    >
                      <Phone className="h-3 w-3 text-emerald-600" />
                      {s.mobileNumber}
                    </a>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2.5 text-[11px]">
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                      Father
                    </p>
                    <p className="truncate font-semibold text-slate-700">
                      {s.fatherName}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                      Mother
                    </p>
                    <p className="truncate font-semibold text-slate-700">
                      {s.motherName}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                      Village / Area
                    </p>
                    <p className="truncate font-semibold text-slate-700">
                      {s.address}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2 py-1.5">
                    <p className="text-[9.5px] font-bold text-slate-400 uppercase">
                      Transport
                    </p>
                    <p className="truncate font-bold text-[#0F2942]">
                      {s.transportMode === "School Transport"
                        ? `Van: ${s.vehicleRoute || "Transport"}`
                        : "Local"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
