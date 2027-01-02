"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { generateQrSvgDataUrl } from "@/lib/qr-code";
import {
  formatDobDisplay,
  getCurrentAcademicSession,
  getExamTabsForSession,
  isCceSession,
  isHigherSecondaryClass,
} from "@/lib/constants";
import { buildUnifiedCceMarksCard } from "@/lib/cce-marks-card";
import { UnifiedCceMarksCard } from "@/components/UnifiedCceMarksCard";
import type { ExamReportCard } from "@/app/api/students/results/route";
import { CustomSelect } from "@/components/CustomSelect";

interface ReportCardStudent {
  id: string;
  referenceId: string;
  isManualEntry?: boolean;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  currentClass: string;
  academicYear: string;
  photoData: string | null;
  status: string;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getRemarksByPercentage(pct: number, passed: boolean): string {
  if (!passed) return "Needs Focused Revision & Improvement";
  if (pct >= 90) return "Outstanding Excellence • Keep Shining!";
  if (pct >= 80) return "Excellent Academic Performance";
  if (pct >= 70) return "Very Good Performance • Keep Working Hard";
  if (pct >= 60) return "Good Performance • Aim Higher";
  return "Satisfactory • Passed Examination";
}

function buildReportQrPayload(
  student: ReportCardStudent,
  exam: ExamReportCard
): string {
  const idPart = student.referenceId
    ? `ID: ${student.referenceId} | Class: ${student.currentClass} | Roll: ${
        student.rollNumber ?? "-"
      }`
    : `Class: ${student.currentClass} | Roll No: ${student.rollNumber ?? "-"}`;
  return [
    "EMPHSS BAWLI • VERIFIED MARKS CARD",
    `Exam: ${exam.examFullLabel} (${exam.session})`,
    `Student: ${student.studentName}`,
    idPart,
    student.fatherName ? `Father: ${student.fatherName}` : "",
    `Total: ${exam.totalObtained}/${exam.totalMax} (${exam.percentage}%)`,
    `Grade: ${exam.overallGrade} | Result: ${exam.resultStatus}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function roundRectPath(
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

function drawPortraitCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  const targetRatio = dw / dh;
  const srcRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (srcRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) * 0.2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function escapePrintHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildReportCardPrintHtml(
  student: ReportCardStudent,
  exam: ExamReportCard,
  qrDataUrl: string,
  origin: string
): string {
  const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;
  const hasPhoto = Boolean(student.photoData);
  const hasMother = Boolean(student.motherName && student.motherName.trim());
  const hasDob = Boolean(student.dateOfBirth && student.dateOfBirth.trim());
  const issuedDate = new Date().toLocaleDateString("en-GB").replace(/\//g, "-");
  const remarkText = getRemarksByPercentage(
    exam.percentage,
    exam.resultStatus === "PASSED"
  );
  const docTitle = `${
    student.referenceId ||
    `Roll No. ${student.rollNumber ?? "-"} — ${student.studentName}`
  } — ${exam.examFullLabel} Marks Certificate`;

  const subjectRowsHtml = exam.subjects
    .map((sub, idx) => {
      const statusLabel =
        sub.passed === true
          ? "✓ PASS"
          : sub.passed === false
            ? sub.rawMark === "AB"
              ? "ABSENT"
              : "NEEDS IMP."
            : "PENDING";
      const statusClass =
        sub.passed === true
          ? "st-pass"
          : sub.passed === false
            ? "st-fail"
            : "st-pend";
      const marksText =
        sub.numericMark !== null
          ? `${sub.rawMark} / ${sub.maxMarks}`
          : sub.rawMark;
      return `<tr class="${idx % 2 === 1 ? "row-alt" : ""}">
        <td class="col-sub">${escapePrintHtml(sub.subject)}</td>
        <td class="col-num">${escapePrintHtml(sub.maxMarks)}</td>
        <td class="col-obt">${escapePrintHtml(marksText)}</td>
        <td class="col-grade"><span class="grade-pill">${escapePrintHtml(sub.grade)}</span></td>
        <td class="col-res"><span class="status-pill ${statusClass}">${escapePrintHtml(statusLabel)}</span></td>
      </tr>`;
    })
    .join("");

  const photoHtml =
    hasPhoto && student.photoData
      ? `<div class="stu-photo-frame"><img src="${escapePrintHtml(student.photoData)}" alt="${escapePrintHtml(student.studentName)}" /></div>`
      : "";

  const qrHtml = qrDataUrl
    ? `<div class="qr-img-box"><img src="${qrDataUrl}" alt="Verification QR" /></div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapePrintHtml(docTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm; }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      background: #ffffff;
      color: #0F2942;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body {
      padding: 0;
      display: flex;
      justify-content: center;
    }
    .cert-outer {
      position: relative;
      width: 100%;
      max-width: 196mm;
      background: linear-gradient(180deg, #FFFFFF 0%, #FFFDF9 50%, #FFFFFF 100%);
      border: 4.5px solid #0F2942;
      padding: 4px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .cert-gold {
      position: relative;
      border: 1.8px solid #F59E0B;
      padding: 3px;
    }
    .cert-inner {
      position: relative;
      border: 1px solid rgba(15, 41, 66, 0.25);
      padding: 4px;
    }
    .corner {
      position: absolute;
      width: 18px;
      height: 18px;
      z-index: 3;
      pointer-events: none;
    }
    .corner.tl { top: -2px; left: -2px; border-top: 4px solid #F59E0B; border-left: 4px solid #F59E0B; }
    .corner.tr { top: -2px; right: -2px; border-top: 4px solid #F59E0B; border-right: 4px solid #F59E0B; }
    .corner.bl { bottom: -2px; left: -2px; border-bottom: 4px solid #F59E0B; border-left: 4px solid #F59E0B; }
    .corner.br { bottom: -2px; right: -2px; border-bottom: 4px solid #F59E0B; border-right: 4px solid #F59E0B; }

    /* Executive Header */
    .hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: linear-gradient(90deg, #061524 0%, #0F2942 50%, #163B5E 100%);
      padding: 13px 16px;
      border-bottom: 4px solid #F59E0B;
      color: #FFFFFF;
    }
    .hdr-left {
      display: flex;
      align-items: center;
      gap: 13px;
      min-width: 0;
      flex: 1;
    }
    .crest {
      width: 68px;
      height: 68px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .hdr-text {
      min-width: 0;
      flex: 1;
    }
    .jkbose {
      font-size: 8.6px;
      font-weight: 800;
      letter-spacing: 0.45px;
      color: #FBBF24;
      text-transform: uppercase;
    }
    .school-name {
      margin-top: 2px;
      font-size: 16px;
      font-weight: 800;
      line-height: 1.18;
      color: #FFFFFF;
    }
    .school-sub {
      margin-top: 2px;
      font-size: 10.5px;
      font-weight: 700;
      color: #E2E8F0;
    }
    .exam-pill {
      display: inline-block;
      margin-top: 6px;
      background: #F59E0B;
      color: #0F2942;
      font-size: 9.2px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 5px;
      letter-spacing: 0.25px;
    }
    .id-badge {
      width: 126px;
      flex-shrink: 0;
      border: 1.2px solid rgba(251, 191, 36, 0.72);
      background: rgba(255, 255, 255, 0.09);
      border-radius: 8px;
      padding: 8px 6px;
      text-align: center;
    }
    .id-badge-lbl {
      font-size: 7.5px;
      font-weight: 800;
      letter-spacing: 0.6px;
      color: #FDE68A;
      text-transform: uppercase;
    }
    .id-badge-val {
      margin-top: 3px;
      font-size: 14px;
      font-weight: 800;
      color: #FFFFFF;
      line-height: 1.15;
    }
    .id-verified {
      display: inline-block;
      margin-top: 5px;
      background: rgba(16, 185, 129, 0.24);
      border: 0.8px solid rgba(110, 231, 183, 0.55);
      color: #6EE7B7;
      font-size: 7.5px;
      font-weight: 800;
      padding: 2.5px 7px;
      border-radius: 4px;
    }

    /* Profile Strip */
    .body-pad {
      position: relative;
      padding: 11px 12px 10px;
    }
    .profile-box {
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      gap: 12px;
      background: #F8FAFC;
      border: 1.2px solid #94A3B8;
      border-radius: 9px;
      padding: 10px 12px;
    }
    .stu-left {
      display: flex;
      align-items: center;
      gap: 12px;
      flex: 1;
      min-width: 0;
    }
    .stu-photo-frame {
      width: 68px;
      height: 82px;
      flex-shrink: 0;
      border: 2px solid #0F2942;
      border-radius: 7px;
      background: #FFFFFF;
      padding: 2px;
      overflow: hidden;
    }
    .stu-photo-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 20%;
      border-radius: 4px;
      display: block;
    }
    .stu-meta {
      flex: 1;
      min-width: 0;
    }
    .stu-name {
      font-size: 16.5px;
      font-weight: 800;
      color: #0F2942;
      line-height: 1.15;
    }
    .stu-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 5px;
    }
    .pill-class {
      background: #0F2942;
      color: #FBBF24;
      font-size: 9px;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 4px;
    }
    .pill-roll {
      background: #FEF3C7;
      color: #0F2942;
      border: 1px solid #F59E0B;
      font-size: 9px;
      font-weight: 800;
      padding: 2.5px 8px;
      border-radius: 4px;
    }
    .detail-grid {
      margin-top: 7px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px 12px;
      font-size: 9.5px;
    }
    .detail-item {
      display: flex;
      align-items: baseline;
      gap: 4px;
      min-width: 0;
    }
    .d-lbl {
      font-size: 8px;
      font-weight: 800;
      color: #475569;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .d-val {
      font-size: 10px;
      font-weight: 800;
      color: #0F2942;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .score-box {
      width: 132px;
      flex-shrink: 0;
      background: linear-gradient(135deg, #071829 0%, #0F2942 100%);
      border: 1.8px solid #F59E0B;
      border-radius: 9px;
      padding: 8px 6px;
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .score-lbl {
      font-size: 7.5px;
      font-weight: 800;
      color: #FBBF24;
      letter-spacing: 0.4px;
      text-transform: uppercase;
    }
    .score-pct {
      margin-top: 2px;
      font-size: 22px;
      font-weight: 800;
      color: #FFFFFF;
      line-height: 1.1;
    }
    .score-marks {
      margin-top: 3px;
      font-size: 9.2px;
      font-weight: 700;
      color: #FDE68A;
    }
    .score-pill {
      margin-top: 5px;
      display: inline-block;
      padding: 2.5px 7px;
      border-radius: 4px;
      font-size: 7.6px;
      font-weight: 800;
      background: ${exam.resultStatus === "PASSED" ? "rgba(16, 185, 129, 0.25)" : "rgba(245, 158, 11, 0.25)"};
      color: ${exam.resultStatus === "PASSED" ? "#6EE7B7" : "#FDE68A"};
      border: 0.8px solid ${exam.resultStatus === "PASSED" ? "rgba(110, 231, 183, 0.45)" : "rgba(253, 230, 138, 0.45)"};
    }

    /* Marks Table with Watermark */
    .table-wrap {
      position: relative;
      margin-top: 11px;
    }
    .watermark {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      z-index: 0;
    }
    .watermark img {
      width: 210px;
      height: 210px;
      object-fit: contain;
      opacity: 0.05;
    }
    table.marks-tbl {
      position: relative;
      z-index: 1;
      width: 100%;
      border-collapse: collapse;
      border: 1.2px solid #0F2942;
    }
    table.marks-tbl thead th {
      background: #0F2942;
      color: #FBBF24;
      font-size: 8.8px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.35px;
      padding: 8px 10px;
      border-bottom: 2.2px solid #F59E0B;
      text-align: center;
    }
    table.marks-tbl thead th.th-sub {
      text-align: left;
      padding-left: 14px;
    }
    table.marks-tbl tbody td {
      padding: 7.5px 10px;
      border: 1px solid #94A3B8;
      background: rgba(255, 255, 255, 0.86);
      vertical-align: middle;
    }
    table.marks-tbl tbody tr.row-alt td {
      background: rgba(248, 250, 252, 0.9);
    }
    .col-sub {
      font-size: 11.5px;
      font-weight: 800;
      color: #0F2942;
      padding-left: 14px !important;
      text-align: left;
    }
    .col-num {
      font-size: 10.5px;
      font-weight: 700;
      color: #334155;
      text-align: center;
      width: 82px;
    }
    .col-obt {
      font-size: 12px;
      font-weight: 800;
      color: #0F2942;
      text-align: center;
      width: 122px;
    }
    .col-grade {
      text-align: center;
      width: 72px;
    }
    .col-res {
      text-align: center;
      width: 104px;
    }
    .grade-pill {
      display: inline-block;
      min-width: 32px;
      padding: 2px 7px;
      border-radius: 4px;
      background: #FEF3C7;
      border: 1px solid #D97706;
      color: #92400E;
      font-size: 9.5px;
      font-weight: 800;
    }
    .status-pill {
      display: inline-block;
      min-width: 72px;
      padding: 2.5px 8px;
      border-radius: 12px;
      font-size: 8.4px;
      font-weight: 800;
      border: 0.8px solid transparent;
    }
    .st-pass { background: #D1FAE5; color: #065F46; border-color: #10B981; }
    .st-fail { background: #FFE4E6; color: #9F1239; border-color: #F43F5E; }
    .st-pend { background: #F1F5F9; color: #475569; border-color: #94A3B8; }

    /* Grand Total Row */
    table.marks-tbl tfoot td {
      background: linear-gradient(90deg, #FEF3C7 0%, #FDE68A 50%, #FEF3C7 100%);
      border-top: 2px solid #D97706;
      border-bottom: 1.5px solid #D97706;
      border-left: 1px solid #D97706;
      border-right: 1px solid #D97706;
      padding: 9px 10px;
      font-weight: 800;
      color: #0F2942;
      text-align: center;
    }
    table.marks-tbl tfoot td.tot-lbl {
      text-align: left;
      padding-left: 14px;
      font-size: 11px;
      letter-spacing: 0.2px;
    }
    .tot-obt { font-size: 12px; white-space: nowrap; }
    .tot-grade {
      display: inline-block;
      min-width: 36px;
      padding: 3px 8px;
      border-radius: 5px;
      background: #0F2942;
      color: #FBBF24;
      font-size: 10px;
      font-weight: 800;
    }
    .tot-status {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 12px;
      background: ${exam.resultStatus === "PASSED" ? "#065F46" : "#9F1239"};
      color: #FFFFFF;
      font-size: 8.5px;
      font-weight: 800;
    }

    /* Remark Strip */
    .remark-strip {
      margin-top: 10px;
      background: #F8FAFC;
      border: 1.2px solid #94A3B8;
      border-radius: 7px;
      padding: 8px 13px;
      font-size: 10px;
      font-weight: 800;
      color: #0F2942;
    }

    /* Verification + Signatures */
    .bottom-row {
      margin-top: 12px;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 14px;
    }
    .qr-card {
      display: flex;
      align-items: center;
      gap: 9px;
      background: #F8FAFC;
      border: 1.2px solid #94A3B8;
      border-radius: 8px;
      padding: 7px 10px;
      width: 170px;
      flex-shrink: 0;
    }
    .qr-img-box {
      width: 64px;
      height: 64px;
      background: #FFFFFF;
      padding: 2px;
      border: 0.8px solid #CBD5E1;
      flex-shrink: 0;
    }
    .qr-img-box img {
      width: 100%;
      height: 100%;
      display: block;
      image-rendering: pixelated;
    }
    .qr-text h4 {
      font-size: 8.4px;
      font-weight: 800;
      color: #0F2942;
    }
    .qr-text p {
      margin-top: 2px;
      font-size: 7.4px;
      font-weight: 700;
      color: #475569;
      line-height: 1.35;
    }
    .sigs {
      flex: 1;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      text-align: center;
      padding-bottom: 2px;
    }
    .sig-line {
      border-top: 1.4px solid #475569;
      margin: 0 6px 5px;
    }
    .sig-title {
      font-size: 9.6px;
      font-weight: 800;
      color: #0F2942;
    }
    .sig-sub {
      margin-top: 1.5px;
      font-size: 8.2px;
      font-weight: 700;
      color: #475569;
    }
    .sig-sub.principal {
      color: #B45309;
    }

    /* Footer Bar */
    .footer-bar {
      margin-top: 10px;
      background: #0F2942;
      color: #FDE68A;
      padding: 6px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 8.2px;
      font-weight: 800;
      letter-spacing: 0.25px;
    }
    .footer-bar .issued {
      color: #FFFFFF;
      white-space: nowrap;
    }

    @media screen {
      body { padding: 14px; background: #F1F5F9; }
      .cert-outer { box-shadow: 0 8px 28px rgba(15, 41, 66, 0.14); }
    }
  </style>
</head>
<body>
  <div class="cert-outer">
    <div class="cert-gold">
      <div class="corner tl"></div>
      <div class="corner tr"></div>
      <div class="corner bl"></div>
      <div class="corner br"></div>
      <div class="cert-inner">
        <div class="hdr">
          <div class="hdr-left">
            <img src="${logoUrl}" alt="EMPHSS Crest" class="crest" />
            <div class="hdr-text">
              <div class="school-name">English Medium Public Higher Secondary School</div>
              <div class="school-sub">Bawli (Saai) &nbsp;&bull;&nbsp; Academic Session ${escapePrintHtml(exam.session)}</div>
              <div class="exam-pill">&#9733; OFFICIAL STATEMENT OF MARKS &mdash; ${escapePrintHtml(exam.examFullLabel.toUpperCase())}</div>
            </div>
          </div>
          <div class="id-badge">
            <div class="id-badge-lbl">${student.referenceId ? "OFFICIAL STUDENT ID" : "CLASS ROLL NUMBER"}</div>
            <div class="id-badge-val">${escapePrintHtml(student.referenceId || `Roll No. ${student.rollNumber ?? "-"}`)}</div>
            <div class="id-verified">&#10003; VERIFIED RECORD</div>
          </div>
        </div>

        <div class="body-pad">
          <div class="profile-box">
            <div class="stu-left">
              ${photoHtml}
              <div class="stu-meta">
                <div class="stu-name">${escapePrintHtml(student.studentName)}</div>
                <div class="stu-pills">
                  <span class="pill-class">Class: ${escapePrintHtml(student.currentClass)}</span>
                  <span class="pill-roll">Roll No: ${escapePrintHtml(student.rollNumber ?? "—")}</span>
                </div>
                <div class="detail-grid">
                  <div class="detail-item">
                    <span class="d-lbl">Father's Name:</span>
                    <span class="d-val">${escapePrintHtml(student.fatherName || "—")}</span>
                  </div>
                  ${
                    hasDob
                      ? `<div class="detail-item">
                          <span class="d-lbl">Date of Birth:</span>
                          <span class="d-val">${escapePrintHtml(formatDobDisplay(student.dateOfBirth))}</span>
                        </div>`
                      : ""
                  }
                  ${
                    hasMother
                      ? `<div class="detail-item">
                          <span class="d-lbl">Mother's Name:</span>
                          <span class="d-val">${escapePrintHtml(student.motherName)}</span>
                        </div>`
                      : ""
                  }
                  <div class="detail-item">
                    <span class="d-lbl">Exam Session:</span>
                    <span class="d-val">${escapePrintHtml(`${exam.examName} • Session ${exam.session}`)}</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="score-box">
              <div class="score-lbl">OVERALL PERCENTAGE</div>
              <div class="score-pct">${exam.enteredCount > 0 ? `${escapePrintHtml(exam.percentage)}%` : "Pending"}</div>
              <div class="score-marks">Marks: ${escapePrintHtml(exam.totalObtained)} / ${escapePrintHtml(exam.totalMax)}</div>
              <div><span class="score-pill">GRADE ${escapePrintHtml(exam.overallGrade)} &bull; ${escapePrintHtml(exam.resultStatus)}</span></div>
            </div>
          </div>

          <div class="table-wrap">
            <div class="watermark"><img src="${logoUrl}" alt="" /></div>
            <table class="marks-tbl">
              <thead>
                <tr>
                  <th class="th-sub">SUBJECT NAME</th>
                  <th>MAX MARKS</th>
                  <th>MARKS OBTAINED</th>
                  <th>GRADE</th>
                  <th>RESULT</th>
                </tr>
              </thead>
              <tbody>
                ${subjectRowsHtml}
              </tbody>
              <tfoot>
                <tr>
                  <td class="tot-lbl">GRAND TOTAL &amp; OVERALL RESULT</td>
                  <td>${escapePrintHtml(exam.totalMax)}</td>
                  <td class="tot-obt">${escapePrintHtml(`${exam.totalObtained} / ${exam.totalMax} (${exam.percentage}%)`)}</td>
                  <td><span class="tot-grade">${escapePrintHtml(exam.overallGrade)}</span></td>
                  <td><span class="tot-status">${escapePrintHtml(exam.resultStatus)}</span></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div class="remark-strip">PRINCIPAL'S REMARK: &nbsp;${escapePrintHtml(remarkText)}</div>

          <div class="bottom-row">
            <div class="qr-card">
              ${qrHtml}
              <div class="qr-text">
                <h4>SCAN TO VERIFY</h4>
                <p>100% Authentic<br />EMPHSS Digital<br />Exam Record</p>
              </div>
            </div>
            <div class="sigs">
              <div>
                <div class="sig-line"></div>
                <div class="sig-title">Class Form Teacher</div>
                <div class="sig-sub">Class ${escapePrintHtml(student.currentClass)} &bull; EMPHSS</div>
              </div>
              <div>
                <div class="sig-line"></div>
                <div class="sig-title">Examination Cell</div>
                <div class="sig-sub">EMPHSS Bawli</div>
              </div>
              <div>
                <div class="sig-line"></div>
                <div class="sig-title">Mr. Kafayat Hussain</div>
                <div class="sig-sub principal">Principal &bull; EMPHSS Bawli</div>
              </div>
            </div>
          </div>

          <div class="footer-bar">
            <span>&#9733; OFFICIAL DIGITAL MARKS CERTIFICATE &nbsp;&bull;&nbsp; EMPHSS BAWLI (SAAI)${student.referenceId ? ` &nbsp;&bull;&nbsp; STUDENT ID: ${escapePrintHtml(student.referenceId)}` : ""}</span>
            <span class="issued">Issued: ${escapePrintHtml(issuedDate)}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
  <script>
    (function () {
      var fired = false;
      function triggerPrint() {
        if (fired) return;
        fired = true;
        setTimeout(function () { window.focus(); window.print(); }, 180);
      }
      var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
      if (imgs.length === 0) { window.onload = triggerPrint; return; }
      var pending = imgs.length;
      function done() { pending--; if (pending <= 0) triggerPrint(); }
      imgs.forEach(function (img) {
        if (img.complete && img.naturalWidth > 0) { done(); }
        else { img.addEventListener('load', done); img.addEventListener('error', done); }
      });
      setTimeout(triggerPrint, 2500);
    })();
  </script>
</body>
</html>`;
}

async function renderReportCardCanvasDataUrl(
  student: ReportCardStudent,
  exam: ExamReportCard
): Promise<string | null> {
  const canvas = document.createElement("canvas");
  // Ultra-HD 3x Supersampled Certificate Resolution (3240px wide = ~390 DPI razor-sharp print & PNG!)
  const HD_SCALE = 3;
  const logicalW = 1080;
  const rowsCount = Math.max(exam.subjects.length, 5);
  const rowH = 50;
  const logicalH = 750 + rowsCount * rowH;
  canvas.width = logicalW * HD_SCALE;
  canvas.height = logicalH * HD_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const qrDataUrl = generateQrSvgDataUrl(buildReportQrPayload(student, exam));

  const [logoImg, photoImg, qrImg] = await Promise.all([
    loadImg("/emphss-crest-v3.png?v=5"),
    student.photoData ? loadImg(student.photoData) : Promise.resolve(null),
    qrDataUrl ? loadImg(qrDataUrl) : Promise.resolve(null),
  ]);

  // 1. Warm Ivory / Crisp White Certificate Surface
  const bgGrad = ctx.createLinearGradient(0, 0, 0, logicalH);
  bgGrad.addColorStop(0, "#FFFFFF");
  bgGrad.addColorStop(0.5, "#FFFDF9");
  bgGrad.addColorStop(1, "#FFFFFF");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, logicalW, logicalH);

  // 2. Royal Navy & Metallic Gold Triple Certificate Border
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, logicalW - 24, logicalH - 24);

  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(22, 22, logicalW - 44, logicalH - 44);

  ctx.strokeStyle = "rgba(15, 41, 66, 0.22)";
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, logicalW - 56, logicalH - 56);

  // Corner Gold L-Ornament Accents
  const corners = [
    [22, 22, 1, 1],
    [logicalW - 22, 22, -1, 1],
    [22, logicalH - 22, 1, -1],
    [logicalW - 22, logicalH - 22, -1, -1],
  ];
  ctx.fillStyle = "#F59E0B";
  for (const [cx, cy, dx, dy] of corners) {
    ctx.fillRect(cx, cy, dx * 28, dy * 5);
    ctx.fillRect(cx, cy, dx * 5, dy * 28);
  }

  // 3. Subtle Central Royal Crest Watermark behind Table
  if (logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    const wmSize = 370;
    ctx.drawImage(
      logoImg,
      (logicalW - wmSize) / 2,
      360 + (rowsCount * rowH - wmSize) / 2,
      wmSize,
      wmSize
    );
    ctx.restore();
  }

  // 4. Royal Navy & Gold Executive Header Banner
  const hdrGrad = ctx.createLinearGradient(32, 32, logicalW - 32, 186);
  hdrGrad.addColorStop(0, "#061524");
  hdrGrad.addColorStop(0.5, "#0F2942");
  hdrGrad.addColorStop(1, "#163B5E");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(32, 32, logicalW - 64, 152);

  // Gold Ribbon Bottom Strip under Header
  const goldStrip = ctx.createLinearGradient(32, 0, logicalW - 32, 0);
  goldStrip.addColorStop(0, "#D97706");
  goldStrip.addColorStop(0.5, "#FDE047");
  goldStrip.addColorStop(1, "#D97706");
  ctx.fillStyle = goldStrip;
  ctx.fillRect(32, 184, logicalW - 64, 6);

  if (logoImg) {
    ctx.drawImage(logoImg, 54, 54, 108, 108);
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText(
    "English Medium Public Higher Secondary School",
    182,
    84,
    625
  );

  ctx.fillStyle = "#E2E8F0";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(
    `Bawli (Saai)  •  Academic Session ${exam.session}`,
    182,
    115
  );

  // Gold Pill inside Header for Examination Title
  roundRectPath(ctx, 182, 130, 430, 32, 8);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(
    `★ OFFICIAL STATEMENT OF MARKS — ${exam.examFullLabel.toUpperCase()}`,
    196,
    151
  );

  // Top-Right Official Certificate ID / Roll Number Badge in Header
  roundRectPath(ctx, logicalW - 246, 54, 190, 104, 12);
  ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText(
    student.referenceId ? "OFFICIAL STUDENT ID" : "CLASS ROLL NUMBER",
    logicalW - 151,
    78
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(
    student.referenceId || `Roll No. ${student.rollNumber ?? "-"}`,
    logicalW - 151,
    108
  );

  roundRectPath(ctx, logicalW - 228, 120, 154, 26, 6);
  ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
  ctx.fill();
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText("✓ VERIFIED RECORD", logicalW - 151, 137);
  ctx.restore();

  // 5. Student Profile & Score Highlights Section (y=208..364)
  roundRectPath(ctx, 42, 208, logicalW - 84, 154, 14);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Only draw Student Photo Frame when an actual student photo exists!
  // For manual unregistered Award Roll students (no ID / no photo), omit photo box cleanly.
  const hasPhotoBox = Boolean(photoImg);
  if (hasPhotoBox && photoImg) {
    roundRectPath(ctx, 60, 223, 104, 124, 10);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.save();
    roundRectPath(ctx, 62, 225, 100, 120, 8);
    ctx.clip();
    drawPortraitCover(ctx, photoImg, 62, 225, 100, 120);
    ctx.restore();
  }

  // Student Details (Aligned cleanly at x=64 when photo-less, or x=184 next to photo)
  const infoX = hasPhotoBox ? 184 : 64;
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText(student.studentName.slice(0, 34), infoX, 246);

  // Class & Roll Number Pills (Auto-sized tightly to text width)
  const classLabel = `Class: ${student.currentClass}`;
  ctx.font = "bold 13px sans-serif";
  const classPillW = Math.ceil(ctx.measureText(classLabel).width) + 24;
  roundRectPath(ctx, infoX, 257, classPillW, 26, 6);
  ctx.fillStyle = "#0F2942";
  ctx.fill();
  ctx.fillStyle = "#FBBF24";
  ctx.fillText(classLabel, infoX + 12, 275);

  const rollLabel = `Roll No: ${student.rollNumber ?? "—"}`;
  const rollPillW = Math.ceil(ctx.measureText(rollLabel).width) + 24;
  const rollPillX = infoX + classPillW + 10;
  roundRectPath(ctx, rollPillX, 257, rollPillW, 26, 6);
  ctx.fillStyle = "#FEF3C7";
  ctx.fill();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#0F2942";
  ctx.fillText(rollLabel, rollPillX + 12, 275);

  // Parentage & Available Details Grid (Only render available non-empty details!)
  const hasMother = Boolean(student.motherName && student.motherName.trim());
  const hasDob = Boolean(student.dateOfBirth && student.dateOfBirth.trim());

  ctx.fillStyle = "#64748B";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("FATHER'S NAME:", infoX, 308);
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText((student.fatherName || "—").slice(0, 28), infoX + 114, 308);

  if (hasMother) {
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("MOTHER'S NAME:", infoX, 336);
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(student.motherName.slice(0, 28), infoX + 114, 336);
  } else {
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("EXAM SESSION:", infoX, 336);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(`${exam.examName} • Session ${exam.session}`, infoX + 114, 336);
  }

  if (hasDob) {
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("DATE OF BIRTH:", infoX + 332, 308);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(formatDobDisplay(student.dateOfBirth), infoX + 440, 308);
  }

  if (hasMother) {
    ctx.fillStyle = "#64748B";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("EXAM SESSION:", infoX + 332, 336);
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(`${exam.examName} • Session ${exam.session}`, infoX + 440, 336);
  }

  // Right Royal Executive Score Box inside Profile Strip
  roundRectPath(ctx, logicalW - 256, 222, 196, 126, 12);
  const scoreGrad = ctx.createLinearGradient(
    logicalW - 256,
    222,
    logicalW - 60,
    348
  );
  scoreGrad.addColorStop(0, "#071829");
  scoreGrad.addColorStop(1, "#0F2942");
  ctx.fillStyle = scoreGrad;
  ctx.fill();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.textAlign = "center";
  const scoreCenterX = logicalW - 158;
  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText("OVERALL PERCENTAGE", scoreCenterX, 245);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 33px sans-serif";
  ctx.fillText(
    exam.enteredCount > 0 ? `${exam.percentage}%` : "Pending",
    scoreCenterX,
    284
  );

  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(
    `Marks: ${exam.totalObtained} / ${exam.totalMax}`,
    scoreCenterX,
    308
  );

  roundRectPath(ctx, scoreCenterX - 74, 316, 148, 22, 6);
  ctx.fillStyle =
    exam.resultStatus === "PASSED"
      ? "rgba(16, 185, 129, 0.25)"
      : "rgba(245, 158, 11, 0.25)";
  ctx.fill();
  ctx.fillStyle = exam.resultStatus === "PASSED" ? "#6EE7B7" : "#FDE68A";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(
    `GRADE ${exam.overallGrade}  •  ${exam.resultStatus}`,
    scoreCenterX,
    331
  );
  ctx.restore();

  // 6. Subject-Wise Statement of Marks Table (y=382)
  const tableTop = 382;
  const tableX = 42;
  const tableW = logicalW - 84; // 996px

  // Table Header Bar
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(tableX, tableTop, tableW, 46);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(tableX, tableTop + 44, tableW, 2);

  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("SUBJECT NAME", tableX + 26, tableTop + 28);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillText("MAX MARKS", tableX + 430, tableTop + 28);
  ctx.fillText("MARKS OBTAINED", tableX + 615, tableTop + 28);
  ctx.fillText("GRADE", tableX + 785, tableTop + 28);
  ctx.fillText("RESULT", tableX + 914, tableTop + 28);
  ctx.restore();

  let rowY = tableTop + 46;

  exam.subjects.forEach((sub, idx) => {
    ctx.fillStyle =
      idx % 2 === 0 ? "rgba(255, 255, 255, 0.88)" : "rgba(248, 250, 252, 0.92)";
    ctx.fillRect(tableX, rowY, tableW, rowH);
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1;
    ctx.strokeRect(tableX, rowY, tableW, rowH);

    // Subject Name (Clean, directly starting from Subject without S.No)
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(sub.subject, tableX + 26, rowY + 31);

    ctx.save();
    ctx.textAlign = "center";

    // Max Marks
    ctx.fillStyle = "#475569";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(String(sub.maxMarks), tableX + 430, rowY + 31);

    // Marks Obtained
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(
      sub.numericMark !== null
        ? `${sub.rawMark} / ${sub.maxMarks}`
        : sub.rawMark,
      tableX + 615,
      rowY + 31
    );

    // Grade Pill
    roundRectPath(ctx, tableX + 761, rowY + 12, 48, 26, 6);
    ctx.fillStyle = "#FEF3C7";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#92400E";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(sub.grade, tableX + 785, rowY + 30);

    // Status Pill
    const statusLabel =
      sub.passed === true
        ? "✓ PASS"
        : sub.passed === false
        ? sub.rawMark === "AB"
          ? "ABSENT"
          : "NEEDS IMP."
        : "PENDING";

    roundRectPath(ctx, tableX + 864, rowY + 12, 100, 26, 13);
    ctx.fillStyle =
      sub.passed === true
        ? "#D1FAE5"
        : sub.passed === false
        ? "#FFE4E6"
        : "#F1F5F9";
    ctx.fill();

    ctx.fillStyle =
      sub.passed === true
        ? "#065F46"
        : sub.passed === false
        ? "#9F1239"
        : "#64748B";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(statusLabel, tableX + 914, rowY + 30);

    ctx.restore();
    rowY += rowH;
  });

  // 7. Grand Total Summary Row
  const totalGrad = ctx.createLinearGradient(
    tableX,
    rowY,
    tableX + tableW,
    rowY + 52
  );
  totalGrad.addColorStop(0, "#FEF3C7");
  totalGrad.addColorStop(0.5, "#FDE68A");
  totalGrad.addColorStop(1, "#FEF3C7");
  ctx.fillStyle = totalGrad;
  ctx.fillRect(tableX, rowY, tableW, 52);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.strokeRect(tableX, rowY, tableW, 52);

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("GRAND TOTAL & OVERALL RESULT", tableX + 24, rowY + 32);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillText(String(exam.totalMax), tableX + 430, rowY + 32);

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(
    `${exam.totalObtained} / ${exam.totalMax} (${exam.percentage}%)`,
    tableX + 615,
    rowY + 32
  );

  roundRectPath(ctx, tableX + 757, rowY + 12, 56, 28, 7);
  ctx.fillStyle = "#0F2942";
  ctx.fill();
  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(exam.overallGrade, tableX + 785, rowY + 31);

  ctx.font = "bold 11px sans-serif";
  const resultLabel = exam.resultStatus;
  const resultPillW = Math.min(
    Math.max(Math.ceil(ctx.measureText(resultLabel).width) + 22, 96),
    154
  );
  const resultPillCenterX = Math.min(tableX + 914, tableX + tableW - resultPillW / 2 - 8);
  roundRectPath(
    ctx,
    resultPillCenterX - resultPillW / 2,
    rowY + 12,
    resultPillW,
    28,
    14
  );
  ctx.fillStyle = exam.resultStatus === "PASSED" ? "#065F46" : "#9F1239";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(resultLabel, resultPillCenterX, rowY + 30, resultPillW - 12);
  ctx.restore();

  rowY += 68;

  // 8. Official Performance Remarks Strip (Clean, no cluttered Grading Scale)
  roundRectPath(ctx, tableX, rowY, tableW, 46, 10);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const remarkText = getRemarksByPercentage(
    exam.percentage,
    exam.resultStatus === "PASSED"
  );
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 14.5px sans-serif";
  ctx.fillText(`PRINCIPAL'S REMARK:  ${remarkText}`, tableX + 20, rowY + 29);

  rowY += 66;

  // 9. Bottom Verification Section: Scannable QR Code + 3 Clean Authority Signature Columns
  // Left QR Verification Box
  roundRectPath(ctx, tableX, rowY, 240, 122, 12);
  ctx.fillStyle = "#F8FAFC";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (qrImg) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(tableX + 12, rowY + 11, 100, 100);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrImg, tableX + 14, rowY + 13, 96, 96);
    ctx.restore();
  }

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 12.5px sans-serif";
  ctx.fillText("SCAN TO VERIFY", tableX + 122, rowY + 38);
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("100% Authentic", tableX + 122, rowY + 58);
  ctx.fillText("EMPHSS Digital", tableX + 122, rowY + 75);
  ctx.fillText("Exam Record", tableX + 122, rowY + 92);

  // 3 Spacious Authority Signature Blocks (Form Teacher, Examination Cell, Principal)
  ctx.save();
  ctx.textAlign = "center";

  // Class Form Teacher
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(325, rowY + 78);
  ctx.lineTo(505, rowY + 78);
  ctx.stroke();
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("Class Form Teacher", 415, rowY + 99);
  ctx.fillStyle = "#64748B";
  ctx.font = "600 12px sans-serif";
  ctx.fillText(`Class ${student.currentClass} • EMPHSS`, 415, rowY + 117);

  // Examination Cell
  ctx.beginPath();
  ctx.moveTo(565, rowY + 78);
  ctx.lineTo(745, rowY + 78);
  ctx.stroke();
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("Examination Cell", 655, rowY + 99);
  ctx.fillStyle = "#64748B";
  ctx.font = "600 12px sans-serif";
  ctx.fillText("EMPHSS Bawli", 655, rowY + 117);

  // Principal Signature Block
  ctx.beginPath();
  ctx.moveTo(805, rowY + 78);
  ctx.lineTo(1015, rowY + 78);
  ctx.stroke();
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 14.5px sans-serif";
  ctx.fillText("Mr. Kafayat Hussain", 910, rowY + 99);
  ctx.fillStyle = "#B45309";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("Principal • EMPHSS Bawli", 910, rowY + 117);
  ctx.restore();

  // 10. Bottom Navy Verification Footer Bar
  const botY = logicalH - 62;
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(32, botY, logicalW - 64, 30);
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(
    `★ OFFICIAL DIGITAL MARKS CERTIFICATE  •  EMPHSS BAWLI (SAAI)${student.referenceId ? `  •  STUDENT ID: ${student.referenceId}` : ""}`,
    48,
    botY + 19
  );
  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(
    `Issued: ${new Date().toLocaleDateString("en-GB").replace(/\//g, "-")}`,
    logicalW - 48,
    botY + 19
  );
  ctx.restore();

  return canvas.toDataURL("image/png", 1.0);
}

export function StudentReportCard({
  referenceId,
  studentView = false,
}: {
  studentView?: boolean;
  referenceId?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<ReportCardStudent | null>(null);
  const [session, setSession] = useState(() => getCurrentAcademicSession());
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const [defaultSubjects, setDefaultSubjects] = useState<string[]>([]);
  const [isStaffViewer, setIsStaffViewer] = useState(false);
  const [exams, setExams] = useState<ExamReportCard[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState<{
    present: number;
    workingDays: number;
    pct: number | null;
  } | null>(null);
  const [boardResults, setBoardResults] = useState<
    Array<{
      session: string;
      boardClass: string;
      stream: string;
      jkboseRollNo: string;
      marksObtained: number;
      maxMarks: number;
      percentage: number;
      division: string;
      resultStatus: string;
      jkboseMeritPosition: string;
    }>
  >([]);
  const examTabs = useMemo(
    () => getExamTabsForSession(session, student?.currentClass),
    [session, student?.currentClass]
  );
  const [selectedExamCode, setSelectedExamCode] = useState<string>(() => {
    const initialTabs = getExamTabsForSession(getCurrentAcademicSession());
    return initialTabs[0]?.code || "U3";
  });
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadResults() {
      setLoading(true);
      try {
        const savedToken =
          typeof window !== "undefined"
            ? window.localStorage.getItem("emphss_student_token")
            : null;
        const params = new URLSearchParams();
        if (studentView) params.set("scope", "student");
        if (referenceId) params.set("referenceId", referenceId);
        if (selectedSession) params.set("session", selectedSession);
        const qs = params.toString();
        const url = qs ? `/api/students/results?${qs}` : "/api/students/results";
        const res = await fetch(url, {
          cache: "no-store",
          headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
        });
        const data = await res.json();
        if (!active) return;
        if (data.student) {
          setStudent(data.student);
          const resolvedSession = data.session || getCurrentAcademicSession();
          setSession(resolvedSession);
          if (Array.isArray(data.availableSessions) && data.availableSessions.length > 0) {
            setAvailableSessions(data.availableSessions);
          } else {
            setAvailableSessions([resolvedSession]);
          }
          setDefaultSubjects(data.defaultSubjects || []);
          setIsStaffViewer(Boolean(data.isStaffViewer));
          setAttendanceSummary(
            data.attendanceSummary && data.attendanceSummary.workingDays > 0
              ? {
                  present: data.attendanceSummary.present,
                  workingDays: data.attendanceSummary.workingDays,
                  pct: data.attendanceSummary.pct,
                }
              : null
          );
          setBoardResults(Array.isArray(data.boardResults) ? data.boardResults : []);
          const tabsForSession = getExamTabsForSession(
            resolvedSession,
            data.student?.currentClass
          );
          const allowedCodes = new Set<string>(tabsForSession.map((t) => t.code));
          const list: ExamReportCard[] = (
            Array.isArray(data.exams) ? data.exams : []
          ).filter((e: ExamReportCard) => allowedCodes.has(e.examName));
          setExams(list);
          // Automatically select the latest published exam (or first exam in session)
          const publishedWithMarks = [...list]
            .reverse()
            .find((e) => e.isPublished && e.enteredCount > 0);
          const anyWithMarks = [...list]
            .reverse()
            .find((e) => e.enteredCount > 0);
          if (publishedWithMarks) {
            setSelectedExamCode(publishedWithMarks.examName);
          } else if (anyWithMarks) {
            setSelectedExamCode(anyWithMarks.examName);
          } else {
            setSelectedExamCode(tabsForSession[0]?.code || "U3");
          }
        }
      } catch {
        // ignore network error
      } finally {
        if (active) setLoading(false);
      }
    }
    loadResults();
    return () => {
      active = false;
    };
  }, [referenceId, selectedSession, studentView]);

  const activeExam: ExamReportCard = useMemo(() => {
    const found = exams.find((e) => e.examName === selectedExamCode);
    if (found) return found;
    const tabMeta = examTabs.find((t) => t.code === selectedExamCode);
    return {
      examName: selectedExamCode,
      examFullLabel: tabMeta
        ? tabMeta.label
        : `Examination (${selectedExamCode})`,
      session,
      isPublished: false,
      publishedAt: null,
      maxMarksPerSubject: 50,
      passMarksPerSubject: 17,
      subjects: defaultSubjects.map((sub) => ({
        subject: sub,
        rawMark: "—",
        numericMark: null,
        maxMarks: 50,
        passed: null,
        grade: "—",
      })),
      enteredCount: 0,
      totalObtained: 0,
      totalMax: defaultSubjects.length * 50,
      percentage: 0,
      overallGrade: "—",
      resultStatus: "IN PROGRESS",
      updatedAt: new Date().toISOString(),
    };
  }, [exams, selectedExamCode, session, defaultSubjects, examTabs]);

  const qrSvgDataUrl = useMemo(() => {
    if (!student || activeExam.enteredCount === 0) return "";
    return generateQrSvgDataUrl(buildReportQrPayload(student, activeExam));
  }, [student, activeExam]);

  async function handleDownloadPng() {
    if (!student) return;
    setDownloading(true);
    try {
      const dataUrl = await renderReportCardCanvasDataUrl(student, activeExam);
      if (!dataUrl) return;
      const filePrefix = student.referenceId
        ? student.referenceId
        : `Class-${student.currentClass.replace(/\s+/g, "")}-Roll-${
            student.rollNumber ?? "X"
          }`;
      const a = document.createElement("a");
      a.download = `${filePrefix}-${student.studentName.replace(
        /\s+/g,
        "_"
      )}-${activeExam.examName}-Marks-Certificate.png`;
      a.href = dataUrl;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  async function handlePrintPdf() {
    if (!student) return;
    setDownloading(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const qrData =
        qrSvgDataUrl ||
        generateQrSvgDataUrl(buildReportQrPayload(student, activeExam));
      const html = buildReportCardPrintHtml(student, activeExam, qrData, origin);
      const win = window.open("", "_blank");
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
      } else {
        window.print();
      }
    } finally {
      setDownloading(false);
    }
  }

  const cceMode =
    isCceSession(session) && !isHigherSecondaryClass(student?.currentClass);
  const unifiedCceCard = useMemo(
    () =>
      cceMode && student
        ? buildUnifiedCceMarksCard(
            exams,
            defaultSubjects,
            session,
            student.currentClass
          )
        : null,
    [cceMode, student, exams, defaultSubjects, session]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-14 text-sm text-slate-500 shadow-xs">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
        Loading Academic Report Card...
      </div>
    );
  }

  if (!student) {
    return null;
  }

  if (cceMode && unifiedCceCard) {
    return (
      <div className="space-y-4">
        {boardResults.length > 0 && (
          <div className="no-print space-y-2.5">
            {boardResults.map((br) => (
              <div
                key={`${br.session}-${br.boardClass}`}
                className="overflow-hidden rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:rounded-3xl sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                      Official JKBOSE Board Result • Session {br.session}
                    </span>
                    <h3 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
                      Class {br.boardClass}
                      {br.stream ? ` (${br.stream})` : ""} Final Board Result
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-amber-300/40 bg-white/10 px-4 py-2.5">
                    <div>
                      <p className="font-heading text-xl font-black text-amber-300">
                        {br.marksObtained} / {br.maxMarks}
                      </p>
                      <p className="text-[11px] font-bold text-slate-200">
                        {br.percentage.toFixed(2)}% • {br.division}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <UnifiedCceMarksCard
          student={student}
          card={unifiedCceCard}
          availableSessions={availableSessions}
          selectedSession={selectedSession || session}
          onSessionChange={setSelectedSession}
          attendanceSummary={attendanceSummary}
          isStaffViewer={isStaffViewer}
        />
      </div>
    );
  }

  const isResultVisible =
    (activeExam.isPublished || isStaffViewer) && activeExam.enteredCount > 0;

  return (
    <div className="space-y-4">
      {/* Exam Selector Tabs (U3 & T2) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Select Examination Term
          </span>
          {availableSessions.length > 1 ? (
            <div className="w-40">
              <CustomSelect
                ariaLabel="Select Academic Session"
                value={selectedSession || session}
                onChange={setSelectedSession}
                size="sm"
                align="right"
                options={availableSessions.map((s) => ({
                  value: s,
                  label: `Session ${s}`,
                }))}
              />
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-amber-700">
              Session {session}
            </span>
          )}
        </div>
        <div
          className={`grid gap-2 ${
            examTabs.length === 1
              ? "grid-cols-1"
              : examTabs.length > 2
              ? "grid-cols-2 sm:grid-cols-4"
              : "grid-cols-2"
          }`}
        >
          {examTabs.map((tab) => {
            const match = exams.find((e) => e.examName === tab.code);
            const hasMarks = (match?.enteredCount ?? 0) > 0;
            const isSelected = selectedExamCode === tab.code;
            return (
              <button
                key={tab.code}
                type="button"
                onClick={() => setSelectedExamCode(tab.code)}
                className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center transition-all ${
                  isSelected
                    ? "bg-[#0F2942] text-white shadow-sm"
                    : hasMarks
                    ? "border border-emerald-200 bg-emerald-50/60 text-[#0F2942] hover:bg-emerald-100/70"
                    : "border border-slate-200/80 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="text-xs font-extrabold sm:text-sm">
                  {tab.label}
                </span>
                {hasMarks && (
                  <span
                    title="Result Published"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isSelected ? "bg-amber-400" : "bg-emerald-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Published JKBOSE Board Result VIP Card (for Class 10th, 11th & 12th) */}
      {boardResults.length > 0 && (
        <div className="no-print space-y-2.5">
          {boardResults.map((br) => (
            <div
              key={`${br.session}-${br.boardClass}`}
              className="overflow-hidden rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:rounded-3xl sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                    Official JKBOSE Board Result • Session {br.session}
                  </span>
                  <h3 className="font-heading mt-1 text-base font-extrabold text-white sm:text-lg">
                    Class {br.boardClass}
                    {br.stream ? ` (${br.stream})` : ""} Final Board Result
                  </h3>
                  {br.jkboseMeritPosition && (
                    <p className="mt-0.5 text-xs font-extrabold text-emerald-300">
                      ★ {br.jkboseMeritPosition}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-amber-300/40 bg-white/10 px-4 py-2.5">
                  <div>
                    <p className="font-heading text-xl font-black text-amber-300">
                      {br.marksObtained} / {br.maxMarks}
                    </p>
                    <p className="text-[11px] font-bold text-slate-200">
                      {br.percentage.toFixed(2)}% • {br.division}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Official Royal Certificate Report Card Container */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#0F2942] bg-white shadow-xl ring-4 ring-amber-400/20">
        {/* Royal Navy & Gold Certificate Header */}
        <div className="relative border-b-4 border-amber-400 bg-gradient-to-r from-[#061524] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full drop-shadow-md sm:h-15 sm:w-15">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Bawli Royal Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[9.5px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                  <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>EMPHSS Bawli • Academic Session {session}</span>
                </p>
                <h2 className="font-heading mt-0.5 text-sm leading-snug font-extrabold text-white sm:text-lg">
                  English Medium Public Higher Secondary School, Bawli
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-400 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942] shadow-2xs sm:text-xs">
                    <Sparkles className="h-3 w-3" />
                    <span>Statement of Marks — {activeExam.examFullLabel}</span>
                  </div>
                  {attendanceSummary && attendanceSummary.pct !== null && (
                    <span className="inline-flex items-center rounded-md border border-emerald-300/40 bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                      Attendance: {attendanceSummary.present}/{attendanceSummary.workingDays} Days ({attendanceSummary.pct}%)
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

        {/* Student Profile Summary Strip + Score Highlights */}
        <div className="border-b border-slate-200 bg-gradient-to-b from-slate-50/90 to-white p-4 sm:p-5">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3.5">
              <div className="flex min-w-0 items-center gap-3.5">
                {/* Strictly render photo box ONLY when student has a photo (no empty photo frame for manual unregistered entries!) */}
                {student.photoData && (
                  <div className="flex h-[72px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-[#0F2942]/5 shadow-xs sm:h-20 sm:w-[68px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={student.photoData}
                      alt={student.studentName}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300 shadow-2xs">
                      Class: {student.currentClass}
                    </span>
                    {student.rollNumber && (
                      <span className="rounded-md border border-amber-400 bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942] shadow-2xs">
                        Roll No: {student.rollNumber}
                      </span>
                    )}
                    {student.referenceId && (
                      <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-bold text-[#0F2942]">
                        {student.referenceId}
                      </span>
                    )}
                  </div>
                  <h3 className="font-heading mt-1 text-base font-extrabold text-[#0F2942] sm:text-xl">
                    {student.studentName}
                  </h3>
                  <div className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-xs text-slate-600 sm:text-sm">
                    {student.fatherName && (
                      <span>
                        Father&apos;s Name:{" "}
                        <strong className="font-extrabold text-[#0F2942]">
                          {student.fatherName}
                        </strong>
                      </span>
                    )}
                    {student.motherName && (
                      <span>
                        Mother&apos;s Name:{" "}
                        <strong className="font-extrabold text-[#0F2942]">
                          {student.motherName}
                        </strong>
                      </span>
                    )}
                    {student.dateOfBirth && (
                      <span>
                        DOB:{" "}
                        <strong className="font-bold text-slate-800">
                          {formatDobDisplay(student.dateOfBirth)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isResultVisible && (
                <div className="hidden shrink-0 items-center gap-2 rounded-2xl border border-amber-300 bg-gradient-to-br from-[#071829] to-[#0F2942] px-4 py-2.5 text-center text-white shadow-sm md:flex">
                  <div>
                    <p className="text-[9.5px] font-extrabold tracking-wider text-amber-300 uppercase">
                      Result Status
                    </p>
                    <p className="font-heading mt-0.5 text-sm font-extrabold text-emerald-300">
                      ✓ {activeExam.resultStatus}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 4 Balanced Score Cards (Marks, Percentage, Grade, Status) */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                  Total Marks
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                  {isResultVisible
                    ? `${activeExam.totalObtained} / ${activeExam.totalMax}`
                    : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                  Percentage
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                  {isResultVisible ? `${activeExam.percentage}%` : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-emerald-800 uppercase">
                  Overall Grade
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-emerald-800 sm:text-lg">
                  {isResultVisible ? activeExam.overallGrade : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#0F2942]/20 bg-[#0F2942] px-3 py-2.5 text-center text-white shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  Final Result
                </p>
                <p className="font-heading mt-0.5 text-xs font-extrabold text-white sm:text-base">
                  {isResultVisible ? activeExam.resultStatus : "PENDING"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Marks Table or Pending / Not Declared State */}
        <div className="relative p-4 sm:p-5">
          {/* Subtle Center Royal Seal Watermark on Live Card */}
          {isResultVisible && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt=""
                className="h-64 w-64 object-contain sm:h-80 sm:w-80"
              />
            </div>
          )}

          {!activeExam.isPublished && !isStaffViewer ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-2xs">
                <Clock className="h-6 w-6" />
              </div>
              <span className="mt-3 inline-block rounded-full bg-amber-200/80 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-950 uppercase">
                {activeExam.examName === "T2"
                  ? "Examination Not Conducted Yet"
                  : "Upcoming Examination • Result Not Declared Yet"}
              </span>
              <h4 className="font-heading mt-2 text-base font-extrabold text-[#0F2942] sm:text-lg">
                {activeExam.examName === "T2"
                  ? "Final / Term 2 Examination (T2) Will Be Conducted After Unit Test 3 (U3)"
                  : activeExam.examName === "Pre-Board"
                    ? "Pre-Board Examination & Result Pending"
                    : "Unit Test 3 (U3) Examination & Result Pending"}
              </h4>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                {activeExam.examName === "T2" ? (
                  <>
                    The <strong>Final / Term 2 Examination (T2)</strong> for
                    Class {student.currentClass} has not been conducted yet.
                    Currently, <strong>Unit Test 3 (U3)</strong> is the upcoming
                    examination. Once T2 is conducted and published by your
                    Class Form Teacher, your official T2 Marks Card will appear
                    here!
                  </>
                ) : activeExam.examName === "Pre-Board" ? (
                  <>
                    The <strong>Pre-Board Examination</strong> for Class{" "}
                    {student.currentClass} is upcoming / awaiting result
                    publication ahead of JKBOSE Annual Board Exams. Once
                    published by your teachers, your Pre-Board Marks Card and
                    Official Board Result will appear right here!
                  </>
                ) : (
                  <>
                    The <strong>Unit Test 3 (U3)</strong> examination for Class{" "}
                    {student.currentClass} is upcoming / awaiting result
                    publication. As soon as your Class Form Teacher publishes the
                    U3 Award Roll, you will receive an instant notification and
                    your official Marks Card will appear here!
                  </>
                )}
              </p>

              {activeExam.subjects.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  {activeExam.subjects.map((s) => (
                    <span
                      key={s.subject}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942]"
                    >
                      {s.subject}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : activeExam.enteredCount === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Clock className="h-5 w-5" />
              </div>
              <h4 className="font-heading mt-2.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                {activeExam.examFullLabel} — No Marks Entered Yet
              </h4>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                No subject marks have been entered in the Class{" "}
                {student.currentClass} Award Roll for this examination yet.
              </p>
            </div>
          ) : (
            <div className="relative z-10 space-y-4">
              {!activeExam.isPublished && isStaffViewer && (
                <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                  <span>
                    🔒 Teacher Draft Preview — Students cannot see this Marks
                    Card until the Form Teacher clicks &ldquo;Publish Result&rdquo;
                    in the Award Roll.
                  </span>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/90 shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] sm:text-sm">
                    <thead className="border-b-2 border-amber-400 bg-[#0F2942] text-[9.5px] font-extrabold tracking-wide text-amber-300 uppercase sm:text-xs sm:tracking-wider">
                      <tr>
                        <th className="px-2 py-2.5 sm:px-4 sm:py-3">Subject</th>
                        <th className="px-1 py-2.5 text-center sm:px-2 sm:py-3">Max</th>
                        <th className="px-1.5 py-2.5 text-center sm:px-2.5 sm:py-3">Obt.</th>
                        <th className="px-1 py-2.5 text-center sm:px-2 sm:py-3">Grade</th>
                        <th className="px-2 py-2.5 text-right sm:px-4 sm:py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeExam.subjects.map((sub) => (
                          <tr
                            key={sub.subject}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="px-2 py-2.5 font-bold text-[#0F2942] sm:px-4 sm:py-3">
                              <div className="flex items-center gap-1.5 sm:gap-2">
                                <BookOpen className="hidden h-3.5 w-3.5 shrink-0 text-amber-600 sm:inline-block" />
                                <span>{sub.subject}</span>
                              </div>
                            </td>
                            <td className="px-1 py-2.5 text-center font-semibold text-slate-500 sm:px-2 sm:py-3">
                              {sub.maxMarks}
                            </td>
                            <td className="whitespace-nowrap px-1.5 py-2.5 text-center font-extrabold text-[#0F2942] sm:px-2.5 sm:py-3">
                              {sub.numericMark !== null
                                ? `${sub.rawMark}/${sub.maxMarks}`
                                : sub.rawMark}
                            </td>
                            <td className="px-1 py-2.5 text-center sm:px-2 sm:py-3">
                              <span className="inline-flex min-w-6 items-center justify-center rounded-md border border-amber-300 bg-amber-100/80 px-1 py-0.5 text-[10px] font-extrabold text-amber-950 sm:min-w-7 sm:px-1.5 sm:text-[11px]">
                                {sub.grade}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right sm:px-4 sm:py-3">
                              {sub.passed === true ? (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-800 sm:gap-1 sm:px-2.5 sm:text-[10.5px]">
                                  <CheckCircle2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                  Pass
                                </span>
                              ) : sub.passed === false ? (
                                <span className="inline-flex items-center rounded-full bg-rose-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-rose-800 sm:px-2.5 sm:text-[10.5px]">
                                  {sub.rawMark === "AB"
                                    ? "Absent"
                                    : "Needs Imp."}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-500 sm:px-2.5 sm:text-[10.5px]">
                                  Pending
                                </span>
                              )}
                            </td>
                          </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-amber-400 bg-gradient-to-r from-amber-50 via-amber-100/70 to-amber-50 font-extrabold text-[#0F2942]">
                        <td className="whitespace-nowrap px-2 py-3 text-[10.5px] uppercase sm:px-4 sm:py-3.5 sm:text-sm">
                          Grand Total
                        </td>
                        <td className="px-1 py-3 text-center sm:px-2 sm:py-3.5">
                          {activeExam.totalMax}
                        </td>
                        <td className="whitespace-nowrap px-1.5 py-3 text-center text-xs text-[#0F2942] sm:px-2.5 sm:py-3.5 sm:text-base">
                          {activeExam.totalObtained}/{activeExam.totalMax}
                        </td>
                        <td className="px-1 py-3 text-center sm:px-2 sm:py-3.5">
                          <span className="rounded-md bg-[#0F2942] px-1.5 py-0.5 text-[10px] text-amber-300 sm:px-2 sm:text-xs">
                            {activeExam.overallGrade}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-right sm:px-4 sm:py-3.5">
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300 shadow-2xs sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[11px]">
                            <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                            {activeExam.percentage}%
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Principal's Remark & Verification Seal Strip */}
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/60 via-white to-amber-50/40 p-3.5 sm:grid-cols-3 sm:items-center sm:p-4">
                <div className="flex items-center gap-3 sm:col-span-2">
                  {qrSvgDataUrl ? (
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrSvgDataUrl}
                        alt="Verification QR Code"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                      <QrCode className="h-7 w-7" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase">
                      <ShieldCheck className="h-3 w-3" />
                      Principal&apos;s Performance Remark
                    </span>
                    <p className="font-heading mt-1 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      {getRemarksByPercentage(
                        activeExam.percentage,
                        activeExam.resultStatus === "PASSED"
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Scan QR code to verify authentic EMPHSS examination marks.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-amber-200/60 pt-2.5 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0">
                  <span className="rounded-full border border-amber-400 bg-amber-100 px-3 py-1 text-[10.5px] font-extrabold text-amber-950">
                    ★ Official Seal Verified
                  </span>
                  <p className="mt-1 text-[11px] font-bold text-[#0F2942]">
                    Mr. Kafayat Hussain (Principal)
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Verification Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#0F2942] px-4 py-3 text-[11px] text-white sm:px-6">
          <span className="flex items-center gap-1.5 font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Official Digital Marks Certificate • EMPHSS Bawli
          </span>
          <span className="font-semibold text-slate-200">
            Synced with Class {student.currentClass} Award Roll
          </span>
        </div>
      </div>

      {/* Download PNG & Print PDF Action Buttons (Exact same colors as ID Card buttons) */}
      {isResultVisible && (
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
                ? "Preparing Certificate..."
                : `Download ${activeExam.examName} Marks Certificate (PNG)`}
            </span>
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handlePrintPdf}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#163B5E] disabled:opacity-60"
          >
            <Printer className="h-4 w-4 text-amber-400" />
            <span>Print / Save Marks Certificate (PDF)</span>
          </button>
        </div>
      )}
    </div>
  );
}
