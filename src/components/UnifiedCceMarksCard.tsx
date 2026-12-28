"use client";

import { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  CCE_FA_CODES,
  formatCleanMark,
  formatDobDisplay,
} from "@/lib/constants";
import {
  buildUnifiedCcePrintHtml,
  type UnifiedCceMarksCardData,
  type UnifiedCceStudentHeader,
} from "@/lib/cce-marks-card";
import { generateQrSvgDataUrl } from "@/lib/qr-code";
import { CustomSelect } from "@/components/CustomSelect";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getCceRemark(card: UnifiedCceMarksCardData): string {
  if (card.resultStatus === "IN PROGRESS") {
    return "Progressive CCE Report — Updates Automatically as Each Assessment Is Published";
  }
  if (card.resultStatus === "NEEDS IMPROVEMENT") {
    return "Needs Focused Revision & Improvement";
  }
  if (card.overallPercentage >= 90) return "Outstanding Excellence • Keep Shining!";
  if (card.overallPercentage >= 80) return "Excellent Academic Performance";
  if (card.overallPercentage >= 70) return "Very Good Performance • Keep Working Hard";
  if (card.overallPercentage >= 60) return "Good Performance • Aim Higher";
  return "Satisfactory • Passed Examination";
}

function buildCceQrPayload(
  student: UnifiedCceStudentHeader,
  card: UnifiedCceMarksCardData
): string {
  return [
    "EMPHSS BAWLI • VERIFIED CCE MARKS CARD",
    `Session: ${card.session} (${card.isFinalComplete ? "Final Annual" : "Progressive"})`,
    `Student: ${student.studentName}`,
    student.referenceId
      ? `ID: ${student.referenceId} | Class: ${student.currentClass} | Roll: ${student.rollNumber ?? "-"}`
      : `Class: ${student.currentClass} | Roll: ${student.rollNumber ?? "-"}`,
    `Grand Total: ${card.grandTotal}/${card.grandMax} (${card.overallPercentage}%)`,
    `Grade: ${card.overallGrade} | Status: ${card.resultStatus}`,
  ].join("\n");
}

async function renderUnifiedCceCanvas(
  student: UnifiedCceStudentHeader,
  card: UnifiedCceMarksCardData
): Promise<string> {
  const scale = 2;
  const W = 1360;
  const rowH = 44;
  const tableRowsH = Math.max(card.rows.length, 1) * rowH;
  const H = 610 + tableRowsH;

  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.scale(scale, scale);

  const qrSvg = generateQrSvgDataUrl(buildCceQrPayload(student, card));
  const [logoImg, stuImg, qrImg] = await Promise.all([
    loadImage("/emphss-crest-v3.png?v=5"),
    student.photoData ? loadImage(student.photoData) : Promise.resolve(null),
    qrSvg ? loadImage(qrSvg) : Promise.resolve(null),
  ]);

  // Background & Royal Borders
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Navy Header Band
  const hdrGrad = ctx.createLinearGradient(34, 34, W - 34, 174);
  hdrGrad.addColorStop(0, "#071829");
  hdrGrad.addColorStop(0.6, "#0F2942");
  hdrGrad.addColorStop(1, "#163B5E");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(34, 34, W - 68, 138);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(34, 172, W - 68, 6);

  if (logoImg) {
    ctx.drawImage(logoImg, 58, 52, 100, 100);
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("English Medium Public Higher Secondary School", 178, 92);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "600 17px sans-serif";
  ctx.fillText(`Bawli  •  Academic Session ${card.session}`, 178, 121);

  roundRect(ctx, 178, 132, 460, 28, 6);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.fillStyle = "#071829";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(
    card.isFinalComplete
      ? `★ FINAL STATEMENT OF MARKS (CCE) — ${card.session}`
      : `★ PROGRESSIVE CCE MARKS REPORT — ${card.session}`,
    192,
    151
  );

  // Right ID Pill
  roundRect(ctx, W - 260, 56, 200, 92, 12);
  ctx.fillStyle = "rgba(255,255,255,0.09)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245,158,11,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(student.referenceId ? "OFFICIAL STUDENT ID" : "ROLL NUMBER", W - 160, 82);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(
    student.referenceId || `Roll #${student.rollNumber ?? "-"}`,
    W - 160,
    112
  );
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("✓ VERIFIED RECORD", W - 160, 134);
  ctx.restore();

  // Student Details Card
  const cardX = 56;
  const cardY = 196;
  const cardW = W - 112;
  roundRect(ctx, cardX, cardY, cardW, 118, 14);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let infoX = cardX + 22;
  if (stuImg) {
    ctx.drawImage(stuImg, cardX + 18, cardY + 14, 76, 90);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX + 18, cardY + 14, 76, 90);
    infoX = cardX + 114;
  }

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(student.studentName, infoX, cardY + 38);

  ctx.fillStyle = "#334155";
  ctx.font = "600 15px sans-serif";
  ctx.fillText(
    `Class: ${student.currentClass}   •   Roll No: ${student.rollNumber ?? "-"}   •   Father: ${student.fatherName || "—"}`,
    infoX,
    cardY + 68
  );
  ctx.fillText(
    `${student.motherName ? `Mother: ${student.motherName}   •   ` : ""}${student.dateOfBirth ? `DOB: ${formatDobDisplay(student.dateOfBirth)}` : ""}`,
    infoX,
    cardY + 95
  );

  // Right Percentage Box
  roundRect(ctx, cardX + cardW - 235, cardY + 14, 218, 90, 12);
  ctx.fillStyle = "#0F2942";
  ctx.fill();
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("OVERALL PERCENTAGE", cardX + cardW - 126, cardY + 35);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(`${card.overallPercentage}%`, cardX + cardW - 126, cardY + 67);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "bold 12.5px sans-serif";
  ctx.fillText(
    `Grand Total: ${card.grandTotal}/${card.grandMax} • Grade ${card.overallGrade}`,
    cardX + cardW - 126,
    cardY + 90
  );
  ctx.restore();

  // Unified Table Header
  const tX = cardX;
  let tY = 332;
  const cols = card.isBoard
    ? [
        { label: "SUBJECT", w: 288, align: "left" as const },
        { label: "F1 (5)", w: 96, align: "center" as const },
        { label: "F2 (5)", w: 96, align: "center" as const },
        { label: "F3 (5)", w: 96, align: "center" as const },
        { label: "F4 (5)", w: 96, align: "center" as const },
        { label: "F5 (5)", w: 96, align: "center" as const },
        { label: "F6 (5)", w: 96, align: "center" as const },
        { label: "FA (30)", w: 136, align: "center" as const },
        { label: "TOTAL", w: 140, align: "center" as const },
        { label: "GRADE", w: 108, align: "center" as const },
      ]
    : [
        { label: "SUBJECT", w: 260, align: "left" as const },
        { label: "F1 (5)", w: 80, align: "center" as const },
        { label: "F2 (5)", w: 80, align: "center" as const },
        { label: "F3 (5)", w: 80, align: "center" as const },
        { label: "F4 (5)", w: 80, align: "center" as const },
        { label: "F5 (5)", w: 80, align: "center" as const },
        { label: "F6 (5)", w: 80, align: "center" as const },
        { label: "FA (30)", w: 120, align: "center" as const },
        { label: "SA (70)", w: 112, align: "center" as const },
        { label: "TOTAL (100)", w: 156, align: "center" as const },
        { label: "GRADE", w: 120, align: "center" as const },
      ];

  ctx.fillStyle = "#0F2942";
  ctx.fillRect(tX, tY, cardW, 42);
  let cx = tX;
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 13.5px sans-serif";
  for (const col of cols) {
    ctx.save();
    ctx.textAlign = col.align;
    ctx.fillText(
      col.label,
      col.align === "left" ? cx + 16 : cx + col.w / 2,
      tY + 26
    );
    ctx.restore();
    cx += col.w;
  }

  tY += 42;
  card.rows.forEach((r, idx) => {
    ctx.fillStyle = idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";
    ctx.fillRect(tX, tY, cardW, rowH);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.strokeRect(tX, tY, cardW, rowH);

    const vals = card.isBoard
      ? [
          r.subject,
          r.faCells.F1,
          r.faCells.F2,
          r.faCells.F3,
          r.faCells.F4,
          r.faCells.F5,
          r.faCells.F6,
          r.faMax > 0 ? `${formatCleanMark(r.faObtained)}/${r.faMax}` : "—",
          r.subjectMax > 0 ? `${formatCleanMark(r.subjectTotal)}/${r.subjectMax}` : "—",
          r.grade,
        ]
      : [
          r.subject,
          r.faCells.F1,
          r.faCells.F2,
          r.faCells.F3,
          r.faCells.F4,
          r.faCells.F5,
          r.faCells.F6,
          r.faMax > 0 ? `${formatCleanMark(r.faObtained)}/${r.faMax}` : "—",
          r.saCell,
          r.subjectMax > 0 ? `${formatCleanMark(r.subjectTotal)}/${r.subjectMax}` : "—",
          r.grade,
        ];

    let rx = tX;
    cols.forEach((col, cIdx) => {
      ctx.save();
      ctx.textAlign = col.align;
      ctx.fillStyle = cIdx === 0 || cIdx >= cols.length - 2 ? "#0F2942" : "#334155";
      ctx.font =
        cIdx === 0 || cIdx >= cols.length - 3
          ? "bold 14.5px sans-serif"
          : "600 14px sans-serif";
      ctx.fillText(
        vals[cIdx],
        col.align === "left" ? rx + 16 : rx + col.w / 2,
        tY + 27,
        col.w - 14
      );
      ctx.restore();
      rx += col.w;
    });
    tY += rowH;
  });

  // Grand Total Strip (Strictly Whole Integer!)
  ctx.fillStyle = "#FEF3C7";
  ctx.fillRect(tX, tY, cardW, 48);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.strokeRect(tX, tY, cardW, 48);

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(
    "GRAND TOTAL & OVERALL RESULT",
    tX + 18,
    tY + 30
  );
  ctx.save();
  ctx.textAlign = "right";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText(
    `${card.grandTotal} / ${card.grandMax} (${card.overallPercentage}%)   •   Grade ${card.overallGrade}   •   ${card.resultStatus}`,
    tX + cardW - 18,
    tY + 30
  );
  ctx.restore();

  tY += 64;
  // Principal Remark + QR + Signatures
  roundRect(ctx, tX, tY, cardW, 38, 8);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(`PRINCIPAL'S REMARK:  ${getCceRemark(card)}`, tX + 16, tY + 24);

  tY += 52;
  if (qrImg) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(tX, tY, 82, 82);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrImg, tX + 2, tY + 2, 78, 78);
    ctx.restore();
  }
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("SCAN TO VERIFY", tX + 94, tY + 30);
  ctx.fillStyle = "#64748B";
  ctx.font = "600 11px sans-serif";
  ctx.fillText("100% Authentic EMPHSS Record", tX + 94, tY + 48);

  const sigLabels = [
    ["Class Form Teacher", `Class ${student.currentClass} • EMPHSS`],
    ["Examination Cell", "EMPHSS Bawli"],
    ["Mr. Kafayat Hussain", "Principal • EMPHSS Bawli"],
  ];
  sigLabels.forEach(([title, sub], i) => {
    const sx = 460 + i * 280;
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx - 90, tY + 52);
    ctx.lineTo(sx + 90, tY + 52);
    ctx.stroke();
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 13.5px sans-serif";
    ctx.fillText(title, sx, tY + 70);
    ctx.fillStyle = i === 2 ? "#B45309" : "#64748B";
    ctx.font = "600 11.5px sans-serif";
    ctx.fillText(sub, sx, tY + 86);
    ctx.restore();
  });

  // Footer Bar
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(34, H - 56, W - 68, 22);
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 10.5px sans-serif";
  ctx.fillText(
    `★ OFFICIAL CCE DIGITAL MARKS CERTIFICATE • EMPHSS BAWLI${student.referenceId ? ` • ID: ${student.referenceId}` : ""}`,
    48,
    H - 41
  );

  return canvas.toDataURL("image/png", 1.0);
}

export function UnifiedCceMarksCard({
  student,
  card,
  availableSessions,
  selectedSession,
  onSessionChange,
  attendanceSummary,
  isStaffViewer,
}: {
  student: UnifiedCceStudentHeader;
  card: UnifiedCceMarksCardData;
  availableSessions: string[];
  selectedSession: string;
  onSessionChange: (nextSession: string) => void;
  attendanceSummary: { present: number; workingDays: number; pct: number | null } | null;
  isStaffViewer: boolean;
}) {
  const [downloading, setDownloading] = useState(false);

  const qrSvgDataUrl = useMemo(() => {
    if (!card.hasAnyMarks) return "";
    return generateQrSvgDataUrl(buildCceQrPayload(student, card));
  }, [student, card]);

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      const url = await renderUnifiedCceCanvas(student, card);
      if (!url) return;
      const a = document.createElement("a");
      const prefix = student.referenceId || `Roll-${student.rollNumber ?? "X"}`;
      a.download = `${prefix}-${student.studentName.replace(/\s+/g, "_")}-CCE-${card.session}.png`;
      a.href = url;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  function handlePrintPdf() {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const html = buildUnifiedCcePrintHtml(student, card, qrSvgDataUrl, origin);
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
    <div className="space-y-4">
      {/* Live CCE Assessment Progress Strip (F1..F6 + SA / Pre-Board) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-extrabold tracking-wider text-[#0F2942] uppercase">
              Unified CCE Progress Card • Session {card.session}
            </span>
            <p className="text-[11px] text-slate-500">
              Marks fill in automatically on one single card as teachers publish F1–F6 &amp;{" "}
              {card.isBoard ? "Pre-Board" : "SA (70m)"}.
            </p>
          </div>
          {availableSessions.length > 1 && (
            <div className="w-40">
              <CustomSelect
                ariaLabel="Select Academic Session"
                value={selectedSession || card.session}
                onChange={onSessionChange}
                size="sm"
                align="right"
                options={availableSessions.map((s) => ({
                  value: s,
                  label: `Session ${s}`,
                }))}
              />
            </div>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {card.assessments.map((a) => (
            <div
              key={a.code}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center ${
                a.hasMarks && a.isPublished
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : a.hasMarks && isStaffViewer
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-slate-200/80 bg-slate-50 text-slate-400"
              }`}
            >
              <span className="text-[11px] font-extrabold">{a.short}</span>
              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9.5px] font-bold">
                {a.hasMarks && a.isPublished ? (
                  <>
                    <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
                    <span>Done</span>
                  </>
                ) : a.hasMarks && isStaffViewer ? (
                  <span>Draft</span>
                ) : (
                  <span>—</span>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Executive Royal Navy & Gold Unified CCE Card */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#0F2942] bg-white shadow-xl ring-4 ring-amber-400/20">
        {/* Clean Header (No JKBOSE Clutter — Straight Royal EMPHSS Bawli Crest) */}
        <div className="border-b-4 border-amber-400 bg-gradient-to-r from-[#061524] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full sm:h-14 sm:w-14">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Bawli Royal Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading text-sm leading-snug font-extrabold text-white sm:text-lg">
                  English Medium Public Higher Secondary School
                </h2>
                <p className="text-[11px] font-semibold text-slate-300">
                  Bawli • Academic Session {card.session}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                    <Sparkles className="h-3 w-3" />
                    {card.isFinalComplete
                      ? "Final Statement of Marks (CCE)"
                      : "Progressive CCE Marks Card"}
                  </span>
                  {attendanceSummary && attendanceSummary.pct !== null && (
                    <span className="inline-flex items-center rounded-md border border-emerald-300/40 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                      Attendance: {attendanceSummary.present}/{attendanceSummary.workingDays} ({attendanceSummary.pct}%)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="hidden shrink-0 rounded-2xl border border-amber-400/50 bg-white/10 px-3.5 py-2 text-right sm:block">
              <p className="text-[9.5px] font-extrabold tracking-widest text-amber-200 uppercase">
                {student.referenceId ? "Student ID" : "Roll Number"}
              </p>
              <p className="font-heading text-sm font-extrabold text-white">
                {student.referenceId || `Roll No. ${student.rollNumber ?? "-"}`}
              </p>
              <span className="mt-0.5 inline-block rounded bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
                ✓ VERIFIED
              </span>
            </div>
          </div>
        </div>

        {/* Student Strip + 4 Summary Tiles */}
        <div className="border-b border-slate-200 bg-gradient-to-b from-slate-50/90 to-white p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-3.5">
            {student.photoData && (
              <div className="h-17 w-15 shrink-0 overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-white shadow-xs sm:h-20 sm:w-17">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={student.photoData}
                  alt={student.studentName}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300">
                  Class: {student.currentClass}
                </span>
                {student.rollNumber ? (
                  <span className="rounded-md border border-amber-400 bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                    Roll No: {student.rollNumber}
                  </span>
                ) : null}
                {student.referenceId && (
                  <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                    {student.referenceId}
                  </span>
                )}
              </div>
              <h3 className="font-heading mt-1 text-base font-extrabold text-[#0F2942] sm:text-xl">
                {student.studentName}
              </h3>
              <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600">
                {student.fatherName && (
                  <span>
                    Father: <strong className="text-[#0F2942]">{student.fatherName}</strong>
                  </span>
                )}
                {student.motherName && (
                  <span>
                    Mother: <strong className="text-[#0F2942]">{student.motherName}</strong>
                  </span>
                )}
                {student.dateOfBirth && (
                  <span>
                    DOB: <strong className="text-slate-800">{formatDobDisplay(student.dateOfBirth)}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center shadow-2xs">
              <p className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                Grand Total
              </p>
              <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                {card.hasAnyMarks ? `${card.grandTotal} / ${card.grandMax}` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-3 py-2.5 text-center shadow-2xs">
              <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                Percentage
              </p>
              <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                {card.hasAnyMarks ? `${card.overallPercentage}%` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 text-center shadow-2xs">
              <p className="text-[10px] font-extrabold tracking-wider text-emerald-800 uppercase">
                Overall Grade
              </p>
              <p className="font-heading mt-0.5 text-sm font-extrabold text-emerald-800 sm:text-lg">
                {card.hasAnyMarks ? card.overallGrade : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-[#0F2942]/20 bg-[#0F2942] px-3 py-2.5 text-center text-white shadow-2xs">
              <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                Status
              </p>
              <p className="font-heading mt-0.5 text-xs font-extrabold text-white sm:text-sm">
                {card.hasAnyMarks ? card.resultStatus : "AWAITING F1"}
              </p>
            </div>
          </div>
        </div>

        {/* Unified CCE Marks Table or Pending Message */}
        <div className="p-4 sm:p-5 space-y-4">
          {!card.hasAnyMarks ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Clock className="h-5 w-5" />
              </div>
              <h4 className="font-heading mt-2.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                Session {card.session} CCE Marks Card Ready
              </h4>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                As soon as your Class Form Teacher publishes <strong>F1</strong>,
                marks will automatically appear here and build up step-by-step
                through <strong>F1–F6</strong> and{" "}
                <strong>{card.isBoard ? "Pre-Board" : "SA (70 Marks)"}</strong>.
              </p>
            </div>
          ) : (
            <>
              <p className="text-[10.5px] font-semibold text-slate-500 sm:hidden">
                ← Swipe table horizontally to view F1–F6, FA Total &amp;{" "}
                {card.isBoard ? "Total" : "SA"} →
              </p>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[660px] text-left text-xs sm:text-[13px]">
                    <thead className="border-b-2 border-amber-400 bg-[#0F2942] text-[10.5px] font-extrabold tracking-wide text-amber-300 uppercase">
                      <tr>
                        <th className="sticky left-0 z-10 bg-[#0F2942] px-3 py-2.5 shadow-[2px_0_4px_rgba(0,0,0,0.08)]">
                          Subject
                        </th>
                        {CCE_FA_CODES.map((c) => (
                          <th key={c} className="px-2 py-2.5 text-center">
                            {c}
                            <span className="block text-[9px] font-semibold text-slate-300">
                              (5)
                            </span>
                          </th>
                        ))}
                        <th className="bg-[#163B5E] px-2.5 py-2.5 text-center text-sky-200">
                          FA Total
                          <span className="block text-[9px] font-semibold text-sky-200/80">
                            (30)
                          </span>
                        </th>
                        {!card.isBoard && (
                          <th className="bg-[#1b3654] px-2.5 py-2.5 text-center text-amber-200">
                            SA
                            <span className="block text-[9px] font-semibold text-amber-200/80">
                              (70)
                            </span>
                          </th>
                        )}
                        <th className="px-2.5 py-2.5 text-center">
                          Total
                          <span className="block text-[9px] font-semibold text-slate-300">
                            ({card.isBoard ? "30" : "100"})
                          </span>
                        </th>
                        <th className="px-2.5 py-2.5 text-center">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {card.rows.map((r, idx) => (
                        <tr
                          key={r.subject}
                          className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                        >
                          <td className="sticky left-0 z-10 bg-inherit px-3 py-2.5 font-extrabold text-[#0F2942] shadow-[2px_0_4px_rgba(15,41,66,0.04)]">
                            {r.subject}
                          </td>
                          {CCE_FA_CODES.map((c) => (
                            <td
                              key={c}
                              className={`px-2 py-2.5 text-center font-semibold ${
                                r.faCells[c] === "—"
                                  ? "text-slate-300"
                                  : r.faCells[c] === "AB"
                                    ? "text-rose-600 font-bold"
                                    : "text-slate-700"
                              }`}
                            >
                              {r.faCells[c]}
                            </td>
                          ))}
                          <td className="bg-blue-50/60 px-2.5 py-2.5 text-center font-extrabold text-blue-900">
                            {r.faMax > 0
                              ? `${formatCleanMark(r.faObtained)}/${r.faMax}`
                              : "—"}
                          </td>
                          {!card.isBoard && (
                            <td className="bg-amber-50/60 px-2.5 py-2.5 text-center font-extrabold text-amber-950">
                              {r.saCell}
                            </td>
                          )}
                          <td className="px-2.5 py-2.5 text-center font-extrabold text-[#0F2942]">
                            {r.subjectMax > 0
                              ? `${formatCleanMark(r.subjectTotal)}/${r.subjectMax}`
                              : "—"}
                          </td>
                          <td className="px-2.5 py-2.5 text-center">
                            <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-amber-300 bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-950">
                              {r.grade}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-amber-400 bg-gradient-to-r from-amber-50 via-amber-100/70 to-amber-50 font-extrabold text-[#0F2942]">
                        <td
                          colSpan={card.isBoard ? 8 : 9}
                          className="px-3 py-3 text-xs uppercase"
                        >
                          Grand Total &amp; Overall Result
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-center text-sm font-black">
                          {card.grandTotal} / {card.grandMax}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-center">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                            <Trophy className="h-3 w-3" />
                            {card.overallPercentage}% ({card.overallGrade})
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Principal Remark & QR Seal */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/60 via-white to-amber-50/40 p-3.5 sm:grid-cols-3 sm:items-center">
                <div className="flex items-center gap-3 sm:col-span-2">
                  {qrSvgDataUrl ? (
                    <div className="h-15 w-15 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrSvgDataUrl}
                        alt="Verification QR"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                      <QrCode className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase">
                      <ShieldCheck className="h-3 w-3" />
                      Principal&apos;s Remark
                    </span>
                    <p className="font-heading mt-1 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      {getCceRemark(card)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-amber-200/60 pt-2 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-950">
                    <Award className="h-3 w-3" />
                    Official Seal
                  </span>
                  <p className="mt-1 text-[11px] font-bold text-[#0F2942]">
                    Mr. Kafayat Hussain (Principal)
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#0F2942] px-4 py-3 text-[11px] text-white sm:px-6">
          <span className="flex items-center gap-1.5 font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Official CCE Digital Marks Certificate • EMPHSS Bawli
          </span>
          <span className="font-semibold text-slate-200">
            {card.publishedCount}/{card.assessments.length} Assessments Synced
          </span>
        </div>
      </div>

      {/* Optional Pre-Board Summary for Classes 10th, 11th & 12th */}
      {card.isBoard && card.preBoardExam && card.preBoardExam.enteredCount > 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                JKBOSE Board Rehearsal
              </span>
              <h4 className="font-heading mt-1 text-sm font-extrabold text-[#0F2942]">
                Pre-Board Examination Summary ({card.session})
              </h4>
            </div>
            <span className="rounded-xl bg-[#0F2942] px-3 py-1.5 text-xs font-extrabold text-amber-300">
              {Math.round(card.preBoardExam.totalObtained)} / {card.preBoardExam.totalMax} ({card.preBoardExam.percentage}%)
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {card.preBoardExam.subjects.map((s) => (
              <div
                key={s.subject}
                className="flex items-center justify-between rounded-xl border border-indigo-100 bg-white px-3 py-2 text-xs"
              >
                <span className="truncate font-bold text-[#0F2942]">{s.subject}</span>
                <span className="shrink-0 font-extrabold text-indigo-800">
                  {s.numericMark !== null ? `${s.rawMark}/${s.maxMarks}` : s.rawMark}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {card.hasAnyMarks && (
        <div className="no-print flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0F2942] shadow-md transition-colors hover:bg-amber-400 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>
              {downloading
                ? "Preparing CCE Card..."
                : "Download Unified Marks Card (PNG)"}
            </span>
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handlePrintPdf}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#163B5E] disabled:opacity-60"
          >
            <Printer className="h-4 w-4 text-amber-400" />
            <span>Print / Save Marks Card (PDF)</span>
          </button>
        </div>
      )}
    </div>
  );
}
