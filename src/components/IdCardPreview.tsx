"use client";

import { useMemo, useState } from "react";
import { generateQrSvgDataUrl } from "@/lib/qr-code";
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

function extractTeacherDetails(card: IdCardData) {
  const findVal = (pattern: RegExp) =>
    card.fields.find((f) => pattern.test(f.label))?.value?.trim() || "";

  const principal = isPrincipalCard(card);
  const designation =
    findVal(/designation|role/i) ||
    card.sessionOrRole ||
    (principal ? "Principal" : "Teaching Faculty");
  const rawFormTeacher = findVal(/form\s*teacher/i);
  const formTeacher =
    rawFormTeacher && rawFormTeacher !== "Not Assigned"
      ? rawFormTeacher
      : principal
      ? "Head of School"
      : "Subject Faculty";
  const mobile = findVal(/mobile|phone|contact/i) || "—";
  const rawSubjects = findVal(/subject|dept/i);
  const subjects =
    rawSubjects && !/institutional\s+leadership/i.test(rawSubjects)
      ? rawSubjects
      : principal
      ? "School Administration & Leadership"
      : rawSubjects || "General Faculty";
  const rawClasses = findVal(/class|wing/i);
  const classes =
    rawClasses ||
    (principal ? "All Wings (Nursery – 12th)" : "Assigned Classes");

  return {
    principal,
    designation,
    formTeacher,
    mobile,
    subjects,
    classes,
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
  const principal = isPrincipalCard(card);
  const lines = [
    principal
      ? "EMPHSS BAWLI • PRINCIPAL ID"
      : card.type === "teacher"
      ? "EMPHSS BAWLI • FACULTY ID"
      : "EMPHSS BAWLI • STUDENT ID",
    `ID: ${card.idNumber}`,
    `Name: ${card.name}`,
    card.type === "teacher"
      ? `Role: ${card.sessionOrRole} (${card.primaryBadge})`
      : card.primaryBadge,
  ];
  for (const f of card.fields.slice(0, 4)) {
    lines.push(`${f.label}: ${f.value}`);
  }
  return lines.join("\n");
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
    // EXECUTIVE VIP DUAL-TONE ROYAL NAVY & METALLIC GOLD FACULTY ID CARD
    // Designed for unmistakable VIP prestige over Student Cards + 100% Razor-Sharp Print Clarity!
    const td = extractTeacherDetails(card);

    // Subtle executive elevation shadow on PNG print sheet
    ctx.save();
    ctx.shadowColor = "rgba(15, 41, 66, 0.14)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#FFFDF7";
    ctx.fill();
    ctx.restore();

    // Clip to smooth CR80 PVC rounded corners
    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    // Warm Champagne-Ivory Executive Surface (Ultra-Crisp High-Contrast Print!)
    const bodyGrad = ctx.createLinearGradient(0, 128, 960, 580);
    bodyGrad.addColorStop(0, "#FFFDF7");
    bodyGrad.addColorStop(0.55, "#FFFFFF");
    bodyGrad.addColorStop(1, "#FEF9EC");
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Delicate Executive Gold Watermark Glow in Bottom-Right
    const wmGrad = ctx.createRadialGradient(845, 460, 12, 845, 460, 250);
    wmGrad.addColorStop(0, "rgba(217, 119, 6, 0.08)");
    wmGrad.addColorStop(1, "rgba(217, 119, 6, 0)");
    ctx.fillStyle = wmGrad;
    ctx.fillRect(0, 128, 960, 452);

    // Royal Obsidian-Navy & Brushed Gold Executive Header (y = 0..128)
    const hdrGrad = ctx.createLinearGradient(0, 0, 960, 128);
    if (principal) {
      hdrGrad.addColorStop(0, "#040E1A");
      hdrGrad.addColorStop(0.55, "#0B2138");
      hdrGrad.addColorStop(1, "#3A2606");
    } else {
      hdrGrad.addColorStop(0, "#051322");
      hdrGrad.addColorStop(0.58, "#0F2942");
      hdrGrad.addColorStop(1, "#183C60");
    }
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, 960, 128);

    // Metallic Gold Foil Triple-Tone Divider under Header
    const goldBar = ctx.createLinearGradient(0, 0, 960, 0);
    goldBar.addColorStop(0, "#B45309");
    goldBar.addColorStop(0.3, "#F59E0B");
    goldBar.addColorStop(0.5, "#FDE68A");
    goldBar.addColorStop(0.7, "#F59E0B");
    goldBar.addColorStop(1, "#B45309");
    ctx.fillStyle = goldBar;
    ctx.fillRect(0, 128, 960, 5.5);

    // Circular White & Double-Gold Crest Medallion
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(68, 64, 42, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#F59E0B";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(68, 64, 38, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 30, 26, 76, 76);
      ctx.restore();
    }

    const hdrTextX = logoImg ? 126 : 36;
    const hdrMaxW = 568;

    // Gold Foil Executive Kicker Pill
    drawRoundedRectPath(ctx, hdrTextX, 20, principal ? 276 : 254, 24, 12);
    ctx.fillStyle = "#F59E0B";
    ctx.fill();
    ctx.fillStyle = "#081C30";
    ctx.font =
      '900 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  EXECUTIVE PRINCIPAL PASS"
        : "★  EXECUTIVE FACULTY PASS",
      hdrTextX + 12,
      36.5
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      "English Medium Public Higher Secondary School",
      hdrMaxW,
      25,
      19.5,
      "900"
    );
    ctx.fillText(
      "English Medium Public Higher Secondary School",
      hdrTextX,
      78
    );

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "Bawli (Rajouri)  •  Head of Institution"
        : "Bawli (Rajouri)  •  Official Faculty & Staff Identity",
      hdrTextX,
      105
    );

    // Executive Gold-Framed Monogram ID Plate (Top-Right)
    drawRoundedRectPath(ctx, 718, 25, 210, 76, 14);
    ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '800 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(principal ? "PRINCIPAL ID" : "FACULTY ID", 823, 49);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, card.idNumber, 186, 23.5, 16.5, "900");
    ctx.fillText(card.idNumber, 823, 83);
    ctx.restore();

    // Left VIP Portrait Column — Double-Ringed Gold & Navy Executive Portrait Frame
    drawRoundedRectPath(ctx, 30, 154, 214, 260, 18);
    ctx.fillStyle = "#FFFBEB";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawRoundedRectPath(ctx, 36, 160, 202, 248, 14);
    ctx.fillStyle = "#F1F5F9";
    ctx.fill();

    if (photoImg) {
      ctx.save();
      drawRoundedRectPath(ctx, 36, 160, 202, 248, 14);
      ctx.clip();
      drawImageCover(ctx, photoImg, 36, 160, 202, 248);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#64748B";
      ctx.font =
        '800 18px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("FACULTY PHOTO", 137, 290);
      ctx.restore();
    }

    drawRoundedRectPath(ctx, 36, 160, 202, 248, 14);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Solid Royal Navy & Gold Executive Designation Plinth below Portrait
    drawRoundedRectPath(ctx, 30, 424, 214, 42, 12);
    ctx.fillStyle = "#0F2942";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FBBF24";
    ctx.font = fitFontSize(
      ctx,
      principal ? "★  PRINCIPAL" : td.designation.toUpperCase(),
      196,
      15.5,
      11.5,
      "900"
    );
    ctx.fillText(
      principal ? "★  PRINCIPAL" : td.designation.toUpperCase(),
      137,
      450
    );

    // Crisp Qualification Tag below Plinth
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(
      ctx,
      (card.primaryBadge || "FACULTY").toUpperCase(),
      210,
      15,
      11.5,
      "800"
    );
    ctx.fillText(
      (card.primaryBadge || "FACULTY").toUpperCase(),
      137,
      493
    );
    ctx.restore();

    // Subtle Gold-Tinted Vertical Hairline separating Portrait from Executive Dossier
    ctx.fillStyle = "rgba(217, 119, 6, 0.35)";
    ctx.fillRect(268, 156, 1.5, 356);

    // Right Executive Dossier (High-Contrast Deep Navy on Ivory — Razor-Sharp in Print!)
    const rx = 294;
    const rMaxW = 634; // 294..928

    ctx.fillStyle = "#B45309";
    ctx.font =
      '900 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  HEAD OF INSTITUTION  •  EXECUTIVE FACULTY"
        : "★  VERIFIED SENIOR FACULTY MEMBER",
      rx,
      172
    );

    ctx.fillStyle = "#081C30";
    ctx.font = fitFontSize(
      ctx,
      card.name.toUpperCase(),
      rMaxW,
      34,
      22,
      "900"
    );
    ctx.fillText(card.name.toUpperCase(), rx, 211, rMaxW);

    // Signature Metallic Gold Accent Bar under Name
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rx, 226, 116, 3.5);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx + 116, 227, rMaxW - 116, 1.4);

    // Row 1: Two Executive Columns with Gold Left Pillars (Form Teacher | Mobile Number)
    ctx.fillStyle = "#D97706";
    ctx.fillRect(rx, 248, 4, 52);
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("FORM TEACHER / ROLE", rx + 14, 265);
    ctx.fillStyle = "#081C30";
    ctx.font = fitFontSize(ctx, td.formTeacher, 286, 21.5, 15, "900");
    ctx.fillText(td.formTeacher, rx + 14, 294);

    ctx.fillStyle = "#D97706";
    ctx.fillRect(618, 248, 4, 52);
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("OFFICIAL MOBILE", 632, 265);
    ctx.fillStyle = "#081C30";
    ctx.font = fitFontSize(ctx, td.mobile, 292, 22, 15.5, "900");
    ctx.fillText(td.mobile, 632, 294);

    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx, 316, rMaxW, 1.3);

    // Row 2: Full-Width Subjects / Department (2-Line Safe Wrap — Never Chopped!)
    ctx.fillStyle = "#D97706";
    ctx.fillRect(rx, 332, 4, 64);
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("SUBJECTS / DEPARTMENT", rx + 14, 349);
    ctx.fillStyle = "#081C30";
    ctx.font =
      '800 19px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    drawWrappedText(ctx, td.subjects, rx + 14, 376, rMaxW - 18, 23, 2);

    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx, 412, rMaxW, 1.3);

    // Row 3: Full-Width Assigned Classes / Wing (2-Line Safe Wrap — Never Chopped!)
    ctx.fillStyle = "#D97706";
    ctx.fillRect(rx, 428, 4, 64);
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 12px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("ASSIGNED CLASSES / WING", rx + 14, 445);
    ctx.fillStyle = "#0F2942";
    ctx.font =
      '800 18.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    drawWrappedText(ctx, td.classes, rx + 14, 472, rMaxW - 18, 23, 2);

    // Bottom Royal Navy & Metallic Gold Executive Footer Bar (y = 532..580)
    ctx.fillStyle = "#081C30";
    ctx.fillRect(0, 532, 960, 48);
    ctx.fillStyle = goldBar;
    ctx.fillRect(0, 532, 960, 3);

    ctx.fillStyle = "#FDE68A";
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

    // Executive Double Metallic Gold Outer Frame (Visibly Superior to Student Card!)
    drawRoundedRectPath(ctx, 1.75, 1.75, 956.5, 576.5, 24);
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    drawRoundedRectPath(ctx, 7.5, 7.5, 945, 565, 19);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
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
    ctx.fillText(`Bawli (Rajouri)  •  ${card.sessionOrRole}`, stuHdrX, 101);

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
  offsetY = 0
) {
  const principal = isPrincipalCard(card);
  const isTeacher = card.type === "teacher";
  ctx.save();
  ctx.translate(0, offsetY);

  if (isTeacher) {
    // EXECUTIVE VIP PRINT-SHARP TEACHER BACK SIDE (Dual-Tone Royal Navy + Metallic Gold + Pearl Ivory)
    const td = extractTeacherDetails(card);

    ctx.save();
    ctx.shadowColor = "rgba(15, 41, 66, 0.14)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.fillStyle = "#FFFDF7";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, 960, 580, 24);
    ctx.clip();

    const bodyGrad = ctx.createLinearGradient(0, 62, 960, 580);
    bodyGrad.addColorStop(0, "#FFFDF7");
    bodyGrad.addColorStop(1, "#FEF9EC");
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Royal Navy & Gold Header Bar
    ctx.fillStyle = "#081C30";
    ctx.fillRect(0, 0, 960, 60);
    const goldLine = ctx.createLinearGradient(0, 0, 960, 0);
    goldLine.addColorStop(0, "#B45309");
    goldLine.addColorStop(0.5, "#FDE68A");
    goldLine.addColorStop(1, "#B45309");
    ctx.fillStyle = goldLine;
    ctx.fillRect(0, 60, 960, 4);

    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '900 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "★  EMPHSS BAWLI  •  EXECUTIVE PRINCIPAL VERIFICATION"
        : "★  EMPHSS BAWLI  •  EXECUTIVE FACULTY VERIFICATION",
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

    // Left Gold-Framed Crisp White QR Verification Block
    drawRoundedRectPath(ctx, 44, 96, 232, 232, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (qrImg) {
      ctx.drawImage(qrImg, 58, 110, 204, 204);
    }

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#081C30";
    ctx.font =
      '900 16px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("SCAN TO VERIFY", 160, 362);
    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal ? "Executive Credential" : "Official Faculty Record",
      160,
      386
    );

    drawRoundedRectPath(ctx, 74, 404, 172, 34, 10);
    ctx.fillStyle = "#0F2942";
    ctx.fill();
    ctx.fillStyle = "#FBBF24";
    ctx.font =
      '900 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 160, 426);
    ctx.restore();

    // Vertical Gold-Tinted Divider
    ctx.fillStyle = "rgba(217, 119, 6, 0.35)";
    ctx.fillRect(306, 94, 1.5, 418);

    // Right Column: Executive Holder Summary + Guidelines
    const rx = 338;
    const rMaxW = 924 - rx;

    ctx.fillStyle = "#B45309";
    ctx.font =
      '900 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("FACULTY CARDHOLDER SUMMARY", rx, 112);

    ctx.fillStyle = "#081C30";
    ctx.font = fitFontSize(
      ctx,
      `${card.name.toUpperCase()}  •  ${td.designation.toUpperCase()}`,
      rMaxW,
      20,
      14.5,
      "900"
    );
    ctx.fillText(
      `${card.name.toUpperCase()}  •  ${td.designation.toUpperCase()}`,
      rx,
      142,
      rMaxW
    );

    ctx.fillStyle = "#334155";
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
      170,
      rMaxW
    );

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rx, 189, 88, 3);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx + 88, 190, rMaxW - 88, 1.2);

    ctx.fillStyle = "#081C30";
    ctx.font =
      '900 17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      principal
        ? "EXECUTIVE AUTHORITY & VERIFICATION"
        : "OFFICIAL FACULTY & STAFF GUIDELINES",
      rx,
      226
    );

    const rules = getBackRules(card);
    let ry = 264;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#D97706";
      ctx.font =
        '900 17.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${idx + 1}.`, rx, ry);

      ctx.fillStyle = "#0F172A";
      ctx.font = fitFontSize(ctx, rule, rMaxW - 30, 17, 13.5, "600");
      ctx.fillText(rule, rx + 28, ry);
      ry += 48;
    });

    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx, 462, rMaxW, 1.3);

    ctx.fillStyle = "#475569";
    ctx.font =
      '700 14px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Official Institutional Property • EMPHSS Bawli", rx, 494);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#081C30";
    ctx.font =
      '900 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Principal, EMPHSS Bawli", 924, 494);
    ctx.restore();

    // Bottom Navy & Gold Edge
    ctx.fillStyle = "#081C30";
    ctx.fillRect(0, 544, 960, 36);
    ctx.fillStyle = goldLine;
    ctx.fillRect(0, 544, 960, 2.5);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 12.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "English Medium Public Higher Secondary School, Bawli (Rajouri)",
      34,
      568
    );

    ctx.restore();

    drawRoundedRectPath(ctx, 1.75, 1.75, 956.5, 576.5, 24);
    ctx.strokeStyle = "#D97706";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    drawRoundedRectPath(ctx, 7.5, 7.5, 945, 565, 19);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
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
      ctx.drawImage(qrImg, 62, 116, 196, 196);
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
    const rx = 338;
    const rMaxW = 924 - rx;

    ctx.fillStyle = "#B45309";
    ctx.font =
      '800 11.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("CARDHOLDER SUMMARY", rx, 112);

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
      142,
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
      171,
      rMaxW
    );

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rx, 190, 72, 2.5);
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(rx + 72, 191, rMaxW - 72, 1.2);

    ctx.fillStyle = "#0F2942";
    ctx.font =
      '900 17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("CAMPUS RULES & GUIDELINES", rx, 226);

    const rules = getBackRules(card);
    let ry = 264;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#D97706";
      ctx.font =
        '900 17.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${idx + 1}.`, rx, ry);

      ctx.fillStyle = "#1E293B";
      ctx.font = fitFontSize(ctx, rule, rMaxW - 30, 17, 14, "600");
      ctx.fillText(rule, rx + 28, ry);
      ry += 48;
    });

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

    // Slim Navy Bottom Edge
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 548, 960, 32);
    ctx.fillStyle = "#FDE68A";
    ctx.font =
      '700 12.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "English Medium Public Higher Secondary School, Bawli (Rajouri)",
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
  // ULTRA-SHARP 2.5x SUPERSAMPLED CANVAS (2500 x 3090 px) — Clean Rounded Sheet Margins for BOTH Student & VIP Teacher Cards!
  const HD_SCALE = 2.5;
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

  const [photoImg, qrImg, logoImg] = await Promise.all([
    card.photoData ? loadImage(card.photoData) : Promise.resolve(null),
    qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
    loadImage("/emphss-crest-v3.png?v=5"),
  ]);

  if (!qrImg) {
    window.alert("The QR code could not be loaded. Please retry before printing.");
    return null;
  }

  ctx.save();
  ctx.translate(pad, 0);
  drawFrontSide(ctx, card, photoImg, logoImg, pad);
  drawBackSide(ctx, card, qrImg, pad + 580 + gap);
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

async function printOrSavePdfBothSides(card: IdCardData, qrDataUrl: string) {
  const dataUrl = await renderCombinedCardDataUrl(card, qrDataUrl);
  if (!dataUrl) {
    window.print();
    return;
  }

  const title = `${card.idNumber} — ${card.name} (Front & Back Official ID Card)`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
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
    }
  </style>
</head>
<body>
  <div class="sheet-header">
    <h1>English Medium Public Higher Secondary School (EMPHSS), Bawli</h1>
    <p>Official Identity Card (Front &amp; Back Side) • ${card.idNumber} • ${card.name}</p>
  </div>
  <div class="card-sheet">
    <img src="${dataUrl}" alt="${title}" onload="setTimeout(function(){ window.focus(); window.print(); }, 180);" />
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
  const principal = useMemo(() => isPrincipalCard(card), [card]);
  const isTeacher = card.type === "teacher";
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
      {/* Post-Verification Approved Status Panel (Student ID Card Page Only) */}
      {showReadyStatusPanel && !isTeacher && (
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
          /* EXECUTIVE VIP DUAL-TONE ROYAL NAVY, METALLIC GOLD & PEARL-IVORY FACULTY ID CARD (PRINT-RAZOR-SHARP) */
          <div className="relative overflow-hidden rounded-2xl border-[3px] border-amber-500 bg-gradient-to-br from-[#FFFDF7] via-white to-[#FEF9EC] text-[#081C30] shadow-xl ring-2 ring-amber-400/35 sm:rounded-3xl">
            {/* Inner Fine Gold Filigree Inset Border */}
            <div className="pointer-events-none absolute inset-1.5 rounded-[14px] border border-amber-500/25 sm:rounded-[20px]" />

            {/* Royal Obsidian-Navy & Brushed Gold Executive Header */}
            <div
              className={`relative border-b-[4px] border-amber-400 px-3.5 py-3 text-white sm:px-6 sm:py-4 ${
                principal
                  ? "bg-gradient-to-r from-[#040E1A] via-[#0B2138] to-[#3A2606]"
                  : "bg-gradient-to-r from-[#051322] via-[#0F2942] to-[#183C60]"
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-amber-400 shadow-sm sm:h-13 sm:w-13">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-v3.png?v=5"
                      alt="EMPHSS Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-2.5 py-0.5 text-[9px] font-black tracking-wider text-[#081C30] uppercase shadow-2xs sm:text-[10px]">
                      {principal ? (
                        <Award className="h-3 w-3 shrink-0" />
                      ) : (
                        <BadgeCheck className="h-3 w-3 shrink-0" />
                      )}
                      <span>
                        {principal
                          ? "Executive Principal Pass"
                          : "Executive Faculty Pass"}
                      </span>
                    </span>
                    <h3 className="font-heading mt-1 text-xs leading-snug font-extrabold text-white sm:text-lg">
                      English Medium Public Higher Secondary School
                    </h3>
                    <p className="mt-0.5 text-[10px] font-semibold text-amber-200/95 sm:text-xs">
                      Bawli (Rajouri) •{" "}
                      {principal
                        ? "Head of Institution"
                        : "Official Faculty & Staff Identity"}
                    </p>
                  </div>
                </div>

                {/* Right Gold-Framed Monogram ID Plate */}
                <div className="shrink-0 rounded-xl border-2 border-amber-400/80 bg-amber-400/15 px-2.5 py-1.5 text-center shadow-xs sm:px-3.5 sm:py-2">
                  <p className="text-[8px] font-extrabold tracking-widest text-amber-200 uppercase sm:text-[9.5px]">
                    {principal ? "Principal ID" : "Faculty ID"}
                  </p>
                  <p className="font-heading text-xs font-black whitespace-nowrap text-white sm:text-base">
                    {card.idNumber}
                  </p>
                </div>
              </div>
            </div>

            {/* Print-Sharp Warm Ivory Executive Body */}
            <div className="relative p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
                {/* Left VIP Portrait Plinth */}
                <div className="flex items-center gap-4 border-b border-amber-200/70 pb-3.5 sm:w-40 sm:shrink-0 sm:flex-col sm:border-r sm:border-b-0 sm:pr-5 sm:pb-0">
                  <div className="shrink-0 rounded-2xl border-2 border-amber-400 bg-amber-50/70 p-1 shadow-sm">
                    <div className="h-26 w-22 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-slate-100 sm:h-34 sm:w-28">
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
                  </div>

                  <div className="min-w-0 flex-1 sm:w-full sm:flex-initial sm:text-center">
                    <p className="text-[9.5px] font-black tracking-wider text-amber-700 uppercase sm:hidden">
                      {principal ? "Head of Institution" : "Verified Faculty"}
                    </p>
                    <h4 className="font-heading text-lg leading-tight font-black text-[#081C30] uppercase sm:hidden">
                      {card.name}
                    </h4>

                    <div className="mt-1.5 inline-flex items-center justify-center rounded-lg border border-amber-400 bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-black tracking-wide text-amber-300 uppercase shadow-2xs sm:mt-0 sm:w-full">
                      {principal ? "★ PRINCIPAL" : teacherDetails.designation}
                    </div>
                    <p className="mt-1 text-[11px] font-extrabold text-[#0F2942] uppercase">
                      {card.primaryBadge}
                    </p>
                  </div>
                </div>

                {/* Right High-Contrast Executive Dossier */}
                <div className="min-w-0 flex-1">
                  <div className="hidden border-b border-slate-200 pb-2.5 sm:block">
                    <p className="text-[10px] font-black tracking-widest text-amber-700 uppercase">
                      {principal
                        ? "★ Head of Institution • Executive Faculty"
                        : "★ Verified Senior Faculty Member"}
                    </p>
                    <h4 className="font-heading mt-0.5 text-2xl leading-tight font-black tracking-tight text-[#081C30] uppercase">
                      {card.name}
                    </h4>
                    <div className="mt-2 h-1 w-24 rounded-full bg-gradient-to-r from-amber-500 to-amber-300" />
                  </div>

                  <div className="divide-y divide-slate-200/80 text-xs sm:mt-1">
                    {/* Row 1: Form Teacher | Official Mobile */}
                    <div className="grid grid-cols-2 gap-3 py-2.5">
                      <div className="border-l-[3px] border-amber-500 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                          Form Teacher / Role
                        </p>
                        <p className="mt-0.5 text-xs font-black text-[#081C30] sm:text-sm">
                          {teacherDetails.formTeacher}
                        </p>
                      </div>
                      <div className="border-l-[3px] border-amber-500 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                          Official Mobile
                        </p>
                        <p className="mt-0.5 text-xs font-black tracking-wide text-[#081C30] sm:text-sm">
                          {teacherDetails.mobile}
                        </p>
                      </div>
                    </div>

                    {/* Row 2: Subjects / Department */}
                    <div className="py-2.5">
                      <div className="border-l-[3px] border-amber-500 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                          Subjects / Department
                        </p>
                        <p className="mt-0.5 text-xs leading-snug font-extrabold text-[#081C30] sm:text-sm">
                          {teacherDetails.subjects}
                        </p>
                      </div>
                    </div>

                    {/* Row 3: Assigned Classes / Wing */}
                    <div className="pt-2.5 pb-0.5">
                      <div className="border-l-[3px] border-amber-500 pl-2.5">
                        <p className="text-[9.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                          Assigned Classes / Wing
                        </p>
                        <p className="mt-0.5 text-xs leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                          {teacherDetails.classes}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Royal Navy & Metallic Gold Signature Bar */}
            <div className="flex items-center justify-between border-t-[2.5px] border-amber-400 bg-[#081C30] px-4 py-2.5 text-[10px] text-white sm:px-6 sm:text-xs">
              <span className="font-extrabold tracking-wide text-amber-300">
                {principal
                  ? "★ EMPHSS Bawli • Head of Institution Executive ID"
                  : "★ EMPHSS Bawli • Official Verified Faculty ID"}
              </span>
              <span className="font-extrabold text-white">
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
                      src="/emphss-crest-v3.png?v=5"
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
                      Bawli (Rajouri) • {card.sessionOrRole}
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

                  <dl className="divide-y divide-slate-100 text-sm sm:mt-1">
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

                    <div className="grid grid-cols-2 divide-x divide-slate-100 py-2.5">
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
                    </div>

                    <div className="grid grid-cols-1 gap-2 pt-2.5 sm:grid-cols-3 sm:divide-x sm:divide-slate-100 sm:gap-0">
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
                    </div>
                  </dl>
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
          className={`relative overflow-hidden rounded-2xl shadow-md sm:rounded-3xl ${
            isTeacher
              ? "border-[3px] border-amber-500 bg-gradient-to-br from-[#FFFDF7] via-white to-[#FEF9EC] text-[#081C30] ring-2 ring-amber-400/30"
              : "border-2 border-[#0F2942] bg-white"
          }`}
        >
          {/* Top Header / Accent */}
          {isTeacher ? (
            <div className="flex items-center justify-between border-b-[3.5px] border-amber-400 bg-[#081C30] px-4 py-2.5 text-white sm:px-6">
              <span className="text-[10px] font-black tracking-wide text-amber-300 uppercase sm:text-xs">
                {principal
                  ? "★ EMPHSS Bawli • Executive Principal Verification"
                  : "★ EMPHSS Bawli • Executive Faculty Verification"}
              </span>
              <span className="font-heading text-xs font-black text-white sm:text-sm">
                {card.idNumber}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between border-b-2 border-amber-500 bg-[#0F2942] px-4 py-2.5 text-white sm:px-6">
              <span className="text-[10.5px] font-extrabold tracking-wide text-amber-200 uppercase sm:text-xs">
                EMPHSS Bawli • Student Identity Verification
              </span>
              <span className="font-heading text-xs font-extrabold text-white sm:text-sm">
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
                    ? "sm:border-r sm:border-amber-200/80 sm:pr-6"
                    : "sm:border-r sm:border-slate-100 sm:pr-6"
                }`}
              >
                <div
                  className={`flex aspect-square w-[198px] max-w-full items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ${
                    isTeacher
                      ? "border-2 border-amber-500 shadow-xs"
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
                <p className="mt-2 flex items-center gap-1 text-[10px] font-black tracking-tight text-[#081C30] uppercase">
                  <ShieldCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isTeacher ? "text-amber-600" : "text-emerald-600"
                    }`}
                  />
                  SCAN TO VERIFY
                </p>
                {isTeacher && (
                  <span className="mt-1 rounded-md bg-[#0F2942] px-2.5 py-0.5 font-heading text-[10.5px] font-black text-amber-300">
                    {card.idNumber}
                  </span>
                )}
              </div>

              {/* Right Column: Cardholder Summary + Guidelines */}
              <div className="min-w-0 flex-1">
                {isTeacher && teacherDetails ? (
                  <div className="mb-3 border-b border-amber-200/70 pb-2.5">
                    <p className="text-[10px] font-black tracking-wider text-amber-700 uppercase">
                      Faculty Cardholder Summary
                    </p>
                    <p className="font-heading mt-0.5 text-sm font-black text-[#081C30] uppercase sm:text-base">
                      {card.name} • {teacherDetails.designation}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-slate-700">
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

                <p className="font-heading border-b border-slate-200 pb-1.5 text-[11px] font-black tracking-wider text-[#081C30] uppercase sm:text-xs">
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
                      className="flex items-start gap-2 text-[11px] leading-snug font-semibold text-slate-800 sm:text-xs"
                    >
                      <span className="font-black text-amber-600">
                        {idx + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-[10.5px] text-slate-600 sm:text-xs">
                  <span className="font-semibold">
                    {!isTeacher && studentDetails
                      ? `Emergency Tel: ${studentDetails.mobile}`
                      : "Official Institutional Property • EMPHSS Bawli"}
                  </span>
                  <span className="font-black text-[#081C30]">
                    Principal, EMPHSS Bawli
                  </span>
                </div>
              </div>
            </div>
          </div>

          {isTeacher && (
            <div className="border-t-2 border-amber-400 bg-[#081C30] px-4 py-1.5 text-[10px] font-semibold text-amber-200 sm:px-6">
              English Medium Public Higher Secondary School, Bawli (Rajouri)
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
