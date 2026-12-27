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
import { EmphssDatePicker } from "@/components/EmphssDatePicker";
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

interface RegisterStudentRow {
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
  isShortage?: boolean;
}

interface RegisterResponse {
  session: string;
  className: string;
  monthKey: string;
  monthLabel: string;
  workingDaysRecorded?: number;
  shortageCount?: number;
  shortageStudents?: Array<{
    rollNumber: number;
    studentName: string;
    present: number;
    workingDays: number;
    pct: number;
  }>;
  availableMonths: Array<{ ym: string; label: string }>;
  dates: Array<{
    date: string;
    day: number;
    isSunday: boolean;
    holidayTitle: string | null;
  }>;
  students: RegisterStudentRow[];
}

function getTodayIstLocal(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getYesterdayIstLocal(): string {
  const today = getTodayIstLocal();
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

function escapeHtml(raw: string): string {
  return (raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
  const todayIst = useMemo(() => getTodayIstLocal(), []);
  const yesterdayIst = useMemo(() => getYesterdayIstLocal(), []);

  const [subTab, setSubTab] = useState<"roll-call" | "register">("roll-call");
  const [selectedClass, setSelectedClass] = useState<string>(
    initialClassName || "LKG"
  );
  const [date, setDate] = useState<string>(initialDate || todayIst);
  const [monthKey, setMonthKey] = useState<string>(() =>
    (initialDate || todayIst).slice(0, 7)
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

  const [previous, setPrevious] = useState({ initialClassName, initialDate });
  if (previous.initialClassName !== initialClassName || previous.initialDate !== initialDate) {
    setPrevious({ initialClassName, initialDate });
    if (initialClassName && previous.initialClassName !== initialClassName) setSelectedClass(initialClassName);
    if (initialDate && previous.initialDate !== initialDate) {
      setDate(initialDate);
      setMonthKey(initialDate.slice(0, 7));
    }
  }

  const loadRollCall = useCallback(async (signal?: AbortSignal) => {
    setLoadingRoll(true);
    setFeedback(null);
    try {
      const qs = new URLSearchParams({
        scope: "roll-call",
        className: selectedClass,
        date,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        signal,
        cache: "no-store",
      });
      const json = (await res.json()) as RollCallResponse;
      if (signal?.aborted) return;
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
      if (!signal?.aborted) setFeedback({ type: "err", text: "Unable to load class roster." });
    } finally {
      if (!signal?.aborted) setLoadingRoll(false);
    }
  }, [selectedClass, date]);

  const loadRegister = useCallback(async (signal?: AbortSignal) => {
    setLoadingRegister(true);
    try {
      const qs = new URLSearchParams({
        scope: "register",
        className: selectedClass,
        month: monthKey,
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`, {
        signal,
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as RegisterResponse;
      if (!signal?.aborted) setRegisterData(json);
    } catch {
      if (!signal?.aborted) setFeedback({ type: "err", text: "Unable to load the register." });
    } finally {
      if (!signal?.aborted) setLoadingRegister(false);
    }
  }, [selectedClass, monthKey]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (subTab === "roll-call") void loadRollCall(controller.signal);
      else void loadRegister(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [subTab, loadRollCall, loadRegister]);

  const students = useMemo(() => rollData?.students ?? [], [rollData]);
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
          json.seriousAlertsSent > 0
            ? ` ${json.seriousAlertsSent} Serious 3+ day warning(s) sent!`
            : json.alertsSent > 0
              ? ` ${json.alertsSent} student notification(s) dispatched.`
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
    const win = window.open("", "_blank", "width=1240,height=840");
    if (!win) return;

    const origin = window.location.origin;
    const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;
    const workingDaysCount =
      registerData.workingDaysRecorded ??
      Math.max(0, ...registerData.students.map((s) => s.workingDays));
    const shortageList =
      registerData.shortageStudents ??
      registerData.students
        .filter((s) => s.workingDays > 0 && s.pct !== null && s.pct < 75)
        .map((s) => ({
          rollNumber: s.rollNumber,
          studentName: s.studentName,
          present: s.present,
          workingDays: s.workingDays,
          pct: s.pct ?? 0,
        }));

    const headerCells = registerData.dates
      .map(
        (d) =>
          `<th style="padding:3px 1px;font-size:8.5px;border:1px solid #0f2942;background:${
            d.holidayTitle ? "#dbeafe" : d.isSunday ? "#e2e8f0" : "#f8fafc"
          };color:#0f2942;font-weight:800;width:19px;">${d.day}</th>`
      )
      .join("");

    const bodyRows = registerData.students
      .map((s) => {
        const isShortage =
          s.isShortage ?? (s.workingDays > 0 && s.pct !== null && s.pct < 75);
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
            const bg =
              val === "A"
                ? "#fff1f2"
                : val === "H"
                  ? "#eff6ff"
                  : val === "SUN"
                    ? "#f8fafc"
                    : "#ffffff";
            const label = val === "SUN" ? "S" : val || "·";
            return `<td style="text-align:center;font-size:8.5px;font-weight:800;color:${color};background:${bg};border:1px solid #cbd5e1;padding:3px 1px;">${label}</td>`;
          })
          .join("");

        const statusCell =
          s.workingDays === 0
            ? `<span style="color:#64748b;font-weight:700;">—</span>`
            : isShortage
              ? `<span style="display:inline-block;padding:1px 5px;border-radius:4px;background:#fee2e2;color:#b91c1c;font-weight:900;font-size:8.5px;border:1px solid #fca5a5;">SHORTAGE</span>`
              : `<span style="display:inline-block;padding:1px 5px;border-radius:4px;background:#d1fae5;color:#065f46;font-weight:800;font-size:8.5px;">OK</span>`;

        return `<tr style="${isShortage ? "background:#fff5f5;" : ""}">
          <td style="border:1px solid #cbd5e1;padding:4px 3px;font-size:9.5px;text-align:center;font-weight:800;">${s.rollNumber}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 6px;font-size:9.5px;font-weight:800;white-space:nowrap;">${escapeHtml(s.studentName)}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 6px;font-size:9px;color:#334155;white-space:nowrap;">${escapeHtml(s.fatherName)}</td>
          ${dayTds}
          <td style="border:1px solid #cbd5e1;padding:4px 3px;font-size:9.5px;text-align:center;font-weight:800;color:#047857;">${s.present}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 3px;font-size:9.5px;text-align:center;font-weight:800;color:#be123c;">${s.absent}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 3px;font-size:9.5px;text-align:center;font-weight:800;color:#b45309;">${s.leave}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 3px;font-size:9.5px;text-align:center;font-weight:900;color:${
            isShortage ? "#b91c1c" : "#0f2942"
          };">${s.pct !== null ? `${s.pct}%` : "—"}</td>
          <td style="border:1px solid #cbd5e1;padding:4px 4px;text-align:center;white-space:nowrap;">${statusCell}</td>
        </tr>`;
      })
      .join("");

    const shortageHtml =
      shortageList.length > 0
        ? `<div style="margin-top:12px;border:1.5px solid #fca5a5;background:#fff5f5;border-radius:8px;padding:8px 12px;">
            <p style="margin:0 0 4px;font-size:10.5px;font-weight:900;color:#991b1b;text-transform:uppercase;letter-spacing:0.4px;">
              Attendance Shortage List (Below 75% Mandatory Threshold) — ${shortageList.length} Student${shortageList.length === 1 ? "" : "s"}
            </p>
            <p style="margin:0;font-size:10px;color:#7f1d1d;line-height:1.5;">
              ${shortageList
                .map(
                  (st) =>
                    `<strong>#${st.rollNumber} ${escapeHtml(st.studentName)}</strong> (${st.present}/${st.workingDays} days • ${st.pct}%)`
                )
                .join(" &nbsp;|&nbsp; ")}
            </p>
          </div>`
        : `<div style="margin-top:12px;border:1px solid #a7f3d0;background:#ecfdf5;border-radius:8px;padding:7px 12px;font-size:10px;font-weight:700;color:#065f46;">
            ✓ Zero Attendance Shortage cases (&lt;75%) recorded for Class ${escapeHtml(registerData.className)} in ${escapeHtml(registerData.monthLabel)}.
          </div>`;

    win.document.write(`<!doctype html><html><head>
      <title>Official Attendance Register — Class ${escapeHtml(registerData.className)} (${escapeHtml(registerData.monthLabel)})</title>
      <style>
        @page { size: A4 landscape; margin: 9mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { font-family: "Segoe UI", Arial, sans-serif; color: #0f2942; margin: 0; padding: 0; background: #fff; }
        .sheet { border: 2px solid #0f2942; border-radius: 10px; padding: 12px 14px; }
        table { width: 100%; border-collapse: collapse; }
        td, th { border-color: #64748b; }
        tr { page-break-inside: avoid; }
      </style>
    </head><body>
      <div class="sheet">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:2.5px solid #0f2942;padding-bottom:8px;margin-bottom:8px;">
          <img src="${logoUrl}" alt="EMPHSS Logo" style="width:54px;height:54px;object-fit:contain;flex-shrink:0;" />
          <div style="flex:1;text-align:center;">
            <h1 style="margin:0;font-size:17px;font-weight:900;letter-spacing:0.6px;color:#0f2942;text-transform:uppercase;">
              ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI
            </h1>
            <div style="display:inline-block;margin-top:4px;padding:2px 14px;border:1.5px solid #0f2942;border-radius:4px;font-size:10.5px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;background:#fef3c7;color:#0f2942;">
              OFFICIAL MONTHLY ATTENDANCE REGISTER
            </div>
          </div>
          <div style="width:54px;text-align:right;font-size:9px;font-weight:800;color:#475569;flex-shrink:0;">
            <div>EMPHSS</div>
            <div>BAWLI</div>
          </div>
        </div>

        <table style="margin-bottom:9px;">
          <tr>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:16%;"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Class</div><div style="font-size:11px;font-weight:900;margin-top:1px;">${escapeHtml(registerData.className)}</div></td>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:18%;"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Month</div><div style="font-size:11px;font-weight:900;margin-top:1px;">${escapeHtml(registerData.monthLabel)}</div></td>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:16%;"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Session</div><div style="font-size:11px;font-weight:900;margin-top:1px;">${escapeHtml(registerData.session)}</div></td>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:16%;"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Total Students</div><div style="font-size:11px;font-weight:900;margin-top:1px;">${registerData.students.length}</div></td>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:16%;"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Working Days</div><div style="font-size:11px;font-weight:900;margin-top:1px;">${workingDaysCount}</div></td>
            <td style="border:1.5px solid #0f2942;padding:4px 8px;text-align:center;width:18%;background:${shortageList.length > 0 ? "#fff1f2" : "#ecfdf5"};"><div style="font-size:8px;font-weight:800;color:#64748b;text-transform:uppercase;">Shortage (&lt;75%)</div><div style="font-size:11px;font-weight:900;margin-top:1px;color:${shortageList.length > 0 ? "#be123c" : "#047857"};">${shortageList.length}</div></td>
          </tr>
        </table>

        <table>
          <thead>
            <tr>
              <th style="border:1px solid #0f2942;padding:4px 3px;font-size:9px;background:#0f2942;color:#fff;width:28px;">Roll</th>
              <th style="border:1px solid #0f2942;padding:4px 6px;font-size:9px;background:#0f2942;color:#fff;text-align:left;">Student Name</th>
              <th style="border:1px solid #0f2942;padding:4px 6px;font-size:9px;background:#0f2942;color:#fff;text-align:left;">Parentage</th>
              ${headerCells}
              <th style="border:1px solid #0f2942;padding:4px 3px;font-size:9px;background:#0f2942;color:#6ee7b7;width:24px;">P</th>
              <th style="border:1px solid #0f2942;padding:4px 3px;font-size:9px;background:#0f2942;color:#fda4af;width:24px;">A</th>
              <th style="border:1px solid #0f2942;padding:4px 3px;font-size:9px;background:#0f2942;color:#fcd34d;width:24px;">L</th>
              <th style="border:1px solid #0f2942;padding:4px 3px;font-size:9px;background:#0f2942;color:#fff;width:38px;">%</th>
              <th style="border:1px solid #0f2942;padding:4px 4px;font-size:9px;background:#0f2942;color:#fcd34d;width:58px;">Status</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
        </table>

        ${shortageHtml}

        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:22px;padding-top:6px;font-size:10px;font-weight:700;color:#334155;">
          <div style="font-size:9px;color:#64748b;">
            Legend: <strong>P</strong> = Present &nbsp;•&nbsp; <strong>A</strong> = Absent &nbsp;•&nbsp; <strong>L</strong> = Leave &nbsp;•&nbsp; <strong>H</strong> = School Holiday &nbsp;•&nbsp; <strong>S</strong> = Sunday &nbsp;•&nbsp; <strong>SHORTAGE</strong> = Below 75%
          </div>
          <div style="display:flex;gap:34px;">
            <div style="text-align:center;"><div style="border-top:1px solid #0f2942;width:130px;padding-top:3px;">Form Teacher</div></div>
            <div style="text-align:center;"><div style="border-top:1px solid #0f2942;width:130px;padding-top:3px;">Record Office</div></div>
            <div style="text-align:center;"><div style="border-top:1px solid #0f2942;width:135px;padding-top:3px;">Principal Signature</div></div>
          </div>
        </div>
      </div>
      <script>
        (function () {
          var fired = false;
          function trigger() { if (fired) return; fired = true; setTimeout(function () { window.focus(); window.print(); }, 200); }
          var img = document.querySelector('img');
          if (!img || (img.complete && img.naturalWidth > 0)) { window.onload = trigger; setTimeout(trigger, 220); }
          else { img.addEventListener('load', trigger); img.addEventListener('error', trigger); setTimeout(trigger, 2000); }
        })();
      </script>
    </body></html>`);
    win.document.close();
  }

  const totalCountBadge =
    subTab === "roll-call"
      ? students.length
      : registerData?.students.length ?? students.length;

  const regShortageStudents = useMemo(() => {
    if (!registerData) return [];
    return registerData.students.filter(
      (s) => s.isShortage ?? (s.workingDays > 0 && s.pct !== null && s.pct < 75)
    );
  }, [registerData]);

  return (
    <div className="space-y-3.5">
      {/* Compact Royal Navy Hero Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        {/* Row 1: Clean Full-Width Title + Eyebrow Badges, with dedicated Class Selector below on Mobile / right on Desktop */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap text-amber-300 uppercase">
                <CalendarCheck2 className="h-3 w-3 shrink-0" />
                {isAdminOrPrincipal ? "School Attendance" : "Form Teacher"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-extrabold whitespace-nowrap text-amber-200 ring-1 ring-amber-300/30">
                <Users className="h-3 w-3 shrink-0" />
                {totalCountBadge} Students
              </span>
            </div>
            <h2 className="font-heading mt-1.5 text-base leading-snug font-black text-white sm:text-lg">
              Class {selectedClass} Attendance
            </h2>
          </div>

          {/* Class selector for Admin/Principal — Full width on mobile (zero crowding, zero overflow!), compact right on desktop */}
          {isAdminOrPrincipal && (
            <div className="w-full sm:w-52 sm:shrink-0">
              <CustomSelect
                value={selectedClass}
                onChange={setSelectedClass}
                size="sm"
                align="right"
                ariaLabel="Select Class"
                options={CLASS_ORDER.map((c) => ({
                  value: c,
                  label: `Class ${c}`,
                }))}
              />
            </div>
          )}
        </div>

        {/* Row 2: Clean 2-Segment Switcher (Equal Width on Mobile!) */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl border border-white/15 bg-white/10 p-1">
          <button
            type="button"
            onClick={() => setSubTab("roll-call")}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
              subTab === "roll-call"
                ? "bg-amber-400 text-[#0F2942] shadow-xs"
                : "text-slate-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Daily Roll Call</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("register")}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
              subTab === "register"
                ? "bg-amber-400 text-[#0F2942] shadow-xs"
                : "text-slate-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0" />
            <span>Monthly Register</span>
          </button>
        </div>

        {/* Row 3: Context Controls — Auto-Today for Form Teachers, EMPHSS Date Picker for Admin/Principal, Balanced 2-Col for Monthly Register! */}
        <div className="mt-3">
          {subTab === "roll-call" ? (
            isAdminOrPrincipal ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <EmphssDatePicker
                  value={date}
                  onChange={(next) => {
                    setDate(next);
                    setMonthKey(next.slice(0, 7));
                  }}
                  maxDate={rollData?.todayIst || todayIst}
                  variant="dark"
                  ariaLabel="Select Roll Call Date"
                />
                {rollData?.alreadyMarked && (
                  <span className="rounded-xl bg-emerald-400/20 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-200">
                    ✓ Saved by {rollData.markedByName || "Staff"}
                  </span>
                )}
              </div>
            ) : (
              /* Form Teacher: Automatic Today + 1-tap Yesterday strictly inline on ONE clean row */
              <div className="flex flex-nowrap items-center justify-between gap-2">
                <div className="inline-flex min-w-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11.5px] font-extrabold whitespace-nowrap text-white sm:px-3 sm:text-xs">
                  <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="tabular-nums">{formatDateDMY(date)}</span>
                </div>

                <div className="inline-flex shrink-0 rounded-xl border border-white/15 bg-white/8 p-0.5 text-[11px] font-extrabold">
                  <button
                    type="button"
                    onClick={() => {
                      setDate(todayIst);
                      setMonthKey(todayIst.slice(0, 7));
                    }}
                    className={`rounded-lg px-2.5 py-1 whitespace-nowrap transition ${
                      date === todayIst
                        ? "bg-white text-[#0F2942]"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDate(yesterdayIst);
                      setMonthKey(yesterdayIst.slice(0, 7));
                    }}
                    className={`rounded-lg px-2.5 py-1 whitespace-nowrap transition ${
                      date === yesterdayIst
                        ? "bg-white text-[#0F2942]"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    Yesterday
                  </button>
                </div>
              </div>
            )
          ) : (
            /* Monthly Register: Clean Balanced 2-Column Row (Month + Official Print Register) */
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
              <div className="min-w-0 sm:w-48">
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
              <button
                type="button"
                disabled={!registerData}
                onClick={handlePrintRegister}
                className="inline-flex h-9.5 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs transition hover:bg-amber-300 disabled:opacity-50 sm:w-auto"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Print Register</span>
              </button>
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
              <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-bold text-sky-900">
                <CalendarCheck2 className="h-4 w-4 shrink-0 text-sky-700" />
                <span>
                  School Holiday ({formatDateDMY(date)}):{" "}
                  <strong>{rollData.holiday.title}</strong>
                </span>
              </div>
            )}

            {rollData.isSunday && !rollData.holiday && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {formatDateDMY(date)} is a <strong>Sunday (Weekly Off)</strong>.
                </span>
              </div>
            )}

            {!rollData.canEdit && rollData.lockReason && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                <Lock className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{rollData.lockReason}</span>
              </div>
            )}

            {/* Clean Live Counter Strip + Tactile Save Actions */}
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex sm:items-center sm:justify-between sm:space-y-0">
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-extrabold sm:flex sm:items-center sm:gap-2">
                <span className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-emerald-700">
                  Present: {liveCounts.p}
                </span>
                <span className="rounded-xl bg-rose-50 px-2.5 py-1.5 text-rose-700">
                  Absent: {liveCounts.a}
                </span>
                <span className="rounded-xl bg-amber-50 px-2.5 py-1.5 text-amber-800">
                  Leave: {liveCounts.l}
                </span>
              </div>

              {rollData.canEdit && (
                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className="h-9.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                  >
                    All Present
                  </button>
                  <button
                    type="button"
                    disabled={saving || students.length === 0}
                    onClick={() => void handleSave()}
                    className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save Attendance</span>
                  </button>
                </div>
              )}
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
                placeholder="Search student name or roll #..."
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
                    const isShortage =
                      s.monthWorking > 0 && s.monthPct !== null && s.monthPct < 75;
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
                        <div className="flex items-center justify-between gap-2 sm:min-w-0 sm:flex-1">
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
                                      isShortage
                                        ? "bg-rose-100 text-rose-800"
                                        : s.monthPct >= 80
                                          ? "bg-emerald-50 text-emerald-700"
                                          : "bg-amber-50 text-amber-800"
                                    }`}
                                  >
                                    {s.monthPct}%{isShortage ? " Shortage" : ""}
                                  </span>
                                )}
                                {s.consecutiveAbsent >= 3 && (
                                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">
                                    {s.consecutiveAbsent}d Absent
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[10.5px] text-slate-500">
                                S/o {s.fatherName}
                              </p>
                            </div>
                          </div>

                          {/* 3 Tactile 1-Tap P / A / L Buttons */}
                          <div className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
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
                                className={`h-8 w-9 rounded-lg text-xs font-black transition disabled:opacity-60 sm:w-10 ${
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
                            placeholder="Optional reason (e.g. Sick Leave)..."
                            className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-[#0F2942] outline-none focus:border-[#0F2942] sm:w-44"
                          />
                        )}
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
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 text-xs font-extrabold text-amber-300 shadow-sm hover:bg-[#163B5E] disabled:opacity-50 sm:w-auto"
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
        /* SUB-TAB 2: MONTHLY OFFICIAL REGISTER WITH AUTO SHORTAGE (<75%) */
        loadingRegister || !registerData ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-bold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Monthly Attendance Register...
          </div>
        ) : (
          <div className="space-y-3">
            {/* Automatic Shortage Alert Strip (<75%) */}
            {regShortageStudents.length > 0 && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900">
                <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>
                    Attendance Shortage (&lt;75%) — {regShortageStudents.length}{" "}
                    Student{regShortageStudents.length === 1 ? "" : "s"} in{" "}
                    {registerData.monthLabel}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {regShortageStudents.map((st) => (
                    <span
                      key={st.id}
                      className="rounded-lg border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-bold text-rose-800"
                    >
                      #{st.rollNumber} {st.studentName} ({st.pct}%)
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                <div>
                  <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                    Class {registerData.className} • {registerData.monthLabel}
                  </h3>
                  <p className="text-[10.5px] text-slate-500">
                    P = Present • A = Absent • L = Leave • H = Holiday • S = Sunday •{" "}
                    <strong className="text-rose-700">&lt;75% = Shortage</strong>
                  </p>
                </div>
                <span className="rounded-lg bg-[#0F2942]/8 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942]">
                  {registerData.workingDaysRecorded ?? 0} Working Days
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left">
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
                      <th className="px-2.5 py-2 text-center text-amber-300">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {registerData.students.map((s) => {
                      const isShortage =
                        s.isShortage ??
                        (s.workingDays > 0 && s.pct !== null && s.pct < 75);
                      return (
                        <tr
                          key={s.id}
                          className={
                            isShortage
                              ? "bg-rose-50/40 hover:bg-rose-50/70"
                              : "hover:bg-slate-50/80"
                          }
                        >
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
                          <td
                            className={`px-2.5 py-2 text-center font-black ${
                              isShortage ? "text-rose-700" : "text-[#0F2942]"
                            }`}
                          >
                            {s.pct !== null ? `${s.pct}%` : "—"}
                          </td>
                          <td className="px-2.5 py-2 text-center whitespace-nowrap">
                            {s.workingDays === 0 ? (
                              <span className="text-[10px] font-bold text-slate-400">
                                —
                              </span>
                            ) : isShortage ? (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9.5px] font-black text-rose-800">
                                SHORTAGE
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-700">
                                OK
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
