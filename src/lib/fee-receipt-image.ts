"use client";

import { formatDateDMY } from "@/lib/constants";

export interface ReceiptMonthLine {
  billingMonth: string;
  amount: number;
}

export interface FeeReceiptImagePayload {
  receiptNo: string;
  studentName: string;
  referenceId: string;
  currentClass: string;
  billingMonth: string;
  monthBreakdown?: ReceiptMonthLine[];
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

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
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

export function formatShortMonth(raw: string): string {
  const m = String(raw || "").trim();
  const match = m.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const idx = Number.parseInt(match[2], 10) - 1;
    if (idx >= 0 && idx < 12) {
      return `${SHORT_MONTHS[idx]} ${match[1]}`;
    }
  }
  return formatFeeReceiptMonth(m);
}

export function summarizeMonthsLabel(months: ReceiptMonthLine[]): string {
  if (!months || months.length === 0) return "—";
  if (months.length === 1) return formatFeeReceiptMonth(months[0].billingMonth);
  const sorted = [...months].sort((a, b) =>
    a.billingMonth.localeCompare(b.billingMonth)
  );
  const first = formatShortMonth(sorted[0].billingMonth);
  const last = formatShortMonth(sorted[sorted.length - 1].billingMonth);
  return `${sorted.length} Months (${first} – ${last})`;
}

export interface GroupablePaymentRow {
  id: string;
  studentId?: string;
  billingMonth: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  receiptNo: string;
  idempotencyKey?: string | null;
  status: string;
  reversalReason?: string | null;
  recordedBy: string;
}

export interface GroupedFeeReceipt<T extends GroupablePaymentRow> {
  id: string;
  paymentIds: string[];
  receiptNo: string;
  totalAmount: number;
  monthBreakdown: ReceiptMonthLine[];
  summaryLabel: string;
  primary: T;
}

/**
 * Combines multi-month fee payments collected in one transaction into ONE unified receipt.
 * Matches linked batches via shared master receiptNo (`RCPT-.../2`) OR shared batch idempotencyKey prefix.
 */
export function groupPaymentsIntoReceipts<T extends GroupablePaymentRow>(
  payments: T[]
): GroupedFeeReceipt<T>[] {
  const groups = new Map<string, T[]>();
  const order: string[] = [];

  for (const p of payments) {
    const masterReceipt = String(p.receiptNo || "").split("/")[0].trim();
    const idem = String(p.idempotencyKey || "").trim();
    const suffix = `_${p.billingMonth}`;
    const batchIdem =
      idem && idem.endsWith(suffix)
        ? idem.slice(0, idem.length - suffix.length)
        : "";

    let groupKey: string;
    if (p.receiptNo && p.receiptNo.includes("/")) {
      groupKey = `rcpt::${masterReceipt}::${p.status}`;
    } else if (batchIdem) {
      groupKey = `batch::${batchIdem}::${p.status}`;
    } else {
      groupKey = `rcpt::${masterReceipt || p.id}::${p.status}`;
    }

    // Also merge if a master receipt without `/1` matches an existing `rcpt::${masterReceipt}` group
    if (
      groupKey.startsWith("batch::") &&
      masterReceipt &&
      groups.has(`rcpt::${masterReceipt}::${p.status}`)
    ) {
      groupKey = `rcpt::${masterReceipt}::${p.status}`;
    }

    const bucket = groups.get(groupKey);
    if (bucket) {
      bucket.push(p);
    } else {
      groups.set(groupKey, [p]);
      order.push(groupKey);
    }
  }

  return order.map((key) => {
    const rows = groups.get(key)!;
    // Prefer the row whose receiptNo does not have `/N`, otherwise lowest receiptNo
    const sortedByReceipt = [...rows].sort((a, b) => {
      const aHasSlash = a.receiptNo.includes("/") ? 1 : 0;
      const bHasSlash = b.receiptNo.includes("/") ? 1 : 0;
      if (aHasSlash !== bHasSlash) return aHasSlash - bHasSlash;
      return a.receiptNo.localeCompare(b.receiptNo);
    });
    const primary = sortedByReceipt[0];
    const cleanReceiptNo = String(primary.receiptNo || "").split("/")[0].trim();

    const monthBreakdown = [...rows]
      .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth))
      .map((r) => ({
        billingMonth: r.billingMonth,
        amount: Number(r.amount) || 0,
      }));

    const totalAmount = monthBreakdown.reduce((sum, m) => sum + m.amount, 0);

    return {
      id: primary.id,
      paymentIds: rows.map((r) => r.id),
      receiptNo: cleanReceiptNo,
      totalAmount,
      monthBreakdown,
      summaryLabel: summarizeMonthsLabel(monthBreakdown),
      primary,
    };
  });
}

function formatInr(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

/**
 * Generates and downloads a razor-sharp 300+ DPI lossless PNG Official EMPHSS Fee Receipt.
 * Clean Bawli-only school header + full Month-Wise Breakdown for multi-month combined receipts.
 */
export async function downloadFeeReceiptPng(
  p: FeeReceiptImagePayload
): Promise<void> {
  if (typeof document === "undefined") return;

  const isReversed = String(p.status || "").toUpperCase() === "REVERSED";
  const breakdown =
    Array.isArray(p.monthBreakdown) && p.monthBreakdown.length > 0
      ? [...p.monthBreakdown].sort((a, b) =>
          a.billingMonth.localeCompare(b.billingMonth)
        )
      : null;
  const isMultiMonth = Boolean(breakdown && breakdown.length > 1);
  const feeForLabel = isMultiMonth
    ? summarizeMonthsLabel(breakdown!)
    : formatFeeReceiptMonth(p.billingMonth);

  const rows: Array<[string, string]> = [
    ["Student Name", p.studentName || "—"],
    ["Student ID", p.referenceId || "—"],
    ["Class", p.currentClass ? `Class ${p.currentClass}` : "—"],
    ["Fee For", feeForLabel],
    ["Payment Date", formatDateDMY(p.paymentDate)],
    ["Payment Mode", p.paymentMode || "—"],
    ["Recorded By", p.recordedBy || "School Office"],
  ];
  if (isReversed && p.reversalReason) {
    rows.push(["Reversal Reason", p.reversalReason.slice(0, 62)]);
  }

  // Compute dynamic height when rendering a multi-month 2-column breakdown table
  const breakdownRowsCount = isMultiMonth
    ? Math.ceil(breakdown!.length / 2)
    : 0;
  const breakdownBlockH = isMultiMonth ? 38 + breakdownRowsCount * 36 + 14 : 0;
  const baseH =
    232 + rows.length * 42 + breakdownBlockH + 16 + 64 + 68;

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

  // Royal Navy Header Banner (Clean Bawli-Only School Name!)
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(30, 30, 840, 118);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(30, 146, 840, 4);

  try {
    const logo = new Image();
    logo.crossOrigin = "anonymous";
    await new Promise<void>((res, rej) => {
      logo.onload = () => res();
      logo.onerror = () => rej();
      logo.src = "/emphss-crest-v3.png?v=5";
    });
    ctx.drawImage(logo, 46, 46, 86, 86);
  } catch {
    // fallback cleanly without logo if offline
  }

  // Safe text zone strictly to the right of the crest (logo ends at x=132, right gold border at x=870)
  const headerTextLeft = 150;
  const headerTextRight = 852;
  const headerTextMaxW = headerTextRight - headerTextLeft; // 702px
  const headerCenterX = (headerTextLeft + headerTextRight) / 2; // 501px
  const schoolTitle = "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI";

  // Auto-fit font size so school name stays on ONE clean line and NEVER overlaps the logo or right border on any OS/device
  let titleFontSize = 19.5;
  ctx.font = `bold ${titleFontSize}px Georgia, serif`;
  while (ctx.measureText(schoolTitle).width > headerTextMaxW && titleFontSize > 13.5) {
    titleFontSize -= 0.5;
    ctx.font = `bold ${titleFontSize}px Georgia, serif`;
  }

  ctx.fillStyle = "#FCD34D";
  ctx.textAlign = "center";
  ctx.fillText(schoolTitle, headerCenterX, 82, headerTextMaxW);

  // Subtle gold divider rule under school title
  ctx.strokeStyle = "rgba(252, 211, 77, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headerCenterX - 140, 95);
  ctx.lineTo(headerCenterX + 140, 95);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 14.5px Arial, sans-serif";
  ctx.fillText("OFFICIAL FEE RECEIPT", headerCenterX, 118);

  // Receipt No + Status Pill
  const cleanReceiptNo = String(p.receiptNo || "—").split("/")[0];
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(`Receipt No: ${cleanReceiptNo}`, 58, 198);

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

  // Month-Wise Fee Breakdown Table (for Combined 2+ Month Receipts!)
  if (isMultiMonth && breakdown) {
    y += 14;
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(58, y, 784, 34);
    ctx.textAlign = "left";
    ctx.fillStyle = "#FCD34D";
    ctx.font = "bold 13.5px Arial, sans-serif";
    ctx.fillText(
      `MONTH-WISE FEE BREAKDOWN (${breakdown.length} MONTHS COMBINED)`,
      74,
      y + 22
    );
    y += 34;

    const halfW = 392;
    for (let r = 0; r < breakdownRowsCount; r++) {
      const leftItem = breakdown[r * 2];
      const rightItem = breakdown[r * 2 + 1];

      // Left Cell
      ctx.fillStyle = r % 2 === 0 ? "#FFFBEB" : "#FFFFFF";
      ctx.fillRect(58, y, halfW, 36);
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1;
      ctx.strokeRect(58, y, halfW, 36);
      if (leftItem) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#334155";
        ctx.font = "bold 14.5px Arial, sans-serif";
        ctx.fillText(formatFeeReceiptMonth(leftItem.billingMonth), 74, y + 23);
        ctx.textAlign = "right";
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 15px Arial, sans-serif";
        ctx.fillText(formatInr(leftItem.amount), 58 + halfW - 16, y + 23);
      }

      // Right Cell
      ctx.fillStyle = r % 2 === 0 ? "#FFFBEB" : "#FFFFFF";
      ctx.fillRect(58 + halfW, y, halfW, 36);
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1;
      ctx.strokeRect(58 + halfW, y, halfW, 36);
      if (rightItem) {
        ctx.textAlign = "left";
        ctx.fillStyle = "#334155";
        ctx.font = "bold 14.5px Arial, sans-serif";
        ctx.fillText(
          formatFeeReceiptMonth(rightItem.billingMonth),
          58 + halfW + 16,
          y + 23
        );
        ctx.textAlign = "right";
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 15px Arial, sans-serif";
        ctx.fillText(formatInr(rightItem.amount), 826, y + 23);
      }

      y += 36;
    }
  }

  // Highlighted Total Amount Paid Box
  y += 16;
  ctx.fillStyle = isReversed ? "#FEF2F2" : "#ECFDF5";
  ctx.fillRect(58, y, 784, 62);
  ctx.strokeStyle = isReversed ? "#EF4444" : "#10B981";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(58, y, 784, 62);

  ctx.textAlign = "left";
  ctx.fillStyle = isReversed ? "#991B1B" : "#065F46";
  ctx.font = "bold 19px Arial, sans-serif";
  ctx.fillText(
    isReversed
      ? "REVERSED AMOUNT"
      : isMultiMonth
        ? `TOTAL PAID (${breakdown!.length} MONTHS)`
        : "AMOUNT PAID",
    78,
    y + 38
  );

  ctx.textAlign = "right";
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText(formatInr(p.amount), 824, y + 40);

  // Official Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillText(
    "System-generated official fee receipt  •  EMPHSS Bawli",
    450,
    baseH - 42
  );

  // Download as crisp PNG image (Desktop, Android & iPhone Safari)
  const fileName = `EMPHSS-Receipt-${cleanReceiptNo.replace(/[^A-Za-z0-9_-]/g, "")}.png`;
  const dataUrl = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
