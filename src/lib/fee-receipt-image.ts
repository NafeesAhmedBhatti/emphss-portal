"use client";

import { formatDateDMY } from "@/lib/constants";

export interface FeeReceiptImagePayload {
  receiptNo: string;
  studentName: string;
  referenceId: string;
  currentClass: string;
  billingMonth: string;
  paymentDate: string;
  paymentMode: string;
  amount: number;
  status: string;
  recordedBy: string;
  reversalReason?: string | null;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatFeeReceiptMonth(raw: string): string {
  const m = String(raw || "").trim();
  if (!m) return "—";
  if (m === "ADMISSION-FEE" || m.startsWith("ADMISSION-FEE-")) {
    return "Admission Fee (One-Time)";
  }
  if (m === "PREVIOUS-BALANCE" || m.startsWith("PREVIOUS-BALANCE-")) {
    return "Previous Session Balance";
  }
  const match = m.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const idx = Number.parseInt(match[2], 10) - 1;
    if (idx >= 0 && idx < 12) {
      return `${MONTH_NAMES[idx]} ${match[1]}`;
    }
  }
  return m;
}

function formatInr(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

/**
 * Generates and downloads a razor-sharp 300+ DPI lossless PNG Official EMPHSS Fee Receipt.
 * Shared across BOTH Admin/Fee Staff Desk AND Student/Parent Digital Fee Card.
 */
export async function downloadFeeReceiptPng(
  p: FeeReceiptImagePayload
): Promise<void> {
  if (typeof document === "undefined") return;

  const isReversed = String(p.status || "").toUpperCase() === "REVERSED";
  const rows: Array<[string, string]> = [
    ["Student Name", p.studentName || "—"],
    ["Student ID", p.referenceId || "—"],
    ["Class", p.currentClass ? `Class ${p.currentClass}` : "—"],
    ["Fee For", formatFeeReceiptMonth(p.billingMonth)],
    ["Payment Date", formatDateDMY(p.paymentDate)],
    ["Payment Mode", p.paymentMode || "—"],
    ["Recorded By", p.recordedBy || "School Office"],
  ];
  if (isReversed && p.reversalReason) {
    rows.push(["Reversal Reason", p.reversalReason.slice(0, 62)]);
  }

  const baseH = 680 + (rows.length > 7 ? 42 : 0);
  const HD_SCALE = 2.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(900 * HD_SCALE);
  canvas.height = Math.round(baseH * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Crisp White Paper Base
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 900, baseH);

  // Outer Royal Navy & Inner Metallic Gold Frame
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 860, baseH - 40);
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 840, baseH - 60);

  // Royal Navy Header Banner
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(30, 30, 840, 120);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(30, 148, 840, 4);

  try {
    const logo = new Image();
    logo.crossOrigin = "anonymous";
    await new Promise<void>((res, rej) => {
      logo.onload = () => res();
      logo.onerror = () => rej();
      logo.src = "/emphss-crest-v3.png?v=5";
    });
    ctx.drawImage(logo, 48, 44, 92, 92);
  } catch {
    // fallback cleanly without logo if offline
  }

  ctx.fillStyle = "#FCD34D";
  ctx.font = "bold 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL", 486, 76);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillText(
    "Bawli, Saaj, Thana Mandi, Rajouri (J&K)  •  OFFICIAL FEE RECEIPT",
    486,
    114
  );

  // Receipt No + Status Pill
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(`Receipt No: ${p.receiptNo || "—"}`, 58, 198);

  const statusText = isReversed ? "REVERSED" : "PAID • VERIFIED";
  ctx.font = "bold 15px Arial, sans-serif";
  const badgeW = ctx.measureText(statusText).width + 30;
  const badgeX = 842 - badgeW;
  ctx.fillStyle = isReversed ? "#FEE2E2" : "#DCFCE7";
  ctx.beginPath();
  ctx.roundRect(badgeX, 174, badgeW, 32, 16);
  ctx.fill();
  ctx.strokeStyle = isReversed ? "#DC2626" : "#10B981";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = isReversed ? "#991B1B" : "#065F46";
  ctx.textAlign = "center";
  ctx.fillText(statusText, badgeX + badgeW / 2, 195);

  // Structured Detail Rows
  let y = 232;
  for (let i = 0; i < rows.length; i++) {
    const [label, val] = rows[i];
    ctx.fillStyle = i % 2 === 0 ? "#F8FAFC" : "#FFFFFF";
    ctx.fillRect(58, y, 784, 42);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.strokeRect(58, y, 784, 42);

    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = "bold 15.5px Arial, sans-serif";
    ctx.fillText(label, 74, y + 27);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillText(val, 826, y + 27);
    y += 42;
  }

  // Highlighted Amount Paid Box
  y += 16;
  ctx.fillStyle = isReversed ? "#FEF2F2" : "#ECFDF5";
  ctx.fillRect(58, y, 784, 62);
  ctx.strokeStyle = isReversed ? "#EF4444" : "#10B981";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(58, y, 784, 62);

  ctx.textAlign = "left";
  ctx.fillStyle = isReversed ? "#991B1B" : "#065F46";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(isReversed ? "REVERSED AMOUNT" : "AMOUNT PAID", 78, y + 38);

  ctx.textAlign = "right";
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText(formatInr(p.amount), 824, y + 40);

  // Official Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillText(
    "System-generated official fee receipt  •  EMPHSS Bawli  •  emphss.vercel.app",
    450,
    baseH - 44
  );

  // Download as crisp PNG image (works cleanly on Desktop, Android & iPhone Safari)
  const fileName = `EMPHSS-Receipt-${(p.receiptNo || "Fee").replace(/[^A-Za-z0-9_-]/g, "")}.png`;
  const dataUrl = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
