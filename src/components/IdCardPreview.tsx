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
    // Open Royal Navy Executive Surface (Zero Cluttered Boxes)
    const bgGrad = ctx.createLinearGradient(0, 0, 960, 580);
    if (principal) {
      bgGrad.addColorStop(0, "#05101C");
      bgGrad.addColorStop(0.55, "#0B1F33");
      bgGrad.addColorStop(1, "#182A3E");
    } else {
      bgGrad.addColorStop(0, "#071829");
      bgGrad.addColorStop(0.55, "#0F2942");
      bgGrad.addColorStop(1, "#153858");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Subtle Diagonal Gold Shimmer Glow in Top-Right
    const glowGrad = ctx.createRadialGradient(840, 90, 10, 840, 90, 340);
    glowGrad.addColorStop(0, "rgba(251, 191, 36, 0.14)");
    glowGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, 960, 580);

    // Outer Gold Frame
    ctx.strokeStyle = principal ? "#F59E0B" : "#D97706";
    ctx.lineWidth = principal ? 6 : 5;
    ctx.strokeRect(3, 3, 954, 574);

    // Top Header Banner
    const hdrGrad = ctx.createLinearGradient(0, 0, 960, 126);
    if (principal) {
      hdrGrad.addColorStop(0, "#040D17");
      hdrGrad.addColorStop(0.6, "#0B2137");
      hdrGrad.addColorStop(1, "#3A2707");
    } else {
      hdrGrad.addColorStop(0, "#051220");
      hdrGrad.addColorStop(0.6, "#0B2239");
      hdrGrad.addColorStop(1, "#133554");
    }
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(6, 6, 948, 122);

    // Crisp Gold Hairline under Header
    const goldLine = ctx.createLinearGradient(6, 0, 954, 0);
    goldLine.addColorStop(0, "#F59E0B");
    goldLine.addColorStop(0.5, "#FDE68A");
    goldLine.addColorStop(1, "#D97706");
    ctx.fillStyle = goldLine;
    ctx.fillRect(6, 128, 948, 4);

    // Royal Crest Shield Logo in Header (Circular Medallion — No Square Box)
    if (logoImg) {
      ctx.save();
      ctx.drawImage(logoImg, 32, 26, 76, 76);
      ctx.restore();
    }

    const hdrTextX = logoImg ? 124 : 38;

    // Short Header Kicker
    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(
      principal
        ? "★ EMPHSS BAWLI • EXECUTIVE ID"
        : "★ EMPHSS BAWLI • FACULTY CARD",
      hdrTextX,
      46
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText("English Medium Public Higher Secondary School", hdrTextX, 79);

    ctx.fillStyle = "#FDE68A";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(
      principal
        ? "Head of Institution • Bawli"
        : "Official Faculty & Staff Identity • Bawli",
      hdrTextX,
      105
    );

    // Right Gold Monogram ID Tag
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.fillRect(712, 28, 212, 70);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(712, 28, 212, 70);

    ctx.fillStyle = "#FDE68A";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(principal ? "PRINCIPAL ID" : "FACULTY ID", 732, 52);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(card.idNumber, 732, 82);

    // Double-Ringed Gold Portrait Frame
    ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 162, 212, 254);

    ctx.fillStyle = "#133250";
    ctx.fillRect(40, 168, 200, 242);
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 3;
    ctx.strokeRect(40, 168, 200, 242);

    if (photoImg) {
      drawImageCover(ctx, photoImg, 42, 170, 196, 238);
    } else {
      ctx.fillStyle = "#94A3B8";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText("NO PHOTO", 92, 296);
    }

    // Sleek Gold Qualification Pill below Photo
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(40, 424, 200, 38);
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(
      (principal ? "★ PRINCIPAL" : card.primaryBadge || "FACULTY").slice(0, 18),
      56,
      449
    );

    const td = extractTeacherDetails(card);

    // Editorial Typography Block (Right of Photo — Open Surface, No Boxes)
    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(
      `${td.designation.toUpperCase()}  •  ${card.primaryBadge.toUpperCase()}`.slice(
        0,
        58
      ),
      284,
      184
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 33px sans-serif";
    ctx.fillText(card.name.slice(0, 28), 284, 224);

    // Fine Gold Gradient Hairline under Name
    const ruleGrad = ctx.createLinearGradient(284, 0, 916, 0);
    ruleGrad.addColorStop(0, "rgba(251, 191, 36, 0.85)");
    ruleGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.22)");
    ruleGrad.addColorStop(1, "rgba(255, 255, 255, 0.04)");
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(284, 242, 632, 1.5);

    // Row 1: Two Open Columns with 2px Gold Left Pillar (Form Teacher | Mobile Number)
    // Left Pillar 1
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(284, 262, 3, 44);
    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("FORM TEACHER", 298, 278);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(td.formTeacher.slice(0, 24), 298, 303);

    // Right Pillar 2
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(606, 262, 3, 44);
    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("MOBILE NUMBER", 620, 278);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(td.mobile.slice(0, 20), 620, 303);

    // Subtle Hairline Divider 1
    ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
    ctx.fillRect(284, 324, 632, 1);

    // Row 2: Open Ledger Row for Subjects / Department
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(284, 340, 3, 44);
    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("SUBJECTS / DEPARTMENT", 298, 356);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText(td.subjects.slice(0, 56), 298, 381);

    // Subtle Hairline Divider 2
    ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
    ctx.fillRect(284, 402, 632, 1);

    // Row 3: Open Ledger Row for Assigned Classes / Wing
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(284, 418, 3, 44);
    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("ASSIGNED CLASSES / WING", 298, 434);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(td.classes.slice(0, 56), 298, 459);

    // Bottom Executive Footer Bar
    ctx.fillStyle = "#040E1A";
    ctx.fillRect(6, 520, 948, 54);
    ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
    ctx.fillRect(6, 520, 948, 1);

    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(
      principal
        ? "★ EMPHSS, Bawli • Head of Institution Executive Identity Card"
        : "★ EMPHSS, Bawli • Verified Faculty & Staff Identity Card",
      38,
      553
    );
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("Authorized Institutional Record", 706, 553);
  } else {
    // FULL-HD PRINT-OPTIMIZED STUDENT ID CARD (Crisp Royal Header + Bold High-Contrast Print Typography)
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 580);

    // Crisp Double Outer Card Border so physical card cut-edges look sharp
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, 955, 575);

    // Rich Royal Navy Header Banner (y = 0..136)
    const stuHdrGrad = ctx.createLinearGradient(0, 0, 960, 136);
    stuHdrGrad.addColorStop(0, "#081C30");
    stuHdrGrad.addColorStop(0.55, "#0F2942");
    stuHdrGrad.addColorStop(1, "#163B5E");
    ctx.fillStyle = stuHdrGrad;
    ctx.fillRect(5, 5, 950, 131);

    // Prominent Metallic Gold Ribbon under Header
    const stuGoldBar = ctx.createLinearGradient(0, 0, 960, 0);
    stuGoldBar.addColorStop(0, "#D97706");
    stuGoldBar.addColorStop(0.5, "#FBBF24");
    stuGoldBar.addColorStop(1, "#D97706");
    ctx.fillStyle = stuGoldBar;
    ctx.fillRect(5, 136, 950, 8);

    // Pure-White Circular Medallion with Gold Ring behind School Crest Logo (100% Print Clarity!)
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(74, 70, 48, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#FBBF24";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(74, 70, 44, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, 30, 26, 88, 88);
      ctx.restore();
    }

    const stuHdrX = logoImg ? 136 : 36;
    const hdrMaxTextW = 584; // Leaves clean breathing space before Student ID box at x=734

    ctx.fillStyle = "#FCD34D";
    ctx.font = '800 16.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("★ EMPHSS BAWLI • OFFICIAL STUDENT IDENTITY CARD", stuHdrX, 42);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(
      ctx,
      "English Medium Public Higher Secondary School",
      hdrMaxTextW,
      27,
      21,
      "900"
    );
    ctx.fillText(
      "English Medium Public Higher Secondary School",
      stuHdrX,
      79
    );

    ctx.fillStyle = "#FEF08A";
    ctx.font = '800 18.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Bawli (Rajouri)  •  ${card.sessionOrRole}`, stuHdrX, 113);

    // High-Contrast Student ID Badge in Top-Right (x = 734..934)
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(734, 26, 200, 86);
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(734, 26, 200, 86);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FDE68A";
    ctx.font = '800 13.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("STUDENT ID", 834, 52);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fitFontSize(ctx, card.idNumber, 184, 24, 17, "900");
    ctx.fillText(card.idNumber, 834, 88);
    ctx.restore();

    // Left Portrait Photo Frame (Aspect-Preserving Cover Crop — Never Stretched!)
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(30, 160, 220, 272);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(30, 160, 220, 272);

    if (photoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(32, 162, 216, 268);
      ctx.clip();
      drawImageCover(ctx, photoImg, 32, 162, 216, 268);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#64748B";
      ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText("NO PHOTO", 140, 304);
      ctx.restore();
    }

    const badgeParts = card.primaryBadge
      .split("•")
      .map((p) => p.trim())
      .filter(Boolean);
    const classBadgeText = badgeParts[0] || card.primaryBadge;
    const rollBadgeText = badgeParts[1] || "";

    // Bold Navy & Gold Class + Roll Badge Box right below Photo (y = 440..532)
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(30, 440, 220, 92);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(30, 440, 220, 92);

    ctx.save();
    ctx.textAlign = "center";
    if (rollBadgeText) {
      ctx.font = fitFontSize(ctx, classBadgeText, 204, 19.5, 13.5, "900");
      ctx.fillStyle = "#FCD34D";
      ctx.fillText(classBadgeText, 140, 473);

      ctx.fillStyle = "rgba(251, 191, 36, 0.4)";
      ctx.fillRect(46, 485, 188, 1.5);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFontSize(ctx, rollBadgeText, 204, 22, 15, "900");
      ctx.fillText(rollBadgeText, 140, 517);
    } else {
      ctx.font = fitFontSize(ctx, classBadgeText, 204, 21, 14, "900");
      ctx.fillStyle = "#FCD34D";
      ctx.fillText(classBadgeText, 140, 493);
    }
    ctx.restore();

    // Right-Side Student Full Name — Bold, Commanding & Crystal Clear in Print!
    const rightX = 272;
    const rightMaxW = 660; // x = 272..932
    ctx.fillStyle = "#0F2942";
    ctx.font = fitFontSize(ctx, card.name.toUpperCase(), rightMaxW, 35, 24, "900");
    ctx.fillText(card.name.toUpperCase(), rightX, 196);

    // Crisp Royal Gold & Navy Accent Rule under Student Name
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(rightX, 210, 180, 4);
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(rightX + 180, 210, rightMaxW - 180, 3);

    // 6 Bold, High-Contrast Student Detail Rows (y = 224..536 — 52px per row!)
    const fields = card.fields.slice(0, 6);
    const labelMap: Record<string, string> = {
      "FATHER'S NAME": "FATHER'S NAME",
      "MOTHER'S NAME": "MOTHER'S NAME",
      "DATE OF BIRTH": "DOB / GENDER",
      "MOBILE NUMBER": "MOBILE NO.",
      ADDRESS: "ADDRESS",
      TRANSPORT: "TRANSPORT",
    };

    let rowTop = 224;
    const rowHeight = 50;
    const valueX = 456;
    const valueMaxW = 932 - valueX; // 476px

    fields.forEach((field, idx) => {
      if (idx % 2 === 0) {
        ctx.fillStyle = "#F1F5F9";
        ctx.fillRect(rightX, rowTop, rightMaxW, rowHeight - 4);
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(rightX, rowTop, rightMaxW, rowHeight - 4);
      }
      // Subtle bottom divider line for neat alignment
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(rightX, rowTop + rowHeight - 4, rightMaxW, 1.2);

      const rawUpper = field.label.toUpperCase();
      const shortLabel = labelMap[rawUpper] || rawUpper;
      const textBaseline = rowTop + 31;

      // Dark Navy-Slate Bold Label (Never washed-out light gray!)
      ctx.fillStyle = "#1E3A5F";
      ctx.font = '800 17px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${shortLabel}:`, rightX + 10, textBaseline);

      // Extra-Bold Pure Dark Ink Value (Clearly readable on physical PVC cards!)
      const valText = (field.value || "—").trim();
      ctx.fillStyle = "#071526";
      ctx.font = fitFontSize(ctx, valText, valueMaxW - 10, 23, 16.5, "800");
      ctx.fillText(valText, valueX, textBaseline);

      rowTop += rowHeight;
    });

    // Sleek Royal Navy Bottom Strip (Compact so main body stays large & spacious!)
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(5, 544, 950, 31);
    ctx.fillStyle = "#FCD34D";
    ctx.font = '800 14.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      "★ EMPHSS BAWLI • VERIFIED OFFICIAL STUDENT IDENTITY CARD",
      30,
      565
    );
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 14.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("ISSUING AUTHORITY: PRINCIPAL", 930, 565);
    ctx.restore();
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
    // Full Royal Navy Executive Back Side for Teachers & Principal
    const bgGrad = ctx.createLinearGradient(0, 0, 960, 580);
    bgGrad.addColorStop(0, "#071728");
    bgGrad.addColorStop(0.55, "#0F2942");
    bgGrad.addColorStop(1, "#133554");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 960, 580);

    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = principal ? 6 : 5;
    ctx.strokeRect(3, 3, 954, 574);

    // Top Gold Accent Strip
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(6, 6, 948, 10);

    // Left White QR Verification Box with Gold Frame
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(48, 78, 260, 392);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(48, 78, 260, 392);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(68, 102, 220, 220);
    if (qrImg) {
      ctx.drawImage(qrImg, 74, 108, 208, 208);
    }

    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("SCAN FOR DETAILS", 100, 368);
    ctx.fillStyle = "#CBD5E1";
    ctx.font = "14px sans-serif";
    ctx.fillText("Faculty Verification", 114, 396);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(card.idNumber, 130, 432);

    // Right Rules & Guidelines in Crisp White + Gold
    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText(
      principal
        ? "EXECUTIVE AUTHORITY & VERIFICATION"
        : "FACULTY & STAFF GUIDELINES",
      348,
      118
    );

    ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(348, 140);
    ctx.lineTo(912, 140);
    ctx.stroke();

    const rules = getBackRules(card);
    let ry = 194;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#FBBF24";
      ctx.font = "bold 19px sans-serif";
      ctx.fillText(`${idx + 1}.`, 348, ry);

      ctx.fillStyle = "#F8FAFC";
      ctx.font = "500 18px sans-serif";
      ctx.fillText(rule.slice(0, 66), 382, ry);
      ry += 56;
    });

    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(348, 436);
    ctx.lineTo(912, 436);
    ctx.stroke();

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "15px sans-serif";
    ctx.fillText("Official Faculty Identity Card • Back Side", 348, 472);

    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("Issuing Authority: Principal", 700, 472);
  } else {
    // Student Back Side (Crisp High-Contrast White + Navy + Gold)
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 580);

    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, 955, 575);

    // Full Header Strip on Student Back Side
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(5, 5, 950, 58);
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(5, 63, 950, 6);

    ctx.fillStyle = "#FCD34D";
    ctx.font = '800 18px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      `★ EMPHSS BAWLI • OFFICIAL STUDENT ID CARD (BACK SIDE • ${card.idNumber})`,
      34,
      41
    );

    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(44, 96, 266, 404);
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(44, 96, 266, 404);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(63, 112, 228, 228);
    if (qrImg) {
      ctx.drawImage(qrImg, 67, 116, 220, 220);
    }
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#0F2942";
    ctx.font = '800 17.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("SCAN FOR DETAILS", 177, 372);
    ctx.fillStyle = "#334155";
    ctx.font = '700 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Official Verification", 177, 398);
    ctx.fillStyle = "#0F2942";
    ctx.font = '900 19px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.idNumber, 177, 434);
    ctx.fillStyle = "#0F2942";
    ctx.font = '800 15px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText(card.name.slice(0, 22).toUpperCase(), 177, 466);
    ctx.restore();

    ctx.fillStyle = "#0F2942";
    ctx.font = '900 25px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("RULES & REGULATIONS", 344, 130);

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(344, 144, 574, 3);

    const rules = getBackRules(card);
    let ry = 198;
    rules.forEach((rule, idx) => {
      ctx.fillStyle = "#D97706";
      ctx.font = '900 20px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${idx + 1}.`, 344, ry);

      ctx.fillStyle = "#0F172A";
      ctx.font = fitFontSize(ctx, rule, 536, 19, 15.5, "700");
      ctx.fillText(rule, 378, ry);
      ry += 58;
    });

    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(344, 444);
    ctx.lineTo(918, 444);
    ctx.stroke();

    ctx.fillStyle = "#1E293B";
    ctx.font = '700 16.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("English Medium Public Hr. Sec. School, Bawli", 344, 480);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "#0F2942";
    ctx.font = '900 17.5px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    ctx.fillText("Issuing Authority: Principal", 918, 480);
    ctx.restore();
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
  // FULL-HD 600-DPI SUPERSAMPLED CANVAS (2160 x 2700 px) — Ultra-Crisp PVC & Paper Printing!
  const HD_SCALE = 2.25;
  const logicalW = 960;
  const logicalH = 1200; // Front (580) + gap (40) + Back (580)
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(logicalW * HD_SCALE);
  canvas.height = Math.round(logicalH * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 0, logicalW, logicalH);

  const [photoImg, qrImg, logoImg] = await Promise.all([
    card.photoData ? loadImage(card.photoData) : Promise.resolve(null),
    qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
    loadImage("/emphss-crest-v3.png?v=5"),
  ]);

  drawFrontSide(ctx, card, photoImg, logoImg, 0);
  drawBackSide(ctx, card, qrImg, 620);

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
}: {
  card: IdCardData;
  showPrintButton?: boolean;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const principal = useMemo(() => isPrincipalCard(card), [card]);
  const isTeacher = card.type === "teacher";
  const teacherDetails = useMemo(
    () => (isTeacher ? extractTeacherDetails(card) : null),
    [card, isTeacher]
  );

  const qrPayload = useMemo(() => buildQrPayload(card), [card]);
  const qrDataUrl = useMemo(() => generateQrSvgDataUrl(qrPayload), [qrPayload]);
  const rules = useMemo(() => getBackRules(card), [card]);

  return (
    <div className="space-y-4">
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
          /* ULTRA-PREMIUM OPEN ROYAL NAVY & GOLD LEDGER FACULTY ID CARD (NO CLUTTERED BOXES) */
          <div
            className={`relative overflow-hidden rounded-2xl shadow-xl sm:rounded-3xl ${
              principal
                ? "border-2 border-amber-400 bg-gradient-to-br from-[#05111D] via-[#0B2035] to-[#1A2B3F] text-white ring-2 ring-amber-400/30"
                : "border-2 border-amber-400/80 bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#15395A] text-white ring-1 ring-amber-400/20"
            }`}
          >
            {/* Subtle Ambient Gold Corner Glow */}
            <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-20 h-48 w-48 rounded-full bg-sky-400/10 blur-3xl" />

            {/* Executive Header — Zero Overlap Guaranteed */}
            <div
              className={`relative border-b border-amber-400/60 px-3.5 py-3 sm:px-6 sm:py-4 ${
                principal
                  ? "bg-gradient-to-r from-[#040D17] via-[#0C2238] to-[#3A2707]"
                  : "bg-gradient-to-r from-[#051321] via-[#0B2239] to-[#133554]"
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs sm:h-11 sm:w-11">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-v3.png?v=5"
                      alt="EMPHSS Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-[9.5px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                      {principal ? (
                        <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate">
                        {principal
                          ? "EMPHSS Bawli • Principal"
                          : "EMPHSS Bawli • Faculty"}
                      </span>
                    </p>
                    <h3 className="font-heading mt-0.5 text-[11.5px] leading-snug font-extrabold text-white sm:text-base">
                      English Medium Public Higher Secondary School, Bawli
                    </h3>
                  </div>
                </div>

                {/* Right Gold Monogram ID Tag */}
                <div className="shrink-0 rounded-xl border border-amber-400/70 bg-amber-400/12 px-2.5 py-1.5 text-right shadow-2xs">
                  <p className="text-[8px] font-extrabold tracking-widest text-amber-200 uppercase sm:text-[9.5px]">
                    {principal ? "Principal ID" : "Faculty ID"}
                  </p>
                  <p className="font-heading text-[11.5px] font-extrabold whitespace-nowrap text-white sm:text-sm">
                    {card.idNumber}
                  </p>
                </div>
              </div>

              {/* Fine Metallic Gold Hairline Accent */}
              <div className="absolute right-0 bottom-0 left-0 h-[2px] bg-gradient-to-r from-amber-500 via-amber-200 to-amber-500" />
            </div>

            {/* Open Surface Body — No Separate Boxes */}
            <div className="relative p-4 sm:px-6 sm:py-5">
              {/* Top Hero Profile Row: Double-Framed Gold Portrait + Editorial Name Block */}
              <div className="flex items-center gap-3.5 sm:gap-5">
                <div className="relative shrink-0">
                  <div className="rounded-2xl border border-amber-400/35 p-1">
                    <div className="h-24 w-20 overflow-hidden rounded-xl border-2 border-amber-400 bg-[#153656] shadow-lg sm:h-28 sm:w-24">
                      {card.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={card.photoData}
                          alt={card.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-amber-200/60">
                          <User className="h-8 w-8" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  {/* Designation & Qualification Micro-Ribbon */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 to-amber-500 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#0F2942] shadow-2xs">
                      {principal ? (
                        <Award className="h-3 w-3 shrink-0 text-[#0F2942]" />
                      ) : (
                        <BadgeCheck className="h-3 w-3 shrink-0 text-[#0F2942]" />
                      )}
                      <span>{teacherDetails.designation}</span>
                    </span>
                    <span className="inline-flex items-center rounded-md border border-amber-300/45 bg-amber-300/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-200">
                      {card.primaryBadge}
                    </span>
                  </div>

                  {/* Full Name on Open Navy Canvas */}
                  <h4 className="font-heading mt-1.5 text-base leading-tight font-extrabold tracking-tight text-white sm:text-2xl">
                    {card.name}
                  </h4>

                  <p className="mt-0.5 text-[10.5px] font-medium text-amber-200/85 sm:text-[11px]">
                    {principal
                      ? "Principal & Head of Institution"
                      : "Verified Faculty • EMPHSS Bawli"}
                  </p>

                  {/* Gradient Gold Divider Line under Name */}
                  <div className="mt-2 h-[1.5px] w-full bg-gradient-to-r from-amber-400/80 via-white/20 to-transparent" />
                </div>
              </div>

              {/* Open Architectural Specification Ledger (Zero Boxes — Clean Hairlines & Gold Left Pillars) */}
              <div className="mt-4 divide-y divide-white/12 border-t border-white/12 text-xs">
                {/* Row 1: Two Columns Divided by Fine Vertical Hairline */}
                <div className="grid grid-cols-2 divide-x divide-white/12 py-2.5">
                  <div className="pr-3">
                    <div className="border-l-2 border-amber-400 pl-2.5">
                      <p className="text-[9.5px] font-extrabold tracking-widest text-amber-300/90 uppercase">
                        Form Teacher
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-white sm:text-sm">
                        {teacherDetails.formTeacher}
                      </p>
                    </div>
                  </div>

                  <div className="pl-3">
                    <div className="border-l-2 border-amber-400 pl-2.5">
                      <p className="text-[9.5px] font-extrabold tracking-widest text-amber-300/90 uppercase">
                        Mobile Number
                      </p>
                      <p className="mt-0.5 text-xs font-bold tracking-wide text-white sm:text-sm">
                        {teacherDetails.mobile}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Row 2: Full-Width Open Ledger Row for Subjects / Department */}
                <div className="py-2.5">
                  <div className="border-l-2 border-amber-400 pl-2.5">
                    <p className="text-[9.5px] font-extrabold tracking-widest text-amber-300/90 uppercase">
                      Subjects / Department
                    </p>
                    <p className="mt-0.5 text-xs leading-snug font-bold text-white sm:text-sm">
                      {teacherDetails.subjects}
                    </p>
                  </div>
                </div>

                {/* Row 3: Full-Width Open Ledger Row for Assigned Classes / Wing */}
                <div className="pt-2.5 pb-1">
                  <div className="border-l-2 border-amber-400 pl-2.5">
                    <p className="text-[9.5px] font-extrabold tracking-widest text-amber-300/90 uppercase">
                      Assigned Classes / Wing
                    </p>
                    <p className="mt-0.5 text-xs leading-snug font-semibold text-slate-100 sm:text-sm">
                      {teacherDetails.classes}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Gold-Trimmed Verification Strip */}
            <div className="flex items-center justify-between border-t border-amber-400/25 bg-[#040E1A]/90 px-4 py-2.5 text-[10px] sm:px-6 sm:text-[11px]">
              <span className="font-bold tracking-wide text-amber-300">
                {principal
                  ? "★ Official Executive Identity Card"
                  : "★ Official EMPHSS Faculty Identity Card"}
              </span>
              <span className="font-semibold text-slate-300">
                Authorized Record
              </span>
            </div>
          </div>
        ) : (
          /* STUDENT ID CARD (Classic White Body + Navy/Amber Header — Bold Print-Matched Preview) */
          <div className="overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-white shadow-lg sm:rounded-3xl">
            <div className="border-b-4 border-amber-500 bg-gradient-to-r from-[#081C30] via-[#0F2942] to-[#163B5E] px-3.5 py-3 text-white sm:px-6 sm:py-4">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-amber-400 shadow-sm sm:h-13 sm:w-13">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-v3.png?v=5"
                      alt="EMPHSS Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-extrabold tracking-wide text-amber-300 uppercase sm:text-xs">
                      EMPHSS Bawli • {card.sessionOrRole}
                    </p>
                    <h3 className="font-heading mt-0.5 text-xs leading-snug font-extrabold text-white sm:text-lg">
                      English Medium Public Higher Secondary School, Bawli
                    </h3>
                  </div>
                </div>

                <div className="shrink-0 rounded-xl border border-amber-400/70 bg-white/15 px-2.5 py-1.5 text-right">
                  <p className="text-[8.5px] font-extrabold tracking-wider text-amber-200 uppercase sm:text-[10px]">
                    Student ID
                  </p>
                  <p className="font-heading text-xs font-extrabold whitespace-nowrap text-white sm:text-base">
                    {card.idNumber}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-3.5 border-b-2 border-slate-100 pb-3.5 sm:gap-5">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="h-25 w-21 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-slate-100 shadow-xs sm:h-30 sm:w-25 sm:rounded-2xl">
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

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {card.primaryBadge
                      .split("•")
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((part, idx) => (
                        <span
                          key={part}
                          className={
                            idx === 0
                              ? "inline-block rounded-md bg-[#0F2942] px-2.5 py-1 text-xs font-extrabold text-amber-300 shadow-2xs"
                              : "inline-block rounded-md border border-amber-400 bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-[#0F2942] shadow-2xs"
                          }
                        >
                          {part}
                        </span>
                      ))}
                  </div>
                  <h4 className="font-heading mt-1.5 text-lg leading-tight font-extrabold text-[#0F2942] uppercase sm:text-2xl">
                    {card.name}
                  </h4>
                  <p className="mt-0.5 text-[11px] font-bold text-slate-500">
                    Full-HD Print-Ready Official Student Identity Card
                  </p>
                </div>
              </div>

              <dl className="mt-3.5 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 sm:gap-2.5">
                {card.fields.map((f) => (
                  <div
                    key={f.label}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2"
                  >
                    <dt className="truncate text-[10.5px] font-extrabold tracking-wide text-[#1E3A5F] uppercase">
                      {f.label}
                    </dt>
                    <dd className="mt-0.5 truncate text-[13px] font-extrabold text-[#071526] sm:text-sm">
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>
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
          className={`overflow-hidden rounded-2xl shadow-xl sm:rounded-3xl ${
            isTeacher
              ? "border-2 border-amber-400/80 bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#15395A] text-white ring-1 ring-amber-400/20"
              : "border border-slate-200 bg-white"
          }`}
        >
          {/* Thin Top Accent Bar */}
          <div
            className={`h-2.5 bg-gradient-to-r ${
              isTeacher
                ? "from-amber-500 via-amber-200 to-amber-500"
                : "from-[#0F2942] via-[#173E63] to-amber-500"
            }`}
          />

          {/* Back Body: Compact Side-by-Side QR Scanner + Rules */}
          <div className="p-4 sm:p-6">
            <div className="flex items-center gap-3.5 sm:gap-6">
              {/* Compact Left QR Box */}
              <div
                className={`flex shrink-0 flex-col items-center rounded-xl border p-2 text-center sm:rounded-2xl sm:p-3 ${
                  isTeacher
                    ? "border-amber-400/40 bg-white/8"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 sm:h-28 sm:w-28">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt="QR Verification Code"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <QrCode className="h-8 w-8 text-slate-300" />
                  )}
                </div>
                <p
                  className={`mt-1.5 flex items-center gap-1 text-[9px] font-extrabold tracking-tight uppercase sm:text-[10px] ${
                    isTeacher ? "text-amber-300" : "text-[#0F2942]"
                  }`}
                >
                  <ShieldCheck
                    className={`h-3 w-3 shrink-0 ${
                      isTeacher ? "text-amber-400" : "text-emerald-600"
                    }`}
                  />
                  SCAN FOR DETAILS
                </p>
              </div>

              {/* Compact Right Rules List */}
              <div className="min-w-0 flex-1">
                <p
                  className={`font-heading border-b pb-1.5 text-[11px] font-extrabold tracking-wider uppercase sm:text-xs ${
                    isTeacher
                      ? "border-white/15 text-amber-300"
                      : "border-slate-100 text-[#0F2942]"
                  }`}
                >
                  {principal
                    ? "Executive Authority & Verification"
                    : isTeacher
                    ? "Faculty & Staff Guidelines"
                    : "Rules & Regulations"}
                </p>
                <ul className="mt-2 space-y-1.5 sm:space-y-2">
                  {rules.map((rule, idx) => (
                    <li
                      key={rule}
                      className={`flex items-start gap-1.5 text-[10.5px] leading-snug sm:text-xs ${
                        isTeacher ? "text-slate-100" : "text-slate-700"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                          isTeacher
                            ? "bg-amber-400 text-[#0F2942]"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>

                <div
                  className={`mt-3 flex items-center justify-between border-t pt-2 text-[10px] sm:text-[11px] ${
                    isTeacher
                      ? "border-white/15 text-slate-300"
                      : "border-slate-100 text-slate-500"
                  }`}
                >
                  <span>Official Identity Card</span>
                  <span
                    className={`font-bold ${
                      isTeacher ? "text-amber-300" : "text-[#0F2942]"
                    }`}
                  >
                    Issuing Authority: Principal
                  </span>
                </div>
              </div>
            </div>
          </div>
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
