"use client";

import { useState } from "react";
import { Download, FileText, Loader2, Printer } from "lucide-react";

function drawAdmissionFormOnCanvas(crestImg: HTMLImageElement | null): HTMLCanvasElement {
  // Crisp A4 Portrait at 150 DPI (1240 x 1754) — prints cleanly on 1 A4 sheet & saves to Phone Gallery
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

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
  ctx.fillText("ADMISSION FORM  •  SESSION 2027–28", 242, 221);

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
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.5;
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
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1.5;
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

export function PrintableAdmissionFormCard() {
  const [busy, setBusy] = useState(false);

  async function handleDownloadImage() {
    setBusy(true);
    try {
      const crest = await loadCrest();
      const canvas = drawAdmissionFormOnCanvas(crest);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = "EMPHSS-Bawli-Admission-Form-2027-28.jpg";
      a.click();
    } finally {
      setBusy(false);
    }
  }

  async function handlePrintForm() {
    setBusy(true);
    try {
      const crest = await loadCrest();
      const canvas = drawAdmissionFormOnCanvas(crest);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      const win = window.open("", "_blank");
      if (!win) {
        await handleDownloadImage();
        return;
      }
      win.document.open();
      win.document.write(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>EMPHSS Admission Form</title><style>body{margin:0;padding:12px;background:#f1f5f9;text-align:center}img{max-width:100%;height:auto;box-shadow:0 4px 20px rgba(0,0,0,.15);background:#fff}button{margin-bottom:12px;background:#0F2942;color:#FCD34D;border:none;border-radius:8px;padding:10px 20px;font-size:14px;font-weight:700;cursor:pointer}@media print{body{padding:0;background:#fff}button{display:none}img{box-shadow:none;width:100%}}</style></head><body><button onclick="window.print()">Print / Save PDF</button><br/><img src="${dataUrl}" alt="EMPHSS Admission Form"/></body></html>`
      );
      win.document.close();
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
              Official Admission Form (2027–28)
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
