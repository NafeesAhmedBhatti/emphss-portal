"use client";

import { useEffect } from "react";
import { Download, Sparkles, X } from "lucide-react";
import { formatDateDMY } from "@/lib/constants";
import {
  downloadFamilyFeeReceiptPng,
  downloadFeeReceiptPng,
  formatFeeReceiptMonth,
  type FamilyFeeReceiptPayload,
  type FeeReceiptImagePayload,
} from "@/lib/fee-receipt-image";

export interface FeeSuccessModalData {
  title: string;
  subtitle?: string;
  amount: number;
  concessionAmount?: number;
  studentName: string;
  referenceId?: string;
  currentClass?: string;
  billingLabel: string;
  paymentMode: string;
  paymentDate: string;
  receiptNo?: string;
  receiptPayload?: FeeReceiptImagePayload | null;
  familyReceiptPayload?: FamilyFeeReceiptPayload | null;
}

function fmtInr(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

/**
 * Satisfying animated Green Checkmark success modal shown immediately when
 * Admin or Fee Staff collects a student fee or admission fee.
 */
export function FeePaymentSuccessModal({
  data,
  onClose,
}: {
  data: FeeSuccessModalData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!data) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [data, onClose]);

  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <style>{`
        @keyframes emphssFeePop {
          0% { opacity: 0; transform: scale(0.82) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes emphssTickDraw {
          0% { stroke-dashoffset: 48; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes emphssPulseRing {
          0% { transform: scale(0.78); opacity: 0.75; }
          100% { transform: scale(1.48); opacity: 0; }
        }
      `}</style>

      <div
        style={{ animation: "emphssFeePop 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-emerald-300/90 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Emerald Accent Ribbon */}
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close confirmation"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="px-5 pt-7 pb-5 text-center">
          {/* Animated Expanding Halo + Stroke-Drawn Green Checkmark */}
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
            <span
              aria-hidden="true"
              style={{ animation: "emphssPulseRing 1.35s ease-out infinite" }}
              className="absolute inset-0 rounded-full bg-emerald-400/35"
            />
            <div className="relative flex h-18 w-18 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg ring-4 ring-emerald-100">
              <svg
                viewBox="0 0 52 52"
                className="h-10 w-10 text-white"
                fill="none"
              >
                <path
                  d="M14 27 L22.5 35.5 L39 18"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="48"
                  strokeDashoffset="48"
                  style={{
                    animation: "emphssTickDraw 0.42s 0.14s ease-out forwards",
                  }}
                />
              </svg>
            </div>
            <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>

          <h3 className="font-heading mt-4 text-lg font-black text-[#0F2942]">
            {data.title}
          </h3>
          {data.subtitle && (
            <p className="mt-0.5 text-xs font-semibold text-slate-500">
              {data.subtitle}
            </p>
          )}

          {/* Bold Amount Highlight */}
          <div className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-2">
            {data.amount > 0 && (
              <span className="font-heading rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-2xl font-black text-emerald-700">
                {fmtInr(data.amount)}
              </span>
            )}
            {(data.concessionAmount || 0) > 0 && (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                +{fmtInr(data.concessionAmount || 0)} Waived
              </span>
            )}
          </div>

          {/* Crisp Summary Details */}
          <div className="mt-4 space-y-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/75 p-3 text-left text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Student</span>
              <span className="truncate font-extrabold text-[#0F2942]">
                {data.studentName}
                {data.currentClass ? ` (${data.currentClass})` : ""}
              </span>
            </div>
            {data.receiptNo && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-500">Receipt No</span>
                <span className="font-extrabold text-[#0F2942]">
                  {data.receiptNo}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Fee For</span>
              <span className="truncate font-bold text-[#0F2942]">
                {formatFeeReceiptMonth(data.billingLabel)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Date &amp; Mode</span>
              <span className="font-bold text-[#0F2942]">
                {formatDateDMY(data.paymentDate)} • {data.paymentMode}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 flex flex-col gap-2">
            {data.familyReceiptPayload && data.amount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  void downloadFamilyFeeReceiptPng(data.familyReceiptPayload!)
                }
                className="inline-flex h-10.5 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
              >
                <Download className="h-4 w-4" />
                <span>Download Combined Family Receipt (PNG)</span>
              </button>
            ) : (
              data.receiptPayload &&
              data.amount > 0 && (
                <button
                  type="button"
                  onClick={() => void downloadFeeReceiptPng(data.receiptPayload!)}
                  className="inline-flex h-10.5 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Receipt Image (PNG)</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-10.5 w-full rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
