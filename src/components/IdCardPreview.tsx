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

function drawFrontSide(
  ctx: CanvasRenderingContext2D,
  card: IdCardData,
  photoImg: HTMLImageElement | null,
  offsetY = 0
) {
  const principal = isPrincipalCard(card);
  const isTeacher = card.type === "teacher";
  ctx.save();
  ctx.translate(0, offsetY);

  // Card background
  ctx.fillStyle = principal ? "#FFFDF7" : "#FFFFFF";
  ctx.fillRect(0, 0, 960, 580);

  // Outer border
  ctx.strokeStyle = principal
    ? "#D97706"
    : isTeacher
    ? "#0E7490"
    : "#CBD5E1";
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

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 132, 960, 10);
  } else if (isTeacher) {
    const grad = ctx.createLinearGradient(0, 0, 960, 128);
    grad.addColorStop(0, "#0B2239");
    grad.addColorStop(0.55, "#113A5C");
    grad.addColorStop(1, "#0E4F63");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 128);

    ctx.fillStyle = "#10B981";
    ctx.fillRect(0, 128, 960, 8);
  } else {
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 0, 960, 128);

    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(0, 128, 960, 8);
  }

  // Short Header Kicker (Never Overlaps ID Pill)
  ctx.fillStyle = principal ? "#FBBF24" : isTeacher ? "#6EE7B7" : "#FBBF24";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText(
    principal
      ? "EMPHSS BAWLI • HEAD OF INSTITUTION"
      : isTeacher
      ? "EMPHSS BAWLI • OFFICIAL FACULTY CARD"
      : "EMPHSS BAWLI • OFFICIAL STUDENT ID CARD",
    36,
    46
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText("English Medium Public Higher Secondary School", 36, 84);

  ctx.fillStyle = principal ? "#FDE68A" : "#CBD5E1";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(
    card.type === "student"
      ? `Bawli • ${card.sessionOrRole}`
      : principal
      ? "★ PRINCIPAL & HEAD OF INSTITUTION • BAWLI"
      : `Bawli • ${card.sessionOrRole}`,
    36,
    112
  );

  // ID Number Pill on right
  ctx.fillStyle = principal
    ? "rgba(245,158,11,0.24)"
    : isTeacher
    ? "rgba(16,185,129,0.18)"
    : "rgba(255,255,255,0.14)";
  ctx.fillRect(710, 30, 216, 68);
  ctx.strokeStyle = principal
    ? "#FBBF24"
    : isTeacher
    ? "#34D399"
    : "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2;
  ctx.strokeRect(710, 30, 216, 68);

  ctx.fillStyle = principal ? "#FDE68A" : isTeacher ? "#A7F3D0" : "#FDE68A";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(
    card.type === "student"
      ? "STUDENT ID"
      : principal
      ? "PRINCIPAL ID"
      : "FACULTY ID",
    730,
    54
  );
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(card.idNumber, 730, 84);

  // Photo box
  ctx.fillStyle = "#F1F5F9";
  ctx.fillRect(36, 172, 210, 250);
  ctx.strokeStyle = principal
    ? "#D97706"
    : isTeacher
    ? "#0E7490"
    : "#0F2942";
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
  ctx.fillStyle = principal
    ? "#B45309"
    : isTeacher
    ? "#0F2942"
    : "#0F2942";
  ctx.fillRect(36, 434, 210, 44);
  ctx.fillStyle = principal ? "#FFFFFF" : isTeacher ? "#6EE7B7" : "#FBBF24";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(
    (principal ? "★ PRINCIPAL" : card.primaryBadge).slice(0, 20),
    50,
    462
  );

  // Name
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 31px sans-serif";
  ctx.fillText(card.name.slice(0, 32), 280, 206);

  if (isTeacher) {
    const td = extractTeacherDetails(card);
    ctx.fillStyle = principal ? "#B45309" : "#047857";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(
      `${td.designation} • Qualification: ${card.primaryBadge}`.slice(0, 56),
      280,
      234
    );

    ctx.strokeStyle = principal ? "#FCD34D" : "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(280, 252);
    ctx.lineTo(920, 252);
    ctx.stroke();

    const rows = [
      { label: "FORM TEACHER", value: td.formTeacher },
      { label: "MOBILE NUMBER", value: td.mobile },
      { label: "SUBJECTS / DEPT", value: td.subjects },
      { label: "CLASSES / WING", value: td.classes },
    ];
    let y = 294;
    for (const r of rows) {
      ctx.fillStyle = principal ? "#92400E" : "#64748B";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(r.label, 280, y);

      ctx.fillStyle = "#0F172A";
      ctx.font = "bold 19px sans-serif";
      ctx.fillText(r.value.slice(0, 46), 470, y);
      y += 48;
    }
  } else {
    // Student Divider line
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(280, 226);
    ctx.lineTo(920, 226);
    ctx.stroke();

    let y = 268;
    for (const field of card.fields.slice(0, 6)) {
      ctx.fillStyle = "#64748B";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(field.label.toUpperCase(), 280, y);

      ctx.fillStyle = "#0F172A";
      ctx.font = "600 20px sans-serif";
      ctx.fillText(field.value.slice(0, 42), 470, y);

      y += 44;
    }
  }

  // Footer strip
  ctx.fillStyle = principal ? "#FEF3C7" : isTeacher ? "#ECFDF5" : "#F8FAFC";
  ctx.fillRect(4, 520, 952, 56);
  ctx.fillStyle = principal ? "#92400E" : isTeacher ? "#065F46" : "#475569";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(
    principal
      ? "EMPHSS, Bawli • Executive Principal Identity Card"
      : isTeacher
      ? "EMPHSS, Bawli • Verified Faculty & Staff Identity Card"
      : "EMPHSS, Bawli • Official Student Identity Card",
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
  const isTeacher = card.type === "teacher";
  ctx.save();
  ctx.translate(0, offsetY);

  // Card background
  ctx.fillStyle = principal ? "#FFFDF7" : "#FFFFFF";
  ctx.fillRect(0, 0, 960, 580);

  // Outer border
  ctx.strokeStyle = principal
    ? "#D97706"
    : isTeacher
    ? "#0E7490"
    : "#CBD5E1";
  ctx.lineWidth = principal ? 6 : 4;
  ctx.strokeRect(3, 3, 954, 574);

  // Clean Top Navy + Accent Strip
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(0, 0, 960, 22);
  ctx.fillStyle = principal ? "#F59E0B" : isTeacher ? "#10B981" : "#F59E0B";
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
    ctx.fillStyle = principal ? "#F59E0B" : isTeacher ? "#059669" : "#F59E0B";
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

      {/* FRONT SIDE */}
      {side === "front" ? (
        <div
          className={`overflow-hidden rounded-2xl shadow-lg sm:rounded-3xl ${
            principal
              ? "border-2 border-amber-400 bg-gradient-to-b from-amber-50/35 via-white to-amber-50/25 ring-2 ring-amber-400/25"
              : isTeacher
              ? "border-2 border-[#0E4F63]/30 bg-white ring-1 ring-emerald-500/15"
              : "border border-slate-200 bg-white"
          }`}
        >
          {/* Header — Guaranteed Zero Overlap Between Left Title and Right ID Badge */}
          <div
            className={`border-b-4 px-3.5 py-3 text-white sm:px-6 sm:py-4 ${
              principal
                ? "border-amber-400 bg-gradient-to-r from-[#071626] via-[#0F2942] to-[#3B2806]"
                : isTeacher
                ? "border-emerald-400 bg-gradient-to-r from-[#0B2239] via-[#113A5C] to-[#0E4F63]"
                : "border-amber-500 bg-gradient-to-r from-[#0F2942] to-[#173E63]"
            }`}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <p
                  className={`flex items-center gap-1 truncate text-[9.5px] font-extrabold tracking-wide uppercase sm:text-[11px] ${
                    principal
                      ? "text-amber-300"
                      : isTeacher
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  {principal ? (
                    <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  ) : isTeacher ? (
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  ) : null}
                  <span className="truncate">
                    {principal
                      ? "EMPHSS Bawli • Executive ID"
                      : isTeacher
                      ? "EMPHSS Bawli • Faculty Card"
                      : `EMPHSS Bawli • ${card.sessionOrRole}`}
                  </span>
                </p>
                <h3 className="font-heading mt-0.5 text-[11.5px] leading-snug font-bold text-white sm:text-base">
                  English Medium Public Higher Secondary School, Bawli
                </h3>
              </div>

              <div
                className={`shrink-0 rounded-xl px-2.5 py-1.5 text-right ${
                  principal
                    ? "border border-amber-400 bg-amber-400/20 shadow-xs"
                    : isTeacher
                    ? "border border-emerald-300/40 bg-white/10 shadow-2xs"
                    : "border border-amber-400/40 bg-white/10"
                }`}
              >
                <p
                  className={`text-[8px] font-bold tracking-wider uppercase sm:text-[9.5px] ${
                    principal
                      ? "text-amber-200"
                      : isTeacher
                      ? "text-emerald-200"
                      : "text-amber-200"
                  }`}
                >
                  {card.type === "student"
                    ? "Student ID"
                    : principal
                    ? "Principal ID"
                    : "Faculty ID"}
                </p>
                <p className="font-heading text-[11.5px] font-extrabold whitespace-nowrap text-white sm:text-sm">
                  {card.idNumber}
                </p>
              </div>
            </div>
          </div>

          {/* Body: Distinct Teacher/Principal Layout vs Student Layout */}
          {isTeacher && teacherDetails ? (
            <div className="p-4 sm:p-5">
              {/* Top Profile Row */}
              <div className="flex items-center gap-3.5 border-b border-slate-100 pb-3.5 sm:gap-5">
                <div className="flex shrink-0 flex-col items-center">
                  <div
                    className={`h-24 w-20 overflow-hidden rounded-xl bg-slate-100 shadow-xs sm:h-28 sm:w-24 sm:rounded-2xl ${
                      principal
                        ? "border-2 border-amber-500 ring-2 ring-amber-400/30"
                        : "border-2 border-[#0E4F63]"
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
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[10.5px] font-extrabold shadow-2xs ${
                        principal
                          ? "bg-gradient-to-r from-amber-500 to-amber-400 text-[#0F2942]"
                          : "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300"
                      }`}
                    >
                      {principal ? (
                        <Award className="h-3 w-3 shrink-0" />
                      ) : (
                        <BadgeCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                      )}
                      <span>{teacherDetails.designation}</span>
                    </span>
                    <span className="inline-block rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                      {card.primaryBadge}
                    </span>
                  </div>

                  <h4 className="font-heading mt-1.5 text-base leading-tight font-extrabold text-[#0F2942] sm:text-xl">
                    {card.name}
                  </h4>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    {principal
                      ? "Principal & Head of Institution • EMPHSS Bawli"
                      : "Verified Faculty & Staff Member • EMPHSS Bawli"}
                  </p>
                </div>
              </div>

              {/* Balanced 4-Box Faculty Grid: 2 Top Side-by-Side + 2 Full-Width Below (Zero Truncation!) */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:gap-2.5">
                <div
                  className={`rounded-xl px-3 py-2 ${
                    principal
                      ? "border border-amber-200/80 bg-amber-50/50"
                      : "border border-slate-100 bg-slate-50/90"
                  }`}
                >
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      principal ? "text-amber-900" : "text-slate-500"
                    }`}
                  >
                    Form Teacher
                  </p>
                  <p className="mt-0.5 font-bold text-[#0F2942]">
                    {teacherDetails.formTeacher}
                  </p>
                </div>

                <div
                  className={`rounded-xl px-3 py-2 ${
                    principal
                      ? "border border-amber-200/80 bg-amber-50/50"
                      : "border border-slate-100 bg-slate-50/90"
                  }`}
                >
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      principal ? "text-amber-900" : "text-slate-500"
                    }`}
                  >
                    Mobile Number
                  </p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {teacherDetails.mobile}
                  </p>
                </div>

                <div
                  className={`col-span-2 rounded-xl px-3 py-2 ${
                    principal
                      ? "border border-amber-200/80 bg-amber-50/50"
                      : "border border-slate-100 bg-slate-50/90"
                  }`}
                >
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      principal ? "text-amber-900" : "text-slate-500"
                    }`}
                  >
                    Subjects / Department
                  </p>
                  <p className="mt-0.5 leading-snug font-bold text-slate-900">
                    {teacherDetails.subjects}
                  </p>
                </div>

                <div
                  className={`col-span-2 rounded-xl px-3 py-2 ${
                    principal
                      ? "border border-amber-200/80 bg-amber-50/50"
                      : "border border-slate-100 bg-slate-50/90"
                  }`}
                >
                  <p
                    className={`text-[10px] font-bold uppercase ${
                      principal ? "text-amber-900" : "text-slate-500"
                    }`}
                  >
                    Assigned Classes / Wing
                  </p>
                  <p className="mt-0.5 leading-snug font-semibold text-slate-800">
                    {teacherDetails.classes}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Student Card Body */
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-3.5 border-b border-slate-100 pb-3.5 sm:gap-5">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="h-24 w-20 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-slate-100 shadow-xs sm:h-28 sm:w-24 sm:rounded-2xl">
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
                  <span className="inline-block rounded-md bg-[#0F2942] px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    {card.primaryBadge}
                  </span>
                  <h4 className="font-heading mt-1.5 truncate text-lg font-extrabold text-[#0F2942] sm:text-xl">
                    {card.name}
                  </h4>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                    Official EMPHSS Student Identity Card • Front Side
                  </p>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:gap-2.5">
                {card.fields.map((f) => (
                  <div
                    key={f.label}
                    className="rounded-lg bg-slate-50 px-2.5 py-1.5 sm:rounded-xl sm:px-3 sm:py-2"
                  >
                    <dt className="truncate text-[10px] font-bold text-slate-500 uppercase">
                      {f.label}
                    </dt>
                    <dd className="mt-0.5 truncate font-semibold text-slate-900">
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      ) : (
        /* BACK SIDE */
        <div
          className={`overflow-hidden rounded-2xl bg-white shadow-lg sm:rounded-3xl ${
            principal
              ? "border-2 border-amber-400 ring-2 ring-amber-400/25"
              : isTeacher
              ? "border-2 border-[#0E4F63]/30 ring-1 ring-emerald-500/15"
              : "border border-slate-200"
          }`}
        >
          {/* Thin Top Accent Bar */}
          <div
            className={`h-2.5 bg-gradient-to-r ${
              principal
                ? "from-[#071626] via-[#0F2942] to-amber-500"
                : isTeacher
                ? "from-[#0B2239] via-[#0E4F63] to-emerald-400"
                : "from-[#0F2942] via-[#173E63] to-amber-500"
            }`}
          />

          {/* Back Body: Compact Side-by-Side QR Scanner + Rules */}
          <div className="p-4 sm:p-6">
            <div className="flex items-center gap-3.5 sm:gap-6">
              {/* Compact Left QR Box */}
              <div
                className={`flex shrink-0 flex-col items-center rounded-xl border p-2 text-center sm:rounded-2xl sm:p-3 ${
                  principal
                    ? "border-amber-300 bg-amber-50/40"
                    : isTeacher
                    ? "border-emerald-200 bg-emerald-50/30"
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
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                          isTeacher && !principal
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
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
