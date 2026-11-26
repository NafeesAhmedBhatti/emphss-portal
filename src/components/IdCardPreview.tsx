"use client";

import { useMemo, useState } from "react";
import { generateQrSvgDataUrl } from "@/lib/qr-code";
import {
  Award,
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

function buildQrPayload(card: IdCardData): string {
  const principal = isPrincipalCard(card);
  const lines = [
    principal ? "EMPHSS BAWLI • PRINCIPAL ID" : "EMPHSS BAWLI ID",
    `ID: ${card.idNumber}`,
    `Name: ${card.name}`,
    `Role: ${card.sessionOrRole}`,
    card.primaryBadge,
  ];
  for (const f of card.fields.slice(0, 3)) {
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

function drawFrontSide(
  ctx: CanvasRenderingContext2D,
  card: IdCardData,
  photoImg: HTMLImageElement | null,
  offsetY = 0
) {
  const principal = isPrincipalCard(card);
  ctx.save();
  ctx.translate(0, offsetY);

  // Card background
  ctx.fillStyle = principal ? "#FFFDF7" : "#FFFFFF";
  ctx.fillRect(0, 0, 960, 580);

  // Outer border
  ctx.strokeStyle = principal ? "#D97706" : "#CBD5E1";
  ctx.lineWidth = principal ? 6 : 4;
  ctx.strokeRect(3, 3, 954, 574);

  // Header Bar
  if (principal) {
    const grad = ctx.createLinearGradient(0, 0, 960, 132);
    grad.addColorStop(0, "#071726");
    grad.addColorStop(0.55, "#0F2942");
    grad.addColorStop(1, "#3B2806");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 132);

    // Double Royal Gold accent strip
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 132, 960, 10);
  } else {
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 0, 960, 128);

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 128, 960, 8);
  }

  // School Name
  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(
    principal
      ? "EMPHSS BAWLI • HEAD OF INSTITUTION EXECUTIVE ID"
      : "EMPHSS BAWLI • OFFICIAL IDENTITY CARD",
    36,
    46
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("English Medium Public Higher Secondary School", 36, 86);

  ctx.fillStyle = principal ? "#FDE68A" : "#CBD5E1";
  ctx.font = principal ? "bold 16px sans-serif" : "16px sans-serif";
  ctx.fillText(
    card.type === "student"
      ? `Student ID • ${card.sessionOrRole}`
      : principal
      ? "★ PRINCIPAL & HEAD OF INSTITUTION • EMPHSS BAWLI"
      : `Staff ID • ${card.sessionOrRole}`,
    36,
    114
  );

  // ID Number Pill on right
  ctx.fillStyle = principal ? "rgba(245,158,11,0.24)" : "rgba(255,255,255,0.14)";
  ctx.fillRect(710, 30, 216, 68);
  if (principal) {
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 2;
    ctx.strokeRect(710, 30, 216, 68);
  }
  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(
    card.type === "student"
      ? "STUDENT ID"
      : principal
      ? "PRINCIPAL ID"
      : "STAFF ID",
    730,
    54
  );
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(card.idNumber, 730, 84);

  // Photo box
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(36, 172, 210, 250);
  ctx.strokeStyle = principal ? "#D97706" : "#0F2942";
  ctx.lineWidth = principal ? 4 : 3;
  ctx.strokeRect(36, 172, 210, 250);

  if (photoImg) {
    ctx.drawImage(photoImg, 38, 174, 206, 246);
  } else {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("NO PHOTO", 88, 305);
  }

  // Primary Badge under photo
  ctx.fillStyle = principal ? "#B45309" : "#0F2942";
  ctx.fillRect(36, 438, 210, 44);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(
    (principal ? "PRINCIPAL" : card.primaryBadge).slice(0, 20),
    52,
    466
  );

  // Name
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 32px sans-serif";
  ctx.fillText(card.name.slice(0, 34), 280, 208);

  // Divider line
  ctx.strokeStyle = principal ? "#FCD34D" : "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(280, 228);
  ctx.lineTo(920, 228);
  ctx.stroke();

  // Details grid
  let y = 270;
  for (const field of card.fields.slice(0, 6)) {
    ctx.fillStyle = principal ? "#92400E" : "#64748B";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(field.label.toUpperCase(), 280, y);

    ctx.fillStyle = "#0F172A";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(field.value.slice(0, 42), 470, y);

    y += 44;
  }

  // Footer strip
  ctx.fillStyle = principal ? "#FEF3C7" : "#F8FAFC";
  ctx.fillRect(4, 520, 952, 56);
  ctx.fillStyle = principal ? "#92400E" : "#475569";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(
    principal
      ? "EMPHSS, Bawli • Executive Principal Identity Card"
      : "EMPHSS, Bawli • Front Side",
    36,
    554
  );
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("Authorized Digital Record", 730, 554);

  ctx.restore();
}

function drawBackSide(
  ctx: CanvasRenderingContext2D,
  card: IdCardData,
  qrImg: HTMLImageElement | null,
  offsetY = 0
) {
  const principal = isPrincipalCard(card);
  ctx.save();
  ctx.translate(0, offsetY);

  // Card background
  ctx.fillStyle = principal ? "#FFFDF7" : "#FFFFFF";
  ctx.fillRect(0, 0, 960, 580);

  // Outer border
  ctx.strokeStyle = principal ? "#D97706" : "#CBD5E1";
  ctx.lineWidth = principal ? 6 : 4;
  ctx.strokeRect(3, 3, 954, 574);

  // Clean Top Navy + Gold Accent Strip
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(0, 0, 960, 22);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(0, 22, 960, 6);

  // Left QR Box
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(48, 86, 260, 380);
  ctx.strokeStyle = principal ? "#F59E0B" : "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 86, 260, 380);

  if (qrImg) {
    ctx.drawImage(qrImg, 68, 110, 220, 220);
  }
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("SCAN FOR DETAILS", 100, 375);
  ctx.fillStyle = "#64748B";
  ctx.font = "14px sans-serif";
  ctx.fillText("Digital Verification", 118, 402);

  // Right Rules & Guidelines
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(
    principal ? "EXECUTIVE AUTHORITY & VERIFICATION" : "RULES & REGULATIONS",
    348,
    122
  );

  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(348, 144);
  ctx.lineTo(912, 144);
  ctx.stroke();

  const rules = getBackRules(card);
  let ry = 198;
  rules.forEach((rule, idx) => {
    ctx.fillStyle = "#F59E0B";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText(`${idx + 1}.`, 348, ry);

    ctx.fillStyle = "#1E293B";
    ctx.font = "500 18px sans-serif";
    ctx.fillText(rule.slice(0, 66), 380, ry);
    ry += 56;
  });

  // Clean Bottom Authority Line
  ctx.strokeStyle = "#F1F5F9";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(348, 440);
  ctx.lineTo(912, 440);
  ctx.stroke();

  ctx.fillStyle = "#64748B";
  ctx.font = "15px sans-serif";
  ctx.fillText("Official Identity Card • Back Side", 348, 476);

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("Issuing Authority: Principal", 700, 476);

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

async function downloadIdCardPng(card: IdCardData, qrDataUrl: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1200; // Front (580) + gap (40) + Back (580)
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(0, 0, 960, 1200);

  const [photoImg, qrImg] = await Promise.all([
    card.photoData ? loadImage(card.photoData) : Promise.resolve(null),
    qrDataUrl ? loadImage(qrDataUrl) : Promise.resolve(null),
  ]);

  drawFrontSide(ctx, card, photoImg, 0);
  drawBackSide(ctx, card, qrImg, 620);

  const link = document.createElement("a");
  link.download = `${card.idNumber}-${card.name.replace(/\s+/g, "_")}-Front-Back.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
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

      {/* FRONT SIDE */}
      {side === "front" ? (
        <div
          className={`overflow-hidden rounded-2xl shadow-lg sm:rounded-3xl ${
            principal
              ? "border-2 border-amber-400 bg-gradient-to-b from-amber-50/35 via-white to-amber-50/25 ring-2 ring-amber-400/25"
              : "border border-slate-200 bg-white"
          }`}
        >
          {/* Header */}
          <div
            className={`border-b-4 px-3.5 py-3 text-white sm:px-6 sm:py-4 ${
              principal
                ? "border-amber-400 bg-gradient-to-r from-[#071626] via-[#0F2942] to-[#3B2806]"
                : "border-amber-500 bg-gradient-to-r from-[#0F2942] to-[#173E63]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 whitespace-nowrap text-[9.5px] font-bold tracking-normal text-amber-300 uppercase sm:text-[11px] sm:tracking-wider">
                  {principal && <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  <span>
                    EMPHSS Bawli •{" "}
                    {principal ? "Head of Institution" : card.sessionOrRole}
                  </span>
                </p>
                <h3 className="font-heading mt-0.5 text-[11px] leading-snug font-bold text-white sm:text-base">
                  English Medium Public Higher Secondary School, Bawli
                </h3>
              </div>
              <div
                className={`shrink-0 rounded-lg px-2 py-1 text-right sm:rounded-xl sm:px-3.5 sm:py-1.5 ${
                  principal
                    ? "border border-amber-400 bg-amber-400/20 shadow-xs"
                    : "border border-amber-400/40 bg-white/10"
                }`}
              >
                <p className="text-[8px] font-bold tracking-wider text-amber-200 uppercase sm:text-[10px]">
                  {card.type === "student"
                    ? "Student ID"
                    : principal
                    ? "Principal ID"
                    : "Staff ID"}
                </p>
                <p className="font-heading text-[11px] font-bold text-white sm:text-sm">
                  {card.idNumber}
                </p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-3.5 sm:gap-5">
              <div className="flex shrink-0 flex-col items-center">
                <div
                  className={`h-24 w-20 overflow-hidden rounded-xl bg-slate-100 shadow-xs sm:h-28 sm:w-24 sm:rounded-2xl ${
                    principal
                      ? "border-2 border-amber-500 ring-2 ring-amber-400/30"
                      : "border-2 border-[#0F2942]"
                  }`}
                >
                  {card.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={card.photoData}
                      alt={card.name}
                      className="h-full w-full object-cover"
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
                  {principal && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-500 to-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F2942] shadow-2xs">
                      <Award className="h-3 w-3" />
                      PRINCIPAL
                    </span>
                  )}
                  <span className="inline-block rounded-md bg-[#0F2942] px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    {card.primaryBadge}
                  </span>
                </div>
                <h4 className="font-heading mt-1.5 truncate text-lg font-extrabold text-[#0F2942] sm:text-xl">
                  {card.name}
                </h4>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {principal
                    ? "Principal & Head of Institution • EMPHSS Bawli"
                    : "Official EMPHSS Identity Card • Front Side"}
                </p>
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:gap-2.5">
              {card.fields.map((f) => (
                <div
                  key={f.label}
                  className={`rounded-lg px-2.5 py-1.5 sm:rounded-xl sm:px-3 sm:py-2 ${
                    principal
                      ? "border border-amber-200/80 bg-amber-50/50"
                      : "bg-slate-50"
                  }`}
                >
                  <dt
                    className={`truncate text-[10px] font-bold uppercase ${
                      principal ? "text-amber-900" : "text-slate-500"
                    }`}
                  >
                    {f.label}
                  </dt>
                  <dd className="mt-0.5 truncate font-semibold text-slate-900">
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : (
        /* BACK SIDE */
        <div
          className={`overflow-hidden rounded-2xl bg-white shadow-lg sm:rounded-3xl ${
            principal
              ? "border-2 border-amber-400 ring-2 ring-amber-400/25"
              : "border border-slate-200"
          }`}
        >
          {/* Thin Top Accent Bar */}
          <div className="h-2.5 bg-gradient-to-r from-[#0F2942] via-[#173E63] to-amber-500" />

          {/* Back Body: Compact Side-by-Side QR Scanner + Rules */}
          <div className="p-4 sm:p-6">
            <div className="flex items-center gap-3.5 sm:gap-6">
              {/* Compact Left QR Box */}
              <div
                className={`flex shrink-0 flex-col items-center rounded-xl border p-2 text-center sm:rounded-2xl sm:p-3 ${
                  principal
                    ? "border-amber-300 bg-amber-50/40"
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
                <p className="mt-1.5 flex items-center gap-1 text-[9px] font-extrabold tracking-tight text-[#0F2942] uppercase sm:text-[10px]">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                  SCAN FOR DETAILS
                </p>
              </div>

              {/* Compact Right Rules List */}
              <div className="min-w-0 flex-1">
                <p className="font-heading border-b border-slate-100 pb-1.5 text-[11px] font-extrabold tracking-wider text-[#0F2942] uppercase sm:text-xs">
                  {principal
                    ? "Executive Authority & Verification"
                    : "Rules & Regulations"}
                </p>
                <ul className="mt-2 space-y-1.5 sm:space-y-2">
                  {rules.map((rule, idx) => (
                    <li
                      key={rule}
                      className="flex items-start gap-1.5 text-[10.5px] leading-snug text-slate-700 sm:text-xs"
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[9px] font-bold text-amber-900">
                        {idx + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500 sm:text-[11px]">
                  <span>Official Identity Card</span>
                  <span className="font-bold text-[#0F2942]">
                    Issuing Authority: Principal
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#163B5E]"
          >
            <Printer className="h-4 w-4 text-amber-400" />
            Print / Save PDF
          </button>
        )}
      </div>
    </div>
  );
}
