"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Lock,
  Printer,
  Save,
  Search,
  Users,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { CLASS_ORDER, formatDateDMY } from "@/lib/constants";
import type { AttendanceStatus } from "@/lib/attendance";

interface RollCallStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  rollNumber: number;
  photoData: string | null;
  status: AttendanceStatus;
  remark: string;
  monthPct: number | null;
  monthPresent: number;
  monthWorking: number;
  consecutiveAbsent: number;
}

interface RollCallResponse {
  hasFormClass: boolean;
  attendanceOpen?: boolean;
  session?: string;
  todayIst?: string;
  date?: string;
  className?: string;
  isSunday?: boolean;
  holiday?: { id: string; date: string; title: string } | null;
  alreadyMarked?: boolean;
  markedByName?: string | null;
  markedAt?: string | null;
  canEdit?: boolean;
  lockReason?: string | null;
  isAdminOrPrincipal?: boolean;
  students: RollCallStudent[];
  error?: string;
}

interface RegisterResponse {
  session: string;
  className: string;
  monthKey: string;
  monthLabel: string;
  availableMonths: Array<{ ym: string; label: string }>;
  dates: Array<{
    date: string;
    day: number;
    isSunday: boolean;
    holidayTitle: string | null;
  }>;
  students: Array<{
    id: string;
    referenceId: string;
    rollNumber: number;
    studentName: string;
    fatherName: string;
    cells: Record<string, string>;
    present: number;
    absent: number;
    leave: number;
    workingDays: number;
    pct: number | null;
    autoRegularity: number | null;
  }>;
}

function getTodayIstLocal(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function ClassAttendanceDesk({
  initialClassName,
  isAdminOrPrincipal = false,
  initialDate,
  onSaved,
}: {
  initialClassName: string;
  isAdminOrPrincipal?: boolean;
  initialDate?: string;
  onSaved?: () => void;
}) {
  const [subTab, setSubTab] = useState<"roll-call" | "register">("roll-call");
  const [selectedClass, setSelectedClass] = useState<string>(
    initialClassName || "Nursery"
  );
  const [date, setDate] = useState<string>(initialDate || getTodayIstLocal());
  const [monthKey, setMonthKey] = useState<string>(() =>
    (initialDate || getTodayIstLocal()).slice(0, 7)
  );
  const [search, setSearch] = useState<string>("");

  const [rollData, setRollData] = useState<RollCallResponse | null>(null);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loadingRoll, setLoadingRoll] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [registerData, setRegisterData] = useState<RegisterResponse | null>(null);
  const [loadingRegister, setLoadingRegister] = useState<boolean>(false);

  useEffect(() => {
    if (initialClassName) setSelectedClass(initialClassName);
  }, [initialClassName]);

  useEffect(() => {
    if (initialDate) {
      setDate(initialDate);
      setMonthKey(initialDate.slice(0, 7));
    }
  }, [initialDate]);

  const loadRollCall = useCallback(async () => {
    setLoadingRoll(true);
    setFeedback(null);
    try {
      const qs = new URLSearchParams({
        scope: "roll-call",
        className: selectedClass,
        date,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as RollCallResponse;
      setRollData(json);
      const nextSt: Record<string, AttendanceStatus> = {};
      const nextRm: Record<string, string> = {};
      for (const s of json.students || []) {
        nextSt[s.id] = s.status;
        if (s.remark) nextRm[s.id] = s.remark;
      }
      setStatuses(nextSt);
      setRemarks(nextRm);
    } catch {
      setFeedback({ type: "err", text: "Unable to load class roster." });
    } finally {
      setLoadingRoll(false);
    }
  }, [selectedClass, date]);

  const loadRegister = useCallback(async () => {
    setLoadingRegister(true);
    try {
      const qs = new URLSearchParams({
        scope: "register",
        className: selectedClass,
        month: monthKey,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as RegisterResponse;
      setRegisterData(json);
    } finally {
      setLoadingRegister(false);
    }
  }, [selectedClass, monthKey]);

  useEffect(() => {
    if (subTab === "roll-call") {
      void loadRollCall();
    } else {
      void loadRegister();
    }
  }, [subTab, loadRollCall, loadRegister]);

  const students = rollData?.students || [];
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
    );
  }, [students, search]);

  const liveCounts = useMemo(() => {
    let p = 0;
    let a = 0;
    let l = 0;
    for (const s of students) {
      const st = statuses[s.id] || "P";
      if (st === "P") p += 1;
      else if (st === "A") a += 1;
      else l += 1;
    }
    return { p, a, l, total: students.length };
  }, [students, statuses]);

  function markAllPresent() {
    if (!rollData?.canEdit) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const s of students) next[s.id] = "P";
    setStatuses(next);
  }

  async function handleSave() {
    if (!rollData?.canEdit || students.length === 0) return;
    setSaving(true);
    setFeedback(null);
    try {
      const entries = students.map((s) => ({
        studentId: s.id,
        status: statuses[s.id] || "P",
        remark: (remarks[s.id] || "").trim(),
      }));
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_class",
          className: selectedClass,
          date,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json.error || "Could not save attendance.",
        });
        return;
      }
      await loadRollCall();
      onSaved?.();
      setFeedback({
        type: "ok",
        text: `Attendance saved for Class ${selectedClass} (${formatDateDMY(date)}): ${json.presentCount} Present, ${json.absentCount} Absent, ${json.leaveCount} Leave.${
          json.alertsSent > 0
            ? ` ${json.alertsSent} Absent alert${json.alertsSent === 1 ? "" : "s"} sent.`
            : ""
        }`,
      });
    } catch {
      setFeedback({ type: "err", text: "Network error while saving attendance." });
    } finally {
      setSaving(false);
    }
  }

  function handlePrintRegister() {
    if (!registerData) return;
    const win = window.open("", "_blank", "width=1180,height=800");
    if (!win) return;

    const headerCells = registerData.dates
      .map(
        (d) =>
          `<th style="padding:3px 2px;font-size:9px;border:1px solid #cbd5e1;background:${
            d.holidayTitle ? "#e0f2fe" : d.isSunday ? "#f1f5f9" : "#f8fafc"
          };">${d.day}</th>`
      )
      .join("");

    const bodyRows = registerData.students
      .map((s) => {
        const dayTds = registerData.dates
          .map((d) => {
            const val = s.cells[d.date] || "";
            const color =
              val === "P"
                ? "#047857"
                : val === "A"
                  ? "#be123c"
                  : val === "L"
                    ? "#b45309"
                    : val === "H"
                      ? "#0369a1"
                      : "#94a3b8";
            const label = val === "SUN" ? "S" : val || "·";
            return `<td style="text-align:center;font-size:9px;font-weight:700;color:${color};border:1px solid #cbd5e1;padding:3px 1px;">${label}</td>`;
          })
          .join("");
        return `<tr>
          <td style="border:1px solid #cbd5e1;padding:4px;font-size:10px;text-align:center;font-weight:700;">${s.rollNumber}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 6px;font-size:10px;font-weight:700;white-space:nowrap;">${s.studentName}</td>
          ${dayTds}
          <td style="border:1px solid #cbd5e1;padding:4px;font-size:10px;text-align:center;font-weight:800;color:#047857;">${s.present}</td>
          <td style="border:1px solid #cbd5e1;padding:4px;font-size:10px;text-align:center;font-weight:800;color:#be123c;">${s.absent}</td>
          <td style="border:1px solid #cbd5e1;padding:4px;font-size:10px;text-align:center;font-weight:800;color:#b45309;">${s.leave}</td>
          <td style="border:1px solid #cbd5e1;padding:4px;font-size:10px;text-align:center;font-weight:800;">${
            s.pct !== null ? `${s.pct}%` : "—"
          }</td>
        </tr>`;
      })
      .join("");

    win.document.write(`<!doctype html><html><head><title>Attendance Register — Class ${registerData.className} (${registerData.monthLabel})</title>
      <style>@page { size: landscape; margin: 10mm; } body { font-family: Arial, sans-serif; color: #0f2942; } table { width: 100%; border-collapse: collapse; }</style>
      </head><body>
      <div style="text-align:center;margin-bottom:10px;">
        <h2 style="margin:0;font-size:16px;letter-spacing:0.5px;">ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI</h2>
        <p style="margin:4px 0 0;font-size:12px;font-weight:700;">OFFICIAL MONTHLY ATTENDANCE REGISTER — CLASS ${registerData.className} • ${registerData.monthLabel} (Session ${registerData.session})</p>
      </div>
      <table>
        <thead>
          <tr>
            <th style="border:1px solid #cbd5e1;padding:4px;font-size:10px;background:#0f2942;color:#fff;">Roll</th>
            <th style="border:1px solid #cbd5e1;padding:4px 6px;font-size:10px;background:#0f2942;color:#fff;text-align:left;">Student Name</th>
            ${headerCells}
            <th style="border:1px solid #cbd5e1;padding:4px;font-size:10px;background:#0f2942;color:#fff;">P</th>
            <th style="border:1px solid #cbd5e1;padding:4px;font-size:10px;background:#0f2942;color:#fff;">A</th>
            <th style="border:1px solid #cbd5e1;padding:4px;font-size:10px;background:#0f2942;color:#fff;">L</th>
            <th style="border:1px solid #cbd5e1;padding:4px;font-size:10px;background:#0f2942;color:#fff;">%</th>
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
      <div style="display:flex;justify-content:space-between;margin-top:18px;font-size:11px;font-weight:700;">
        <span>Legend: P = Present, A = Absent, L = Leave, H = Holiday, S = Sunday</span>
        <span>Class Teacher Signature: ___________________ &nbsp;&nbsp; Principal Signature: ___________________</span>
      </div>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <div className="space-y-4">
      {/* Top Executive Bar */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              <CalendarCheck2 className="h-3 w-3" />
              {isAdminOrPrincipal
                ? "School Attendance Desk"
                : `Form Teacher • Class ${selectedClass}`}
            </span>
            <h2 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
              Class {selectedClass} Attendance
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-white/15 bg-white/10 p-1 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setSubTab("roll-call")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                subTab === "roll-call"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Daily Roll Call
            </button>
            <button
              type="button"
              onClick={() => setSubTab("register")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                subTab === "register"
                  ? "bg-amber-400 text-[#0F2942] shadow-2xs"
                  : "text-slate-200 hover:text-white"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              Monthly Register
            </button>
          </div>
        </div>

        {/* Class & Date / Month Pickers */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
          {isAdminOrPrincipal && (
            <div className="w-44">
              <CustomSelect
                value={selectedClass}
                onChange={setSelectedClass}
                size="sm"
                ariaLabel="Select Class"
                options={CLASS_ORDER.map((c) => ({
                  value: c,
                  label: `Class ${c}`,
                }))}
              />
            </div>
          )}

          {subTab === "roll-call" ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5">
              <span className="text-[11px] font-bold text-amber-200">
                {formatDateDMY(date)}
              </span>
              <input
                type="date"
                value={date}
                max={rollData?.todayIst || getTodayIstLocal()}
                onChange={(e) => {
                  if (e.target.value) {
                    setDate(e.target.value);
                    setMonthKey(e.target.value.slice(0, 7));
                  }
                }}
                aria-label="Attendance Date"
                className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-[#0F2942] outline-none"
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-44">
                <CustomSelect
                  value={monthKey}
                  onChange={setMonthKey}
                  size="sm"
                  ariaLabel="Select Register Month"
                  options={(
                    registerData?.availableMonths || [
                      { ym: monthKey, label: monthKey },
                    ]
                  ).map((m) => ({
                    value: m.ym,
                    label: m.label,
                  }))}
                />
              </div>
              {registerData && (
                <button
                  type="button"
                  onClick={handlePrintRegister}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-[#0F2942] shadow-xs hover:bg-amber-300"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Register
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: 15-SECOND DAILY ROLL CALL */}
      {subTab === "roll-call" ? (
        loadingRoll ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Class {selectedClass} Roll Call...
          </div>
        ) : !rollData?.hasFormClass ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-xs font-semibold text-slate-500">
            {rollData?.error || "No Form Class assigned."}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Sunday / Holiday / Lock Notices */}
            {rollData.holiday && (
              <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-bold text-sky-900">
                <CalendarCheck2 className="h-4 w-4 shrink-0 text-sky-700" />
                <span>
                  School Holiday ({formatDateDMY(date)}):{" "}
                  <strong>{rollData.holiday.title}</strong> — no attendance required.
                </span>
              </div>
            )}

            {rollData.isSunday && !rollData.holiday && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {formatDateDMY(date)} is a <strong>Sunday (Weekly Off)</strong>. Mark only if school was specially open today.
                </span>
              </div>
            )}

            {!rollData.canEdit && rollData.lockReason && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
                <Lock className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{rollData.lockReason}</span>
              </div>
            )}

            {/* Live Count Strip + Quick Save Action */}
            <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[#0F2942]">
                  <Users className="h-3.5 w-3.5" /> {liveCounts.total}
                </span>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  Present: {liveCounts.p}
                </span>
                <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700">
                  Absent: {liveCounts.a}
                </span>
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">
                  Leave: {liveCounts.l}
                </span>
                {rollData.alreadyMarked && (
                  <span className="rounded-lg bg-emerald-100/80 px-2 py-1 text-[10px] text-emerald-900">
                    ✓ Saved by {rollData.markedByName || "Staff"}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {rollData.canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={markAllPresent}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                    >
                      All Present
                    </button>
                    <button
                      type="button"
                      disabled={saving || students.length === 0}
                      onClick={() => void handleSave()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Save Attendance
                    </button>
                  </>
                )}
              </div>
            </div>

            {feedback && (
              <div
                className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
                  feedback.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {feedback.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* Quick Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Quick search student name or roll #..."
                className="h-9.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>

            {/* 1-Tap Student Roll Call List */}
            {filteredStudents.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500">
                No active students found in Class {selectedClass}.
              </div>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
                <div className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => {
                    const st = statuses[s.id] || "P";
                    return (
                      <div
                        key={s.id}
                        className={`flex flex-col gap-2 px-3.5 py-3 transition sm:flex-row sm:items-center sm:justify-between ${
                          st === "A"
                            ? "bg-rose-50/45"
                            : st === "L"
                              ? "bg-amber-50/45"
                              : "bg-white"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942]/8 text-xs font-black text-[#0F2942] tabular-nums">
                            {s.rollNumber}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                                {s.studentName}
                              </p>
                              {s.monthPct !== null && (
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                                    s.monthPct >= 80
                                      ? "bg-emerald-50 text-emerald-700"
                                      : s.monthPct >= 75
                                        ? "bg-amber-50 text-amber-800"
                                        : "bg-rose-100 text-rose-800"
                                  }`}
                                >
                                  {s.monthPct}%
                                </span>
                              )}
                              {s.consecutiveAbsent >= 3 && (
                                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                                  {s.consecutiveAbsent}d absent
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[10.5px] text-slate-500">
                              S/o {s.fatherName} • {s.referenceId}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                          {(st === "A" || st === "L") && rollData.canEdit && (
                            <input
                              type="text"
                              value={remarks[s.id] || ""}
                              onChange={(e) =>
                                setRemarks((prev) => ({
                                  ...prev,
                                  [s.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note (e.g. Sick)"
                              className="h-8 w-36 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
                            />
                          )}

                          {/* 3 Tactile 1-Tap P / A / L Buttons */}
                          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                            {(
                              [
                                {
                                  id: "P" as const,
                                  label: "P",
                                  title: "Present",
                                  active: "bg-emerald-600 text-white shadow-2xs",
                                },
                                {
                                  id: "A" as const,
                                  label: "A",
                                  title: "Absent",
                                  active: "bg-rose-600 text-white shadow-2xs",
                                },
                                {
                                  id: "L" as const,
                                  label: "L",
                                  title: "Leave",
                                  active: "bg-amber-500 text-white shadow-2xs",
                                },
                              ]
                            ).map((btn) => (
                              <button
                                key={btn.id}
                                type="button"
                                disabled={!rollData.canEdit}
                                title={btn.title}
                                onClick={() =>
                                  setStatuses((prev) => ({
                                    ...prev,
                                    [s.id]: btn.id,
                                  }))
                                }
                                className={`h-8 w-10 rounded-lg text-xs font-black transition disabled:opacity-60 ${
                                  st === btn.id
                                    ? btn.active
                                    : "text-slate-600 hover:bg-white hover:text-[#0F2942]"
                                }`}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottom Save Bar for Long Classes */}
            {rollData.canEdit && filteredStudents.length > 6 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 shadow-sm hover:bg-[#163B5E] disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Class {selectedClass} Attendance ({liveCounts.p}P /{" "}
                  {liveCounts.a}A / {liveCounts.l}L)
                </button>
              </div>
            )}
          </div>
        )
      ) : (
        /* SUB-TAB 2: MONTHLY PRINTABLE REGISTER */
        loadingRegister || !registerData ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Monthly Attendance Register...
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
              <div>
                <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                  Class {registerData.className} • {registerData.monthLabel}
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  P = Present • A = Absent • L = Leave • H = Holiday • S = Sunday
                </p>
              </div>
              <span className="rounded-lg bg-[#0F2942]/8 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942]">
                {registerData.students.length} Students
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#0F2942] text-[10px] font-extrabold text-white">
                    <th className="sticky left-0 z-10 bg-[#0F2942] px-2.5 py-2 text-center">
                      #
                    </th>
                    <th className="sticky left-8 z-10 bg-[#0F2942] px-2.5 py-2 whitespace-nowrap">
                      Student Name
                    </th>
                    {registerData.dates.map((d) => (
                      <th
                        key={d.date}
                        title={
                          d.holidayTitle
                            ? `${formatDateDMY(d.date)} — ${d.holidayTitle}`
                            : formatDateDMY(d.date)
                        }
                        className={`px-1 py-2 text-center ${
                          d.holidayTitle
                            ? "bg-sky-700 text-sky-100"
                            : d.isSunday
                              ? "bg-slate-700 text-slate-300"
                              : ""
                        }`}
                      >
                        {d.day}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-center text-emerald-300">P</th>
                    <th className="px-2 py-2 text-center text-rose-300">A</th>
                    <th className="px-2 py-2 text-center text-amber-300">L</th>
                    <th className="px-2.5 py-2 text-center">%</th>
                    <th className="px-2 py-2 text-center text-amber-300">Reg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {registerData.students.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 bg-white px-2.5 py-2 text-center font-extrabold text-slate-500">
                        {s.rollNumber}
                      </td>
                      <td className="sticky left-8 bg-white px-2.5 py-2 font-extrabold text-[#0F2942] whitespace-nowrap">
                        {s.studentName}
                      </td>
                      {registerData.dates.map((d) => {
                        const val = s.cells[d.date] || "";
                        const cls =
                          val === "P"
                            ? "text-emerald-700 bg-emerald-50/40"
                            : val === "A"
                              ? "text-rose-700 bg-rose-50/60"
                              : val === "L"
                                ? "text-amber-700 bg-amber-50/60"
                                : val === "H"
                                  ? "text-sky-700 bg-sky-50"
                                  : val === "SUN"
                                    ? "text-slate-400 bg-slate-50"
                                    : "text-slate-300";
                        return (
                          <td
                            key={d.date}
                            className={`px-1 py-2 text-center text-[10px] font-black ${cls}`}
                          >
                            {val === "SUN" ? "S" : val || "·"}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center font-black text-emerald-700">
                        {s.present}
                      </td>
                      <td className="px-2 py-2 text-center font-black text-rose-700">
                        {s.absent}
                      </td>
                      <td className="px-2 py-2 text-center font-black text-amber-700">
                        {s.leave}
                      </td>
                      <td className="px-2.5 py-2 text-center font-black text-[#0F2942]">
                        {s.pct !== null ? `${s.pct}%` : "—"}
                      </td>
                      <td className="px-2 py-2 text-center font-black text-amber-700">
                        {s.autoRegularity !== null ? `${s.autoRegularity}/5` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
