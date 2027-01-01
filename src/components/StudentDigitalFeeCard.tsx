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
import {
  downloadFeeReceiptPng,
  groupPaymentsIntoReceipts,
} from "@/lib/fee-receipt-image";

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
  idempotencyKey?: string | null;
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
    breakdown?: Array<{
      billId: string;
      sourceSession: string;
      label: string;
      shortLabel: string;
      opening: number;
      paid: number;
      concession: number;
      remaining: number;
      status: "PAID" | "PARTIAL" | "UNPAID";
    }>;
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

export function StudentDigitalFeeCard({
  demoData,
}: {
  demoData?: ParentCardData;
} = {}) {
  const [year,setYear]=useState("");
  const [fetchedData, setFetchedData] = useState<ParentCardData | null>(null);
  const [loading, setLoading] = useState(!demoData);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const data = demoData ?? fetchedData;

  useEffect(() => {
    if (demoData) return;
    let active = true;
    let inFlight=false;
    async function load(quiet=false) {
      if(inFlight)return;
      inFlight=true;
      if(!quiet)setLoading(true);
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
        setError("");
        setFetchedData(json);
      } catch {
        if (active) {
          setFetchedData(null);
          setError("Unable to load Digital Fee Card right now.");
        }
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
  }, [demoData,year,retry]);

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
        <p role="alert" className="font-bold">{error || "No fee record found yet."}</p>
        {error && !demoData ? (
          <button type="button" className="mt-3 rounded-xl bg-[#0F2942] px-5 py-3 font-bold text-white"
            onClick={() => { setLoading(true); setRetry(n => n + 1); }}>
            Retry
          </button>
        ) : (
          <p className="mt-1 text-slate-600">
            Your monthly fee card will appear here once the school office sets up your fee record.
          </p>
        )}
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
    <div className="space-y-4 print:space-y-2 print:[&>div.rounded-3xl]:p-3">
      {(data.availableSessions?.length??0)>1 && <div className="no-print ml-auto max-w-56">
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
          {prev.breakdown && prev.breakdown.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-amber-200/70 pt-2.5">
              {prev.breakdown.map((item) => (
                <span
                  key={item.billId}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    item.remaining === 0
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-white text-[#0F2942]"
                  }`}
                >
                  <span>{item.label}:</span>
                  <strong>{fmt(item.opening)}</strong>
                  {item.remaining === 0 ? (
                    <span className="text-[10px] font-extrabold text-emerald-700">
                      Paid ✓
                    </span>
                  ) : item.paid > 0 ? (
                    <span className="text-[10px] font-bold text-rose-700">
                      (Left {fmt(item.remaining)})
                    </span>
                  ) : null}
                </span>
              ))}
            </div>
          )}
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

        <div
          role="region"
          aria-label="Monthly fee details"
          tabIndex={0}
          className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-[#0F2942] print:overflow-visible"
        >
          <table className="w-full min-w-[540px] border-collapse text-left text-xs print:min-w-0 print:[&_tr]:break-inside-avoid print:[&_td]:py-1.5 print:[&_td]:px-1.5 print:[&_th]:px-1.5">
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
                        <span className="text-[11px] font-semibold text-slate-600">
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
          <div className="mt-3 space-y-2 text-xs print:[&>div]:break-inside-avoid print:[&>div]:p-2">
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
            {groupPaymentsIntoReceipts(data.receipts.filter(r=>r.status==="CONFIRMED"&&r.amount>0)).map((g) => {
              const r = g.primary;
              return (
              <div
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div>
                  <p className="font-bold text-[#0F2942]">
                    {g.receiptNo} • {fmt(g.totalAmount)} ({g.summaryLabel})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatDateDMY(r.paymentDate)} • {r.paymentMode} • {r.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void downloadFeeReceiptPng({
                      receiptNo: g.receiptNo,
                      studentName: data.student.studentName,
                      referenceId: data.student.referenceId,
                      currentClass: data.student.currentClass,
                      billingMonth: r.billingMonth,
                      monthBreakdown: g.monthBreakdown,
                      paymentDate: r.paymentDate,
                      paymentMode: r.paymentMode,
                      amount: g.totalAmount,
                      status: r.status,
                      recordedBy: r.recordedBy,
                      reversalReason: r.reversalReason,
                    })
                  }
                  className="no-print inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-3 py-1.5 font-bold text-amber-300"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Receipt</span>
                </button>
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
