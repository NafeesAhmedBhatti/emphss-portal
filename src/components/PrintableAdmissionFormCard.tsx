"use client";

import { useState } from "react";
import { Download, FileText, Loader2, Printer } from "lucide-react";
import { getCurrentAcademicSession } from "@/lib/constants";

function getDefaultAdmissionSession(): string {
  const cur = getCurrentAcademicSession();
  const match = cur.match(/^(\d{4})-(\d{2})$/);
  if (!match) return cur;
  const nextStart = Number.parseInt(match[1], 10) + 1;
  return `${nextStart}-${String((nextStart + 1) % 100).padStart(2, "0")}`;
}

function drawAdmissionFormOnCanvas(
  crestImg: HTMLImageElement | null,
  sessionLabel: string
): HTMLCanvasElement {
  // Ultra-HD 2x 300 DPI A4 Portrait (2480 x 3508 px) — razor-sharp on BOTH Color & B&W printers!
  const HD_SCALE = 2;
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W * HD_SCALE;
  canvas.height = H * HD_SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // White A4 background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Outer Navy Border
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  // Inner thin Gold accent border
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, W - 120, H - 120);

  // Header Crest
  if (crestImg) {
    ctx.drawImage(crestImg, 90, 92, 118, 118);
  }

  // School Name on ONE clean line (fits cleanly between crest and photo box)
  ctx.fillStyle = "#0F2942";
  ctx.font = "800 24px Arial, Helvetica, sans-serif";
  ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL", 224, 140);
  ctx.fillStyle = "#B45309";
  ctx.font = "800 21px Arial, Helvetica, sans-serif";
  ctx.fillText("BAWLI", 224, 174);

  // Form Title Pill
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(224, 194, 410, 40);
  ctx.fillStyle = "#FCD34D";
  ctx.font = "700 20px Arial, Helvetica, sans-serif";
  ctx.fillText(`ADMISSION FORM  •  SESSION ${sessionLabel}`, 242, 221);

  // Passport Photo Box (Top Right)
  ctx.save();
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(W - 255, 90, 165, 200);
  ctx.restore();
  ctx.fillStyle = "#475569";
  ctx.font = "700 17px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Paste Recent", W - 172, 178);
  ctx.fillText("Passport Photo", W - 172, 204);
  ctx.textAlign = "left";

  // Header divider line
  ctx.fillStyle = "#D97706";
  ctx.fillRect(90, 310, W - 180, 4);

  // Helper for Section Title
  const drawSection = (title: string, y: number) => {
    ctx.fillStyle = "#D97706";
    ctx.fillRect(90, y, 8, 30);
    ctx.fillStyle = "#0F2942";
    ctx.font = "800 22px Arial, Helvetica, sans-serif";
    ctx.fillText(title, 110, y + 23);
  };

  // Helper for full-width table row
  const drawFullRow = (label: string, y: number, h = 64) => {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(90, y, 330, h);
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(90, y, 330, h);
    ctx.strokeRect(420, y, W - 510, h);
    ctx.fillStyle = "#0F2942";
    ctx.font = "700 20px Arial, Helvetica, sans-serif";
    ctx.fillText(label, 108, y + h / 2 + 7);
  };

  // Helper for 2-column table row
  const drawSplitRow = (
    l1: string,
    l2: string,
    y: number,
    v2Hint = "",
    h = 64
  ) => {
    const half = (W - 180) / 2;
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(90, y, 240, h);
    ctx.fillRect(90 + half, y, 240, h);
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(90, y, 240, h);
    ctx.strokeRect(330, y, half - 240, h);
    ctx.strokeRect(90 + half, y, 240, h);
    ctx.strokeRect(330 + half, y, half - 240, h);

    ctx.fillStyle = "#0F2942";
    ctx.font = "700 19px Arial, Helvetica, sans-serif";
    ctx.fillText(l1, 106, y + h / 2 + 7);
    ctx.fillText(l2, 106 + half, y + h / 2 + 7);
    if (v2Hint) {
      ctx.fillStyle = "#64748B";
      ctx.font = "500 18px Arial, Helvetica, sans-serif";
      ctx.fillText(v2Hint, 348 + half, y + h / 2 + 7);
    }
  };

  let y = 345;
  drawSection("1. STUDENT & PARENT DETAILS", y);
  y += 46;
  drawFullRow("Student Full Name", y);
  y += 64;
  drawFullRow("Father's Name", y);
  y += 64;
  drawFullRow("Mother's Name", y);
  y += 64;
  drawSplitRow("Date of Birth", "Gender", y, "Male / Female");
  y += 64;
  drawSplitRow("Applying for Class", "Stream (11th/12th)", y, "Medical / Arts");
  y += 64;
  drawSplitRow("Aadhaar / PEN No.", "Category", y, "Gen / ST / SC / OBC");

  y += 96;
  drawSection("2. CONTACT & SCHOOL DETAILS", y);
  y += 46;
  drawSplitRow("Parent Mobile No.", "Alternate Mobile", y);
  y += 64;
  drawFullRow("Village / Address", y, 74);
  y += 74;
  drawSplitRow("School Bus Needed?", "Bus Route / Stop", y);
  y += 64;
  drawFullRow("Previous School", y);

  y += 96;
  drawSection("3. DOCUMENTS TO ATTACH", y);
  y += 48;
  ctx.fillStyle = "#334155";
  ctx.font = "600 20px Arial, Helvetica, sans-serif";
  ctx.fillText("•  2 Recent Passport-Size Photographs of the Student", 110, y);
  ctx.fillText("•  Copy of Date of Birth Certificate / Aadhaar Card", 110, y + 36);
  ctx.fillText(
    "•  Previous Class Report Card & Transfer Certificate (for Class 1st & above)",
    110,
    y + 72
  );

  // Signatures
  const signY = H - 185;
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, signY);
  ctx.lineTo(480, signY);
  ctx.moveTo(W - 480, signY);
  ctx.lineTo(W - 110, signY);
  ctx.stroke();

  ctx.fillStyle = "#0F2942";
  ctx.font = "700 20px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Signature of Parent / Guardian", 295, signY + 32);
  ctx.fillText("Date of Submission", W - 295, signY + 32);

  // Bottom clean instruction
  ctx.fillStyle = "#475569";
  ctx.font = "600 18px Arial, Helvetica, sans-serif";
  ctx.fillText(
    "Fill this form completely, attach documents & submit at the EMPHSS Bawli School Office.",
    W / 2,
    H - 92
  );
  ctx.textAlign = "left";

  return canvas;
}

function loadCrest(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/emphss-crest-v3.png?v=5";
  });
}

export function PrintableAdmissionFormCard({
  admissionSession,
}: {
  admissionSession?: string;
} = {}) {
  const [busy, setBusy] = useState(false);
  const resolvedSession = admissionSession || getDefaultAdmissionSession();
  const sessionDisplay = resolvedSession.replace("-", "–");

  async function handleDownloadImage() {
    setBusy(true);
    try {
      const crest = await loadCrest();
      const canvas = drawAdmissionFormOnCanvas(crest, sessionDisplay);
      const dataUrl = canvas.toDataURL("image/png", 1.0);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `EMPHSS-Bawli-Admission-Form-${resolvedSession}.png`;
      a.click();
    } finally {
      setBusy(false);
    }
  }

  async function handlePrintForm() {
    setBusy(true);
    try {
      const crest = await loadCrest();
      const canvas = drawAdmissionFormOnCanvas(crest, sessionDisplay);
      const dataUrl = canvas.toDataURL("image/png", 1.0);
      const iframe = document.createElement("iframe");
      iframe.setAttribute("aria-hidden", "true");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      const win = iframe.contentWindow;
      if (!doc || !win) {
        document.body.removeChild(iframe);
        await handleDownloadImage();
        return;
      }
      doc.open();
      doc.write(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>EMPHSS Admission Form (${sessionDisplay})</title><style>@page{size:A4 portrait;margin:6mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}body{margin:0;padding:0;background:#fff;text-align:center}img{width:100%;height:auto;display:block;image-rendering:-webkit-optimize-contrast}</style></head><body><img id="adm-img" src="${dataUrl}" alt="EMPHSS Admission Form"/></body></html>`
      );
      doc.close();
      const imgEl = doc.getElementById("adm-img") as HTMLImageElement | null;
      const runPrint = () => {
        try {
          win.focus();
          win.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1500);
        }
      };
      if (imgEl && !imgEl.complete) {
        imgEl.onload = () => setTimeout(runPrint, 120);
        imgEl.onerror = () => setTimeout(runPrint, 120);
      } else {
        setTimeout(runPrint, 150);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-amber-300/80 bg-amber-50/60 p-3.5 shadow-2xs sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Official Admission Form ({sessionDisplay})
            </h2>
            <p className="text-[11px] text-slate-600 sm:text-xs">
              Downloads as A4 form image to your gallery — print, fill &amp; submit at School Office.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadImage()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>Download Form</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePrintForm()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-[#0F2942] transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <Printer className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>Print</span>
          </button>
        </div>
      </div>
    </div>
  );
}
