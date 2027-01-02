"use client";

import { useEffect, useMemo, useState } from "react";
import { generateQrSvgDataUrl } from "@/lib/qr-code";
import { buildStudentVerifyUrl, buildTeacherVerifyUrl } from "@/lib/id-verify";
import {
  Award,
  BadgeCheck,
  Download,
  Printer,
  QrCode,
  RotateCw,
  ShieldCheck,
  User,
} from "lucide-react";

const PRINCIPAL_GOLD_SIGNATURE_SRC = "/principal-signature-gold.png?v=1";
const PRINCIPAL_NAVY_SIGNATURE_SRC = "/principal-signature-navy.png?v=1";
// Pilot test strictly on Nusrat Kouser (EMPHSS-007, Class 12th Arts) Back Side only until Admin approves all students
const STUDENT_SIGNATURE_PILOT_IDS = new Set(["EMPHSS-007"]);

function showStudentPrincipalSignature(card: IdCardData): boolean {
  return (
    card.type === "student" &&
    STUDENT_SIGNATURE_PILOT_IDS.has((card.idNumber || "").trim().toUpperCase())
  );
}

export interface IdCardData {
  type: "student" | "teacher";
  idNumber: string;
  name: string;
  photoData: string | null;
  primaryBadge: string;
  sessionOrRole: string;
  fields: { label: string; value: string }[];
}

function isPrincipalCard(card: IdCardData): boolean {
  if (card.type !== "teacher") return false;
  const roleText = `${card.sessionOrRole} ${card.primaryBadge} ${card.fields
    .map((f) => f.value)
    .join(" ")}`.toLowerCase();
  return (
    /\bprincipal\b/.test(roleText) && !/\bvice\s*principal\b/.test(roleText)
  );
}

function cleanPrimarySubject(raw: string, isNonTeaching: boolean): string {
  const first = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)[0] || "";
  if (!first) return "";
  if (
    isNonTeaching ||
    /institutional\s+leadership|school\s+office|administration|general\s+faculty|all\s+wings|awaiting/i.test(
      first
    )
  ) {
    return "";
  }
  return first;
}

function formatTeacherRoleTitle(
  principal: boolean,
  designation: string,
  primarySubject: string
): string {
  if (principal) return "Principal";
  const isSpecialOffice =
    /accountant|fee|record|office|admin|driver|peon|clerk|vice\s*principal|coordinator/i.test(
      designation
    );
  if (!isSpecialOffice && primarySubject) {
    const clean = primarySubject.trim();
    if (/teacher|faculty|lecturer|instructor/i.test(clean)) return clean;
    return `${clean} Teacher`;
  }
  return designation || "Teaching Faculty";
}

function extractTeacherDetails(card: IdCardData) {
  const findVal = (pattern: RegExp) =>
    card.fields.find((f) => pattern.test(f.label))?.value?.trim() || "";

  const principal = isPrincipalCard(card);
  const designation =
    findVal(/designation|role/i) ||
    card.sessionOrRole ||
    (principal ? "Principal" : "Teaching Faculty");
  const isNonTeaching =
    principal ||
    /accountant|fee|record|office|admin|driver|peon|clerk/i.test(designation);
  const primarySubject = cleanPrimarySubject(
    findVal(/primary\s*subject|subject/i),
    isNonTeaching
  );
  const roleTitle = formatTeacherRoleTitle(
    principal,
    designation,
    primarySubject
  );
  const qualification =
    findVal(/qualification/i) || card.primaryBadge || "Faculty";
  const fatherName = findVal(/father/i) || "—";
  const mobile = findVal(/mobile|phone|contact/i) || "—";
  const address = findVal(/address|village/i) || "Bawli";

  return {
    principal,
    designation,
    primarySubject,
    roleTitle,
    qualification,
    fatherName,
    mobile,
    address,
  };
}

function extractStudentDetails(card: IdCardData) {
  const findVal = (pattern: RegExp, fallbackIdx: number) => {
    const matched = card.fields.find((f) => pattern.test(f.label));
    if (matched) return matched.value?.trim() || "—";
    return card.fields[fallbackIdx]?.value?.trim() || "—";
  };

  const badgeParts = card.primaryBadge
    .split("•")
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    classLabel: badgeParts[0] || card.primaryBadge || "Student",
    rollLabel: badgeParts[1] || "",
    fatherName: findVal(/father/i, 0),
    motherName: findVal(/mother/i, 1),
    dob: findVal(/birth|dob/i, 2),
    mobile: findVal(/mobile|phone|contact/i, 3),
    address: findVal(/address/i, 4),
    transport: findVal(/transport|route/i, 5),
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function buildQrPayload(card: IdCardData): string {
  // Live official verification URLs on https://emphss.in:
  // - Student scans enforce Child Privacy Shield (mobile/DOB/address hidden from public; unlocked for logged-in Staff!)
  // - Teacher scans show live updated Classes & Form Teacher allocation without reprinting the card!
  if (card.type === "teacher") {
    return buildTeacherVerifyUrl(card.idNumber);
  }
  return buildStudentVerifyUrl(card.idNumber);
}

function getBackRules(card: IdCardData): string[] {
  if (isPrincipalCard(card)) {
    return [
      "Official Head of Institution & Chief Executive Identity Card of EMPHSS Bawli.",
      "Authorized across all academic, administrative, and examination wings (Nursery–12th).",
      "Scan the official QR verification code on the left to verify credentials.",
      "English Medium Public Higher Secondary School (EMPHSS), Bawli.",
    ];
  }
  if (card.type === "teacher") {
    return [
      "This card is for official faculty & staff identification within school premises.",
      "Strictly non-transferable and valid for active EMPHSS staff members only.",
      "Must be carried during school hours and official school duties.",
      "In case of loss, report immediately to the School Administration.",
    ];
  }
  return [
    "Every student must wear this ID card daily inside school & transport.",
    "This card is strictly non-transferable and must be produced on demand.",
    "Keep the card clean and do not fold or scratch the QR verification code.",
    "In case of loss, report immediately to your Class Form Teacher.",
  ];
}

function drawImageCover(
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
    // Slight upper bias (0.2) so top of head/face is never cropped on portraits
    sy = (ih - sh) * 0.2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight = "800"
): string {
  let size = startSize;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 0.5;
    ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
  }
  return ctx.font;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;
  let line = "";
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        let trimmed = line;
        while (
          trimmed.length > 3 &&
          ctx.measureText(`${trimmed}…`).width > maxWidth
        ) {
          trimmed = trimmed.slice(0, -1);
        }
        ctx.fillText(`${trimmed}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function drawFrontSide(
  ctx: CanvasRenderingContext2D,
  card: IdCardData,
  photoImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
  offsetY = 0
) {
  const principal = isPrincipalCard(card);
  const isTeacher = card.type === "teacher";
  ctx.save();
  ctx.translate(0, offsetY);

  if (isTeacher) {
    // FULL ROYAL OBSIDIAN-NAVY & METALLIC GOLD EXECUTIVE VIP FACULTY ID CARD
    // Instantly distinguishable from White Student ID Cards + 14:1 High-Contrast Pure White & Gold Print Clarity!
    const td = extractTeacherDetails(card);

    // Subtle executive elevation shadow on PNG print sheet
    ctx.save();
    ctx.shadowColor = "rgba(6, 21, 38, 0.22)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#081C30";
    ctx.fill();
    ctx.restore();

    // Clip to smooth CR80 PVC rounded corners
    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    // Full Royal Obsidian-Navy Executive Canvas (Instantly VIP Faculty!)
    const bgGrad = ctx.createLinearGradient(0, 0, 960, 580);
    if (principal) {
      bgGrad.addColorStop(0, "#040D18");
      bgGrad.addColorStop(0.55, "#0A1E33");
      bgGrad.addColorStop(1, "#1D1A0E");
    } else {
      bgGrad.addColorStop(0, "#061626");
      bgGrad.addColorStop(0.55, "#0D2742");
      bgGrad.addColorStop(1, "#14385A");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Subtle Warm Royal Gold Shimmer Glow (Top-Right & Bottom-Left)
    const topGlow = ctx.createRadialGradient(845, 72, 10, 845, 72, 330);
    topGlow.addColorStop(0, principal ? "rgba(251, 191, 36, 0.22)" : "rgba(251, 191, 36, 0.14)");
    topGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, 960, 580);

    const botGlow = ctx.createRadialGradient(110, 520, 10, 110, 520, 260);
    botGlow.addColorStop(0, "rgba(56, 189, 248, 0.08)");
    botGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = botGlow;
    ctx.fillRect(0, 0, 960, 580);

    // Deep Midnight Executive Header Band (y = 0..128)
    const hdrGrad = ctx.createLinearGradient(0, 0, 960, 128);
    if (principal) {
      hdrGrad.addColorStop(0, "#030A13");
      hdrGrad.addColorStop(0.6, "#081B2E");
      hdrGrad.addColorStop(1, "#3B2706");
    } else {
      hdrGrad.addColorStop(0, "#040F1B");
      hdrGrad.addColorStop(0.6, "#091E34");
      hdrGrad.addColorStop(1, "#11304E");
    }
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, 960, 128);

    // Metallic Gold Foil Triple-Tone Divider under Header
    const goldBar = ctx.createLinearGradient(0, 0, 960, 0);
    goldBar.addColorStop(0, "#B45309");
    goldBar.addColorStop(0.28, "#F59E0B");
    goldBar.addColorStop(0.5, "#FEF08A");
    goldBar.addColorStop(0.72, "#F59E0B");
    goldBar.addColorStop(1, "#B45309");
    ctx.fillStyle = goldBar;
    ctx.fillRect(0, 128, 960, 4.5);

    // Circular White & Metallic Gold Crest Medallion (Crisp in Print!)
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(68, 64, 41, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#FBBF24";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(68, 64, 37.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 30.5, 26.5, 75, 75);
      ctx.restore();
    }

    const hdrTextX = logoImg ? 126 : 36;
    const hdrMaxW = 572;

    // Clean Editorial Gold Header Kicker (No Clunky Button Pill)
    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '900 13px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  EMPHSS BAWLI  •  HEAD OF INSTITUTION"
        : "★  EMPHSS BAWLI  •  OFFICIAL FACULTY IDENTITY",
      hdrTextX,
      39
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      "English Medium Public Higher Secondary School",
      hdrMaxW,
      25.5,
      19.5,
      "900"
    );
    ctx.fillText(
      "English Medium Public Higher Secondary School",
      hdrTextX,
      74
    );

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "Bawli  •  Principal Executive Credential"
        : "Bawli  •  Official Faculty & Staff Identity",
      hdrTextX,
      102
    );

    // Executive Gold-Framed Monogram ID Plate (Top-Right)
    drawRoundedRectPath(ctx, 718, 26, 210, 74, 14);
    ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(principal ? "PRINCIPAL ID" : "FACULTY ID", 823, 50);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, card.idNumber, 186, 24, 17, "900");
    ctx.fillText(card.idNumber, 823, 83);
    ctx.restore();

    // Left VIP Portrait Column — Luminous Double Gold-and-White Framed Portrait
    drawRoundedRectPath(ctx, 30, 154, 214, 258, 18);
    ctx.fillStyle = "rgba(251, 191, 36, 0.12)";
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawRoundedRectPath(ctx, 36, 160, 202, 246, 14);
    ctx.fillStyle = "#133250";
    ctx.fill();

    if (photoImg) {
      ctx.save();
      drawRoundedRectPath(ctx, 36, 160, 202, 246, 14);
      ctx.clip();
      drawImageCover(ctx, photoImg, 36, 160, 202, 246);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#CBD5E1";
      ctx.font =
        '800 18px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("FACULTY PHOTO", 137, 290);
      ctx.restore();
    }

    drawRoundedRectPath(ctx, 36, 160, 202, 246, 14);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Solid Brushed Gold VIP Title Ribbon below Portrait (2-line smart stack for crisp 360 DPI print!)
    const ribbonFullText = principal
      ? "★  PRINCIPAL"
      : td.roleTitle.toUpperCase();
    const shouldStackSubject =
      !principal && Boolean(td.primarySubject) && ribbonFullText.length > 16;
    const ribbonH = shouldStackSubject ? 50 : 42;
    const pillGrad = ctx.createLinearGradient(30, 422, 244, 422 + ribbonH);
    pillGrad.addColorStop(0, "#F59E0B");
    pillGrad.addColorStop(0.5, "#FDE047");
    pillGrad.addColorStop(1, "#F59E0B");
    drawRoundedRectPath(ctx, 30, 422, 214, ribbonH, 12);
    ctx.fillStyle = pillGrad;
    ctx.fill();
    ctx.strokeStyle = "#FEF3C7";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#061526";
    if (shouldStackSubject) {
      const subjUpper = td.primarySubject.toUpperCase();
      ctx.font = fitFontSize(ctx, subjUpper, 196, 14, 10.5, "900");
      ctx.fillText(subjUpper, 137, 444);
      ctx.font =
        '900 10.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("★  SUBJECT TEACHER", 137, 462);
    } else {
      ctx.font = fitFontSize(ctx, ribbonFullText, 196, 15, 11, "900");
      ctx.fillText(ribbonFullText, 137, 449);
    }

    // Luminous Champagne Gold Qualification below Ribbon
    ctx.fillStyle = "#FDE68A";
    ctx.font = fitFontSize(
      ctx,
      td.qualification.toUpperCase(),
      210,
      15.5,
      11.5,
      "800"
    );
    ctx.fillText(
      td.qualification.toUpperCase(),
      137,
      shouldStackSubject ? 498 : 492
    );
    ctx.restore();

    // Subtle Gold Vertical Hairline separating Portrait from Executive Dossier
    ctx.fillStyle = "rgba(251, 191, 36, 0.36)";
    ctx.fillRect(268, 156, 1.5, 354);

    // Right Executive Dossier (Pure White #FFFFFF + Luminous Gold #FCD34D on Full Royal Navy)
    const rx = 294;
    const rMaxW = 634;

    ctx.fillStyle = "#FBBF24";
    ctx.font =
      '900 13px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  HEAD OF INSTITUTION  •  PRINCIPAL"
        : `★  ${td.roleTitle.toUpperCase()}  •  EMPHSS BAWLI`,
      rx,
      172,
      rMaxW
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      card.name.toUpperCase(),
      rMaxW,
      35,
      23,
      "900"
    );
    ctx.fillText(card.name.toUpperCase(), rx, 212, rMaxW);

    // Signature Metallic Gold Gradient Accent Rule under Name
    const nameRule = ctx.createLinearGradient(rx, 0, rx + rMaxW, 0);
    nameRule.addColorStop(0, "#FBBF24");
    nameRule.addColorStop(0.35, "rgba(251, 191, 36, 0.55)");
    nameRule.addColorStop(1, "rgba(255, 255, 255, 0.08)");
    ctx.fillStyle = nameRule;
    ctx.fillRect(rx, 227, rMaxW, 2.5);

    // Row 1: Two Permanent Executive Columns (Primary Subject or Designation | Qualification)
    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(rx, 248, 4, 52);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      td.primarySubject ? "PRIMARY SUBJECT" : "DESIGNATION",
      rx + 14,
      265
    );
    ctx.fillStyle = "#FFFFFF";
    const row1LeftVal = (
      td.primarySubject || td.designation
    ).toUpperCase();
    ctx.font = fitFontSize(ctx, row1LeftVal, 286, 21.5, 14.5, "900");
    ctx.fillText(row1LeftVal, rx + 14, 294);

    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(618, 248, 4, 52);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("QUALIFICATION", 632, 265);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, td.qualification.toUpperCase(), 292, 22, 15, "900");
    ctx.fillText(td.qualification.toUpperCase(), 632, 294);

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(rx, 316, rMaxW, 1.2);

    // Row 2: Two Permanent Columns (Father's Name | Official Mobile)
    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(rx, 336, 4, 52);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("FATHER'S NAME", rx + 14, 353);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, td.fatherName.toUpperCase(), 286, 21, 14.5, "900");
    ctx.fillText(td.fatherName.toUpperCase(), rx + 14, 382);

    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(618, 336, 4, 52);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("OFFICIAL MOBILE", 632, 353);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, td.mobile, 292, 22, 16, "900");
    ctx.fillText(td.mobile, 632, 382);

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(rx, 406, rMaxW, 1.2);

    // Row 3: Full-Width Permanent Residential Address (2-Line Safe Wrap — Pure White!)
    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(rx, 424, 4, 64);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("RESIDENTIAL ADDRESS", rx + 14, 441);
    ctx.fillStyle = "#FFFFFF";
    ctx.font =
      '800 19px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    drawWrappedText(ctx, td.address.toUpperCase(), rx + 14, 469, rMaxW - 18, 24, 2);

    // Bottom Midnight Navy & Metallic Gold Executive Verification Strip (y = 532..580)
    ctx.fillStyle = "#040E1A";
    ctx.fillRect(0, 532, 960, 48);
    ctx.fillStyle = goldBar;
    ctx.fillRect(0, 532, 960, 2.5);

    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '800 14px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  EMPHSS BAWLI  •  HEAD OF INSTITUTION EXECUTIVE ID"
        : "★  EMPHSS BAWLI  •  OFFICIAL VERIFIED FACULTY ID",
      34,
      562
    );
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.font =
      '800 14px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Issuing Authority: Principal", 926, 562);
    ctx.restore();

    ctx.restore();

    // Executive Double Metallic Gold Outer Frame
    drawRoundedRectPath(ctx, 2, 2, 956, 576, 24);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 4;
    ctx.stroke();

    drawRoundedRectPath(ctx, 8, 8, 944, 564, 19);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // NEAT, CLEAN, BOX-FREE OFFICIAL STUDENT ID CARD (Pure White Surface + Royal Navy & Gold Theme)
    const sd = extractStudentDetails(card);

    // Subtle card elevation shadow on the PNG sheet
    ctx.save();
    ctx.shadowColor = "rgba(15, 41, 66, 0.10)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    // Clip entire card cleanly to rounded CR80 PVC corners
    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    // Pure White Card Surface
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 580);

    // Royal Navy Header Banner (y = 0..124)
    const stuHdrGrad = ctx.createLinearGradient(0, 0, 960, 124);
    stuHdrGrad.addColorStop(0, "#081C30");
    stuHdrGrad.addColorStop(0.55, "#0F2942");
    stuHdrGrad.addColorStop(1, "#163B5E");
    ctx.fillStyle = stuHdrGrad;
    ctx.fillRect(0, 0, 960, 124);

    // Crisp Metallic Gold Accent Bar under Header
    const stuGoldBar = ctx.createLinearGradient(0, 0, 960, 0);
    stuGoldBar.addColorStop(0, "#D97706");
    stuGoldBar.addColorStop(0.5, "#FBBF24");
    stuGoldBar.addColorStop(1, "#D97706");
    ctx.fillStyle = stuGoldBar;
    ctx.fillRect(0, 124, 960, 4.5);

    // Circular White & Gold Crest Medallion
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(68, 62, 41, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#FBBF24";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(68, 62, 37.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 30.5, 24.5, 75, 75);
      ctx.restore();
    }

    const stuHdrX = logoImg ? 124 : 34;
    const hdrMaxTextW = 598;

    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '800 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "EMPHSS BAWLI  •  OFFICIAL STUDENT IDENTITY CARD",
      stuHdrX,
      39
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      "English Medium Public Higher Secondary School",
      hdrMaxTextW,
      25.5,
      20,
      "900"
    );
    ctx.fillText(
      "English Medium Public Higher Secondary School",
      stuHdrX,
      72
    );

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 16px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Bawli  •  ${card.sessionOrRole}`, stuHdrX, 101);

    // Clean Open Top-Right Student ID (No Clunky Box — Subtle Vertical Gold Hairline Only)
    ctx.fillStyle = "rgba(251, 191, 36, 0.42)";
    ctx.fillRect(744, 26, 1.5, 72);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("STUDENT ID", 928, 49);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, card.idNumber, 172, 23, 16.5, "900");
    ctx.fillText(card.idNumber, 928, 83);
    ctx.restore();

    // Left Portrait Frame (Smooth Rounded Corners — No Harsh Square Box)
    drawRoundedRectPath(ctx, 34, 152, 206, 256, 16);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();

    if (photoImg) {
      ctx.save();
      drawRoundedRectPath(ctx, 34, 152, 206, 256, 16);
      ctx.clip();
      drawImageCover(ctx, photoImg, 34, 152, 206, 256);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#64748B";
      ctx.font =
        '800 19px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("PHOTO", 137, 286);
      ctx.restore();
    }

    drawRoundedRectPath(ctx, 34, 152, 206, 256, 16);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Clean Open Class & Roll No. Typography Below Portrait (Zero Heavy Dark Box!)
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(
      ctx,
      sd.classLabel.toUpperCase(),
      204,
      19.5,
      14,
      "900"
    );
    ctx.fillText(
      sd.classLabel.toUpperCase(),
      137,
      sd.rollLabel ? 444 : 462
    );

    if (sd.rollLabel) {
      ctx.fillStyle = "#F59E0B";
      ctx.fillRect(111, 456, 52, 2.5);

      ctx.fillStyle = "#B45309";
      ctx.font = fitFontSize(
        ctx,
        sd.rollLabel.toUpperCase(),
        204,
        18,
        13.5,
        "800"
      );
      ctx.fillText(sd.rollLabel.toUpperCase(), 137, 486);
    }
    ctx.restore();

    // Clean Vertical Hairline Separating Portrait from Student Details
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(266, 152, 1.5, 364);

    // Right Open Editorial Column (Pure White — Zero Gray Zebra Boxes!)
    const rightX = 294;
    const rightMaxW = 634; // x = 294..928

    // 1. Student Full Name — Primary Focal Point
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("STUDENT NAME", rightX, 166);

    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(
      ctx,
      card.name.toUpperCase(),
      rightMaxW,
      33,
      22,
      "900"
    );
    ctx.fillText(card.name.toUpperCase(), rightX, 203, rightMaxW);

    // Fine Gold + Slate Hairline under Student Name
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rightX, 218, 88, 3);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rightX + 88, 219, rightMaxW - 88, 1.2);

    // 2. Father's Name — Open Full-Width High-Clarity Row
    const parentValX = 446;
    const parentValMaxW = 928 - parentValX;

    ctx.fillStyle = "#475569";
    ctx.font =
      '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Father's Name", rightX, 261);

    ctx.fillStyle = "#0B192C";
    ctx.font = fitFontSize(ctx, sd.fatherName, parentValMaxW, 24, 17, "800");
    ctx.fillText(sd.fatherName, parentValX, 262, parentValMaxW);

    ctx.fillStyle = "#EEF2F6";
    ctx.fillRect(rightX, 283, rightMaxW, 1.2);

    // 3. Mother's Name — Open Full-Width High-Clarity Row
    ctx.fillStyle = "#475569";
    ctx.font =
      '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Mother's Name", rightX, 324);

    ctx.fillStyle = "#0B192C";
    ctx.font = fitFontSize(ctx, sd.motherName, parentValMaxW, 24, 17, "800");
    ctx.fillText(sd.motherName, parentValX, 325, parentValMaxW);

    ctx.fillStyle = "#EEF2F6";
    ctx.fillRect(rightX, 346, rightMaxW, 1.2);

    // 4. Date of Birth & Parent Mobile — Clean Open Two-Column Split
    ctx.fillStyle = "#64748B";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("DATE OF BIRTH", rightX, 376);
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(ctx, sd.dob, 298, 20.5, 15, "800");
    ctx.fillText(sd.dob, rightX, 407);

    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(608, 362, 1.2, 54);

    ctx.fillStyle = "#64748B";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("PARENT MOBILE", 628, 376);
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(ctx, sd.mobile, 296, 21, 15.5, "800");
    ctx.fillText(sd.mobile, 628, 407);

    ctx.fillStyle = "#EEF2F6";
    ctx.fillRect(rightX, 428, rightMaxW, 1.2);

    // 5. Residential Address & Transport — Clean Open Two-Column Split
    ctx.fillStyle = "#64748B";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("ADDRESS", rightX, 458);
    ctx.fillStyle = "#0F172A";
    ctx.font = fitFontSize(ctx, sd.address, 402, 19.5, 14.5, "700");
    ctx.fillText(sd.address, rightX, 489);

    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(712, 444, 1.2, 54);

    ctx.fillStyle = "#64748B";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("TRANSPORT", 730, 458);
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(ctx, sd.transport, 196, 19.5, 14, "800");
    ctx.fillText(sd.transport, 730, 489);

    // Slim Royal Navy Bottom Strip (y = 538..580)
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 538, 960, 42);
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 538, 960, 2.5);

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "Official Verified Student Identity Card  •  EMPHSS Bawli",
      34,
      564
    );

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.font =
      '800 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Issuing Authority: Principal", 928, 564);
    ctx.restore();

    ctx.restore();

    // Crisp Rounded Outer Card Border
    drawRoundedRectPath(ctx, 1.25, 1.25, 957.5, 577.5, 24);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBackSide(
  ctx: CanvasRenderingContext2D,
  card: IdCardData,
  qrImg: HTMLImageElement | null,
  offsetY = 0,
  principalSigImg: HTMLImageElement | null = null
) {
  const principal = isPrincipalCard(card);
  const isTeacher = card.type === "teacher";
  ctx.save();
  ctx.translate(0, offsetY);

  if (isTeacher) {
    // FULL ROYAL OBSIDIAN-NAVY & METALLIC GOLD VIP TEACHER BACK SIDE (Ultra-Crisp Pure White & Gold Text + White QR)
    const td = extractTeacherDetails(card);

    ctx.save();
    ctx.shadowColor = "rgba(6, 21, 38, 0.22)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#081C30";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    const bgGrad = ctx.createLinearGradient(0, 0, 960, 580);
    if (principal) {
      bgGrad.addColorStop(0, "#040D18");
      bgGrad.addColorStop(0.55, "#0A1E33");
      bgGrad.addColorStop(1, "#1D1A0E");
    } else {
      bgGrad.addColorStop(0, "#061626");
      bgGrad.addColorStop(0.55, "#0D2742");
      bgGrad.addColorStop(1, "#14385A");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Top Midnight Navy & Gold Header Bar
    ctx.fillStyle = "#040F1B";
    ctx.fillRect(0, 0, 960, 60);
    const goldLine = ctx.createLinearGradient(0, 0, 960, 0);
    goldLine.addColorStop(0, "#B45309");
    goldLine.addColorStop(0.5, "#FEF08A");
    goldLine.addColorStop(1, "#B45309");
    ctx.fillStyle = goldLine;
    ctx.fillRect(0, 60, 960, 3.5);

    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '900 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  EMPHSS BAWLI  •  EXECUTIVE PRINCIPAL VERIFICATION"
        : "★  EMPHSS BAWLI  •  OFFICIAL FACULTY VERIFICATION",
      34,
      38
    );

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.font =
      '900 16.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 926, 38);
    ctx.restore();

    // Left Crisp Pure-White QR Card framed in Metallic Gold (Instant Scan in Print!)
    drawRoundedRectPath(ctx, 44, 96, 232, 232, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 3;
    ctx.stroke();

    if (qrImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, 58, 110, 204, 204);
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '900 16px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("SCAN TO VERIFY", 160, 362);
    ctx.fillStyle = "#E2E8F0";
    ctx.font =
      '700 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal ? "Executive Credential" : "Official Faculty Record",
      160,
      386
    );

    drawRoundedRectPath(ctx, 74, 404, 172, 34, 10);
    ctx.fillStyle = "#F59E0B";
    ctx.fill();
    ctx.fillStyle = "#061526";
    ctx.font =
      '900 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 160, 426);
    ctx.restore();

    // Vertical Gold-Tinted Divider
    ctx.fillStyle = "rgba(251, 191, 36, 0.32)";
    ctx.fillRect(306, 94, 1.5, 418);

    // Right Column: Pure White Cardholder Summary + Guidelines
    const rx = 338;
    const rMaxW = 924 - rx;

    ctx.fillStyle = "#FBBF24";
    ctx.font =
      '900 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("FACULTY CARDHOLDER SUMMARY", rx, 104);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      `${card.name.toUpperCase()}  •  ${td.roleTitle.toUpperCase()}`,
      rMaxW,
      20.5,
      14.5,
      "900"
    );
    ctx.fillText(
      `${card.name.toUpperCase()}  •  ${td.roleTitle.toUpperCase()}`,
      rx,
      132,
      rMaxW
    );

    ctx.fillStyle = "#FDE68A";
    ctx.font = fitFontSize(
      ctx,
      `Qualification: ${card.primaryBadge}   •   Contact: ${td.mobile}`,
      rMaxW,
      15.5,
      12.5,
      "700"
    );
    ctx.fillText(
      `Qualification: ${card.primaryBadge}   •   Contact: ${td.mobile}`,
      rx,
      158,
      rMaxW
    );

    ctx.fillStyle = "#FBBF24";
    ctx.fillRect(rx, 176, 88, 2.5);
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(rx + 88, 177, rMaxW - 88, 1.2);

    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '900 16.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "EXECUTIVE AUTHORITY & VERIFICATION"
        : "OFFICIAL FACULTY & STAFF GUIDELINES",
      rx,
      208
    );

    const rules = getBackRules(card);
    let ry = 240;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#FBBF24";
      ctx.font =
        '900 17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${idx + 1}.`, rx, ry);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFontSize(ctx, rule, rMaxW - 30, 16.5, 13.5, "600");
      ctx.fillText(rule, rx + 28, ry);
      ry += 38;
    });

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(rx, 384, rMaxW, 1.3);

    // Left bottom institutional notice
    ctx.fillStyle = "#CBD5E1";
    ctx.font =
      '600 13px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Official Institutional Property", rx, 492);
    ctx.fillStyle = "#E2E8F0";
    ctx.font =
      '700 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("EMPHSS Bawli • Verified Faculty ID", rx, 513);

    // Right Executive Principal Royal Gold Signature Block (ALL Teacher ID Cards)
    const sigCenterX = 824;
    if (principalSigImg && principalSigImg.naturalWidth > 0 && principalSigImg.naturalHeight > 0) {
      const aspect = principalSigImg.naturalWidth / principalSigImg.naturalHeight;
      const maxW = 166;
      const maxH = 82;
      let drawW = maxW;
      let drawH = drawW / aspect;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * aspect;
      }
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
      ctx.drawImage(
        principalSigImg,
        sigCenterX - drawW / 2,
        482 - drawH,
        drawW,
        drawH
      );
      ctx.restore();
    }

    ctx.fillStyle = "rgba(251, 191, 36, 0.58)";
    ctx.fillRect(sigCenterX - 98, 487, 196, 1.4);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FCD34D";
    ctx.font =
      '900 14.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Principal, EMPHSS Bawli", sigCenterX, 511);
    ctx.restore();

    // Bottom Midnight Navy & Gold Edge
    ctx.fillStyle = "#040E1A";
    ctx.fillRect(0, 544, 960, 36);
    ctx.fillStyle = goldLine;
    ctx.fillRect(0, 544, 960, 2.5);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 12.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "English Medium Public Higher Secondary School, Bawli",
      34,
      568
    );

    ctx.restore();

    drawRoundedRectPath(ctx, 2, 2, 956, 576, 24);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 4;
    ctx.stroke();

    drawRoundedRectPath(ctx, 8, 8, 944, 564, 19);
    ctx.strokeStyle = "rgba(253, 224, 71, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // Neat, Clean, Box-Free Student Back Side (White + Royal Navy + Gold)
    const sd = extractStudentDetails(card);

    ctx.save();
    ctx.shadowColor = "rgba(15, 41, 66, 0.10)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 580);

    // Slim Royal Navy Header Strip on Back Side
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 0, 960, 56);
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 56, 960, 3.5);

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "EMPHSS BAWLI  •  STUDENT IDENTITY VERIFICATION (BACK SIDE)",
      34,
      35
    );

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.font =
      '900 16px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 926, 35);
    ctx.restore();

    // Open Left QR Column (No Heavy Outer Box — Clean Quiet Zone Only)
    drawRoundedRectPath(ctx, 48, 102, 224, 224, 16);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (qrImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrImg, 62, 116, 196, 196);
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#0F2942";
    ctx.font =
      '900 15.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("SCAN TO VERIFY", 160, 358);
    ctx.fillStyle = "#64748B";
    ctx.font =
      '600 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Official Student Record", 160, 381);
    ctx.fillStyle = "#0F2942";
    ctx.font =
      '800 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 160, 412);
    ctx.restore();

    // Clean Vertical Hairline Divider
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(306, 94, 1.5, 418);

    // Right Open Column: Cardholder Summary + Guidelines
    const hasStudentSig = showStudentPrincipalSignature(card);
    const rx = 338;
    const rMaxW = 924 - rx;

    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("CARDHOLDER SUMMARY", rx, hasStudentSig ? 104 : 112);

    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(
      ctx,
      `${card.name.toUpperCase()}  •  ${card.primaryBadge}`,
      rMaxW,
      20.5,
      15,
      "900"
    );
    ctx.fillText(
      `${card.name.toUpperCase()}  •  ${card.primaryBadge}`,
      rx,
      hasStudentSig ? 132 : 142,
      rMaxW
    );

    ctx.fillStyle = "#1E293B";
    ctx.font = fitFontSize(
      ctx,
      `Father: ${sd.fatherName}   •   Mother: ${sd.motherName}`,
      rMaxW,
      16.5,
      13,
      "700"
    );
    ctx.fillText(
      `Father: ${sd.fatherName}   •   Mother: ${sd.motherName}`,
      rx,
      hasStudentSig ? 158 : 171,
      rMaxW
    );

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rx, hasStudentSig ? 176 : 190, 72, 2.5);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx + 72, hasStudentSig ? 177 : 191, rMaxW - 72, 1.2);

    ctx.fillStyle = "#0F2942";
    ctx.font =
      '900 16.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("CAMPUS RULES & GUIDELINES", rx, hasStudentSig ? 208 : 226);

    const rules = getBackRules(card);
    let ry = hasStudentSig ? 240 : 264;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#D97706";
      ctx.font =
        '900 17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${idx + 1}.`, rx, ry);

      ctx.fillStyle = "#1E293B";
      ctx.font = fitFontSize(ctx, rule, rMaxW - 30, hasStudentSig ? 16.5 : 17, 13.5, "600");
      ctx.fillText(rule, rx + 28, ry);
      ry += hasStudentSig ? 38 : 48;
    });

    if (hasStudentSig) {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(rx, 384, rMaxW, 1.2);

      // Left emergency contact & school property label
      ctx.fillStyle = "#475569";
      ctx.font =
        '600 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Emergency Contact: ${sd.mobile}`, rx, 492);
      ctx.fillStyle = "#0F2942";
      ctx.font =
        '700 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("EMPHSS Bawli • Verified Student ID", rx, 513);

      // Right Royal Ink Navy Principal Signature Block (Pilot: EMPHSS-007 only)
      const sigCenterX = 824;
      if (
        principalSigImg &&
        principalSigImg.naturalWidth > 0 &&
        principalSigImg.naturalHeight > 0
      ) {
        const aspect =
          principalSigImg.naturalWidth / principalSigImg.naturalHeight;
        const maxW = 166;
        const maxH = 82;
        let drawW = maxW;
        let drawH = drawW / aspect;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * aspect;
        }
        ctx.drawImage(
          principalSigImg,
          sigCenterX - drawW / 2,
          482 - drawH,
          drawW,
          drawH
        );
      }

      ctx.fillStyle = "rgba(15, 41, 66, 0.36)";
      ctx.fillRect(sigCenterX - 98, 487, 196, 1.4);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#0F2942";
      ctx.font =
        '800 14.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("Principal, EMPHSS Bawli", sigCenterX, 511);
      ctx.restore();
    } else {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(rx, 462, rMaxW, 1.2);

      ctx.fillStyle = "#475569";
      ctx.font =
        '600 14.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        `Emergency Contact: ${sd.mobile}  •  EMPHSS Bawli`,
        rx,
        494
      );

      ctx.save();
      ctx.textAlign = "right";
      ctx.fillStyle = "#0F2942";
      ctx.font =
        '800 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("Principal, EMPHSS Bawli", 924, 494);
      ctx.restore();
    }

    // Slim Navy Bottom Edge
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 548, 960, 32);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 12.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "English Medium Public Higher Secondary School, Bawli",
      34,
      569
    );

    ctx.restore();

    drawRoundedRectPath(ctx, 1.25, 1.25, 957.5, 577.5, 24);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderCombinedCardDataUrl(
  card: IdCardData,
  qrDataUrl: string
): Promise<string | null> {
  // ULTRA-SHARP 3x SUPERSAMPLED CANVAS (3000 x 3708 px = 360+ DPI) — Crisp on BOTH Color & B&W Printers!
  const HD_SCALE = 3;
  const pad = 20;
  const gap = 36;
  const logicalW = 960 + pad * 2;
  const logicalH = 580 * 2 + gap + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(logicalW * HD_SCALE);
  canvas.height = Math.round(logicalH * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = card.type === "student" ? "#F8FAFC" : "#F1F5F9";
  ctx.fillRect(0, 0, logicalW, logicalH);

  const sigSrc =
    card.type === "teacher"
      ? PRINCIPAL_GOLD_SIGNATURE_SRC
      : showStudentPrincipalSignature(card)
        ? PRINCIPAL_NAVY_SIGNATURE_SRC
        : null;

  const [photoImg, qrImg, logoImg, principalSigImg] = await Promise.all([
    card.photoData ? loadImage(card.photoData) : Promise.resolve(null),
    qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
    loadImage("/emphss-crest-v3.png?v=5"),
    sigSrc ? loadImage(sigSrc) : Promise.resolve(null),
  ]);

  if (!qrImg) {
    window.alert("The QR code could not be loaded. Please retry before printing.");
    return null;
  }

  ctx.save();
  ctx.translate(pad, 0);
  drawFrontSide(ctx, card, photoImg, logoImg, pad);
  drawBackSide(ctx, card, qrImg, pad + 580 + gap, principalSigImg);
  ctx.restore();

  return canvas.toDataURL("image/png", 1.0);
}

async function downloadIdCardPng(card: IdCardData, qrDataUrl: string) {
  const dataUrl = await renderCombinedCardDataUrl(card, qrDataUrl);
  if (!dataUrl) return;
  const link = document.createElement("a");
  link.download = `${card.idNumber}-${card.name.replace(/\s+/g, "_")}-Front-Back.png`;
  link.href = dataUrl;
  link.click();
}

function escapePrintHtml(raw: string): string {
  return (raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function printOrSavePdfBothSides(card: IdCardData, qrDataUrl: string) {
  const dataUrl = await renderCombinedCardDataUrl(card, qrDataUrl);
  if (!dataUrl) {
    window.print();
    return;
  }

  const safeId = escapePrintHtml(card.idNumber);
  const safeName = escapePrintHtml(card.name);
  const safeTitle = `${safeId} — ${safeName} (Front &amp; Back Official ID Card)`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #ffffff;
      color: #0F2942;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      padding: 16px;
    }
    .sheet-header {
      text-align: center;
      margin-bottom: 14px;
    }
    .sheet-header h1 {
      font-size: 16px;
      font-weight: 800;
      color: #0F2942;
    }
    .sheet-header p {
      font-size: 12px;
      color: #64748B;
      margin-top: 2px;
    }
    .card-sheet {
      width: 100%;
      max-width: 560px;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      overflow: hidden;
      background: #F1F5F9;
      padding: 10px;
    }
    .card-sheet img {
      width: 100%;
      height: auto;
      display: block;
      border-radius: 10px;
      image-rendering: -webkit-optimize-contrast;
    }
  </style>
</head>
<body>
  <div class="sheet-header">
    <h1>English Medium Public Higher Secondary School (EMPHSS), Bawli</h1>
    <p>Official Identity Card (Front &amp; Back Side) • ${safeId} • ${safeName}</p>
  </div>
  <div class="card-sheet">
    <img src="${dataUrl}" alt="${safeTitle}" onload="setTimeout(function(){ window.focus(); window.print(); }, 180);" />
  </div>
</body>
</html>`;

  const printWin = window.open("", "_blank");
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  } else {
    window.print();
  }
}

export function IdCardPreview({
  card,
  showPrintButton = true,
  showReadyStatusPanel = false,
}: {
  card: IdCardData;
  showPrintButton?: boolean;
  showReadyStatusPanel?: boolean;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [showOnceReadyPanel, setShowOnceReadyPanel] = useState(false);
  const principal = useMemo(() => isPrincipalCard(card), [card]);
  const isTeacher = card.type === "teacher";

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!showReadyStatusPanel || isTeacher || !card.idNumber || typeof window === "undefined") {
        setShowOnceReadyPanel(false);
        return;
      }
      const key = `emphss_id_ready_panel_seen_${card.idNumber.toUpperCase()}`;
      try {
        if (window.localStorage.getItem(key) === "1") {
          setShowOnceReadyPanel(false);
          return;
        }
        // Show strictly ONCE per approved student ID, then never repeat on future visits.
        window.localStorage.setItem(key, "1");
        setShowOnceReadyPanel(true);
      } catch {
        setShowOnceReadyPanel(false);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [showReadyStatusPanel, isTeacher, card.idNumber]);
  const teacherDetails = useMemo(
    () => (isTeacher ? extractTeacherDetails(card) : null),
    [card, isTeacher]
  );
  const studentDetails = useMemo(
    () => (!isTeacher ? extractStudentDetails(card) : null),
    [card, isTeacher]
  );

  const qrPayload = useMemo(() => buildQrPayload(card), [card]);
  const qrDataUrl = useMemo(() => generateQrSvgDataUrl(qrPayload), [qrPayload]);
  const rules = useMemo(() => getBackRules(card), [card]);

  if (!qrDataUrl) {
    return (
      <p role="alert" className="text-sm font-semibold text-red-700">
        The ID card details exceed the QR code limit. Please review the student or staff record before printing.
      </p>
    );
  }

  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {/* One-Time Post-Verification Approved Status Panel (Student ID Card Page Only) */}
      {showOnceReadyPanel && !isTeacher && (
        <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-2xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-emerald-800 uppercase">
                Approved
              </span>
              <h2 className="font-heading mt-1 text-base font-extrabold text-[#0F2942]">
                Your ID card is ready
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Verified by your class teacher • {card.idNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => downloadIdCardPng(card, qrDataUrl)}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition-colors hover:bg-amber-400 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>Download Front &amp; Back (PNG)</span>
          </button>
        </div>
      )}

      {/* Front / Back Switcher Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
        <div className="grid flex-1 grid-cols-2 gap-1.5 sm:flex sm:flex-initial">
          <button
            type="button"
            onClick={() => setSide("front")}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              side === "front"
                ? "bg-[#0F2942] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Front Side
          </button>
          <button
            type="button"
            onClick={() => setSide("back")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              side === "back"
                ? "bg-[#0F2942] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <QrCode className="h-3.5 w-3.5 text-amber-500" />
            Back Side
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
          className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 sm:inline-flex"
        >
          <RotateCw className="h-3.5 w-3.5 text-amber-600" />
          Flip Card
        </button>
      </div>

      {/* FRONT SIDE (Always rendered in DOM; both Front & Back visible when window.print() runs) */}
      <div className={side === "front" ? "block" : "hidden print:block"}>
        {isTeacher && teacherDetails ? (
          /* FULL ROYAL OBSIDIAN-NAVY & METALLIC GOLD VIP FACULTY ID CARD (UNMISTAKABLY DIFFERENT FROM WHITE STUDENT CARD) */
          <div
            className={`relative overflow-hidden rounded-2xl border-[3px] border-amber-400 text-white shadow-2xl ring-2 ring-amber-400/35 sm:rounded-3xl ${
              principal
                ? "bg-gradient-to-br from-[#040D18] via-[#0A1E33] to-[#1D1A0E]"
                : "bg-gradient-to-br from-[#061626] via-[#0D2742] to-[#14385A]"
            }`}
          >
            {/* Inner Fine Gold Filigree Frame */}
            <div className="pointer-events-none absolute inset-1.5 rounded-[14px] border border-amber-300/25 sm:rounded-[20px]" />
            {/* Subtle Royal Gold Corner Sheen */}
            <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />

            {/* Deep Midnight Navy & Gold Header */}
            <div
              className={`relative border-b-[3.5px] border-amber-400 px-3.5 py-3 text-white sm:px-6 sm:py-4 ${
                principal
                  ? "bg-gradient-to-r from-[#030A13] via-[#081B2E] to-[#3B2706]"
                  : "bg-gradient-to-r from-[#040F1B] via-[#091E34] to-[#11304E]"
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-amber-400 shadow-sm sm:h-13 sm:w-13">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-192-v3.png"
                      alt="EMPHSS Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-[9.5px] font-black tracking-wider text-amber-300 uppercase sm:text-[11px]">
                      {principal ? (
                        <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate">
                        {principal
                          ? "EMPHSS Bawli • Head of Institution"
                          : "EMPHSS Bawli • Official Faculty Identity"}
                      </span>
                    </p>
                    <h3 className="font-heading mt-0.5 text-xs leading-snug font-extrabold text-white sm:text-lg">
                      English Medium Public Higher Secondary School
                    </h3>
                    <p className="mt-0.5 text-[10px] font-semibold text-amber-200/95 sm:text-xs">
                      Bawli •{" "}
                      {principal
                        ? "Principal Executive Credential"
                        : "Official Faculty & Staff Identity"}
                    </p>
                  </div>
                </div>

                {/* Right Gold-Framed Monogram ID Plate */}
                <div className="shrink-0 rounded-xl border-2 border-amber-400/85 bg-amber-400/15 px-2.5 py-1.5 text-center shadow-xs sm:px-3.5 sm:py-2">
                  <p className="text-[8px] font-extrabold tracking-widest text-amber-200 uppercase sm:text-[9.5px]">
                    {principal ? "Principal ID" : "Faculty ID"}
                  </p>
                  <p className="font-heading text-xs font-black whitespace-nowrap text-white sm:text-base">
                    {card.idNumber}
                  </p>
                </div>
              </div>
            </div>

            {/* Full Royal Navy VIP Body — Ultra-Crisp Pure White & Gold Contrast */}
            <div className="relative p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
                {/* Left VIP Portrait Plinth */}
                <div className="flex items-center gap-4 border-b border-amber-400/25 pb-3.5 sm:w-40 sm:shrink-0 sm:flex-col sm:border-r sm:border-b-0 sm:pr-5 sm:pb-0">
                  <div className="shrink-0 rounded-2xl border-2 border-amber-400 bg-amber-400/12 p-1 shadow-lg">
                    <div className="h-26 w-22 overflow-hidden rounded-xl border border-white/70 bg-[#133250] sm:h-34 sm:w-28">
                      {card.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={card.photoData}
                          alt={card.name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-amber-200/60">
                          <User className="h-8 w-8" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 sm:w-full sm:flex-initial sm:text-center">
                    <p className="text-[9.5px] font-black tracking-wider text-amber-300 uppercase sm:hidden">
                      {principal ? "★ Head of Institution" : "★ Verified Faculty"}
                    </p>
                    <h4 className="font-heading text-lg leading-tight font-black text-white uppercase sm:hidden">
                      {card.name}
                    </h4>

                    <div className="mt-1.5 inline-flex flex-col items-center justify-center rounded-lg border border-amber-100/80 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 px-2.5 py-1.5 text-center leading-tight text-[#061526] shadow-sm sm:mt-0 sm:w-full">
                      {principal ? (
                        <span className="text-[10.5px] font-black tracking-wide uppercase">
                          ★ PRINCIPAL
                        </span>
                      ) : teacherDetails.primarySubject ? (
                        <>
                          <span className="text-[10.5px] font-black tracking-wide uppercase">
                            {teacherDetails.primarySubject}
                          </span>
                          <span className="text-[8.5px] font-black tracking-widest uppercase opacity-90">
                            ★ Teacher
                          </span>
                        </>
                      ) : (
                        <span className="text-[10.5px] font-black tracking-wide uppercase">
                          {teacherDetails.roleTitle}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] font-extrabold text-amber-200 uppercase">
                      {teacherDetails.qualification}
                    </p>
                  </div>
                </div>

                {/* Right High-Contrast White & Gold Executive Dossier */}
                <div className="min-w-0 flex-1">
                  <div className="hidden border-b border-white/15 pb-2.5 sm:block">
                    <p className="text-[10px] font-black tracking-widest text-amber-300 uppercase">
                      {principal
                        ? "★ Head of Institution • Principal"
                        : `★ ${teacherDetails.roleTitle} • EMPHSS Bawli`}
                    </p>
                    <h4 className="font-heading mt-0.5 text-2xl leading-tight font-black tracking-tight text-white uppercase">
                      {card.name}
                    </h4>
                    <div className="mt-2 h-0.5 w-28 rounded-full bg-gradient-to-r from-amber-400 via-amber-200 to-transparent" />
                  </div>

                  <div className="divide-y divide-white/15 text-xs sm:mt-1">
                    {/* Row 1: Primary Subject (or Designation) | Qualification (Permanent Year-Proof Fields) */}
                    <div className="grid grid-cols-2 gap-3 py-2.5">
                      <div className="border-l-[3px] border-amber-400 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
                          {teacherDetails.primarySubject
                            ? "Primary Subject"
                            : "Designation"}
                        </p>
                        <p className="mt-0.5 text-xs font-black text-white uppercase sm:text-sm">
                          {teacherDetails.primarySubject ||
                            teacherDetails.designation}
                        </p>
                      </div>
                      <div className="border-l-[3px] border-amber-400 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
                          Qualification
                        </p>
                        <p className="mt-0.5 text-xs font-black text-white uppercase sm:text-sm">
                          {teacherDetails.qualification}
                        </p>
                      </div>
                    </div>

                    {/* Row 2: Father's Name | Official Mobile (Permanent) */}
                    <div className="grid grid-cols-2 gap-3 py-2.5">
                      <div className="border-l-[3px] border-amber-400 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
                          Father&apos;s Name
                        </p>
                        <p className="mt-0.5 text-xs font-black text-white uppercase sm:text-sm">
                          {teacherDetails.fatherName}
                        </p>
                      </div>
                      <div className="border-l-[3px] border-amber-400 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
                          Official Mobile
                        </p>
                        <p className="mt-0.5 text-xs font-black tracking-wide text-white sm:text-sm">
                          {teacherDetails.mobile}
                        </p>
                      </div>
                    </div>

                    {/* Row 3: Residential Address (Permanent) */}
                    <div className="pt-2.5 pb-0.5">
                      <div className="border-l-[3px] border-amber-400 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
                          Residential Address
                        </p>
                        <p className="mt-0.5 text-xs leading-snug font-extrabold text-white uppercase sm:text-sm">
                          {teacherDetails.address}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Midnight Navy & Metallic Gold Signature Bar */}
            <div className="flex items-center justify-between gap-2 border-t-2 border-amber-400 bg-[#040E1A] px-4 py-2.5 text-[10px] text-white sm:px-6 sm:text-xs">
              <span className="font-extrabold tracking-wide text-amber-300">
                {principal
                  ? "★ EMPHSS Bawli • Head of Institution Executive ID"
                  : "★ EMPHSS Bawli • Official Verified Faculty ID"}
              </span>
              <span className="shrink-0 whitespace-nowrap font-extrabold text-white">
                Issuing Authority: Principal
              </span>
            </div>
          </div>
        ) : (
          /* NEAT, CLEAN, BOX-FREE STUDENT ID CARD (Pure White Surface + Royal Navy & Gold Theme) */
          <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-white shadow-md sm:rounded-3xl">
            {/* Royal Navy & Gold Header */}
            <div className="border-b-[3.5px] border-amber-500 bg-gradient-to-r from-[#081C30] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-6 sm:py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-amber-400 sm:h-13 sm:w-13">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-192-v3.png"
                      alt="EMPHSS Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9.5px] font-extrabold tracking-normal text-amber-300 uppercase sm:text-[11px] sm:tracking-wide">
                      EMPHSS Bawli • Official Student ID
                    </p>
                    <h3 className="font-heading mt-0.5 text-xs leading-snug font-extrabold text-white sm:text-lg">
                      English Medium Public Higher Secondary School
                    </h3>
                    <p className="mt-0.5 text-[10.5px] font-semibold text-amber-200/95 sm:text-xs">
                      Bawli • {card.sessionOrRole}
                    </p>
                  </div>
                </div>

                {/* Clean Open Student ID (No Clunky Box — Subtle Vertical Gold Hairline) */}
                <div className="shrink-0 border-l border-amber-400/45 pl-3 text-right sm:pl-4">
                  <p className="text-[8.5px] font-extrabold tracking-widest text-amber-200 uppercase sm:text-[10px]">
                    Student ID
                  </p>
                  <p className="font-heading mt-0.5 text-xs font-extrabold whitespace-nowrap text-white sm:text-base">
                    {card.idNumber}
                  </p>
                </div>
              </div>
            </div>

            {/* Clean Open White Body — Zero Gray Field Boxes */}
            <div className="p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
                {/* Left Portrait + Open Class/Roll Typography */}
                <div className="flex items-center gap-4 border-b border-slate-100 pb-3.5 sm:w-36 sm:shrink-0 sm:flex-col sm:border-r sm:border-b-0 sm:pr-5 sm:pb-0">
                  <div className="h-26 w-22 shrink-0 overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-slate-50 sm:h-34 sm:w-28">
                    {card.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={card.photoData}
                        alt={card.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <User className="h-8 w-8" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 sm:mt-2.5 sm:text-center">
                    {/* Mobile inline Student Name right beside photo; Desktop shows Class/Roll cleanly under photo */}
                    <p className="text-[10px] font-extrabold tracking-wider text-amber-700 uppercase sm:hidden">
                      Student Name
                    </p>
                    <h4 className="font-heading text-lg leading-tight font-extrabold text-[#0F2942] uppercase sm:hidden">
                      {card.name}
                    </h4>

                    <p className="mt-1 font-heading text-xs font-extrabold text-[#0F2942] uppercase sm:mt-0 sm:text-sm">
                      {studentDetails?.classLabel}
                    </p>
                    {studentDetails?.rollLabel && (
                      <>
                        <div className="my-1 hidden h-0.5 w-8 bg-amber-500 sm:mx-auto sm:block" />
                        <p className="text-xs font-extrabold text-amber-700 uppercase">
                          {studentDetails.rollLabel}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Right Open Editorial Ledger — Prominent Student, Father & Mother Names (No Boxes, No Truncation) */}
                <div className="min-w-0 flex-1">
                  <div className="hidden border-b border-slate-200/80 pb-2.5 sm:block">
                    <p className="text-[10px] font-extrabold tracking-wider text-amber-700 uppercase">
                      Student Name
                    </p>
                    <h4 className="font-heading mt-0.5 text-2xl leading-tight font-extrabold tracking-tight text-[#0F2942] uppercase">
                      {card.name}
                    </h4>
                  </div>

                  <div className="divide-y divide-slate-100 text-sm sm:mt-1">
                    <dl className="divide-y divide-slate-100">
                      <div className="flex flex-col justify-between gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-4 sm:py-2.5">
                        <dt className="shrink-0 text-xs font-semibold text-slate-500 sm:w-32">
                          Father&apos;s Name
                        </dt>
                        <dd className="text-[15px] leading-snug font-extrabold text-[#0B192C] sm:flex-1 sm:text-base">
                          {studentDetails?.fatherName}
                        </dd>
                      </div>

                      <div className="flex flex-col justify-between gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-4 sm:py-2.5">
                        <dt className="shrink-0 text-xs font-semibold text-slate-500 sm:w-32">
                          Mother&apos;s Name
                        </dt>
                        <dd className="text-[15px] leading-snug font-extrabold text-[#0B192C] sm:flex-1 sm:text-base">
                          {studentDetails?.motherName}
                        </dd>
                      </div>
                    </dl>
                    <dl className="grid grid-cols-2 divide-x divide-slate-100 py-2.5">
                      <div className="pr-3">
                        <dt className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                          Date of Birth
                        </dt>
                        <dd className="mt-0.5 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                          {studentDetails?.dob}
                        </dd>
                      </div>
                      <div className="pl-3">
                        <dt className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                          Parent Mobile
                        </dt>
                        <dd className="mt-0.5 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                          {studentDetails?.mobile}
                        </dd>
                      </div>
                    </dl>

                    <dl className="grid grid-cols-1 gap-2 pt-2.5 sm:grid-cols-3 sm:divide-x sm:divide-slate-100 sm:gap-0">
                      <div className="sm:col-span-2 sm:pr-3">
                        <dt className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                          Address
                        </dt>
                        <dd className="mt-0.5 text-xs leading-snug font-bold text-[#0F172A] sm:text-sm">
                          {studentDetails?.address}
                        </dd>
                      </div>
                      <div className="border-t border-slate-100 pt-2 sm:border-t-0 sm:pt-0 sm:pl-3">
                        <dt className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
                          Transport
                        </dt>
                        <dd className="mt-0.5 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                          {studentDetails?.transport}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            {/* Slim Royal Navy Bottom Strip */}
            <div className="flex items-center justify-between border-t-2 border-amber-500 bg-[#0F2942] px-4 py-2 text-[10.5px] text-white sm:px-6 sm:text-xs">
              <span className="font-semibold text-amber-200">
                Official Verified Student ID • EMPHSS Bawli
              </span>
              <span className="font-extrabold text-white">
                Issuing Authority: Principal
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BACK SIDE (Always rendered in DOM so both Front & Back print together) */}
      <div
        className={
          side === "back" ? "block" : "hidden print:mt-6 print:block"
        }
      >
        <div
          className={`relative overflow-hidden rounded-2xl shadow-xl sm:rounded-3xl ${
            isTeacher
              ? principal
                ? "border-[3px] border-amber-400 bg-gradient-to-br from-[#040D18] via-[#0A1E33] to-[#1D1A0E] text-white ring-2 ring-amber-400/35"
                : "border-[3px] border-amber-400 bg-gradient-to-br from-[#061626] via-[#0D2742] to-[#14385A] text-white ring-2 ring-amber-400/35"
              : "border-2 border-[#0F2942] bg-white"
          }`}
        >
          {/* Top Header / Accent */}
          {isTeacher ? (
            <div className="flex items-center justify-between gap-2 border-b-[3px] border-amber-400 bg-[#040F1B] px-4 py-2.5 text-white sm:px-6">
              <span className="truncate text-[10px] font-black tracking-wide text-amber-300 uppercase sm:text-xs">
                {principal
                  ? "★ EMPHSS Bawli • Executive Principal Verification"
                  : "★ EMPHSS Bawli • Official Faculty Verification"}
              </span>
              <span className="shrink-0 whitespace-nowrap font-heading text-xs font-black text-white sm:text-sm">
                {card.idNumber}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 border-b-2 border-amber-500 bg-[#0F2942] px-4 py-2.5 text-white sm:px-6">
              <span className="truncate text-[10.5px] font-extrabold tracking-wide text-amber-200 uppercase sm:text-xs">
                <span className="sm:hidden">EMPHSS Bawli • Student ID</span>
                <span className="hidden sm:inline">
                  EMPHSS Bawli • Student Identity Verification
                </span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-heading text-xs font-extrabold text-white sm:text-sm">
                {card.idNumber}
              </span>
            </div>
          )}

          {/* Back Body: Clean Open Side-by-Side QR + Summary & Guidelines */}
          <div className="p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              {/* Left QR Verification Block */}
              <div
                className={`flex shrink-0 flex-col items-center text-center ${
                  isTeacher
                    ? "sm:border-r sm:border-amber-400/30 sm:pr-6"
                    : "sm:border-r sm:border-slate-100 sm:pr-6"
                }`}
              >
                <div
                  className={`flex aspect-square w-[198px] max-w-full items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ${
                    isTeacher
                      ? "border-[2.5px] border-amber-400 shadow-md"
                      : "border border-slate-200"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="QR Verification Code"
                    className="h-full w-full object-contain"
                  />
                </div>
                <p
                  className={`mt-2 flex items-center gap-1 text-[10px] font-black tracking-tight uppercase ${
                    isTeacher ? "text-amber-300" : "text-[#081C30]"
                  }`}
                >
                  <ShieldCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isTeacher ? "text-amber-400" : "text-emerald-600"
                    }`}
                  />
                  SCAN TO VERIFY
                </p>
                {isTeacher && (
                  <span className="mt-1 whitespace-nowrap rounded-md bg-amber-400 px-2.5 py-0.5 font-heading text-[10.5px] font-black text-[#061526]">
                    {card.idNumber}
                  </span>
                )}
              </div>

              {/* Right Column: Cardholder Summary + Guidelines */}
              <div className="min-w-0 flex-1">
                {isTeacher && teacherDetails ? (
                  <div className="mb-3 border-b border-white/15 pb-2.5">
                    <p className="text-[10px] font-black tracking-wider text-amber-300 uppercase">
                      Faculty Cardholder Summary
                    </p>
                    <p className="font-heading mt-0.5 text-sm font-black text-white uppercase sm:text-base">
                      {card.name} • {teacherDetails.roleTitle}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-amber-200">
                      Qualification: {card.primaryBadge} • Mobile:{" "}
                      {teacherDetails.mobile}
                    </p>
                  </div>
                ) : !isTeacher && studentDetails ? (
                  <div className="mb-3 border-b border-slate-100 pb-2.5">
                    <p className="text-[10px] font-extrabold tracking-wider text-amber-700 uppercase">
                      Cardholder Summary
                    </p>
                    <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] uppercase sm:text-base">
                      {card.name} • {card.primaryBadge}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-slate-700">
                      Father: {studentDetails.fatherName} • Mother:{" "}
                      {studentDetails.motherName}
                    </p>
                  </div>
                ) : null}

                <p
                  className={`font-heading border-b pb-1.5 text-[11px] font-black tracking-wider uppercase sm:text-xs ${
                    isTeacher
                      ? "border-white/15 text-amber-300"
                      : "border-slate-200 text-[#081C30]"
                  }`}
                >
                  {principal
                    ? "Executive Authority & Verification"
                    : isTeacher
                    ? "Official Faculty & Staff Guidelines"
                    : "Campus Rules & Guidelines"}
                </p>
                <ul className="mt-2 space-y-1.5 sm:space-y-2">
                  {rules.map((rule, idx) => (
                    <li
                      key={rule}
                      className={`flex items-start gap-2 text-[11px] leading-snug font-semibold sm:text-xs ${
                        isTeacher ? "text-white" : "text-slate-800"
                      }`}
                    >
                      <span
                        className={`shrink-0 whitespace-nowrap font-black ${
                          isTeacher ? "text-amber-400" : "text-amber-600"
                        }`}
                      >
                        {idx + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>

                {isTeacher ? (
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-white/15 pt-2.5 text-[10.5px] text-slate-200 sm:text-xs">
                    <div className="min-w-0 pb-0.5">
                      <p className="font-semibold text-slate-200">
                        Official Institutional Property
                      </p>
                      <p className="text-[10px] text-slate-300/80">
                        EMPHSS Bawli • Verified Faculty ID
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-center text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={PRINCIPAL_GOLD_SIGNATURE_SRC}
                        alt="Principal Signature"
                        className="h-12 w-auto object-contain sm:h-14 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
                      />
                      <div className="mt-0.5 h-px w-36 bg-amber-400/55 sm:w-40" />
                      <span className="mt-1 whitespace-nowrap font-black text-amber-300">
                        Principal, EMPHSS Bawli
                      </span>
                    </div>
                  </div>
                ) : showStudentPrincipalSignature(card) ? (
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-200 pt-2.5 text-[10.5px] text-slate-600 sm:text-xs">
                    <div className="min-w-0 pb-0.5">
                      <p className="font-semibold text-slate-700">
                        {studentDetails
                          ? `Emergency Tel: ${studentDetails.mobile}`
                          : "Official Institutional Property"}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        EMPHSS Bawli • Verified Student ID
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-center text-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={PRINCIPAL_NAVY_SIGNATURE_SRC}
                        alt="Principal Signature"
                        className="h-12 w-auto object-contain sm:h-14"
                      />
                      <div className="mt-0.5 h-px w-36 bg-[#0F2942]/35 sm:w-40" />
                      <span className="mt-1 whitespace-nowrap font-black text-[#081C30]">
                        Principal, EMPHSS Bawli
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[10.5px] text-slate-600 sm:text-xs">
                    <span className="font-semibold">
                      {studentDetails
                        ? `Emergency Tel: ${studentDetails.mobile}`
                        : "Official Institutional Property • EMPHSS Bawli"}
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-black text-[#081C30]">
                      Principal, EMPHSS Bawli
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {isTeacher && (
            <div className="border-t-2 border-amber-400 bg-[#040E1A] px-4 py-1.5 text-[10px] font-semibold text-amber-200 sm:px-6">
              English Medium Public Higher Secondary School, Bawli
            </div>
          )}
        </div>
      </div>

      {/* Download & Print Actions */}
      <div className="no-print flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => downloadIdCardPng(card, qrDataUrl)}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0F2942] shadow-md hover:bg-amber-400"
        >
          <Download className="h-4 w-4" />
          Download Front &amp; Back (PNG)
        </button>
        {showPrintButton && (
          <button
            type="button"
            onClick={() => printOrSavePdfBothSides(card, qrDataUrl)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#163B5E]"
          >
            <Printer className="h-4 w-4 text-amber-400" />
            Print / Save PDF (Front &amp; Back)
          </button>
        )}
      </div>
    </div>
  );
}
