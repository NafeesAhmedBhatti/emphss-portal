"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Download, Loader2, Wallet } from "lucide-react";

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
  student: {
    referenceId: string;
    studentName: string;
    fatherName: string;
    currentClass: string;
    rollNumber: number;
    academicYear: string;
  };
  asOfMonth: string;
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

const SESSION_MONTHS = [
  { ym: "2026-03", label: "March" },
  { ym: "2026-04", label: "April" },
  { ym: "2026-05", label: "May" },
  { ym: "2026-06", label: "June" },
  { ym: "2026-07", label: "July" },
  { ym: "2026-08", label: "August" },
  { ym: "2026-09", label: "September" },
  { ym: "2026-10", label: "October" },
  { ym: "2026-11", label: "November" },
  { ym: "2026-12", label: "December" },
  { ym: "2027-01", label: "January" },
  { ym: "2027-02", label: "February" },
];

function fmt(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

function formatMonthTag(m: string): string {
  if (m === "PREVIOUS-BALANCE") return "Previous Balance (Arrears)";
  const found = SESSION_MONTHS.find((s) => s.ym === m);
  return found ? `${found.label} ${m.slice(0, 4)}` : m;
}

function downloadReceiptHtml(
  p: PaymentRow,
  studentName: string,
  refId: string,
  cls: string
) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${p.receiptNo}</title>
  <style>body{font-family:Arial,sans-serif;padding:24px;max-width:520px;margin:0 auto;color:#0F2942}
  .box{border:2px solid #0F2942;border-radius:12px;padding:20px}
  h1{font-size:16px;margin:0} .sub{font-size:12px;color:#475569;margin-top:4px}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
  td{padding:6px 0;border-bottom:1px solid #E2E8F0} td:last-child{text-align:right;font-weight:700}
  .badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;background:${p.status === "REVERSED" ? "#FEE2E2;color:#991B1B" : "#DCFCE7;color:#166534"}}
  </style></head><body><div class="box">
  <h1>EMPHSS Bawli — Official Fee Receipt</h1>
  <div class="sub">Receipt No: <strong>${p.receiptNo}</strong> &bull; <span class="badge">${p.status}</span></div>
  <table>
    <tr><td>Student Name</td><td>${studentName}</td></tr>
    <tr><td>Student ID</td><td>${refId}</td></tr>
    <tr><td>Class</td><td>${cls}</td></tr>
    <tr><td>Fee For</td><td>${formatMonthTag(p.billingMonth)}</td></tr>
    <tr><td>Payment Date</td><td>${p.paymentDate}</td></tr>
    <tr><td>Payment Mode</td><td>${p.paymentMode}</td></tr>
    <tr><td>Amount Paid</td><td>${fmt(p.amount)}</td></tr>
    <tr><td>Recorded By</td><td>${p.recordedBy}</td></tr>
    ${p.status === "REVERSED" ? `<tr><td>Reversal Reason</td><td>${p.reversalReason || ""}</td></tr>` : ""}
  </table></div></body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.receiptNo}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function StudentDigitalFeeCard({
  demoData,
}: {
  demoData?: ParentCardData;
} = {}) {
  const [fetchedData, setFetchedData] = useState<ParentCardData | null>(null);
  const [loading, setLoading] = useState(!demoData);
  const [error, setError] = useState("");
  const data = demoData ?? fetchedData;

  useEffect(() => {
    if (demoData) {
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/fees/student-card", {
          cache: "no-store",
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Fee record is not available yet.");
          return;
        }
        setFetchedData(json);
      } catch {
        if (active) setError("Unable to load Digital Fee Card right now.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [demoData]);

  if (loading) {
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
  const prev = data.previousBalance;
  const adm = data.admissionFee;

  return (
    <div className="space-y-4">
      {/* Main Navy Digital Fee Card Header */}
      <div className="rounded-3xl border border-slate-200 bg-[#0F2942] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
            <Wallet className="h-3.5 w-3.5" />
            <span>Official Digital Fee Card</span>
          </div>
          <span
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
          </span>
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
              Monthly Fee Plan (Effective from {data.currentRate.effectiveFromMonth})
            </p>
            <p className="mt-1 text-slate-100">
              Tuition: <strong>{fmt(data.currentRate.tuitionAmount)}</strong> • Transport:{" "}
              <strong>
                {data.currentRate.transportAmount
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
              {SESSION_MONTHS.map((m) => {
                const bill = billByMonth.get(m.ym);
                const isPaid = bill?.status === "PAID";
                const isPartial = bill?.status === "PARTIAL";
                const tuition = bill ? bill.tuitionAmount : data.currentRate?.tuitionAmount ?? null;
                const transport = bill ? bill.transportAmount : data.currentRate?.transportAmount ?? null;
                const total = bill ? bill.totalAmount : data.currentRate?.totalAmount ?? null;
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
                      {tuition !== null ? fmt(tuition) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-slate-700">
                      {transport ? fmt(transport) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-[#0F2942]">
                      <div>{total !== null ? fmt(total) : "—"}</div>
                      {(bill?.concessionAmount || 0) > 0 && (
                        <div className="text-[10px] font-bold text-amber-700">
                          Concession -{fmt(bill?.concessionAmount || 0)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700">
                      {paid > 0 ? fmt(paid) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-rose-700">
                      {bal > 0 ? fmt(bal) : "—"}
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
                          Pending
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
            Official Fee Receipts &amp; Concession Slips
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
            {data.receipts.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div>
                  <p className="font-bold text-[#0F2942]">
                    {r.receiptNo} • {fmt(r.amount)} ({formatMonthTag(r.billingMonth)})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {r.paymentDate} • {r.paymentMode} • {r.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadReceiptHtml(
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
