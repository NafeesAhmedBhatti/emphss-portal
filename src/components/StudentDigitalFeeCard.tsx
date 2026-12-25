"use client";
import {CustomSelect} from "@/components/CustomSelect";
import { savedStudentToken } from "@/lib/student-device";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Download, Loader2, Wallet } from "lucide-react";
import {
  formatDateDMY,
  getCurrentAcademicSession,
  getSessionMonths,
} from "@/lib/constants";

interface BillRow {
  id: string;
  billingMonth: string;
  tuitionAmount: number;
  transportAmount: number | null;
  totalAmount: number;
  concessionAmount?: number;
  concessionNote?: string | null;
  paidAmount: number;
  dueAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  isFuture?: boolean;
}

interface PaymentRow {
  id: string;
  billingMonth: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  receiptNo: string;
  status: "CONFIRMED" | "REVERSED";
  reversalReason: string | null;
  recordedBy: string;
}

export interface ParentCardData {
  availableSessions?:string[];
  student: {
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    academicYear: string;
  };
  asOfMonth: string;
  monthlyRates?: Record<string, ParentCardData["currentRate"]>;
  currentRate?: {
    tuitionAmount: number;
    transportAmount: number | null;
    totalAmount: number;
    effectiveFromMonth: string;
  } | null;
  admissionFee?: {
    setAmount: number;
    paid: number;
    remaining: number;
    status: "CONFIRMED" | "PENDING";
  };
  previousBalance?: {
    opening: number;
    paid: number;
    remaining: number;
  };
  summary: {
    paidTotal: number;
    dueNow: number;
    futureCharges: number;
    sessionBalance: number;
  };
  bills: BillRow[];
  receipts: PaymentRow[];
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

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return `₹${n.toLocaleString("en-IN")}`;
}

function formatMonthTag(m: string): string {
  if (m === "PREVIOUS-BALANCE") return "Previous Balance (Arrears)";
  if (m === "ADMISSION-FEE") return "Admission Fee";
  const match = String(m || "").match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const idx = Number.parseInt(match[2], 10) - 1;
    if (idx >= 0 && idx < 12) return `${MONTH_NAMES[idx]} ${match[1]}`;
  }
  return m;
}

async function downloadReceiptJpg(
  p: PaymentRow,
  studentName: string,
  refId: string,
  cls: string
) {
  // Ultra-HD 2.5x 300+ DPI Receipt Canvas (2250 x 1700 px lossless PNG)
  const HD_SCALE = 2.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(900 * HD_SCALE);
  canvas.height = Math.round(680 * HD_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(HD_SCALE, HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 900, 680);

  // Outer Navy & Gold Border
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 860, 640);
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 840, 620);

  // Header Banner
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(30, 30, 840, 120);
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
    // ignore
  }
  ctx.fillStyle = "#FCD34D";
  ctx.font = "bold 22px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL", 485, 76);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillText("Bawli, Saaj, Thana Mandi, Rajouri (J&K) • OFFICIAL FEE RECEIPT", 485, 114);

  // Receipt No & Status
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(`Receipt No: ${p.receiptNo}`, 58, 195);
  ctx.textAlign = "right";
  ctx.fillStyle = p.status === "REVERSED" ? "#B91C1C" : "#047857";
  ctx.fillText(`Status: ${p.status}`, 842, 195);

  const rows: Array<[string, string]> = [
    ["Student Name", studentName],
    ["Student ID", refId],
    ["Class", cls],
    ["Fee For", formatMonthTag(p.billingMonth)],
    ["Payment Date", formatDateDMY(p.paymentDate)],
    ["Payment Mode", p.paymentMode],
    ["Recorded By", p.recordedBy],
  ];

  let y = 240;
  for (const [label, val] of rows) {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(58, y, 784, 42);
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 1;
    ctx.strokeRect(58, y, 784, 42);

    ctx.textAlign = "left";
    ctx.fillStyle = "#475569";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillText(label, 74, y + 27);

    ctx.textAlign = "right";
    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.fillText(val, 826, y + 27);
    y += 42;
  }

  // Amount Paid Highlight Box
  y += 14;
  ctx.fillStyle = "#ECFDF5";
  ctx.fillRect(58, y, 784, 58);
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 2;
  ctx.strokeRect(58, y, 784, 58);
  ctx.textAlign = "left";
  ctx.fillStyle = "#065F46";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText("AMOUNT PAID", 76, y + 36);
  ctx.textAlign = "right";
  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillText(fmt(p.amount), 824, y + 38);

  ctx.textAlign = "center";
  ctx.fillStyle = "#64748B";
  ctx.font = "13px Arial, sans-serif";
  ctx.fillText("System-generated official fee receipt • EMPHSS Bawli", 450, 636);

  const url = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = url;
  a.download = `EMPHSS-Receipt-${p.receiptNo}.png`;
  a.click();
}

export function StudentDigitalFeeCard({
  demoData,
}: {
  demoData?: ParentCardData;
} = {}) {
  const [year,setYear]=useState("");
  const [fetchedData, setFetchedData] = useState<ParentCardData | null>(null);
  const [loading, setLoading] = useState(!demoData);
  const [error, setError] = useState("");
  const data = demoData ?? fetchedData;

  useEffect(() => {
    if (demoData) return;
    let active = true;
    let inFlight=false;
    async function load(quiet=false) {
      if(inFlight)return;
      inFlight=true;
      if(!quiet)setLoading(true);
      setError("");
      try {
        const savedToken = savedStudentToken();
        const res = await fetch("/api/fees/student-card?session="+encodeURIComponent(year), {
          cache: "no-store",
          headers: savedToken ? { "x-emphss-student-token": savedToken } : undefined,
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setFetchedData(null);
          setError(json.error || "Fee record is not available yet.");
          return;
        }
        setFetchedData(json);
      } catch {
        if (active) setError("Unable to load Digital Fee Card right now.");
      } finally {
        inFlight=false;
        if (active) setLoading(false);
      }
    }
    const initial=window.setTimeout(()=>void load(),0);
    const refresh=()=>{if(document.visibilityState==="visible")void load(true)};
    window.addEventListener("focus",refresh);
    const timer=setInterval(refresh,60000);
    return () => {
      window.removeEventListener("focus",refresh);
      window.clearTimeout(initial);
      clearInterval(timer);
      active = false;
    };
  }, [demoData,year]);

  if (loading && !demoData) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading Digital Fee Card...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 text-center text-xs text-amber-900">
        <AlertCircle className="mx-auto mb-2 h-5 w-5 text-amber-600" />
        <p className="font-bold">{error || "No fee record found yet."}</p>
        <p className="mt-1 text-slate-600">
          Your monthly fee card will appear here once the school office sets up your fee record.
        </p>
      </div>
    );
  }

  const billByMonth = new Map(data.bills.map((b) => [b.billingMonth, b]));
  const sessionMonths = getSessionMonths(
    data.student.academicYear || getCurrentAcademicSession()
  );
  const prev = data.previousBalance;
  const adm = data.admissionFee;

  return (
    <div className="space-y-4">
      {(data.availableSessions?.length??0)>1 && <div className="ml-auto max-w-56">
        <CustomSelect ariaLabel="Fee card session" value={data.student.academicYear} onChange={setYear}
          options={data.availableSessions!.map(value=>({value,label:"Session "+value}))} />
      </div>}
      {/* Main Navy Digital Fee Card Header */}
      <div className="rounded-3xl border border-slate-200 bg-[#0F2942] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Wallet className="h-3.5 w-3.5" />
            <span>Official Digital Fee Card</span>
          </div>
          {!adm?.setAmount && <span className="text-xs text-slate-200">Admission fee ₹0</span>}
          {adm && adm.setAmount > 0 && <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
              adm?.status === "CONFIRMED"
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                : "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40"
            }`}
          >
            {adm?.status === "CONFIRMED"
              ? `✓ Admission Confirmed (${fmt(adm.paid)} Paid)`
              : adm && adm.setAmount > 0
              ? `⏳ Admission Pending (${fmt(adm.remaining)} Due)`
              : "⏳ Admission Pending"}
          </span>}
        </div>
        <h2 className="font-heading mt-1 text-lg font-extrabold">
          {data.student.studentName}
        </h2>
        <p className="text-xs text-slate-300">
          {data.student.referenceId} • Class {data.student.currentClass} • Session {data.student.academicYear}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10.5px] font-semibold text-emerald-300 uppercase">Total Paid</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(data.summary.paidTotal)}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10.5px] font-semibold text-amber-300 uppercase">Current Due</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold">{fmt(data.summary.dueNow)}</p>
          </div>
          <div className="col-span-2 rounded-2xl bg-white/10 p-3 sm:col-span-1">
            <p className="text-[10.5px] font-semibold text-rose-300 uppercase">Previous Balance Left</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold">
              {fmt(prev?.remaining ?? 0)}
            </p>
          </div>
        </div>

        {data.currentRate && (
          <div className="mt-3.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs">
            <p className="font-bold text-amber-300">
              Monthly Fee Plan (From {formatMonthTag(data.currentRate.effectiveFromMonth)})
            </p>
            <p className="mt-1 text-slate-100">
              Tuition: <strong>{fmt(data.currentRate.tuitionAmount)}</strong> • Transport:{" "}
              <strong>
                {data.currentRate.transportAmount !== null
                  ? fmt(data.currentRate.transportAmount)
                  : "No Transport (Tuition Only)"}
              </strong>{" "}
              • Monthly Total:{" "}
              <strong className="text-amber-300">
                {fmt(data.currentRate.totalAmount)} / month
              </strong>
            </p>
          </div>
        )}
      </div>

      {/* Previous Balance / Arrears Tracker (if any) */}
      {prev && prev.opening > 0 && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Previous Session Balance
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                prev.remaining === 0
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {prev.remaining === 0
                ? "Cleared ✓"
                : `Remaining: ${fmt(prev.remaining)}`}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Opening</p>
              <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                {fmt(prev.opening)}
              </p>
            </div>
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Paid</p>
              <p className="font-heading text-sm font-extrabold text-emerald-700">
                {fmt(prev.paid)}
              </p>
            </div>
            <div className="rounded-xl bg-white p-2.5">
              <p className="text-[10px] font-bold text-rose-700 uppercase">Left</p>
              <p className="font-heading text-sm font-extrabold text-rose-700">
                {fmt(prev.remaining)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Classic Row-Column School Fee Card Table (March – February) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
            Monthly Fee Card ({data.student.academicYear})
          </h3>
          <span className="text-[11px] font-bold text-slate-500">
            March – February
          </span>
        </div>

        <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#0F2942] text-[11px] font-extrabold text-amber-300 uppercase">
                <th className="px-3 py-2.5">Month</th>
                <th className="px-3 py-2.5 text-right">Tuition</th>
                <th className="px-3 py-2.5 text-right">Transport</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">Paid</th>
                <th className="px-3 py-2.5 text-right">Balance</th>
                <th className="px-3 py-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessionMonths.map((m) => {
                const bill = billByMonth.get(m.ym);
                const isPaid = bill?.status === "PAID";
                const isPartial = bill?.status === "PARTIAL";
                const plan = data.monthlyRates ? data.monthlyRates[m.ym] : data.currentRate;
                const tuition = bill ? bill.tuitionAmount : plan?.tuitionAmount ?? null;
                const transport = bill ? bill.transportAmount : plan?.transportAmount ?? null;
                const total = bill ? bill.totalAmount : plan?.totalAmount ?? null;
                const paid = bill ? bill.paidAmount : 0;
                const bal = bill ? bill.dueAmount : 0;
                return (
                  <tr
                    key={m.ym}
                    className={
                      isPaid
                        ? "bg-emerald-50/40"
                        : isPartial
                        ? "bg-amber-50/40"
                        : "bg-white"
                    }
                  >
                    <td className="px-3 py-2.5 font-extrabold text-[#0F2942]">
                      {m.label} {m.ym.slice(0, 4)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-700">
                      {fmt(tuition??0)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-700">
                      {fmt(transport??0)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#0F2942]">
                      <div>{fmt(total??0)}</div>
                      {(bill?.concessionAmount || 0) > 0 && (
                        <div className="text-[10px] font-bold text-amber-700">
                          Concession -{fmt(bill?.concessionAmount || 0)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700">
                      {fmt(paid)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-rose-700">
                      {fmt(bal)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Paid
                        </span>
                      ) : isPartial ? (
                        <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900">
                          Partial
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">
                          {bill ? "Pending" : plan ? "Not billed" : "Not set"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Downloadable Official Fee Receipts & Concession Waivers */}
      {(data.receipts.length > 0 ||
        data.bills.some((b) => (b.concessionAmount || 0) > 0)) && (
        <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
            Payments and concessions
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {data.bills
              .filter((b) => (b.concessionAmount || 0) > 0)
              .map((b) => (
                <div
                  key={`conc-${b.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-3"
                >
                  <div>
                    <p className="font-bold text-[#0F2942]">
                      CONCESSION • -{fmt(b.concessionAmount || 0)} ({formatMonthTag(b.billingMonth)})
                    </p>
                    <p className="text-[11px] text-amber-800">
                      {b.concessionNote || "School Fee Concession"} • Cleared by School
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-800">
                    Waived ✓
                  </span>
                </div>
              ))}
            {data.receipts.filter(r=>r.status==="CONFIRMED" && r.amount>0).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div>
                  <p className="font-bold text-[#0F2942]">
                    {r.receiptNo} • {fmt(r.amount)} ({formatMonthTag(r.billingMonth)})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatDateDMY(r.paymentDate)} • {r.paymentMode} • {r.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void downloadReceiptJpg(
                      r,
                      data.student.studentName,
                      data.student.referenceId,
                      data.student.currentClass
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-3 py-1.5 font-bold text-amber-300"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Receipt</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
