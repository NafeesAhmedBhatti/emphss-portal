"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Save,
  Settings2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getCurrentIstMonthKey, getTodayIstIso } from "@/lib/attendance";
import { CustomSelect } from "@/components/CustomSelect";
import { formatDateDMY } from "@/lib/constants";
import {
  buildTeacherSalaryLedger,
  calculateHalfDayMetrics,
  punctualityInSaveOrder,
  calculateLateEntryMetrics,
  formatTime12h,
  getDaysInMonth,
  type ApprovedLeaveDateEntry,
  type SalaryBreakdownResult,
} from "@/lib/salary";

interface TeacherBasic {
  id: string;
  teacherCode: string;
  fullName: string;
  roleSummary: string;
  staffCategory?: "Teaching" | "Driver" | "Peon" | "Other";
  monthlySalary: number;
  salaryExcluded?: boolean;
}

interface AdjustmentRow {
  createdAt: string;
  id: string;
  teacherId: string;
  billingMonth: string;
  entryDate: string;
  kind: "FULL_DAY" | "HALF_DAY" | "LATE_ENTRY" | "ADVANCE" | "BONUS";
  departureTime: string;
  schoolStartTime: string;
  schoolEndTime: string;
  missedMinutes: number;
  totalMinutes: number;
  deductionAmount: number;
  note: string;
  recordedBy: string;
}

interface InvoiceRow {
  id: string;
  invoiceNo: string;
  teacherId: string;
  teacherCode: string;
  teacherName: string;
  roleSummary: string;
  billingMonth: string;
  baseSalary: number;
  daysInMonth: number;
  perDayRate: number;
  approvedLeaveDays: number;
  manualFullDays: number;
  totalFullDays: number;
  freeLeaveDays: number;
  chargeableFullDays: number;
  fullDayDeduction: number;
  halfDayCount: number;
  halfDayDeduction: number;
  advanceDeduction?: number;
  totalDeduction: number;
  netPayable: number;
  schoolStartTime: string;
  schoolEndTime: string;
  status: "GENERATED" | "PAID";
  paymentMode: string;
  paidBy: string | null;
  paidAt: string | null;
  breakdownJson: string;
}

interface StaffRow {
  teacher: TeacherBasic;
  breakdown: SalaryBreakdownResult;
  approvedLeaveEntries?: ApprovedLeaveDateEntry[];
  adjustments: AdjustmentRow[];
  invoice: InvoiceRow | null;
}

const SHORT_MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function splitDateBadge(iso: string): { mon: string; day: string } {
  const m = (iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { mon: "", day: iso };
  return {
    mon: SHORT_MONTHS[Number(m[2]) - 1] || m[2],
    day: m[3],
  };
}

function fmt(n: number | null | undefined): string {
  return `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

function formatMonthTitle(ym: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  const names = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${names[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}

function SalaryInvoiceModal({
  invoice,
  onClose,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);

  const halfDays: Array<{
    entryDate: string;
    kind: string;
    departureTime: string;
    missedMinutes: number;
    deductionAmount: number;
    note: string;
  }> = useMemo(() => {
    try {
      const parsed = JSON.parse(invoice.breakdownJson || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [invoice.breakdownJson]);

  async function handleDownloadJpg() {
    setDownloading(true);
    try {
      // Ultra-HD 2x 300 DPI A4 Salary Invoice (2480 x 3508 px lossless PNG)
      const HD_SCALE = 2;
      const canvas = document.createElement("canvas");
      canvas.width = 1240 * HD_SCALE;
      canvas.height = 1754 * HD_SCALE;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(HD_SCALE, HD_SCALE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 1240, 1754);

      ctx.strokeStyle = "#0F2942";
      ctx.lineWidth = 8;
      ctx.strokeRect(42, 42, 1156, 1670);

      // Header
      ctx.fillStyle = "#0F2942";
      ctx.fillRect(42, 42, 1156, 200);
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((res, rej) => {
          logo.onload = () => res();
          logo.onerror = () => rej();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        ctx.drawImage(logo, 80, 72, 136, 136);
      } catch {
        // ignore
      }

      ctx.fillStyle = "#FCD34D";
      ctx.font = 'bold 30px Georgia, "Times New Roman", serif';
      ctx.textAlign = "center";
      ctx.fillText(
        "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL",
        696,
        118,
        900
      );
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 21px Arial, sans-serif";
      ctx.fillText("Bawli • Official Staff Salary Invoice", 696, 162, 880);
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 18px Arial, sans-serif";
      ctx.fillText(
        `Invoice No: ${invoice.invoiceNo}  |  Month: ${formatMonthTitle(invoice.billingMonth)}`,
        696,
        200,
        880
      );

      // Employee Info Box
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(82, 280, 1076, 150);
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 2;
      ctx.strokeRect(82, 280, 1076, 150);

      ctx.textAlign = "left";
      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 26px Arial, sans-serif";
      ctx.fillText(invoice.teacherName, 110, 330);
      ctx.font = "600 20px Arial, sans-serif";
      ctx.fillStyle = "#475569";
      ctx.fillText(
        `Staff ID: ${invoice.teacherCode}  •  Role: ${invoice.roleSummary}`,
        110,
        368
      );
      ctx.fillText(
        `School Timing: ${formatTime12h(invoice.schoolStartTime)} – ${formatTime12h(invoice.schoolEndTime)}  •  Per-Day Rate: ₹${invoice.perDayRate.toFixed(2)} (${invoice.daysInMonth} days)`,
        110,
        404
      );

      // Summary Table
      const rows: Array<[string, string, string]> = [
        ["Monthly Base Salary", `${invoice.daysInMonth} days`, fmt(invoice.baseSalary)],
        [
          "Full-Day Leaves Taken",
          `${invoice.totalFullDays} day(s) (1 Free Leave Maaf)`,
          `${invoice.chargeableFullDays} chargeable`,
        ],
        [
          "Extra Leave Deduction",
          `${invoice.chargeableFullDays} × ₹${invoice.perDayRate.toFixed(2)}`,
          `- ${fmt(invoice.fullDayDeduction)}`,
        ],
        [
          "Half-Day / Early Departure Deduction",
          `${invoice.halfDayCount} half-day(s)`,
          `- ${fmt(invoice.halfDayDeduction)}`,
        ],
        ...(invoice.advanceDeduction && invoice.advanceDeduction > 0
          ? ([
              [
                "By-Hand Cash / Advance Taken",
                "Already received in advance",
                `- ${fmt(invoice.advanceDeduction)}`,
              ],
            ] as Array<[string, string, string]>)
          : []),
        ["Total Deductions", "", `- ${fmt(invoice.totalDeduction)}`],
      ];

      let y = 480;
      for (const [label, sub, val] of rows) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(82, y, 1076, 68);
        ctx.strokeStyle = "#E2E8F0";
        ctx.strokeRect(82, y, 1076, 68);

        ctx.textAlign = "left";
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 21px Arial, sans-serif";
        ctx.fillText(label, 106, y + 40);

        if (sub) {
          ctx.fillStyle = "#64748B";
          ctx.font = "500 18px Arial, sans-serif";
          ctx.fillText(sub, 520, y + 40);
        }

        ctx.textAlign = "right";
        ctx.fillStyle = val.startsWith("-") ? "#BE123C" : "#0F2942";
        ctx.font = "bold 22px Arial, sans-serif";
        ctx.fillText(val, 1134, y + 40);
        y += 68;
      }

      // Net Payable Highlight Box
      y += 18;
      ctx.fillStyle = "#0F2942";
      ctx.fillRect(82, y, 1076, 86);
      ctx.textAlign = "left";
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 26px Arial, sans-serif";
      ctx.fillText("NET PAYABLE SALARY", 106, y + 52);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 34px Arial, sans-serif";
      ctx.fillText(fmt(invoice.netPayable), 1134, y + 54);

      // Half-Day / Leave Log if any
      y += 120;
      if (halfDays.length > 0) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText("Attendance & Half-Day Deduction Log:", 82, y);
        y += 34;
        ctx.font = "500 18px Arial, sans-serif";
        ctx.fillStyle = "#334155";
        for (const h of halfDays.slice(0, 8)) {
          const line =
            h.kind === "HALF_DAY"
              ? `• ${formatDateDMY(h.entryDate)}: Half-Day left at ${formatTime12h(h.departureTime)} (${h.missedMinutes} mins missed) → -${fmt(h.deductionAmount)}${h.note ? ` (${h.note})` : ""}`
              : `• ${formatDateDMY(h.entryDate)}: Extra Full-Day Leave${h.note ? ` (${h.note})` : ""}`;
          ctx.fillText(line, 94, y);
          y += 32;
        }
      }

      // Status & Signatures
      ctx.fillStyle = invoice.status === "PAID" ? "#047857" : "#B45309";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(
        invoice.status === "PAID"
          ? `STATUS: PAID (${invoice.paymentMode || "Cash"})`
          : "STATUS: GENERATED — PENDING PAYMENT AT FEE SECTION (MR. AAQIB)",
        82,
        1470
      );

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.fillText("Accountant (Mr. Aaqib Abbas)", 82, 1590);
      ctx.textAlign = "right";
      ctx.fillText("Principal (Mr. Kafayat Hussain)", 1158, 1590);

      const url = canvas.toDataURL("image/png", 1.0);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNo}.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  function handlePrintInvoice() {
    const esc = (v: string | number | null | undefined) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;

    const summaryRows: Array<[string, string, string]> = [
      ["Monthly Base Salary", `${invoice.daysInMonth} days`, fmt(invoice.baseSalary)],
      [
        "Full-Day Leaves Taken",
        `${invoice.totalFullDays} day(s) (1 Free Leave Maaf)`,
        `${invoice.chargeableFullDays} chargeable`,
      ],
      [
        "Extra Leave Deduction",
        `${invoice.chargeableFullDays} × ₹${invoice.perDayRate.toFixed(2)}`,
        `- ${fmt(invoice.fullDayDeduction)}`,
      ],
      [
        "Half-Day / Early Departure Deduction",
        `${invoice.halfDayCount} half-day(s)`,
        `- ${fmt(invoice.halfDayDeduction)}`,
      ],
      ...(invoice.advanceDeduction && invoice.advanceDeduction > 0
        ? ([
            [
              "By-Hand Cash / Advance Taken",
              "Already received in advance",
              `- ${fmt(invoice.advanceDeduction)}`,
            ],
          ] as Array<[string, string, string]>)
        : []),
      ["Total Deductions", "", `- ${fmt(invoice.totalDeduction)}`],
    ];

    const logHtml =
      halfDays.length > 0
        ? `<div class="log-box">
            <h4>Attendance &amp; Deduction Log</h4>
            <ul>
              ${halfDays
                .map((h) => {
                  const text =
                    h.kind === "ADVANCE"
                      ? `${formatDateDMY(h.entryDate)}: By-Hand Cash Taken → -${fmt(h.deductionAmount)}`
                      : h.kind === "LATE_ENTRY"
                        ? `${formatDateDMY(h.entryDate)}: Late Entry at ${formatTime12h(h.departureTime)} (${h.missedMinutes} mins missed) → -${fmt(h.deductionAmount)}`
                        : h.kind === "HALF_DAY"
                          ? `${formatDateDMY(h.entryDate)}: Half-Day left at ${formatTime12h(h.departureTime)} (${h.missedMinutes} mins missed) → -${fmt(h.deductionAmount)}`
                          : `${formatDateDMY(h.entryDate)}: Extra Full-Day Leave`;
                  return `<li>${esc(text)}${h.note ? ` (${esc(h.note)})` : ""}</li>`;
                })
                .join("")}
            </ul>
          </div>`
        : "";

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>EMPHSS Salary Invoice — ${esc(invoice.invoiceNo)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0F2942; background: #fff; }
    .sheet { border: 4px solid #0F2942; padding: 18px; min-height: 270mm; display: flex; flex-direction: column; }
    .hdr { background: #0F2942; color: #fff; padding: 16px 20px; display: flex; align-items: center; gap: 16px; border-bottom: 3.5px solid #D97706; }
    .hdr img { width: 70px; height: 70px; object-fit: contain; flex-shrink: 0; }
    .hdr-text { flex: 1; text-align: center; }
    .hdr-text h1 { font: 700 17px/1.2 Georgia, serif; color: #FCD34D; }
    .hdr-text .sub { margin-top: 4px; font-size: 11px; font-weight: 700; color: #fff; }
    .hdr-text .meta { margin-top: 3px; font-size: 10px; color: #CBD5E1; }
    .emp-box { margin-top: 16px; background: #F8FAFC; border: 1.2px solid #94A3B8; padding: 12px 16px; }
    .emp-name { font-size: 15px; font-weight: 800; color: #0F2942; }
    .emp-meta { margin-top: 4px; font-size: 11px; font-weight: 600; color: #334155; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11.5px; }
    td { border: 1px solid #94A3B8; padding: 9px 12px; }
    .td-lbl { font-weight: 800; color: #0F2942; }
    .td-sub { color: #475569; font-size: 10.5px; }
    .td-val { text-align: right; font-weight: 800; white-space: nowrap; }
    .neg { color: #BE123C; }
    .net-box { margin-top: 14px; background: #0F2942; color: #fff; padding: 13px 16px; display: flex; justify-content: space-between; align-items: center; }
    .net-lbl { font-size: 13px; font-weight: 800; color: #FCD34D; }
    .net-val { font-size: 19px; font-weight: 900; color: #fff; }
    .log-box { margin-top: 16px; border: 1px solid #94A3B8; background: #F8FAFC; padding: 10px 14px; font-size: 10.5px; }
    .log-box h4 { font-size: 11px; font-weight: 800; color: #0F2942; margin-bottom: 5px; }
    .log-box ul { padding-left: 16px; line-height: 1.55; color: #334155; }
    .status { margin-top: 18px; font-size: 11.5px; font-weight: 800; color: ${invoice.status === "PAID" ? "#047857" : "#B45309"}; }
    .sigs { margin-top: auto; padding-top: 56px; display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 800; }
    .sigs span { border-top: 1.4px solid #0F2942; padding-top: 5px; min-width: 210px; text-align: center; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <img src="${logoUrl}" alt="EMPHSS Crest" />
      <div class="hdr-text">
        <h1>ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL</h1>
        <div class="sub">Bawli &bull; Official Staff Salary Invoice</div>
        <div class="meta">Invoice No: ${esc(invoice.invoiceNo)} &nbsp;|&nbsp; Month: ${esc(formatMonthTitle(invoice.billingMonth))}</div>
      </div>
    </div>
    <div class="emp-box">
      <div class="emp-name">${esc(invoice.teacherName)}</div>
      <div class="emp-meta">
        Staff ID: ${esc(invoice.teacherCode)} &nbsp;&bull;&nbsp; Role: ${esc(invoice.roleSummary)}<br />
        School Timing: ${esc(formatTime12h(invoice.schoolStartTime))} &ndash; ${esc(formatTime12h(invoice.schoolEndTime))} &nbsp;&bull;&nbsp; Per-Day Rate: ₹${invoice.perDayRate.toFixed(2)} (${invoice.daysInMonth} days)
      </div>
    </div>
    <table>
      <tbody>
        ${summaryRows
          .map(
            ([l, s, v]) => `<tr>
              <td class="td-lbl">${esc(l)}</td>
              <td class="td-sub">${esc(s)}</td>
              <td class="td-val${v.startsWith("-") ? " neg" : ""}">${esc(v)}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
    <div class="net-box">
      <span class="net-lbl">NET PAYABLE SALARY</span>
      <span class="net-val">${esc(fmt(invoice.netPayable))}</span>
    </div>
    ${logHtml}
    <div class="status">${
      invoice.status === "PAID"
        ? `STATUS: PAID (${esc(invoice.paymentMode || "Cash")})`
        : "STATUS: GENERATED — PENDING PAYMENT AT FEE SECTION (MR. AAQIB)"
    }</div>
    <div class="sigs">
      <span>Accountant (Mr. Aaqib Abbas)</span>
      <span>Principal (Mr. Kafayat Hussain)</span>
    </div>
  </div>
  <script>
    (function () {
      var fired = false;
      function trigger() { if (fired) return; fired = true; setTimeout(function () { window.focus(); window.print(); }, 180); }
      var img = document.querySelector('img');
      if (!img || (img.complete && img.naturalWidth > 0)) { window.onload = trigger; setTimeout(trigger, 200); }
      else { img.addEventListener('load', trigger); img.addEventListener('error', trigger); setTimeout(trigger, 2000); }
    })();
  </script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      window.print();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-5 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0F2942] px-4 py-3 text-white">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold truncate">
              Salary Invoice • {invoice.invoiceNo}
            </h3>
            <p className="text-[10.5px] text-blue-100/80">
              {formatMonthTitle(invoice.billingMonth)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="rounded-2xl border-2 border-[#0F2942] bg-white overflow-hidden">
            {/* Official School Header with Royal Crest Logo */}
            <div className="flex items-center gap-3 bg-[#0F2942] px-4 py-3 text-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Crest"
                className="h-11 w-11 shrink-0 rounded-full bg-white/10 p-0.5 object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-xs sm:text-sm font-extrabold text-amber-300 tracking-wide leading-tight">
                  ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL
                </p>
                <p className="mt-0.5 text-[10px] text-blue-100/90">
                  Bawli • Official Staff Salary Slip
                </p>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div>
                  <p className="text-sm font-extrabold text-[#0F2942]">
                    {invoice.teacherName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {invoice.teacherCode} • {invoice.roleSummary} • {formatMonthTitle(invoice.billingMonth)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shrink-0 ${
                    invoice.status === "PAID"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {invoice.status === "PAID" ? "PAID ✓" : "PENDING"}
                </span>
              </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Base Monthly Salary ({invoice.daysInMonth} days)</span>
                <strong className="text-[#0F2942]">{fmt(invoice.baseSalary)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Full-Day Leaves ({invoice.totalFullDays} total • 1 Free Maaf)
                </span>
                <strong className="text-rose-600">- {fmt(invoice.fullDayDeduction)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Half-Days ({invoice.halfDayCount} entries)
                </span>
                <strong className="text-rose-600">- {fmt(invoice.halfDayDeduction)}</strong>
              </div>
              {(invoice.advanceDeduction ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">By-Hand Cash / Advance Taken</span>
                  <strong className="text-amber-700">- {fmt(invoice.advanceDeduction)}</strong>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                <strong className="text-[#0F2942]">Net Payable Salary</strong>
                <strong className="text-emerald-700">{fmt(invoice.netPayable)}</strong>
              </div>
            </div>

            {halfDays.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] space-y-1">
                <p className="font-bold text-slate-600">Deduction Log:</p>
                {halfDays.map((h, idx) => (
                  <p key={idx} className="text-slate-600">
                    • {formatDateDMY(h.entryDate)}:{" "}
                    {h.kind === "ADVANCE"
                      ? `By-Hand Cash Taken → -${fmt(h.deductionAmount)}`
                      : h.kind === "LATE_ENTRY"
                        ? `Late Entry at ${formatTime12h(h.departureTime)} (${h.missedMinutes}m missed) → -${fmt(h.deductionAmount)}`
                        : h.kind === "HALF_DAY"
                          ? `Left early at ${formatTime12h(h.departureTime)} (${h.missedMinutes}m missed) → -${fmt(h.deductionAmount)}`
                          : "Extra Full-Day Leave"}
                    {h.note ? ` (${h.note})` : ""}
                  </p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[10.5px] font-bold text-[#0F2942]">
              <span>Accountant (Mr. Aaqib Abbas)</span>
              <span>Principal (Mr. Kafayat Hussain)</span>
            </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadJpg}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{downloading ? "Saving..." : "Download Salary Slip"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintInvoice}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-100"
            >
              <Printer className="h-4 w-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TeacherSalaryPanel({
  mode = "my-salary",
  previewRoleSummary,
  previewTeacherId,
}: {
  mode?: "my-salary" | "manage";
  previewRoleSummary?: string;
  previewTeacherId?: string;
}) {
  const [billingMonth, setBillingMonth] = useState(() => getCurrentIstMonthKey());
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [selfTeacherId, setSelfTeacherId] = useState<string | null>(null);
  const [setupFilter, setSetupFilter] = useState<"pending" | "configured">("pending");
  const [schoolStart, setSchoolStart] = useState("08:30");
  const [schoolEnd, setSchoolEnd] = useState("14:00");
  const [subTab, setSubTab] = useState<"setup" | "halfday" | "cash" | "invoices">(() => {
    if (mode !== "manage" || typeof window === "undefined") return "setup";
    const tab = new URLSearchParams(window.location.search).get("salTab");
    return tab === "halfday" || tab === "cash" || tab === "invoices" ? tab : "setup";
  });
  const [entryFilter, setEntryFilter] = useState<"ALL" | "LATE_ENTRY" | "HALF_DAY" | "FULL_DAY" | "ADVANCE">("ALL");
  const [expandedEntryTeacherId, setExpandedEntryTeacherId] = useState<string | null>(null);
  useEffect(() => {
    if (mode !== "manage") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("salTab") !== subTab) {
      url.searchParams.set("salTab", subTab);
      window.history.replaceState(null, "", url.toString());
    }
  }, [subTab, mode]);
  const [caps, setCaps] = useState({
    canSetSalary: true,
    canRecordHalfDay: true,
    canPayPayroll: true,
  });

  const monthOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [];
    const now = new Date();
    const startYear = 2026;
    const startMonth = 11; // 0-indexed: 11 = December 2026
    const endDate = new Date(now.getFullYear(), now.getMonth() + 3, 1);
    const cur = new Date(startYear, startMonth, 1);
    while (cur <= endDate) {
      const val = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}`;
      opts.push({ value: val, label: formatMonthTitle(val) });
      cur.setMonth(cur.getMonth() + 1);
    }
    return opts;
  }, []);

  const [salaryInputs, setSalaryInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceRow | null>(null);

  // Half-Day / Extra Leave / By-Hand Cash Advance Form State
  const [adjTeacherId, setAdjTeacherId] = useState("");
  const [adjDate, setAdjDate] = useState(() => getTodayIstIso());
  const [adjKind, setAdjKind] = useState<
    "HALF_DAY" | "LATE_ENTRY" | "FULL_DAY" | "ADVANCE" | "BONUS"
  >("HALF_DAY");
  const [adjTime, setAdjTime] = useState("11:20");
  const [adjAmount, setAdjAmount] = useState("1000");
  const [adjPayMode, setAdjPayMode] = useState("Offline (Cash)");
  const [adjNote, setAdjNote] = useState("");
  const [newSupportName, setNewSupportName] = useState("");
  const [newSupportType, setNewSupportType] = useState<"Driver" | "Peon" | "Other">("Driver");
  const [newSupportSalary, setNewSupportSalary] = useState("");
  const [payAllMode, setPayAllMode] = useState<"Offline (Cash)" | "Online (UPI / Bank)">(
    "Offline (Cash)"
  );
  const [downloadingSheet, setDownloadingSheet] = useState(false);
  const [downloadingPunctuality, setDownloadingPunctuality] = useState(false);
  const [entryPanel, setEntryPanel] = useState<"new" | "history" | null>(null);
  const pendingAdjustment = useRef(false);
  const [editingCutId, setEditingCutId] = useState<string | null>(null);
  const [editingCutVal, setEditingCutVal] = useState("");

  function changeMonth(value: string) {
    if (busyId || value === billingMonth) return;
    setLoading(true);
    setPreviewInvoice(null);
    setBillingMonth(value);
    setEntryPanel(null);
  }

  const loadData = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(
        `/api/salary?month=${encodeURIComponent(billingMonth)}`,
        { cache: "no-store", signal }
      );
      if (res.ok) {
        const data = await res.json();
        if (signal?.aborted) return;
        if (data.billingMonth !== billingMonth || !Array.isArray(data.staff)) throw new Error();
        setLoadFailed(false);
        const rows: StaffRow[] = data.staff;
        setStaff(rows);
        setSelfTeacherId(data.selfTeacherId ?? null);
        if (!rows.some((r) => r.teacher.monthlySalary <= 0)) {
          setSetupFilter("configured");
        }
        if (data.capabilities) {
          let nextCaps = {
            canSetSalary: Boolean(data.capabilities.canSetSalary),
            canRecordHalfDay: Boolean(data.capabilities.canRecordHalfDay),
            canPayPayroll: Boolean(data.capabilities.canPayPayroll),
          };
          if (previewRoleSummary) {
            const isFeePreview = /accountant|fee/i.test(previewRoleSummary);
            const isPrincipalOrRecordPreview = /principal|record/i.test(
              previewRoleSummary
            );
            nextCaps = {
              canSetSalary: isFeePreview,
              canRecordHalfDay: isFeePreview || isPrincipalOrRecordPreview,
              canPayPayroll: isFeePreview,
            };
          }
          setCaps(nextCaps);
          if (!nextCaps.canSetSalary) {
            setSubTab((prev) => (prev === "setup" ? "halfday" : prev));
          }
        }
        if (data.timing) {
          setSchoolStart(data.timing.schoolStart || "08:20");
          setSchoolEnd(data.timing.schoolEnd || "14:00");
        }
        const inputs: Record<string, string> = {};
        for (const r of rows) {
          inputs[r.teacher.id] = String(r.teacher.monthlySalary || 0);
        }
        setSalaryInputs(inputs);
        setAdjTeacherId(prev => rows.some(r => r.teacher.id === prev) ? prev : rows[0]?.teacher.id ?? "");
      } else throw new Error();
    } catch {
      if (!signal?.aborted) {
        setStaff([]);
        setPreviewInvoice(null);
        setLoadFailed(true);
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [billingMonth, previewRoleSummary]);

  useEffect(() => {
    const controller = new AbortController();
    // Skip the first request if the view is immediately replaced or unmounted.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void loadData(controller.signal);
    });
    return () => controller.abort();
  }, [loadData, retry]);

  // Live Half-Day / Late-Entry Preview before saving
  const liveHalfDayPreview = useMemo(() => {
    const target = staff.find((r) => r.teacher.id === adjTeacherId);
    if (!target || (adjKind !== "HALF_DAY" && adjKind !== "LATE_ENTRY")) {
      return null;
    }
    const days = getDaysInMonth(adjDate.slice(0, 7) || billingMonth);
    if (adjKind === "LATE_ENTRY") {
      return calculateLateEntryMetrics({
        baseSalary: target.teacher.monthlySalary || 0,
        daysInMonth: days,
        arrivalTime: adjTime,
        schoolStartTime: schoolStart,
        schoolEndTime: schoolEnd,
      });
    }
    return calculateHalfDayMetrics({
      baseSalary: target.teacher.monthlySalary || 0,
      daysInMonth: days,
      departureTime: adjTime,
      schoolStartTime: schoolStart,
      schoolEndTime: schoolEnd,
    });
  }, [staff, adjTeacherId, adjKind, adjDate, billingMonth, adjTime, schoolStart, schoolEnd]);

  async function submitEntry(payload: Record<string, unknown>, busyKey: string) {
    if (pendingAdjustment.current) return null;
    pendingAdjustment.current = true;
    try {
      return await postAction(payload, busyKey);
    } finally {
      pendingAdjustment.current = false;
    }
  }

  async function postAction(payload: Record<string, unknown>, busyKey: string) {
    if (busyId || loading) return null;
    setBusyId(busyKey);
    setFeedback(null);
    try {
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && payload.action === "add_adjustment") await loadData();
        setFeedback({ type: "err", text: data.error || "Action failed." });
        return null;
      }
      await loadData();
      return data;
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
      return null;
    } finally {
      setBusyId(null);
    }
  }

  if (loadFailed && !loading) {
    return (
      <div role="alert" className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-center text-sm text-amber-950">
        <p>Could not load salary details for {formatMonthTitle(billingMonth)}.</p>
        {mode === "manage" && <p className="mt-1 text-xs">Check saved entries before submitting again.</p>}
        <button type="button" className="mt-3 rounded-xl bg-[#0F2942] px-5 py-3 text-xs font-bold text-white"
          onClick={() => { setLoading(true); setRetry(n => n + 1); }}>
          Retry
        </button>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: TEACHER PERSONAL "MY SALARY" VIEW
  // =========================================================================
  if (mode === "my-salary") {
    const targetId = selfTeacherId || previewTeacherId;
    const myRow = targetId ? staff.find((r) => r.teacher.id === targetId) : undefined;
    return (
      <div className="space-y-4 pb-24">
        {loading ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
          </div>
        ) : !myRow ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            Salary details not available yet.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Unified My Monthly Salary & Net Payable Hero Card */}
            <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] to-[#173B5E] p-4 sm:p-5 text-white shadow-md space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                    <Banknote className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="font-heading text-sm sm:text-base font-extrabold text-white">
                      My Monthly Salary
                    </h2>
                    <p className="text-[10.5px] text-blue-100/75">
                      {formatMonthTitle(billingMonth)}
                    </p>
                  </div>
                </div>
                <div className="w-40 sm:w-44 text-slate-900">
                  <CustomSelect
                    size="sm"
                    ariaLabel="Select Month"
                    value={billingMonth}
                    onChange={changeMonth}
                    options={monthOptions}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                      Net Payable Salary
                    </p>
                    {myRow.invoice && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide ${
                          myRow.invoice.status === "PAID"
                            ? "bg-emerald-400/20 text-emerald-200 border border-emerald-300/30"
                            : "bg-amber-400/20 text-amber-200 border border-amber-300/30"
                        }`}
                      >
                        {myRow.invoice.status === "PAID" ? "Paid ✓" : "Pending"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-3xl font-black tracking-tight tabular-nums">
                    {myRow.teacher.monthlySalary > 0
                      ? fmt(myRow.breakdown.netPayable)
                      : "Not Set Yet"}
                  </p>
                </div>
                {myRow.invoice && (
                  <button
                    type="button"
                    onClick={() => setPreviewInvoice(myRow.invoice!)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs hover:bg-amber-300"
                  >
                    <FileText className="h-4 w-4" />
                    <span>
                      {myRow.invoice.status === "PAID"
                        ? "View / Download Slip"
                        : "View Slip"}
                    </span>
                  </button>
                )}
              </div>

              {myRow.invoice?.status === "PAID" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300/25 bg-emerald-400/15 px-3 py-2 text-[11px] font-bold text-emerald-100">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span>
                      Salary Paid ({myRow.invoice.paymentMode})
                      {myRow.invoice.paidBy ? ` • By ${myRow.invoice.paidBy}` : ""}
                    </span>
                  </span>
                  <span className="font-mono text-[10.5px] text-emerald-200">
                    {myRow.invoice.invoiceNo}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <p className="text-[10px] text-blue-100/80">Base Salary</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">
                    {fmt(myRow.breakdown.baseSalary)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <p className="text-[10px] text-blue-100/80">Per-Day Rate</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">
                    ₹{Math.round(myRow.breakdown.perDayRate)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <p className="text-[10px] text-blue-100/80">Leaves</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">
                    {myRow.breakdown.totalFullDays === 0
                      ? "0 Days"
                      : `${myRow.breakdown.totalFullDays}d (${myRow.breakdown.freeLeaveDays} free)`}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-2.5">
                  <p className="text-[10px] text-blue-100/80">Total Cut</p>
                  <p
                    className={`mt-0.5 font-extrabold tabular-nums ${
                      myRow.breakdown.totalDeduction > 0
                        ? "text-rose-300"
                        : "text-emerald-300"
                    }`}
                  >
                    {myRow.breakdown.totalDeduction > 0
                      ? `- ${fmt(myRow.breakdown.totalDeduction)}`
                      : "₹0"}
                  </p>
                </div>
              </div>
            </div>

            {/* Clean Bank-Passbook Date-Wise Salary Breakdown */}
            {(() => {
              const ledger = buildTeacherSalaryLedger({
                billingMonth,
                baseSalary: myRow.breakdown.baseSalary,
                approvedLeaveEntries: myRow.approvedLeaveEntries,
                adjustments: myRow.adjustments,
              });
              const ledgerCut = Math.min(
                myRow.breakdown.baseSalary,
                myRow.breakdown.fullDayDeduction +
                  myRow.breakdown.halfDayDeduction +
                  myRow.breakdown.advanceDeduction
              );
              const overrideDiff = ledgerCut - myRow.breakdown.totalDeduction;

              return (
                <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="min-w-0">
                      <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Salary Breakdown
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {formatMonthTitle(billingMonth)}
                        {ledger.length > 0
                          ? ` · ${ledger.length} ${ledger.length === 1 ? "entry" : "entries"}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                        ledger.length === 0
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {ledger.length === 0 ? "₹0 Deduction" : "1 Leave · 1 Late Free"}
                    </span>
                  </div>

                  {ledger.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-3">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-emerald-900">
                          Full Attendance — ₹0 Deduction
                        </p>
                        <p className="text-[11px] text-emerald-700/90">
                          No leaves, late arrivals, early leaves, or cash advances this month.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="divide-y divide-slate-100">
                        {ledger.map((item) => {
                          const { mon, day } = splitDateBadge(item.date);
                          const isFreeLeave =
                            item.impact === "free" &&
                            (item.kind === "APPROVED_LEAVE" ||
                              item.kind === "FULL_DAY");
                          const dateBoxCls =
                            item.impact === "bonus" || isFreeLeave
                              ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                              : item.impact === "free" || item.impact === "advance"
                                ? "border-amber-200 bg-amber-50/80 text-amber-800"
                                : "border-rose-200 bg-rose-50/80 text-rose-800";

                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-3 py-2.5 first:pt-0.5 last:pb-1"
                            >
                              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                <div
                                  className={`w-11 shrink-0 rounded-xl border py-1 text-center ${dateBoxCls}`}
                                >
                                  <span className="block text-[9px] font-extrabold uppercase tracking-wider leading-none opacity-80">
                                    {mon}
                                  </span>
                                  <span className="mt-0.5 block text-[15px] font-black leading-none tabular-nums">
                                    {day}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13px] font-bold text-[#0F2942] leading-snug">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-[11px] font-medium text-slate-500 leading-snug line-clamp-2">
                                    {item.detail}
                                  </p>
                                </div>
                              </div>

                              <div className="shrink-0 text-right">
                                {item.impact === "free" ? (
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold whitespace-nowrap ${
                                      isFreeLeave
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                        : "border-amber-200 bg-amber-50 text-amber-800"
                                    }`}
                                  >
                                    {isFreeLeave ? "Free · ₹0" : "1st Free · ₹0"}
                                  </span>
                                ) : item.impact === "bonus" ? (
                                  <span className="text-[13.5px] font-black text-emerald-700 tabular-nums whitespace-nowrap">
                                    + {fmt(item.amount)}
                                  </span>
                                ) : item.impact === "advance" ? (
                                  <span className="text-[13.5px] font-black text-amber-700 tabular-nums whitespace-nowrap">
                                    - {fmt(item.amount)}
                                  </span>
                                ) : item.amount > 0 ? (
                                  <span className="text-[13.5px] font-black text-rose-600 tabular-nums whitespace-nowrap">
                                    - {fmt(item.amount)}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10.5px] font-bold text-rose-700 whitespace-nowrap">
                                    {item.badgeLabel || "Recorded"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Rupee-for-Rupee Final Calculation Footer */}
                      {myRow.teacher.monthlySalary > 0 && (
                        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-600">
                              Base Monthly Salary
                            </span>
                            <span className="font-bold text-[#0F2942] tabular-nums">
                              {fmt(myRow.breakdown.baseSalary)}
                            </span>
                          </div>
                          {overrideDiff === 0 ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-600">
                                Total Deductions
                              </span>
                              <span
                                className={`font-bold tabular-nums ${
                                  myRow.breakdown.totalDeduction > 0
                                    ? "text-rose-600"
                                    : "text-emerald-700"
                                }`}
                              >
                                {myRow.breakdown.totalDeduction > 0
                                  ? `- ${fmt(myRow.breakdown.totalDeduction)}`
                                  : "₹0"}
                              </span>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-slate-600">
                                  Attendance &amp; Advance Total
                                </span>
                                <span className="font-bold text-rose-600 tabular-nums">
                                  - {fmt(ledgerCut)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-slate-600">
                                  Fee Office Adjustment
                                </span>
                                <span
                                  className={`font-bold tabular-nums ${
                                    overrideDiff > 0
                                      ? "text-emerald-700"
                                      : "text-rose-600"
                                  }`}
                                >
                                  {overrideDiff > 0
                                    ? `+ ${fmt(overrideDiff)}`
                                    : `- ${fmt(Math.abs(overrideDiff))}`}
                                </span>
                              </div>
                            </>
                          )}
                          {(myRow.breakdown.bonusAmount || 0) > 0 && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-600">
                                Extra Duty / Bonus
                              </span>
                              <span className="font-bold text-emerald-700 tabular-nums">
                                + {fmt(myRow.breakdown.bonusAmount)}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2 text-sm">
                            <span className="font-extrabold text-[#0F2942]">
                              Net Payable Salary
                            </span>
                            <span className="font-black text-emerald-700 tabular-nums">
                              {fmt(myRow.breakdown.netPayable)}
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {previewInvoice && (
          <SalaryInvoiceModal
            invoice={previewInvoice}
            onClose={() => setPreviewInvoice(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: MANAGEMENT PAYROLL DESK (Admin + Principal + Aaqib + Khalid)
  // =========================================================================
  const salariedStaff = staff.filter(
    (s) => (s.teacher.monthlySalary || 0) > 0 && !s.teacher.salaryExcluded
  );
  const unpaidStaff = salariedStaff.filter((s) => s.invoice?.status !== "PAID");
  const unpaidTotal = unpaidStaff.reduce((acc, s) => acc + s.breakdown.netPayable, 0);
  const totalNetPayroll = salariedStaff.reduce((acc, s) => acc + s.breakdown.netPayable, 0);
  const allPaid = salariedStaff.length > 0 && unpaidStaff.length === 0;

  async function handleDownloadConsolidatedSheet() {
    setDownloadingSheet(true);
    try {
      const ROWS_PER_PAGE = 18;
      const pageWidth = 1240;
      const pageHeight = 1754;
      const rowHeight = 60;
      const tableStartY = 260;
      const totalPages = Math.max(1, Math.ceil(salariedStaff.length / ROWS_PER_PAGE));

      let loadedLogo: HTMLImageElement | null = null;
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((res, rej) => {
          logo.onload = () => res();
          logo.onerror = () => rej();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        loadedLogo = logo;
      } catch {
        // ignore logo error
      }

      const totalBaseSum = salariedStaff.reduce((acc, r) => acc + r.breakdown.baseSalary, 0);
      const totalDedSum = salariedStaff.reduce((acc, r) => acc + r.breakdown.totalDeduction, 0);

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        const startIdx = pageIdx * ROWS_PER_PAGE;
        const pageRows = salariedStaff.slice(startIdx, startIdx + ROWS_PER_PAGE);
        const isLastPage = pageIdx === totalPages - 1;

        const HD_SCALE = 2;
        const canvas = document.createElement("canvas");
        canvas.width = pageWidth * HD_SCALE;
        canvas.height = pageHeight * HD_SCALE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.scale(HD_SCALE, HD_SCALE);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, pageWidth, pageHeight);
        ctx.strokeStyle = "#0F2942";
        ctx.lineWidth = 8;
        ctx.strokeRect(40, 40, 1160, pageHeight - 80);

        ctx.fillStyle = "#0F2942";
        ctx.fillRect(40, 40, 1160, 195);
        if (loadedLogo) {
          ctx.drawImage(loadedLogo, 76, 68, 134, 134);
        }
        ctx.fillStyle = "#FCD34D";
        ctx.font = "bold 28px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(
          "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL",
          700,
          112,
          890
        );
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText(
          `CONSOLIDATED SCHOOL PAYROLL (STAFF, DRIVERS & PEONS) — ${formatMonthTitle(billingMonth).toUpperCase()}`,
          700,
          156,
          890
        );
        ctx.fillStyle = "#CBD5E1";
        ctx.font = "500 16px Arial, sans-serif";
        ctx.fillText(
          `Fee & Accounts Section (Mr. Aaqib Abbas Bhatti)  •  ${salariedStaff.length} Members  •  Page ${pageIdx + 1} of ${totalPages}`,
          700,
          192,
          890
        );

        // Table Header
        let y = tableStartY;
        ctx.fillStyle = "#0F2942";
        ctx.fillRect(72, y, 1096, 52);
        ctx.fillStyle = "#FCD34D";
        ctx.font = "bold 17px Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("#  Name (Staff / Driver / Peon)", 92, y + 33);
        ctx.textAlign = "right";
        ctx.fillText("Base Salary", 640, y + 33);
        ctx.fillText("Deductions", 820, y + 33);
        ctx.fillText("Net Payable", 1010, y + 33);
        ctx.fillText("Status", 1146, y + 33);
        y += 52;

        pageRows.forEach((row, idx) => {
          const serialNo = startIdx + idx + 1;
          ctx.fillStyle = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
          ctx.fillRect(72, y, 1096, rowHeight);
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(72, y, 1096, rowHeight);

          ctx.textAlign = "left";
          ctx.fillStyle = "#0F2942";
          ctx.font = "bold 18px Arial, sans-serif";
          ctx.fillText(`${serialNo}. ${row.teacher.fullName.toUpperCase()}`, 92, y + 26, 420);

          ctx.fillStyle = "#64748B";
          ctx.font = "500 13px Arial, sans-serif";
          const bonusTag =
            row.breakdown.bonusAmount > 0 ? `  •  +${fmt(row.breakdown.bonusAmount)} Bonus` : "";
          ctx.fillText(
            `${row.teacher.roleSummary || "Staff"}${bonusTag}`,
            92,
            y + 47,
            420
          );

          ctx.textAlign = "right";
          ctx.fillStyle = "#334155";
          ctx.font = "600 18px Arial, sans-serif";
          ctx.fillText(fmt(row.breakdown.baseSalary), 640, y + 37);
          ctx.fillStyle = row.breakdown.totalDeduction > 0 ? "#BE123C" : "#64748B";
          ctx.fillText(`- ${fmt(row.breakdown.totalDeduction)}`, 820, y + 37);
          ctx.fillStyle = "#047857";
          ctx.font = "bold 19px Arial, sans-serif";
          ctx.fillText(fmt(row.breakdown.netPayable), 1010, y + 37);
          ctx.fillStyle = row.invoice?.status === "PAID" ? "#047857" : "#B45309";
          ctx.font = "bold 16px Arial, sans-serif";
          ctx.fillText(row.invoice?.status === "PAID" ? "PAID" : "PENDING", 1146, y + 37);
          y += rowHeight;
        });

        if (isLastPage) {
          y += 18;
          ctx.fillStyle = "#FEF3C7";
          ctx.fillRect(72, y, 1096, 74);
          ctx.strokeStyle = "#D97706";
          ctx.lineWidth = 2;
          ctx.strokeRect(72, y, 1096, 74);
          ctx.textAlign = "left";
          ctx.fillStyle = "#0F2942";
          ctx.font = "bold 20px Arial, sans-serif";
          ctx.fillText(`GRAND TOTAL PAYROLL (${salariedStaff.length} MEMBERS)`, 92, y + 32);
          ctx.fillStyle = "#92400E";
          ctx.font = "600 14px Arial, sans-serif";
          ctx.fillText(
            `Total Base: ${fmt(totalBaseSum)}  •  Total Deductions: -${fmt(totalDedSum)}`,
            92,
            y + 56
          );
          ctx.textAlign = "right";
          ctx.fillStyle = "#0F2942";
          ctx.font = "bold 26px Arial, sans-serif";
          ctx.fillText(fmt(totalNetPayroll), 1146, y + 46);

          // Signature Line at bottom of Final A4 Page
          const sigY = Math.max(y + 165, 1615);
          ctx.strokeStyle = "#0F2942";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(92, sigY);
          ctx.lineTo(360, sigY);
          ctx.moveTo(880, sigY);
          ctx.lineTo(1148, sigY);
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.fillStyle = "#0F2942";
          ctx.font = "bold 17px Arial, sans-serif";
          ctx.fillText("Accounts Section (Mr. Aaqib Abbas Bhatti)", 92, sigY + 26);

          ctx.textAlign = "right";
          ctx.fillText("Principal (EMPHSS Bawli)", 1148, sigY + 26);
        } else {
          const pageNet = pageRows.reduce((acc, r) => acc + r.breakdown.netPayable, 0);
          ctx.fillStyle = "#F1F5F9";
          ctx.fillRect(72, 1592, 1096, 56);
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(72, 1592, 1096, 56);
          ctx.textAlign = "left";
          ctx.fillStyle = "#0F2942";
          ctx.font = "bold 17px Arial, sans-serif";
          ctx.fillText(
            `Page ${pageIdx + 1} Subtotal (${pageRows.length} Members): ${fmt(pageNet)}`,
            92,
            1626
          );
          ctx.textAlign = "right";
          ctx.fillStyle = "#B45309";
          ctx.font = "bold 17px Arial, sans-serif";
          ctx.fillText(`Continued on Page ${pageIdx + 2} of ${totalPages} →`, 1148, 1626);
        }

        const url = canvas.toDataURL("image/png", 1.0);
        const a = document.createElement("a");
        a.href = url;
        a.download =
          totalPages > 1
            ? `EMPHSS-Salary-Sheet-${billingMonth}-Page-${pageIdx + 1}-of-${totalPages}.png`
            : `EMPHSS-Monthly-Salary-Sheet-${billingMonth}.png`;
        a.click();

        if (!isLastPage) {
          await new Promise((rDelay) => setTimeout(rDelay, 380));
        }
      }
    } finally {
      setDownloadingSheet(false);
    }
  }

  function handlePrintConsolidatedSheet() {
    if (salariedStaff.length === 0) return;
    const ROWS_PER_PAGE = 18;
    const totalPages = Math.max(1, Math.ceil(salariedStaff.length / ROWS_PER_PAGE));
    const totalBaseSum = salariedStaff.reduce((acc, r) => acc + r.breakdown.baseSalary, 0);
    const totalDedSum = salariedStaff.reduce((acc, r) => acc + r.breakdown.totalDeduction, 0);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;

    const pagesHtml = Array.from({ length: totalPages }, (_, pageIdx) => {
      const startIdx = pageIdx * ROWS_PER_PAGE;
      const pageRows = salariedStaff.slice(startIdx, startIdx + ROWS_PER_PAGE);
      const isLastPage = pageIdx === totalPages - 1;
      const pageNet = pageRows.reduce((acc, r) => acc + r.breakdown.netPayable, 0);

      const escHtml = (raw: string) =>
        (raw || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");

      const rowsHtml = pageRows
        .map((row, idx) => {
          const serialNo = startIdx + idx + 1;
          const bonusTxt =
            row.breakdown.bonusAmount > 0 ? ` • +${fmt(row.breakdown.bonusAmount)} Bonus` : "";
          return `
            <tr>
              <td>
                <div style="font-weight:700;color:#0F2942;font-size:12px;">${serialNo}. ${escHtml(row.teacher.fullName.toUpperCase())}</div>
                <div style="font-size:9.5px;color:#64748B;margin-top:1px;">${escHtml(row.teacher.roleSummary || "Staff")}${escHtml(bonusTxt)}</div>
              </td>
              <td style="text-align:right;font-weight:600;color:#334155;">${fmt(row.breakdown.baseSalary)}</td>
              <td style="text-align:right;font-weight:600;color:${row.breakdown.totalDeduction > 0 ? "#BE123C" : "#64748B"};">- ${fmt(row.breakdown.totalDeduction)}</td>
              <td style="text-align:right;font-weight:800;color:#047857;">${fmt(row.breakdown.netPayable)}</td>
              <td style="text-align:center;font-weight:800;font-size:10.5px;color:${row.invoice?.status === "PAID" ? "#047857" : "#B45309"};">${row.invoice?.status === "PAID" ? "PAID" : "PENDING"}</td>
            </tr>
          `;
        })
        .join("");

      const footerHtml = isLastPage
        ? `
          <div class="grand-total">
            <div>
              <div style="font-weight:800;font-size:13.5px;color:#0F2942;">GRAND TOTAL PAYROLL (${salariedStaff.length} MEMBERS)</div>
              <div style="font-size:10.5px;font-weight:600;color:#92400E;margin-top:2px;">Total Base: ${fmt(totalBaseSum)} &nbsp;•&nbsp; Total Deductions: -${fmt(totalDedSum)}</div>
            </div>
            <div style="font-weight:900;font-size:19px;color:#0F2942;">${fmt(totalNetPayroll)}</div>
          </div>
          <div class="sigs">
            <span>Accounts Section (Mr. Aaqib Abbas Bhatti)</span>
            <span>Principal (EMPHSS Bawli)</span>
          </div>
        `
        : `
          <div class="subtotal-bar">
            <span>Page ${pageIdx + 1} Subtotal (${pageRows.length} Members): ${fmt(pageNet)}</span>
            <span style="color:#B45309;">Continued on Page ${pageIdx + 2} of ${totalPages} →</span>
          </div>
        `;

      return `
        <div class="sheet-page${isLastPage ? "" : " page-break"}">
          <div class="sheet-frame">
            <div class="hdr">
              <img src="${logoUrl}" alt="EMPHSS Crest" class="crest" />
              <div class="hdr-text">
                <h1>ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL</h1>
                <p class="sub">CONSOLIDATED SCHOOL PAYROLL (STAFF, DRIVERS &amp; PEONS) — ${formatMonthTitle(billingMonth).toUpperCase()}</p>
                <p class="meta">Fee &amp; Accounts Section (Mr. Aaqib Abbas Bhatti) &nbsp;•&nbsp; ${salariedStaff.length} Members &nbsp;•&nbsp; Page ${pageIdx + 1} of ${totalPages}</p>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th># &nbsp;Name (Staff / Driver / Peon)</th>
                  <th style="text-align:right;width:110px;">Base Salary</th>
                  <th style="text-align:right;width:110px;">Deductions</th>
                  <th style="text-align:right;width:115px;">Net Payable</th>
                  <th style="text-align:center;width:85px;">Status</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
            ${footerHtml}
          </div>
        </div>
      `;
    }).join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EMPHSS Salary Sheet — ${formatMonthTitle(billingMonth)}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, sans-serif; color: #0F2942; margin: 0; padding: 0; background: #fff; }
    .sheet-page { width: 100%; }
    .page-break { page-break-after: always; }
    .sheet-frame { border: 3.5px solid #0F2942; padding: 14px; background: #fff; }
    .hdr { background: #0F2942; color: #fff; padding: 14px 18px; display: flex; align-items: center; gap: 14px; margin-bottom: 12px; }
    .crest { width: 64px; height: 64px; object-fit: contain; flex-shrink: 0; }
    .hdr-text { flex: 1; text-align: center; }
    .hdr-text h1 { margin: 0; font-size: 15.5px; color: #FCD34D; font-family: Georgia, serif; letter-spacing: 0.3px; }
    .hdr-text .sub { margin: 4px 0 0; font-size: 11px; font-weight: 700; color: #FFFFFF; }
    .hdr-text .meta { margin: 3px 0 0; font-size: 10px; color: #CBD5E1; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th { background: #0F2942; color: #FCD34D; padding: 8px 10px; border: 1px solid #0F2942; text-align: left; font-size: 11px; font-weight: 700; }
    td { padding: 6.5px 10px; border: 1px solid #94A3B8; }
    tbody tr:nth-child(even) { background: #F8FAFC; }
    .grand-total { margin-top: 12px; background: #FEF3C7; border: 1.5px solid #D97706; padding: 11px 14px; display: flex; justify-content: space-between; align-items: center; }
    .subtotal-bar { margin-top: 14px; background: #F1F5F9; border: 1.5px solid #CBD5E1; padding: 9px 14px; display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 700; color: #0F2942; }
    .sigs { margin-top: 44px; display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; padding: 0 6px; }
    .sigs span { border-top: 1.5px solid #0F2942; padding-top: 5px; min-width: 210px; text-align: center; }
  </style>
</head>
<body>
  ${pagesHtml}
  <script>
    (function() {
      var imgs = document.querySelectorAll('img');
      var remaining = imgs.length;
      function trigger() { setTimeout(function() { window.focus(); window.print(); }, 200); }
      if (remaining === 0) { window.onload = trigger; return; }
      imgs.forEach(function(img) {
        if (img.complete) { remaining--; if (remaining <= 0) trigger(); }
        else {
          img.onload = img.onerror = function() { remaining--; if (remaining <= 0) trigger(); };
        }
      });
    })();
  </script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      window.print();
    }
  }

  // Monthly Punctuality & Leave rows (computed client-side — 0 bytes saved to Neon DB or R2)
  const punctualityRows = staff.map((r) => {
    const lateCount = r.adjustments.filter((a) => a.kind === "LATE_ENTRY").length;
    const earlyCount = r.adjustments.filter((a) => a.kind === "HALF_DAY").length;
    const fullCount = r.breakdown.totalFullDays;
    const missedMins = r.adjustments
      .filter((a) => a.kind === "LATE_ENTRY" || a.kind === "HALF_DAY")
      .reduce((sum, a) => sum + (a.missedMinutes || 0), 0);
    return {
      id: r.teacher.id,
      fullName: r.teacher.fullName,
      roleSummary: r.teacher.roleSummary || "Faculty",
      lateCount,
      earlyCount,
      fullCount,
      missedMins,
    };
  });

  const puncTotals = punctualityRows.reduce(
    (acc, r) => ({
      late: acc.late + r.lateCount,
      early: acc.early + r.earlyCount,
      leaves: acc.leaves + r.fullCount,
      mins: acc.mins + r.missedMins,
    }),
    { late: 0, early: 0, leaves: 0, mins: 0 }
  );

  async function handleDownloadPunctualitySheet() {
    if (punctualityRows.length === 0) return;
    setDownloadingPunctuality(true);
    try {
      const ROWS_PER_PAGE = 22;
      const pageWidth = 1240;
      const pageHeight = 1754;
      const rowHeight = 52;
      const totalPages = Math.max(1, Math.ceil(punctualityRows.length / ROWS_PER_PAGE));

      let loadedLogo: HTMLImageElement | null = null;
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((res, rej) => {
          logo.onload = () => res();
          logo.onerror = () => rej();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        loadedLogo = logo;
      } catch {
        // ignore logo load failure
      }

      for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
        const startIdx = pageIdx * ROWS_PER_PAGE;
        const pageRows = punctualityRows.slice(startIdx, startIdx + ROWS_PER_PAGE);
        const isLastPage = pageIdx === totalPages - 1;

        const HD_SCALE = 2;
        const canvas = document.createElement("canvas");
        canvas.width = pageWidth * HD_SCALE;
        canvas.height = pageHeight * HD_SCALE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.scale(HD_SCALE, HD_SCALE);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        // Crisp pure white background with formal black double border (print-friendly!)
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, pageWidth, pageHeight);
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 4;
        ctx.strokeRect(42, 42, pageWidth - 84, pageHeight - 84);

        // Full-color EMPHSS Crest on left (x=72..186) + centered B&W formal header in safe right box (x=224..1156, center=690)
        if (loadedLogo) {
          ctx.drawImage(loadedLogo, 72, 68, 114, 114);
        }
        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.font = 'bold 25px Georgia, "Times New Roman", serif';
        ctx.fillText(
          "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI",
          690,
          118,
          910
        );
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText(
          `STAFF PUNCTUALITY & LEAVE REGISTER — ${formatMonthTitle(billingMonth).toUpperCase()}`,
          690,
          162,
          880
        );

        // Double horizontal divider
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(68, 206);
        ctx.lineTo(1172, 206);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(68, 212);
        ctx.lineTo(1172, 212);
        ctx.stroke();

        // Meta bar
        ctx.font = "bold 15px Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          `School Timings: ${formatTime12h(schoolStart)} – ${formatTime12h(schoolEnd)}   •   Total Staff: ${punctualityRows.length}`,
          72,
          242
        );
        ctx.textAlign = "right";
        ctx.fillText(`Page ${pageIdx + 1} of ${totalPages}`, 1168, 242);

        // Table Header
        let y = 264;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(68, y, 1104, 48);
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2;
        ctx.strokeRect(68, y, 1104, 48);

        ctx.fillStyle = "#000000";
        ctx.font = "bold 16px Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("#   Staff Member", 84, y + 30);
        ctx.textAlign = "center";
        ctx.fillText("Late", 690, y + 30);
        ctx.fillText("Early Leave", 825, y + 30);
        ctx.fillText("Full Leaves", 965, y + 30);
        ctx.textAlign = "right";
        ctx.fillText("Missed Mins", 1152, y + 30);
        y += 48;

        // Rows
        pageRows.forEach((row, idx) => {
          const serial = startIdx + idx + 1;
          ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
          ctx.fillRect(68, y, 1104, rowHeight);
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 1;
          ctx.strokeRect(68, y, 1104, rowHeight);

          ctx.fillStyle = "#000000";
          ctx.textAlign = "left";
          ctx.font = "bold 16px Arial, sans-serif";
          ctx.fillText(`${serial}. ${row.fullName.toUpperCase()}`, 84, y + 24, 520);
          ctx.font = "500 13px Arial, sans-serif";
          ctx.fillStyle = "#334155";
          ctx.fillText(row.roleSummary, 108, y + 43, 500);

          ctx.fillStyle = "#000000";
          ctx.textAlign = "center";
          ctx.font = "bold 16px Arial, sans-serif";
          ctx.fillText(String(row.lateCount), 690, y + 32);
          ctx.fillText(String(row.earlyCount), 825, y + 32);
          ctx.fillText(String(row.fullCount), 965, y + 32);
          ctx.textAlign = "right";
          ctx.fillText(row.missedMins > 0 ? `${row.missedMins}m` : "0m", 1152, y + 32);
          y += rowHeight;
        });

        if (isLastPage) {
          // Totals Row
          ctx.fillStyle = "#F1F5F9";
          ctx.fillRect(68, y, 1104, 52);
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 2;
          ctx.strokeRect(68, y, 1104, 52);

          ctx.fillStyle = "#000000";
          ctx.textAlign = "left";
          ctx.font = "bold 17px Arial, sans-serif";
          ctx.fillText(`MONTHLY TOTAL (${punctualityRows.length} STAFF)`, 84, y + 32);
          ctx.textAlign = "center";
          ctx.fillText(String(puncTotals.late), 690, y + 32);
          ctx.fillText(String(puncTotals.early), 825, y + 32);
          ctx.fillText(String(puncTotals.leaves), 965, y + 32);
          ctx.textAlign = "right";
          ctx.fillText(`${puncTotals.mins}m`, 1152, y + 32);

          // Signature Lines
          ctx.font = "bold 16px Arial, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText("___________________________", 84, 1625);
          ctx.fillText("Prepared / Verified By", 120, 1654);
          ctx.textAlign = "right";
          ctx.fillText("___________________________", 1156, 1625);
          ctx.fillText("Principal (EMPHSS Bawli)", 1126, 1654);
        } else {
          ctx.fillStyle = "#000000";
          ctx.textAlign = "right";
          ctx.font = "bold 15px Arial, sans-serif";
          ctx.fillText(`Continued on Page ${pageIdx + 2} of ${totalPages} →`, 1168, 1648);
        }

        const url = canvas.toDataURL("image/png", 1.0);
        const a = document.createElement("a");
        a.href = url;
        a.download =
          totalPages > 1
            ? `EMPHSS-Punctuality-Sheet-${billingMonth}-Page-${pageIdx + 1}-of-${totalPages}.png`
            : `EMPHSS-Punctuality-Sheet-${billingMonth}.png`;
        a.click();

        if (!isLastPage) {
          await new Promise((rDelay) => setTimeout(rDelay, 380));
        }
      }
    } finally {
      setDownloadingPunctuality(false);
    }
  }

  function handlePrintPunctualitySheet() {
    if (punctualityRows.length === 0) return;
    const esc = (v: string | number) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;
    const rowsHtml = punctualityRows
      .map(
        (row, idx) => `
          <tr>
            <td style="text-align:center;font-weight:700;">${idx + 1}</td>
            <td>
              <div style="font-weight:700;font-size:11.5px;">${esc(row.fullName.toUpperCase())}</div>
              <div style="font-size:9.5px;color:#333;">${esc(row.roleSummary)}</div>
            </td>
            <td style="text-align:center;font-weight:700;">${row.lateCount}</td>
            <td style="text-align:center;font-weight:700;">${row.earlyCount}</td>
            <td style="text-align:center;font-weight:700;">${row.fullCount}</td>
            <td style="text-align:right;font-weight:700;">${row.missedMins > 0 ? `${row.missedMins}m` : "0m"}</td>
          </tr>
        `
      )
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EMPHSS Punctuality Sheet — ${formatMonthTitle(billingMonth)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; margin: 0; padding: 0; font-size: 11px; }
    .hdr { display: grid; grid-template-columns: 64px 1fr 64px; align-items: center; gap: 10px; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 8px; }
    .crest { width: 62px; height: 62px; object-fit: contain; }
    .hdr-center { text-align: center; }
    .hdr-center h1 { margin: 0; font: bold 16px/1.2 Georgia, "Times New Roman", serif; letter-spacing: 0.4px; text-transform: uppercase; color: #000; }
    .hdr-center .loc { margin: 2px 0 0; font-size: 9.5px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; }
    .hdr-center .doc-title { display: inline-block; margin-top: 5px; border: 1.5px solid #000; padding: 2px 12px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; }
    .meta { display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; margin-bottom: 8px; padding: 4px 6px; border: 1px solid #000; }
    table { width: 100%; border-collapse: collapse; border: 1.5px solid #000; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th, td { border: 1px solid #000; padding: 5.5px 7px; color: #000; }
    th { font-size: 10px; font-weight: 800; text-transform: uppercase; background: #f3f4f6; }
    tfoot td { font-weight: 800; background: #f3f4f6; border-top: 2px solid #000; }
    .sigs { margin-top: 38px; display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 700; page-break-inside: avoid; }
    .sigs span { border-top: 1.5px solid #000; padding-top: 4px; min-width: 190px; text-align: center; }
  </style>
</head>
<body>
  <div class="hdr">
    <img src="${logoUrl}" alt="EMPHSS Crest" class="crest" />
    <div class="hdr-center">
      <h1>English Medium Public Higher Secondary School, Bawli</h1>
      <div class="doc-title">Staff Punctuality &amp; Leave Register</div>
    </div>
    <div></div>
  </div>
  <div class="meta">
    <span>MONTH: ${formatMonthTitle(billingMonth).toUpperCase()}</span>
    <span>TIMINGS: ${formatTime12h(schoolStart)} – ${formatTime12h(schoolEnd)}</span>
    <span>TOTAL STAFF: ${punctualityRows.length}</span>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">#</th>
        <th style="text-align:left;">Staff Member</th>
        <th style="width:66px;text-align:center;">Late</th>
        <th style="width:74px;text-align:center;">Early</th>
        <th style="width:74px;text-align:center;">Leaves</th>
        <th style="width:86px;text-align:right;">Missed Mins</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="2">MONTHLY TOTAL (${punctualityRows.length} STAFF)</td>
        <td style="text-align:center;">${puncTotals.late}</td>
        <td style="text-align:center;">${puncTotals.early}</td>
        <td style="text-align:center;">${puncTotals.leaves}</td>
        <td style="text-align:right;">${puncTotals.mins}m</td>
      </tr>
    </tfoot>
  </table>
  <div class="sigs">
    <span>Prepared / Checked By</span>
    <span>Principal (EMPHSS Bawli)</span>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.focus(); window.print(); }, 180);
    };
  </script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      window.print();
    }
  }

  function openEntries(panel: "new" | "history" | null) {
    setEntryPanel(panel);
    if (panel === "new") {
      if (adjKind === "ADVANCE" || adjKind === "BONUS") setAdjKind("HALF_DAY");
      if (!adjDate.startsWith(billingMonth)) {
        const day = Math.min(Number(adjDate.slice(-2)), getDaysInMonth(billingMonth));
        setAdjDate(`${billingMonth}-${String(day).padStart(2, "0")}`);
      }
    }
    if (panel === "history") {
      setEntryFilter("ALL");
      setExpandedEntryTeacherId(null);
    }
  }

  const entryCount = staff.reduce((sum, r) => sum + r.adjustments.length, 0);

  const punctualityTableCard = (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="font-heading text-xs sm:text-sm font-extrabold text-[#0F2942]">
            Monthly Punctuality &amp; Leave Sheet — {formatMonthTitle(billingMonth)}
          </h4>
          <p className="text-[11px] text-slate-500">
            Full-day totals count each date once, including approved leave.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            type="button"
            disabled={downloadingPunctuality || punctualityRows.length === 0}
            onClick={handleDownloadPunctualitySheet}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-[11px] sm:text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingPunctuality ? "Exporting..." : "Download"}</span>
          </button>
          <button
            type="button"
            disabled={punctualityRows.length === 0}
            onClick={handlePrintPunctualitySheet}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-2 text-[11px] sm:text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#173D61] disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Compact Monthly Totals Strip */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-1.5 text-center">
          <p className="text-[10px] font-bold text-amber-800 uppercase">Late</p>
          <p className="text-sm font-extrabold text-amber-900">{puncTotals.late}</p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50/70 px-2 py-1.5 text-center">
          <p className="text-[10px] font-bold text-orange-800 uppercase">Early</p>
          <p className="text-sm font-extrabold text-orange-900">{puncTotals.early}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-2 py-1.5 text-center">
          <p className="text-[10px] font-bold text-rose-800 uppercase">Leaves</p>
          <p className="text-sm font-extrabold text-rose-900">{puncTotals.leaves}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center">
          <p className="text-[10px] font-bold text-slate-600 uppercase">Mins</p>
          <p className="text-sm font-extrabold text-[#0F2942]">{puncTotals.mins}m</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200">
        <table className="w-full table-fixed text-[11px] sm:text-xs">
          <thead className="bg-[#0F2942] text-white">
            <tr>
              <th className="w-[42%] px-2 sm:px-3 py-2 text-left">Staff</th>
              <th className="w-[13%] px-1 sm:px-2 py-2 text-center">Late</th>
              <th className="w-[14%] px-1 sm:px-2 py-2 text-center">Early</th>
              <th className="w-[14%] px-1 sm:px-2 py-2 text-center">Leave</th>
              <th className="w-[17%] px-1.5 sm:px-2.5 py-2 text-right">Mins</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {punctualityRows.map((r) => (
              <tr key={`punc-${r.id}`} className="bg-white">
                <td className="px-2 sm:px-3 py-2 font-bold text-[#0F2942] truncate">
                  {r.fullName}
                </td>
                <td className="px-1 sm:px-2 py-2 text-center font-extrabold text-amber-700">
                  {r.lateCount}
                </td>
                <td className="px-1 sm:px-2 py-2 text-center font-extrabold text-orange-700">
                  {r.earlyCount}
                </td>
                <td className="px-1 sm:px-2 py-2 text-center font-extrabold text-rose-700">
                  {r.fullCount}
                </td>
                <td className="px-1.5 sm:px-2.5 py-2 text-right font-bold text-slate-600">
                  {r.missedMins > 0 ? `${r.missedMins}m` : "0m"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="min-w-0 space-y-4 pb-4">
      {/* Top Bar */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Staff, Drivers &amp; Peons Salary
              </h2>
              <p className="text-[11px] text-slate-500">
                All School Payroll • 1 Free Leave/Month • {formatTime12h(schoolStart)} – {formatTime12h(schoolEnd)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:items-center">
            <div className="min-w-0 sm:w-44">
              <CustomSelect
                ariaLabel="Select Month"
                disabled={!!busyId}
                value={billingMonth}
                onChange={changeMonth}
                options={monthOptions}
              />
            </div>
            <div className="flex items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs font-extrabold text-emerald-800 whitespace-nowrap">
              {loading ? "…" : fmt(totalNetPayroll)}
            </div>
          </div>
        </div>

        {!loading && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Staff entry actions">
            {caps.canSetSalary && (
              <button
                type="button"
                onClick={() => openEntries(entryPanel === "new" ? null : "new")}
                aria-expanded={entryPanel === "new"}
                className="inline-flex min-h-10 flex-auto items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] sm:flex-none sm:px-4"
              >
                <Plus size={15} />
                Record Entry
              </button>
            )}
            <button
              type="button"
              aria-expanded={entryPanel === "history"}
              onClick={() => openEntries(entryPanel === "history" ? null : "history")}
              className="inline-flex min-h-10 flex-auto items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-xs font-bold text-[#0F2942] hover:bg-slate-50 aria-expanded:bg-slate-100 sm:flex-none"
            >
              <Users size={15} />
              Recorded Entries
              <span className="rounded-md bg-slate-100 px-2 py-0.5">{entryCount}</span>
            </button>
          </div>
        )}

        {/* Clean Role-Scoped Mobile-Friendly Tabs */}
        <div
          className={`${loading ? "hidden" : "grid"} gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1 ${
            caps.canSetSalary ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"
          }`}
        >
          {caps.canSetSalary && (
            <button
              type="button"
              onClick={() => {
                setEntryPanel(null);
                setSubTab("setup");
              }}
              className={`rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition text-center ${
                subTab === "setup"
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              Set Salaries
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEntryPanel(null);
              setSubTab("halfday");
            }}
            className={`rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition text-center ${
              subTab === "halfday"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            {caps.canSetSalary ? "Punctuality" : "Punctuality Sheet"}
          </button>
          {caps.canPayPayroll && (
            <button
              type="button"
              onClick={() => {
                setEntryPanel(null);
                setSubTab("cash");
                if (adjKind !== "BONUS") setAdjKind("ADVANCE");
              }}
              className={`rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition text-center ${
                subTab === "cash"
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              Cash &amp; Bonus
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEntryPanel(null);
              setSubTab("invoices");
            }}
            className={`rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition text-center ${
              subTab === "invoices"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            Pay Sheet
          </button>
        </div>

        {feedback && (
          <>
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              {feedback.text}
            </div>
            <div
              role="status"
              className={`fixed bottom-20 left-1/2 z-50 flex w-[92vw] max-w-md -translate-x-1/2 items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-xl sm:bottom-6 ${
                feedback.type === "ok"
                  ? "border-emerald-400 bg-emerald-950 text-emerald-100"
                  : "border-rose-400 bg-rose-950 text-rose-100"
              }`}
            >
              <span className="leading-snug">{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Close notification"
                className="shrink-0 rounded-lg bg-white/10 p-1 hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
        </div>
      ) : subTab === "setup" ? (
        <div className="space-y-4">
          {/* School Timing Switcher + Custom Editable Timing */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-amber-600" />
                <span className="text-xs font-extrabold text-[#0F2942]">
                  School Timing for Half-Day Calculation
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSchoolStart("08:30");
                    setSchoolEnd("14:00");
                    void postAction(
                      { action: "set_timing", schoolStart: "08:30", schoolEnd: "14:00" },
                      "timing"
                    );
                  }}
                  className={`rounded-xl px-2.5 py-2 text-[11px] font-extrabold border whitespace-nowrap text-center ${
                    schoolStart === "08:30" && schoolEnd === "14:00"
                      ? "bg-[#0F2942] text-amber-300 border-[#0F2942]"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  Winter (8:30–2:00)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSchoolStart("08:00");
                    setSchoolEnd("14:00");
                    void postAction(
                      { action: "set_timing", schoolStart: "08:00", schoolEnd: "14:00" },
                      "timing"
                    );
                  }}
                  className={`rounded-xl px-2.5 py-2 text-[11px] font-extrabold border whitespace-nowrap text-center ${
                    schoolStart === "08:00" && schoolEnd === "14:00"
                      ? "bg-[#0F2942] text-amber-300 border-[#0F2942]"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  Summer (8:00–2:00)
                </button>
              </div>
            </div>

            {/* Custom Editable Start / End Timing (12-Hour AM/PM CustomSelect) */}
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 border-t border-slate-100 pt-2.5">
              <div className="min-w-0">
                <label className="mb-1 block text-[10px] font-bold text-slate-500 uppercase">
                  Start Time
                </label>
                <CustomSelect
                  size="sm"
                  ariaLabel="Select School Start Time"
                  value={schoolStart}
                  onChange={(v) => setSchoolStart(v)}
                  options={[
                    { value: "07:30", label: "7:30 AM" },
                    { value: "08:00", label: "8:00 AM" },
                    { value: "08:15", label: "8:15 AM" },
                    { value: "08:20", label: "8:20 AM" },
                    { value: "08:30", label: "8:30 AM" },
                    { value: "08:45", label: "8:45 AM" },
                    { value: "09:00", label: "9:00 AM" },
                    { value: "09:30", label: "9:30 AM" },
                    { value: "10:00", label: "10:00 AM" },
                  ]}
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-[10px] font-bold text-slate-500 uppercase">
                  End Time
                </label>
                <CustomSelect
                  size="sm"
                  ariaLabel="Select School End Time"
                  value={schoolEnd}
                  onChange={(v) => setSchoolEnd(v)}
                  options={[
                    { value: "12:00", label: "12:00 PM" },
                    { value: "12:30", label: "12:30 PM" },
                    { value: "13:00", label: "1:00 PM" },
                    { value: "13:30", label: "1:30 PM" },
                    { value: "14:00", label: "2:00 PM" },
                    { value: "14:30", label: "2:30 PM" },
                    { value: "15:00", label: "3:00 PM" },
                    { value: "15:30", label: "3:30 PM" },
                    { value: "16:00", label: "4:00 PM" },
                  ]}
                />
              </div>
              <button
                type="button"
                disabled={busyId === "timing"}
                onClick={async () => {
                  const ok = await postAction(
                    { action: "set_timing", schoolStart, schoolEnd },
                    "timing"
                  );
                  if (ok) {
                    setFeedback({
                      type: "ok",
                      text: `Saved school timing (${formatTime12h(schoolStart)} – ${formatTime12h(schoolEnd)}) for all calculations.`,
                    });
                  }
                }}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Set</span>
              </button>
            </div>
          </div>

          {/* Pending vs Configured Staff Split */}
          {(() => {
            const pendingStaff = staff.filter(
              (r) => r.teacher.monthlySalary <= 0 && !r.teacher.salaryExcluded
            );
            const configuredStaff = staff.filter((r) => r.teacher.monthlySalary > 0);
            const skippedStaff = staff.filter(
              (r) => r.teacher.monthlySalary <= 0 && r.teacher.salaryExcluded
            );
            const visibleStaff = setupFilter === "pending" ? pendingStaff : configuredStaff;
            return (
              <>
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setSetupFilter("pending")}
                    className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      setupFilter === "pending"
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Pending Setup ({pendingStaff.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupFilter("configured")}
                    className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      setupFilter === "configured"
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Salary Set ({configuredStaff.length})
                  </button>
                </div>

                {visibleStaff.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs font-semibold text-slate-500">
                    {setupFilter === "pending"
                      ? "All staff members have their monthly salary configured."
                      : "No staff salaries configured yet. Switch to Pending Setup to add salaries."}
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {visibleStaff.map((row) => (
              <div
                key={row.teacher.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#0F2942] truncate">
                      {row.teacher.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {row.teacher.teacherCode} • {row.teacher.roleSummary}
                    </p>
                  </div>
                  <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 shrink-0">
                    Net: {fmt(row.breakdown.netPayable)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={salaryInputs[row.teacher.id] ?? "0"}
                    onChange={(e) =>
                      setSalaryInputs((prev) => ({
                        ...prev,
                        [row.teacher.id]: e.target.value,
                      }))
                    }
                    placeholder="Monthly Salary ₹"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-extrabold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyId === `sal-${row.teacher.id}`}
                    onClick={async () => {
                      const ok = await postAction(
                        {
                          action: "set_salary",
                          teacherId: row.teacher.id,
                          staffCategory: row.teacher.staffCategory || "Teaching",
                          monthlySalary: Number(salaryInputs[row.teacher.id] || 0),
                        },
                        `sal-${row.teacher.id}`
                      );
                      if (ok) {
                        setFeedback({
                          type: "ok",
                          text: `Updated monthly salary for ${row.teacher.fullName}.`,
                        });
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
                  >
                    {busyId === `sal-${row.teacher.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save</span>
                  </button>
                  {row.teacher.monthlySalary <= 0 &&
                    (!row.teacher.staffCategory ||
                      row.teacher.staffCategory === "Teaching") && (
                      <button
                        type="button"
                        disabled={busyId === `skip-${row.teacher.id}`}
                        onClick={async () => {
                          const ok = await postAction(
                            {
                              action: "toggle_salary_excluded",
                              teacherId: row.teacher.id,
                              excluded: true,
                            },
                            `skip-${row.teacher.id}`
                          );
                          if (ok) {
                            setFeedback({
                              type: "ok",
                              text: `Removed ${row.teacher.fullName} from Pending Salary Setup.`,
                            });
                          }
                        }}
                        title="Remove from Pending Setup"
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                  <div className="rounded-xl bg-slate-50 px-2.5 py-1.5">
                    <span className="text-slate-500">Per Day:</span>{" "}
                    <strong className="text-[#0F2942]">₹{row.breakdown.perDayRate}</strong>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-2.5 py-1.5 text-right">
                    <span className="text-slate-500">Cut:</span>{" "}
                    <strong className="text-rose-600">-{fmt(row.breakdown.totalDeduction)}</strong>
                  </div>
                </div>
              </div>
            ))}
                  </div>
                )}

                {skippedStaff.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-600 uppercase">
                      Skipped from Salary Setup ({skippedStaff.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {skippedStaff.map((r) => (
                        <div
                          key={`skip-${r.teacher.id}`}
                          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                        >
                          <span className="font-bold text-[#0F2942]">
                            {r.teacher.fullName}
                          </span>
                          <button
                            type="button"
                            disabled={busyId === `restore-${r.teacher.id}`}
                            onClick={async () => {
                              const ok = await postAction(
                                {
                                  action: "toggle_salary_excluded",
                                  teacherId: r.teacher.id,
                                  excluded: false,
                                },
                                `restore-${r.teacher.id}`
                              );
                              if (ok) {
                                setSetupFilter("pending");
                                setFeedback({
                                  type: "ok",
                                  text: `Restored ${r.teacher.fullName} to Pending Setup.`,
                                });
                              }
                            }}
                            className="rounded-lg bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
          {/* Add New Driver / Peon / Other Quick Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
            <p className="text-xs font-extrabold text-[#0F2942]">
              Add New Driver, Peon, or Other Staff (No Login ID Needed)
            </p>
            <div className="grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={newSupportName}
                onChange={(e) => setNewSupportName(e.target.value)}
                placeholder="Full Name (e.g. Mohd Arif)"
                className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942]"
              />
              <div className="min-w-0">
                <CustomSelect
                  size="sm"
                  ariaLabel="Staff Category"
                  value={newSupportType}
                  onChange={(v) =>
                    setNewSupportType(v as "Driver" | "Peon" | "Other")
                  }
                  options={[
                    { value: "Driver", label: "Driver" },
                    { value: "Peon", label: "Peon" },
                    { value: "Other", label: "Other" },
                  ]}
                />
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={newSupportSalary}
                  onChange={(e) => setNewSupportSalary(e.target.value)}
                  placeholder="Salary ₹"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-[#0F2942]"
                />
                <button
                  type="button"
                  disabled={busyId === "add-sup" || !newSupportName.trim()}
                  onClick={async () => {
                    const ok = await postAction(
                      {
                        action: "add_support_staff",
                        fullName: newSupportName,
                        staffType: newSupportType,
                        monthlySalary: Number(newSupportSalary || 0),
                      },
                      "add-sup"
                    );
                    if (ok) {
                      setNewSupportName("");
                      setNewSupportSalary("");
                      setFeedback({ type: "ok", text: "Added support staff member!" });
                    }
                  }}
                  className="shrink-0 rounded-xl bg-[#0F2942] px-3 py-2 text-xs font-extrabold text-amber-300 disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : subTab === "halfday" ? (
        /* Punctuality Tab: STRICTLY Monthly Punctuality & Leave Sheet ONLY! */
        <div className="space-y-4">
          {punctualityTableCard}
        </div>
      ) : subTab === "cash" && caps.canPayPayroll ? (
        /* TAB: DEDICATED BY-HAND CASH / ADVANCE DESK (Mr. Aaqib Sir) */
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!adjTeacherId) return;
              const isBonus = adjKind === "BONUS";
              const res = await submitEntry(
                {
                  action: "add_adjustment",
                  teacherId: adjTeacherId,
                  entryDate: adjDate,
                  kind: isBonus ? "BONUS" : "ADVANCE",
                  amount: Number(adjAmount || 0),
                  paymentMode: adjPayMode,
                  note: adjNote,
                },
                "add-cash"
              );
              if (res) {
                setAdjNote("");
                setFeedback({
                  type: "ok",
                  text: isBonus
                    ? "Bonus / Extra Duty (+₹) added to staff salary!"
                    : "By-Hand Cash recorded, synced to Daily Budget & updated on staff salary!",
                });
              }
            }}
            className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3"
          >
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Cash Advance &amp; Bonus
            </h3>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setAdjKind("ADVANCE")}
                className={`rounded-xl border px-2.5 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition ${
                  adjKind !== "BONUS"
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                By-Hand Cash (-₹)
              </button>
              <button
                type="button"
                onClick={() => setAdjKind("BONUS")}
                className={`rounded-xl border px-2.5 py-2 text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition ${
                  adjKind === "BONUS"
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                + Bonus (+₹)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0 sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                  Staff Member
                </label>
                <CustomSelect
                  ariaLabel="Select Staff Member for Cash"
                  value={adjTeacherId}
                  onChange={(v) => setAdjTeacherId(v)}
                  options={staff.map((r) => ({
                    value: r.teacher.id,
                    label:
                      r.teacher.staffCategory && r.teacher.staffCategory !== "Teaching"
                        ? `${r.teacher.fullName} (${r.teacher.staffCategory})`
                        : r.teacher.fullName,
                  }))}
                />
              </div>

              <div className="min-w-0">
                <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                  Date (Day / Month)
                </label>
                <div className="grid grid-cols-[78px_1fr] gap-1.5 min-w-0">
                  <div className="min-w-0">
                    <CustomSelect
                      size="sm"
                      ariaLabel="Select Cash Day"
                      value={adjDate.slice(8, 10) || "01"}
                      onChange={(d) =>
                        setAdjDate(`${adjDate.slice(0, 7) || billingMonth}-${d}`)
                      }
                      options={Array.from(
                        { length: getDaysInMonth(adjDate.slice(0, 7) || billingMonth) },
                        (_, i) => {
                          const dd = String(i + 1).padStart(2, "0");
                          return { value: dd, label: `${dd}` };
                        }
                      )}
                    />
                  </div>
                  <div className="min-w-0">
                    <CustomSelect
                      size="sm"
                      ariaLabel="Select Cash Month"
                      value={adjDate.slice(0, 7) || billingMonth}
                      onChange={(ym) => {
                        const maxD = getDaysInMonth(ym);
                        const curD = Math.min(maxD, Number(adjDate.slice(8, 10) || 1));
                        setAdjDate(`${ym}-${String(curD).padStart(2, "0")}`);
                      }}
                      options={monthOptions}
                    />
                  </div>
                </div>
              </div>
            </div>

            {(() => {
              const selectedAdjRow =
                staff.find((r) => r.teacher.id === adjTeacherId) || null;
              if (!selectedAdjRow) return null;
              const cashTaken = selectedAdjRow.adjustments
                .filter((a) => a.kind === "ADVANCE")
                .reduce((sum, a) => sum + a.deductionAmount, 0);
              return (
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-center">
                  <div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Base Salary</p>
                    <p className="text-xs sm:text-sm font-extrabold text-[#0F2942]">
                      {fmt(selectedAdjRow.breakdown.baseSalary)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-amber-700 uppercase">Cash Taken</p>
                    <p className="text-xs sm:text-sm font-extrabold text-amber-800">
                      {fmt(cashTaken)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-emerald-700 uppercase">Remaining Net</p>
                    <p className="text-xs sm:text-sm font-extrabold text-emerald-800">
                      {fmt(selectedAdjRow.breakdown.netPayable)}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="flex gap-1.5 min-w-0">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  placeholder="Amount ₹"
                  className="h-10.5 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0F2942]"
                />
                <div className="w-28 shrink-0">
                  <CustomSelect
                    size="sm"
                    ariaLabel="Cash Payment Mode"
                    value={adjPayMode}
                    onChange={(v) => setAdjPayMode(v)}
                    options={[
                      { value: "Offline (Cash)", label: "Cash" },
                      { value: "Online (UPI / Bank)", label: "UPI" },
                    ]}
                  />
                </div>
              </div>
              <input
                type="text"
                value={adjNote}
                onChange={(e) => setAdjNote(e.target.value)}
                placeholder={
                  adjKind === "BONUS"
                    ? "Note (e.g. Extra duty / Festival bonus)"
                    : "Note (e.g. By-hand advance)"
                }
                className="min-w-0 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="submit"
                disabled={busyId === "add-cash"}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold disabled:opacity-60 ${
                  adjKind === "BONUS"
                    ? "bg-emerald-700 text-white hover:bg-emerald-800"
                    : "bg-[#0F2942] text-amber-300 hover:bg-[#163B5E]"
                }`}
              >
                <Plus className="h-4 w-4" />
                <span>
                  {adjKind === "BONUS" ? "Add Bonus (+₹)" : "Give By-Hand Cash"}
                </span>
              </button>
            </div>
          </form>

          {/* By-Hand Cash & Bonus Ledger for This Month */}
          <div className="space-y-2">
            <h4 className="px-1 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Cash &amp; Bonus History ({formatMonthTitle(billingMonth)})
            </h4>
            {staff.flatMap((r) =>
              r.adjustments
                .filter((a) => a.kind === "ADVANCE" || a.kind === "BONUS")
                .map((a) => (
                  <div
                    key={a.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-white px-4 py-2.5 text-xs ${
                      a.kind === "BONUS" ? "border-emerald-200" : "border-amber-200"
                    }`}
                  >
                    <div>
                      <span className="font-extrabold text-[#0F2942]">{r.teacher.fullName}</span>
                      <span className="mx-1.5 text-slate-300">•</span>
                      <span
                        className={`font-bold ${
                          a.kind === "BONUS" ? "text-emerald-700" : "text-amber-800"
                        }`}
                      >
                        {a.kind === "BONUS" ? "Bonus / Extra Duty" : "By-Hand Cash"}
                      </span>
                      <span className="mx-1.5 text-slate-300">•</span>
                      <span className="text-slate-600">{formatDateDMY(a.entryDate)}</span>
                      {a.note && <span className="ml-2 text-slate-500">({a.note})</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-extrabold ${
                          a.kind === "BONUS" ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {a.kind === "BONUS" ? "+" : "-"} {fmt(a.deductionAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void postAction({ action: "delete_adjustment", id: a.id }, `del-${a.id}`)
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      ) : (
        /* TAB 3: CONSOLIDATED MONTHLY SALARY INVOICE SHEET + 1-CLICK PAY ALL (Mr. Aaqib Sir Desk) */
        <div className="space-y-4">
          {/* Top Master Action Bar: 1 Button to Pay All Staff & Dispatch Personal Slips */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#0F2942] shrink-0" />
                <div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#0F2942]">
                    Consolidated Salary Sheet — {formatMonthTitle(billingMonth)}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {caps.canPayPayroll
                      ? "One click pays all staff, syncs Daily Budget, & sends personal Salary Slips to every teacher's ID"
                      : "Official monthly school payroll summary — view, download JPEG, or print PDF."}
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  disabled={downloadingSheet || salariedStaff.length === 0}
                  onClick={handleDownloadConsolidatedSheet}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-slate-50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloadingSheet ? "Downloading..." : "Download Pay Sheet"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={salariedStaff.length === 0}
                  onClick={handlePrintConsolidatedSheet}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2.5 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#173D61] disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Pay Sheet / PDF</span>
                </button>
              </div>
            </div>

            {salariedStaff.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-amber-200/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs">
                  <span className="font-semibold text-slate-600">Total Monthly Payroll: </span>
                  <strong className="text-sm text-[#0F2942]">{fmt(totalNetPayroll)}</strong>
                  <span className="ml-2 text-[11px] font-bold text-slate-500">
                    ({salariedStaff.length - unpaidStaff.length}/{salariedStaff.length} Paid)
                  </span>
                </div>

                {allPaid ? (
                  <span className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>All Staff Paid for {formatMonthTitle(billingMonth)} ✓</span>
                  </span>
                ) : !caps.canPayPayroll ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600">
                    View Only • Payment handled by Fee Section (Mr. Aaqib)
                  </span>
                ) : (
                  <div className="grid grid-cols-[116px_1fr] gap-2 w-full sm:w-auto sm:flex sm:items-center">
                    <div className="min-w-0 sm:w-36">
                      <CustomSelect
                        size="sm"
                        ariaLabel="Pay All Mode"
                        value={payAllMode}
                        onChange={(v) =>
                          setPayAllMode(
                            v as "Offline (Cash)" | "Online (UPI / Bank)"
                          )
                        }
                        options={[
                          { value: "Offline (Cash)", label: "Cash" },
                          { value: "Online (UPI / Bank)", label: "Online / UPI" },
                        ]}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busyId === "pay-all"}
                      onClick={async () => {
                        if (
                          !confirm(
                            `Pay ${fmt(unpaidTotal)} to ${unpaidStaff.length} staff member(s) via ${payAllMode} for ${formatMonthTitle(billingMonth)}?\n\nThis will immediately:\n• Generate official PAID Salary Slips for all ${unpaidStaff.length} staff\n• Deliver every teacher's Salary Slip directly to their Teacher ID (My Salary)\n• Sync the expense to School Daily Budget`
                          )
                        ) {
                          return;
                        }
                        const res = await postAction(
                          {
                            action: "pay_all",
                            billingMonth,
                            paymentMode: payAllMode,
                          },
                          "pay-all"
                        );
                        if (res) {
                          setFeedback({
                            type: "ok",
                            text: `Paid ${res.paidCount} staff (${fmt(res.totalPaid)}), auto-generated all ${res.slipsGenerated ?? res.paidCount} official Salary Slips, synced Daily Budget & delivered slips to teachers' IDs!`,
                          });
                        }
                      }}
                      className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {busyId === "pay-all" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>Pay All &amp; Send Slips ({fmt(unpaidTotal)})</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Consolidated List of ALL Salaried Teachers (Visible in One Place for Aaqib Sir) */}
          {salariedStaff.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No teacher salaries configured yet. Go to <strong>1. Staff Salaries</strong> and set each teacher&apos;s monthly salary first.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="divide-y divide-slate-100">
                {salariedStaff.map((row) => {
                  const inv = row.invoice;
                  const isPaid = inv?.status === "PAID";
                  const isEditingCut = editingCutId === row.teacher.id;
                  return (
                    <div
                      key={row.teacher.id}
                      className="px-4 py-3 text-xs space-y-2"
                    >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold text-[#0F2942] truncate">
                          {row.teacher.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {row.teacher.roleSummary}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Base: {fmt(row.breakdown.baseSalary)} • Cut:{" "}
                          <span className="font-bold text-rose-600">
                            -{fmt(row.breakdown.totalDeduction)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <div className="flex items-center gap-1.5">
                          {isPaid ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Paid
                            </span>
                          ) : (
                            <>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                                Pending
                              </span>
                              {caps.canPayPayroll && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditingCut) {
                                      setEditingCutId(null);
                                    } else {
                                      setEditingCutId(row.teacher.id);
                                      setEditingCutVal(String(row.breakdown.totalDeduction));
                                    }
                                  }}
                                  title="Edit Deduction Amount"
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942] hover:bg-slate-100"
                                >
                                  <Pencil className="h-2.5 w-2.5" />
                                  <span>Edit Cut</span>
                                </button>
                              )}
                            </>
                          )}
                          {inv && (
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#0F2942] hover:bg-slate-100"
                            >
                              <FileText className="h-3 w-3" />
                              <span>Slip</span>
                            </button>
                          )}
                        </div>
                        <span className="text-sm font-black text-emerald-700">
                          {fmt(row.breakdown.netPayable)}
                        </span>
                      </div>
                    </div>

                    {isEditingCut && !isPaid && caps.canPayPayroll && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
                        <span className="text-[11px] font-extrabold text-[#0F2942]">
                          Edit Deduction (₹):
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={editingCutVal}
                          onChange={(e) => setEditingCutVal(e.target.value)}
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-extrabold text-[#0F2942]"
                        />
                        <button
                          type="button"
                          disabled={busyId === `cut-${row.teacher.id}`}
                          onClick={async () => {
                            const ok = await postAction(
                              {
                                action: "override_invoice_deduction",
                                teacherId: row.teacher.id,
                                billingMonth,
                                totalDeduction: Number(editingCutVal || 0),
                              },
                              `cut-${row.teacher.id}`
                            );
                            if (ok) {
                              setEditingCutId(null);
                              setFeedback({
                                type: "ok",
                                text: `Updated deduction for ${row.teacher.fullName} to ₹${Number(editingCutVal || 0).toLocaleString("en-IN")}.`,
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-3 py-1 text-[11px] font-extrabold text-amber-300 disabled:opacity-50"
                        >
                          <Save className="h-3 w-3" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCutId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t-2 border-amber-400 bg-amber-50/70 px-4 py-3 text-xs sm:text-sm font-extrabold text-[#0F2942]">
                <span>GRAND TOTAL ({salariedStaff.length} MEMBERS)</span>
                <span>{fmt(totalNetPayroll)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {caps.canSetSalary && entryPanel === "new" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setEntryPanel(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#0F2942] px-4 py-3 text-white sm:px-5">
              <div className="min-w-0">
                <h3 className="font-heading text-sm font-extrabold text-amber-300">
                  Record Early Leave, Late Arrival, or Full-Day Leave
                </h3>
                <p className="text-[11px] text-slate-200">
                  {formatMonthTitle(billingMonth)} • {formatTime12h(schoolStart)} – {formatTime12h(schoolEnd)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close record entry modal"
                onClick={() => setEntryPanel(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await submitEntry(
                  {
                    action: "add_adjustment",
                    teacherId: adjTeacherId,
                    entryDate: adjDate,
                    kind: adjKind,
                    departureTime: adjTime,
                    amount: Number(adjAmount || 0),
                    paymentMode: adjPayMode,
                    note: adjNote,
                  },
                  "add-adj"
                );
                if (res) {
                  setAdjNote("");
                  if (!adjDate.startsWith(billingMonth)) setLoading(true);
                  setBillingMonth(adjDate.slice(0, 7));
                  setEntryPanel(null);
                  setFeedback({
                    type: "ok",
                    text: `Entry saved for ${staff.find((r) => r.teacher.id === adjTeacherId)?.teacher.fullName} · ${formatDateDMY(adjDate)}`,
                  });
                }
              }}
              className="space-y-3 p-4 sm:p-5"
            >
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "HALF_DAY" as const, label: "Early Leave" },
                  { value: "LATE_ENTRY" as const, label: "Late Arrival" },
                  { value: "FULL_DAY" as const, label: "Full Leave" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setAdjKind(opt.value);
                      if (opt.value === "LATE_ENTRY") setAdjTime("09:30");
                      if (opt.value === "HALF_DAY") setAdjTime("11:30");
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-extrabold transition text-center ${
                      adjKind === opt.value
                        ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Staff Member
                  </label>
                  <CustomSelect
                    ariaLabel="Select Staff Member"
                    value={adjTeacherId}
                    onChange={(v) => setAdjTeacherId(v)}
                    options={staff.map((r) => ({
                      value: r.teacher.id,
                      label:
                        r.teacher.staffCategory && r.teacher.staffCategory !== "Teaching"
                          ? `${r.teacher.fullName} (${r.teacher.staffCategory})`
                          : r.teacher.fullName,
                    }))}
                  />
                </div>

                <div className="min-w-0">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Date (Day / Month)
                  </label>
                  <div className="grid grid-cols-[78px_1fr] gap-1.5 min-w-0">
                    <div className="min-w-0">
                      <CustomSelect
                        size="sm"
                        ariaLabel="Select Day"
                        value={adjDate.slice(8, 10) || "01"}
                        onChange={(d) =>
                          setAdjDate(`${adjDate.slice(0, 7) || billingMonth}-${d}`)
                        }
                        options={Array.from(
                          { length: getDaysInMonth(adjDate.slice(0, 7) || billingMonth) },
                          (_, i) => {
                            const dd = String(i + 1).padStart(2, "0");
                            return { value: dd, label: `${dd}` };
                          }
                        )}
                      />
                    </div>
                    <div className="min-w-0">
                      <CustomSelect
                        size="sm"
                        ariaLabel="Select Month"
                        value={adjDate.slice(0, 7) || billingMonth}
                        onChange={(ym) => {
                          const maxD = getDaysInMonth(ym);
                          const curD = Math.min(maxD, Number(adjDate.slice(8, 10) || 1));
                          setAdjDate(`${ym}-${String(curD).padStart(2, "0")}`);
                        }}
                        options={monthOptions}
                      />
                    </div>
                  </div>
                </div>

                {(adjKind === "HALF_DAY" || adjKind === "LATE_ENTRY") && (
                  <div className="min-w-0 sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                      {adjKind === "LATE_ENTRY" ? "Entry / Arrival Time" : "Time Left School"}
                    </label>
                    <div className="grid grid-cols-[1.3fr_1fr] gap-1.5 min-w-0">
                      <div className="min-w-0">
                        <CustomSelect
                          size="sm"
                          ariaLabel="Select Hour"
                          value={adjTime.split(":")[0] || "11"}
                          onChange={(hh) =>
                            setAdjTime(`${hh}:${adjTime.split(":")[1] || "00"}`)
                          }
                          options={[
                            { value: "08", label: "08 AM" },
                            { value: "09", label: "09 AM" },
                            { value: "10", label: "10 AM" },
                            { value: "11", label: "11 AM" },
                            { value: "12", label: "12 PM" },
                            { value: "13", label: "01 PM" },
                            { value: "14", label: "02 PM" },
                          ]}
                        />
                      </div>
                      <div className="min-w-0">
                        <CustomSelect
                          size="sm"
                          ariaLabel="Select Minute"
                          value={adjTime.split(":")[1] || "00"}
                          onChange={(mm) =>
                            setAdjTime(`${adjTime.split(":")[0] || "11"}:${mm}`)
                          }
                          options={Array.from({ length: 60 }, (_, i) =>
                            String(i).padStart(2, "0")
                          ).map((mm) => ({ value: mm, label: `:${mm}` }))}
                        />
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {(adjKind === "LATE_ENTRY"
                        ? [
                            { val: "09:00", lbl: "9:00 AM" },
                            { val: "09:30", lbl: "9:30 AM" },
                            { val: "10:00", lbl: "10:00 AM" },
                            { val: "10:30", lbl: "10:30 AM" },
                            { val: "11:00", lbl: "11:00 AM" },
                          ]
                        : [
                            { val: "11:00", lbl: "11:00 AM" },
                            { val: "11:30", lbl: "11:30 AM" },
                            { val: "12:00", lbl: "12:00 PM" },
                            { val: "12:30", lbl: "12:30 PM" },
                            { val: "13:00", lbl: "1:00 PM" },
                          ]
                      ).map((preset) => (
                        <button
                          key={preset.val}
                          type="button"
                          onClick={() => setAdjTime(preset.val)}
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold border transition ${
                            adjTime === preset.val
                              ? "bg-[#0F2942] text-amber-300 border-[#0F2942]"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {preset.lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {liveHalfDayPreview && (() => {
                const targetRow = staff.find((r) => r.teacher.id === adjTeacherId);
                const existingPunc = (targetRow?.adjustments || []).filter(
                  (a) => a.kind === "HALF_DAY" || a.kind === "LATE_ENTRY"
                ).length;
                const isWarning = existingPunc === 0;
                return (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                    School Timing {formatTime12h(schoolStart)}–{formatTime12h(schoolEnd)} → Missed{" "}
                    <strong>{liveHalfDayPreview.missedMinutes} mins</strong> out of{" "}
                    {liveHalfDayPreview.totalMinutes} mins →{" "}
                    {!adjDate.startsWith(billingMonth) ? (
                      <span>Check the selected month for its warning and deduction.</span>
                    ) : isWarning ? (
                      <span className="text-emerald-800">
                        1st Warning This Month → ₹0 Cut (Next one will deduct{" "}
                        {fmt(liveHalfDayPreview.deductionAmount)})
                      </span>
                    ) : (
                      <>
                        Auto Deduction:{" "}
                        <strong className="text-rose-700">
                          {fmt(liveHalfDayPreview.deductionAmount)}
                        </strong>
                      </>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={adjNote}
                  onChange={(e) => setAdjNote(e.target.value)}
                  placeholder="Reason / Note (optional)"
                  className="min-w-0 w-full sm:w-auto sm:flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                />
                <button
                  type="submit"
                  disabled={!adjTeacherId || busyId === "add-adj"}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  <span>{busyId === "add-adj" ? "Saving…" : "Save Entry"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {entryPanel === "history" && (() => {
        const allEntries = staff.flatMap((r) =>
          r.adjustments
            .filter((a) => entryFilter === "ALL" || a.kind === entryFilter)
            .map((a) => ({ row: r, adj: a }))
        );
        const totalAll = staff.reduce((acc, r) => acc + r.adjustments.length, 0);
        const lateTotal = staff.reduce(
          (acc, r) => acc + r.adjustments.filter((a) => a.kind === "LATE_ENTRY").length,
          0
        );
        const earlyTotal = staff.reduce(
          (acc, r) => acc + r.adjustments.filter((a) => a.kind === "HALF_DAY").length,
          0
        );
        const fullTotal = staff.reduce(
          (acc, r) => acc + r.adjustments.filter((a) => a.kind === "FULL_DAY").length,
          0
        );
        const groupedByTeacher = staff
          .map((r) => ({
            row: r,
            items: r.adjustments.filter(
              (a) => entryFilter === "ALL" || a.kind === entryFilter
            ),
          }))
          .filter((g) => g.items.length > 0);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
            onClick={() => setEntryPanel(null)}
          >
            <div
              className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#0F2942] px-4 py-3 text-white sm:px-5">
                <div className="min-w-0">
                  <h3 className="font-heading text-sm font-extrabold text-amber-300">
                    Recorded Entries ({formatMonthTitle(billingMonth)})
                  </h3>
                  <p className="text-[11px] text-slate-200">
                    {groupedByTeacher.length} Staff • {allEntries.length} Entries
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close recorded entries modal"
                  onClick={() => setEntryPanel(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-4 sm:p-5">
                {totalAll === 0 ? (
                  <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center text-xs font-semibold text-slate-600">
                    No entries recorded for {formatMonthTitle(billingMonth)}.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: "ALL" as const, label: `All (${totalAll})` },
                        { key: "LATE_ENTRY" as const, label: `Late (${lateTotal})` },
                        { key: "HALF_DAY" as const, label: `Early Leave (${earlyTotal})` },
                        { key: "FULL_DAY" as const, label: `Full Day (${fullTotal})` },
                      ].map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setEntryFilter(f.key)}
                          className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-all ${
                            entryFilter === f.key
                              ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/40">
                      {groupedByTeacher.map(({ row: r, items }) => {
                        const isOpen = expandedEntryTeacherId === r.teacher.id;
                        const lCount = items.filter((a) => a.kind === "LATE_ENTRY").length;
                        const eCount = items.filter((a) => a.kind === "HALF_DAY").length;
                        const fCount = items.filter((a) => a.kind === "FULL_DAY").length;
                        const cCount = items.filter((a) => a.kind === "ADVANCE").length;

                        return (
                          <div key={r.teacher.id}>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEntryTeacherId(isOpen ? null : r.teacher.id)
                              }
                              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-white"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-extrabold text-[#0F2942]">
                                  {r.teacher.fullName}
                                </p>
                                <div className="mt-0.5 flex flex-wrap gap-1">
                                  {lCount > 0 && (
                                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                      {lCount} Late
                                    </span>
                                  )}
                                  {eCount > 0 && (
                                    <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-900">
                                      {eCount} Early
                                    </span>
                                  )}
                                  {fCount > 0 && (
                                    <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                                      {fCount} Full Day
                                    </span>
                                  )}
                                  {cCount > 0 && (
                                    <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                      {cCount} Cash
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {r.breakdown.totalDeduction > 0 && (
                                  <span className="text-xs font-extrabold text-rose-600">
                                    - {fmt(r.breakdown.totalDeduction)}
                                  </span>
                                )}
                                <span className="rounded-lg bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                                  {isOpen ? "Hide ▲" : `${items.length} ▼`}
                                </span>
                              </div>
                            </button>

                            {isOpen && (
                              <div className="space-y-1.5 border-t border-slate-200 bg-white px-3 py-2.5">
                                {items.map((a) => (
                                  <div
                                    key={a.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-bold text-[#0F2942]">{formatDateDMY(a.entryDate)}</p>
                                      <p className="text-[11px] text-slate-600">
                                        {a.kind === "ADVANCE"
                                          ? "By-Hand Cash Taken"
                                          : a.kind === "LATE_ENTRY"
                                            ? `Late Arrival at ${formatTime12h(a.departureTime)} (${a.missedMinutes}m missed)`
                                            : a.kind === "HALF_DAY"
                                              ? `Early Leave at ${formatTime12h(a.departureTime)} (${a.missedMinutes}m missed)`
                                              : a.kind === "BONUS"
                                                ? "Bonus / Extra Duty"
                                                : "Extra Full-Day Leave"}
                                        {a.note ? ` — ${a.note}` : ""}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {(a.kind === "HALF_DAY" ||
                                        a.kind === "LATE_ENTRY" ||
                                        a.kind === "ADVANCE") && (
                                        <span
                                          className={`font-extrabold ${
                                            a.kind === "ADVANCE" ? "text-amber-700" : "text-rose-600"
                                          }`}
                                        >
                                          - {fmt(a.deductionAmount)}
                                        </span>
                                      )}
                                      {(a.kind !== "ADVANCE" || caps.canPayPayroll) && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void postAction(
                                              { action: "delete_adjustment", id: a.id },
                                              `del-${a.id}`
                                            )
                                          }
                                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {previewInvoice && (
        <SalaryInvoiceModal
          invoice={previewInvoice}
          onClose={() => setPreviewInvoice(null)}
        />
      )}
    </div>
  );
}
