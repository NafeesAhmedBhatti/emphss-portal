"use client";

import { formatDateDMY } from "@/lib/constants";
import type { MonthlyClassStudentRow } from "@/lib/fee-helpers";

export interface ReceiptMonthLine {
  billingMonth: string;
  amount: number;
}

export interface FamilyReceiptChildLine {
  studentId?: string;
  studentName: string;
  referenceId: string;
  currentClass: string;
  amount: number;
  concessionAmount?: number;
  monthBreakdown: ReceiptMonthLine[];
}

export interface FamilyFeeReceiptPayload {
  receiptNo: string;
  parentName: string;
  totalAmount: number;
  totalConcession?: number;
  paymentDate: string;
  paymentMode: string;
  recordedBy: string;
  status?: string;
  children: FamilyReceiptChildLine[];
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
  studentName?: string;
  referenceId?: string;
  currentClass?: string;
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
  isFamilyReceipt: boolean;
  familyChildren: FamilyReceiptChildLine[];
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

    // Detect combined family payment (2+ distinct students sharing one master receiptNo)
    const byStudent = new Map<string, FamilyReceiptChildLine>();
    for (const r of rows) {
      const sid = String(r.studentId || r.referenceId || r.studentName || r.id);
      const cur = byStudent.get(sid) || {
        studentId: r.studentId,
        studentName: r.studentName || "Student",
        referenceId: r.referenceId || "",
        currentClass: r.currentClass || "",
        amount: 0,
        monthBreakdown: [],
      };
      cur.amount += Number(r.amount) || 0;
      cur.monthBreakdown.push({
        billingMonth: r.billingMonth,
        amount: Number(r.amount) || 0,
      });
      byStudent.set(sid, cur);
    }
    const familyChildren = Array.from(byStudent.values());
    const isFamilyReceipt = familyChildren.length > 1;

    return {
      id: primary.id,
      paymentIds: rows.map((r) => r.id),
      receiptNo: cleanReceiptNo,
      totalAmount,
      monthBreakdown,
      summaryLabel: isFamilyReceipt
        ? `Combined Family Receipt (${familyChildren.length} Students)`
        : summarizeMonthsLabel(monthBreakdown),
      isFamilyReceipt,
      familyChildren,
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

function fitTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trim()}…`;
}

/**
 * Generates a Master Combined Family Fee Receipt PNG (e.g. Rs 10,000 across 2-3 siblings).
 */
export async function downloadFamilyFeeReceiptPng(
  p: FamilyFeeReceiptPayload
): Promise<void> {
  if (typeof document === "undefined") return;

  const isReversed = String(p.status || "").toUpperCase() === "REVERSED";
  const cleanReceiptNo = String(p.receiptNo || "—").split("/")[0];
  const children = p.children || [];

  const infoRows: Array<[string, string]> = [
    ["Parent / Guardian", p.parentName || "Respected Parent"],
    ["Students Covered", `${children.length} Siblings (Combined Receipt)`],
    ["Payment Date", formatDateDMY(p.paymentDate)],
    ["Payment Mode", p.paymentMode || "Offline (Cash)"],
    ["Recorded By", p.recordedBy || "School Office"],
  ];

  const childBlockH = 38 + children.length * 64 + 12;
  const baseH = 232 + infoRows.length * 40 + childBlockH + 20 + 66 + 68;

  const HD_SCALE = 2.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(900 * HD_SCALE);
  canvas.height = Math.round(baseH * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 900, baseH);

  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 860, baseH - 40);
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 840, baseH - 60);

  // Royal Navy Header Banner (Stops cleanly at BAWLI — zero overwrite)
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
    // ignore offline crest error
  }

  const headerTextLeft = 150;
  const headerTextRight = 852;
  const headerTextMaxW = headerTextRight - headerTextLeft;
  const headerCenterX = (headerTextLeft + headerTextRight) / 2;
  const schoolTitle = "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI";

  let titleFontSize = 19.5;
  ctx.font = `bold ${titleFontSize}px Georgia, serif`;
  while (ctx.measureText(schoolTitle).width > headerTextMaxW && titleFontSize > 13.5) {
    titleFontSize -= 0.5;
    ctx.font = `bold ${titleFontSize}px Georgia, serif`;
  }
  ctx.fillStyle = "#FCD34D";
  ctx.textAlign = "center";
  ctx.fillText(schoolTitle, headerCenterX, 82, headerTextMaxW);

  ctx.strokeStyle = "rgba(252, 211, 77, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(headerCenterX - 150, 95);
  ctx.lineTo(headerCenterX + 150, 95);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 14.5px Arial, sans-serif";
  ctx.fillText("OFFICIAL COMBINED FAMILY FEE RECEIPT", headerCenterX, 118);

  // Receipt No + Status Pill
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(`Receipt No: ${cleanReceiptNo}`, 58, 198);

  const statusText = isReversed ? "REVERSED" : "PAID • FAMILY RECEIPT";
  ctx.font = "bold 14px Arial, sans-serif";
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

  let y = 230;
  for (let i = 0; i < infoRows.length; i++) {
    const [label, val] = infoRows[i];
    ctx.fillStyle = i % 2 === 0 ? "#F8FAFC" : "#FFFFFF";
    ctx.fillRect(58, y, 784, 40);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.strokeRect(58, y, 784, 40);

    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.fillText(label, 74, y + 25);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 15.5px Arial, sans-serif";
    ctx.fillText(fitTextToWidth(ctx, val, 480), 826, y + 25);
    y += 40;
  }

  // Child-Wise Breakdown Table
  y += 14;
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(58, y, 784, 34);
  ctx.textAlign = "left";
  ctx.fillStyle = "#FCD34D";
  ctx.font = "bold 13.5px Arial, sans-serif";
  ctx.fillText("STUDENT-WISE FEE ALLOCATION", 74, y + 22);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT PAID", 826, y + 22);
  y += 34;

  for (let i = 0; i < children.length; i++) {
    const c = children[i];
    ctx.fillStyle = i % 2 === 0 ? "#FFFBEB" : "#FFFFFF";
    ctx.fillRect(58, y, 784, 62);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1;
    ctx.strokeRect(58, y, 784, 62);

    ctx.textAlign = "left";
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 16px Arial, sans-serif";
    const headLine = `${i + 1}. ${c.studentName}  •  Class ${c.currentClass}${c.referenceId ? ` (${c.referenceId})` : ""}`;
    ctx.fillText(fitTextToWidth(ctx, headLine, 560), 74, y + 26);

    ctx.fillStyle = "#475569";
    ctx.font = "600 13px Arial, sans-serif";
    const monthsText =
      c.monthBreakdown.length > 0
        ? summarizeMonthsLabel(c.monthBreakdown)
        : "Fee Payment";
    const subLine =
      (c.concessionAmount || 0) > 0
        ? `${monthsText}  •  Concession Waived: ${formatInr(c.concessionAmount || 0)}`
        : monthsText;
    ctx.fillText(fitTextToWidth(ctx, subLine, 560), 74, y + 47);

    ctx.textAlign = "right";
    ctx.fillStyle = "#047857";
    ctx.font = "bold 20px Arial, sans-serif";
    ctx.fillText(formatInr(c.amount), 826, y + 38);
    y += 62;
  }

  // Highlighted Grand Total Box
  y += 16;
  ctx.fillStyle = isReversed ? "#FEF2F2" : "#ECFDF5";
  ctx.fillRect(58, y, 784, 64);
  ctx.strokeStyle = isReversed ? "#EF4444" : "#10B981";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(58, y, 784, 64);

  ctx.textAlign = "left";
  ctx.fillStyle = isReversed ? "#991B1B" : "#065F46";
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.fillText(
    isReversed ? "REVERSED FAMILY TOTAL" : "TOTAL FAMILY FEE RECEIVED",
    78,
    y + 39
  );

  ctx.textAlign = "right";
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText(formatInr(p.totalAmount), 824, y + 41);

  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 13px Arial, sans-serif";
  ctx.fillText(
    "System-generated official combined family fee receipt  •  EMPHSS Bawli",
    450,
    baseH - 42
  );

  const fileName = `EMPHSS-Family-Receipt-${cleanReceiptNo.replace(/[^A-Za-z0-9_-]/g, "")}.png`;
  const dataUrl = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Generates a crisp, respectful, WhatsApp-ready Monthly Class Fee List PNG:
 * - School crest + exact school name stopping cleanly at BAWLI (auto-fit, zero overlap).
 * - ZERO rupee amounts exposed (100% respectful for parent WhatsApp groups).
 * - Green Section: Students Whose Fee Is Cleared (Paid) for the selected month.
 * - Red Section: Students Whose Fee Is Pending for the selected month.
 * - Every student shows Roll No., Name, and gender-accurate S/o or D/o Father's Name.
 */
export async function downloadClassFeeListPng(params: {
  className: string;
  targetMonth: string;
  cleared: MonthlyClassStudentRow[];
  pending: MonthlyClassStudentRow[];
}): Promise<void> {
  if (typeof document === "undefined") return;

  const monthText = formatFeeReceiptMonth(params.targetMonth).toUpperCase();
  const classLabel =
    params.className === "ALL" ? "ALL CLASSES" : `CLASS ${params.className.toUpperCase()}`;

  const logicalW = 1120;
  const rowH = 44;
  const clearedRowsH = Math.max(1, params.cleared.length) * rowH;
  const pendingRowsH = Math.max(1, params.pending.length) * rowH;
  const logicalH = 210 + 52 + clearedRowsH + 40 + 52 + pendingRowsH + 92;

  const HD_SCALE = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(logicalW * HD_SCALE);
  canvas.height = Math.round(logicalH * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Warm clean paper base
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Outer Royal Navy & Inner Gold Frame
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, logicalW - 36, logicalH - 36);
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, logicalW - 56, logicalH - 56);

  // Royal Navy Header Banner (Zero text collision with crest!)
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(28, 28, logicalW - 56, 134);
  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(28, 160, logicalW - 56, 4);

  try {
    const logo = new Image();
    logo.crossOrigin = "anonymous";
    await new Promise<void>((res, rej) => {
      logo.onload = () => res();
      logo.onerror = () => rej();
      logo.src = "/emphss-crest-v3.png?v=5";
    });
    ctx.drawImage(logo, 48, 46, 98, 98);
  } catch {
    // fallback cleanly without logo
  }

  // Safe text zone strictly to the right of logo (x=164 .. 1072)
  const textLeft = 164;
  const textRight = logicalW - 48;
  const textMaxW = textRight - textLeft;
  const centerX = (textLeft + textRight) / 2;
  const schoolTitle = "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI";

  let titleSize = 23;
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  while (ctx.measureText(schoolTitle).width > textMaxW && titleSize > 15) {
    titleSize -= 0.5;
    ctx.font = `bold ${titleSize}px Georgia, serif`;
  }
  ctx.fillStyle = "#FCD34D";
  ctx.textAlign = "center";
  ctx.fillText(schoolTitle, centerX, 78, textMaxW);

  ctx.strokeStyle = "rgba(252, 211, 77, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(centerX - 180, 92);
  ctx.lineTo(centerX + 180, 92);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.fillText(`MONTHLY CLASS FEE LIST  •  ${classLabel}`, centerX, 118, textMaxW);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "600 14px Arial, sans-serif";
  ctx.fillText(
    `Fee Month: ${monthText}   •   Updated: ${formatDateDMY(new Date())}`,
    centerX,
    144,
    textMaxW
  );

  // Helper to draw a neat section
  const contentX = 52;
  const contentW = logicalW - 104;
  const badgeColW = 165;
  const nameMaxW = contentW - badgeColW - 36;
  let y = 194;

  // SECTION 1: GREEN — FEE CLEARED / PAID STUDENTS
  ctx.fillStyle = "#065F46";
  ctx.beginPath();
  ctx.roundRect(contentX, y, contentW, 42, 10);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillText(
    `✓  STUDENTS WITH FEE CLEARED (${monthText})`,
    contentX + 18,
    y + 27
  );
  ctx.textAlign = "right";
  ctx.fillStyle = "#A7F3D0";
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillText(
    `${params.cleared.length} Student${params.cleared.length === 1 ? "" : "s"}`,
    contentX + contentW - 18,
    y + 27
  );
  y += 50;

  if (params.cleared.length === 0) {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(contentX, y, contentW, 38);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.strokeRect(contentX, y, contentW, 38);
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "600 14.5px Arial, sans-serif";
    ctx.fillText("No cleared fee entries recorded for this month yet.", contentX + 18, y + 24);
    y += rowH;
  } else {
    for (let i = 0; i < params.cleared.length; i++) {
      const s = params.cleared[i];
      ctx.fillStyle = i % 2 === 0 ? "#ECFDF5" : "#F4FDF9";
      ctx.fillRect(contentX, y, contentW, 38);
      ctx.strokeStyle = "#A7F3D0";
      ctx.lineWidth = 1;
      ctx.strokeRect(contentX, y, contentW, 38);

      // Green left accent bar
      ctx.fillStyle = "#10B981";
      ctx.fillRect(contentX, y, 5, 38);

      const rollPrefix = s.rollNumber ? `Roll ${String(s.rollNumber).padStart(2, "0")}  •  ` : "";
      const classSuffix = params.className === "ALL" ? `  [${s.className}]` : "";
      const parentPart = s.fatherName
        ? `  (${s.relationLabel} ${s.fatherName.toUpperCase()})`
        : "";
      const label = `${rollPrefix}${s.studentName.toUpperCase()}${parentPart}${classSuffix}`;

      ctx.textAlign = "left";
      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 14.5px Arial, sans-serif";
      ctx.fillText(fitTextToWidth(ctx, label, nameMaxW), contentX + 18, y + 24);

      // Green Paid Badge
      ctx.fillStyle = "#D1FAE5";
      ctx.beginPath();
      ctx.roundRect(contentX + contentW - 144, y + 6, 132, 26, 13);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#065F46";
      ctx.font = "bold 12.5px Arial, sans-serif";
      ctx.fillText("✓ FEE CLEARED", contentX + contentW - 78, y + 23);

      y += rowH;
    }
  }

  y += 26;

  // SECTION 2: RED — FEE PENDING STUDENTS
  ctx.fillStyle = "#BE123C";
  ctx.beginPath();
  ctx.roundRect(contentX, y, contentW, 42, 10);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillText(
    `•  STUDENTS WITH FEE PENDING (${monthText})`,
    contentX + 18,
    y + 27
  );
  ctx.textAlign = "right";
  ctx.fillStyle = "#FECDD3";
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillText(
    `${params.pending.length} Student${params.pending.length === 1 ? "" : "s"}`,
    contentX + contentW - 18,
    y + 27
  );
  y += 50;

  if (params.pending.length === 0) {
    ctx.fillStyle = "#ECFDF5";
    ctx.fillRect(contentX, y, contentW, 38);
    ctx.strokeStyle = "#6EE7B7";
    ctx.lineWidth = 1;
    ctx.strokeRect(contentX, y, contentW, 38);
    ctx.textAlign = "left";
    ctx.fillStyle = "#065F46";
    ctx.font = "bold 14.5px Arial, sans-serif";
    ctx.fillText("All students in this class have cleared their monthly fee!", contentX + 18, y + 24);
    y += rowH;
  } else {
    for (let i = 0; i < params.pending.length; i++) {
      const s = params.pending[i];
      ctx.fillStyle = i % 2 === 0 ? "#FFF1F2" : "#FFF8F8";
      ctx.fillRect(contentX, y, contentW, 38);
      ctx.strokeStyle = "#FECDD3";
      ctx.lineWidth = 1;
      ctx.strokeRect(contentX, y, contentW, 38);

      // Crisp Red left marker strip
      ctx.fillStyle = "#E11D48";
      ctx.fillRect(contentX, y, 5, 38);

      const rollPrefix = s.rollNumber ? `Roll ${String(s.rollNumber).padStart(2, "0")}  •  ` : "";
      const classSuffix = params.className === "ALL" ? `  [${s.className}]` : "";
      const parentPart = s.fatherName
        ? `  (${s.relationLabel} ${s.fatherName.toUpperCase()})`
        : "";
      const label = `${rollPrefix}${s.studentName.toUpperCase()}${parentPart}${classSuffix}`;

      ctx.textAlign = "left";
      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 14.5px Arial, sans-serif";
      ctx.fillText(fitTextToWidth(ctx, label, nameMaxW), contentX + 18, y + 24);

      // Red Pending Badge (ZERO rupee numbers!)
      ctx.fillStyle = "#FFE4E6";
      ctx.beginPath();
      ctx.roundRect(contentX + contentW - 144, y + 6, 132, 26, 13);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#BE123C";
      ctx.font = "bold 12.5px Arial, sans-serif";
      ctx.fillText("FEE PENDING", contentX + contentW - 78, y + 23);

      y += rowH;
    }
  }

  // Respectful Parent Footer Note
  ctx.textAlign = "center";
  ctx.fillStyle = "#334155";
  ctx.font = "bold 13.5px Arial, sans-serif";
  ctx.fillText(
    "Respected Parents, kindly clear pending monthly fees at the School Fee Office on time. Thank you for your cooperation.",
    logicalW / 2,
    logicalH - 58,
    logicalW - 96
  );
  ctx.fillStyle = "#64748B";
  ctx.font = "600 12px Arial, sans-serif";
  ctx.fillText(
    "Official Monthly Class Fee Status List  •  English Medium Public Higher Secondary School, Bawli",
    logicalW / 2,
    logicalH - 38
  );

  const safeCls = params.className.replace(/[^A-Za-z0-9_-]/g, "");
  const fileName = `EMPHSS-Class-Fee-List-${safeCls}-${params.targetMonth}.png`;
  const dataUrl = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
