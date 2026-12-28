"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import {
  resolveEffectiveFeeRate,
  type StudentFeeRateRecord,
  concessionSnapshot,
} from "@/lib/fee-setup";
import {
  allocateFamilyLumpSum,
  computeAutoAdjustedPayAmount,
  type FeeBillLite,
  type FeeStudentLite,
} from "@/lib/fee-helpers";
import type { FamilyFeeReceiptPayload } from "@/lib/fee-receipt-image";

export interface FamilyStudentItem extends FeeStudentLite {
  history?: StudentFeeRateRecord[];
}

interface SessionMonthOption {
  value: string;
  label: string;
}

function fmt(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

function shortMonth(label: string): string {
  return label.split(" ")[0] || label;
}

interface ChildDraft {
  included: boolean;
  months: string[];
  amount: string;
  concession: string;
  concessionNote: string;
  showConcession: boolean;
}

export function FamilyFeeCollectionCard({
  siblings,
  bills,
  sessionYear,
  sessionMonths,
  initialDate,
  initialMode,
  onClose,
  onSuccess,
}: {
  siblings: FamilyStudentItem[];
  bills: FeeBillLite[];
  sessionYear: string;
  sessionMonths: SessionMonthOption[];
  initialDate: string;
  initialMode: string;
  onClose: () => void;
  onSuccess: (payload: {
    familyReceipt: FamilyFeeReceiptPayload | null;
    totalAmount: number;
    totalConcession: number;
    childCount: number;
  }) => Promise<void>;
}) {
  const getRate = (s: FamilyStudentItem, ym: string) =>
    resolveEffectiveFeeRate(s.history || [], ym).totalFee ?? 0;

  const getMonthDue = (s: FamilyStudentItem, ym: string) => {
    const existing = bills.find(
      (b) => b.studentId === s.id && b.billingMonth === ym
    );
    return existing ? existing.dueAmount : getRate(s, ym);
  };

  const getInitialDrafts = () => {
    const map: Record<string, ChildDraft> = {};
    for (const s of siblings) {
      const firstUnpaid = sessionMonths.find((m) => getMonthDue(s, m.value) > 0);
      const months = firstUnpaid ? [firstUnpaid.value] : [];
      const due = months.reduce((sum, m) => sum + getMonthDue(s, m), 0);
      map[s.id] = {
        included: true,
        months,
        amount: due > 0 ? String(due) : "0",
        concession: "",
        concessionNote: "",
        showConcession: false,
      };
    }
    return map;
  };

  const [drafts, setDrafts] = useState<Record<string, ChildDraft>>(getInitialDrafts);
  const [lumpSumInput, setLumpSumInput] = useState(() => {
    const init = getInitialDrafts();
    const total = siblings.reduce(
      (s, stu) => s + (Number(init[stu.id]?.amount) || 0),
      0
    );
    return total > 0 ? String(total) : "";
  });
  const [payDate, setPayDate] = useState(initialDate);
  const [payMode, setPayMode] = useState(initialMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lockRef = useRef(false);
  const attemptRef = useRef({ signature: "", key: "" });

  const childStats = useMemo(() => {
    const out: Record<
      string,
      { due: number; amount: number; concession: number; unsetMonths: boolean }
    > = {};
    for (const s of siblings) {
      const d = drafts[s.id];
      const months = d?.months || [];
      const due = months.reduce((sum, m) => sum + getMonthDue(s, m), 0);
      const unsetMonths = months.some(
        (m) => resolveEffectiveFeeRate(s.history || [], m).status === "NOT_SET"
      );
      out[s.id] = {
        due,
        amount: d?.included ? Math.max(0, Math.round(Number(d.amount) || 0)) : 0,
        concession: d?.included
          ? Math.max(0, Math.round(Number(d.concession) || 0))
          : 0,
        unsetMonths,
      };
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siblings, drafts, bills]);

  const includedSiblings = siblings.filter((s) => drafts[s.id]?.included);
  const totalSplitAmount = includedSiblings.reduce(
    (sum, s) => sum + (childStats[s.id]?.amount || 0),
    0
  );
  const totalConcession = includedSiblings.reduce(
    (sum, s) => sum + (childStats[s.id]?.concession || 0),
    0
  );
  const totalSelectedDue = includedSiblings.reduce(
    (sum, s) => sum + (childStats[s.id]?.due || 0),
    0
  );
  const targetLumpSum = Math.max(0, Math.round(Number(lumpSumInput) || 0));
  const lumpMismatch =
    lumpSumInput.trim() !== "" && targetLumpSum !== totalSplitAmount;

  function syncLumpFromDrafts(nextDrafts: Record<string, ChildDraft>) {
    const sum = siblings.reduce((acc, s) => {
      const d = nextDrafts[s.id];
      if (!d?.included) return acc;
      return acc + Math.max(0, Math.round(Number(d.amount) || 0));
    }, 0);
    setLumpSumInput(sum > 0 ? String(sum) : "");
  }

  function applyAutoSplit(totalVal: number) {
    setError("");
    const activeItems = includedSiblings.map((s) => {
      const d = drafts[s.id];
      const due = childStats[s.id]?.due || 0;
      const conc = Math.max(0, Math.round(Number(d?.concession) || 0));
      return {
        studentId: s.id,
        maxDue: computeAutoAdjustedPayAmount(due, conc),
      };
    });
    const { allocations, unallocated } = allocateFamilyLumpSum(
      totalVal,
      activeItems
    );
    const allocMap = new Map(allocations.map((a) => [a.studentId, a.amount]));
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of includedSiblings) {
        next[s.id] = {
          ...prev[s.id],
          amount: String(allocMap.get(s.id) ?? 0),
        };
      }
      return next;
    });
    if (unallocated > 0) {
      setError(
        `Entered ₹${totalVal.toLocaleString("en-IN")} exceeds selected months' net due by ${fmt(unallocated)}. Select more months for the children to allocate the full amount.`
      );
    }
  }

  function toggleChildMonth(student: FamilyStudentItem, ym: string) {
    setError("");
    setDrafts((prev) => {
      const cur = prev[student.id];
      if (!cur) return prev;
      const exists = cur.months.includes(ym);
      const nextMonths = exists
        ? cur.months.filter((m) => m !== ym)
        : [...cur.months, ym].sort();
      const nextDue = nextMonths.reduce(
        (sum, m) => sum + getMonthDue(student, m),
        0
      );
      const concNum = Math.max(0, Math.round(Number(cur.concession) || 0));
      const nextAmt = computeAutoAdjustedPayAmount(nextDue, concNum);
      const next = {
        ...prev,
        [student.id]: {
          ...cur,
          months: nextMonths,
          amount: String(nextAmt),
        },
      };
      syncLumpFromDrafts(next);
      return next;
    });
  }

  function handleChildConcessionChange(
    student: FamilyStudentItem,
    rawVal: string
  ) {
    setError("");
    setDrafts((prev) => {
      const cur = prev[student.id];
      if (!cur) return prev;
      const due = cur.months.reduce(
        (sum, m) => sum + getMonthDue(student, m),
        0
      );
      const concNum = Math.max(0, Math.round(Number(rawVal) || 0));
      const nextAmt = computeAutoAdjustedPayAmount(due, concNum);
      const next = {
        ...prev,
        [student.id]: {
          ...cur,
          concession: rawVal,
          amount: String(nextAmt),
        },
      };
      syncLumpFromDrafts(next);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || lockRef.current) return;
    setError("");

    if (includedSiblings.length < 2) {
      setError("Keep at least 2 siblings selected for Combined Family Fee.");
      return;
    }

    for (const s of includedSiblings) {
      const d = drafts[s.id];
      const st = childStats[s.id];
      if (!d || d.months.length === 0) {
        setError(`Select at least 1 month for ${s.studentName}.`);
        return;
      }
      if (st.unsetMonths) {
        setError(
          `Monthly fee is not set for ${s.studentName}. Set their fee first.`
        );
        return;
      }
      if (st.amount + st.concession <= 0) {
        setError(
          `Enter a positive payment or concession for ${s.studentName} (or uncheck them).`
        );
        return;
      }
      if (st.amount + st.concession > st.due) {
        setError(
          `${s.studentName}: Amount + Concession (${fmt(st.amount + st.concession)}) exceeds due (${fmt(st.due)}).`
        );
        return;
      }
    }

    if (lumpMismatch) {
      setError(
        `Children split total (${fmt(totalSplitAmount)}) must equal Total Received (${fmt(targetLumpSum)}). Tap "Auto-Split" or adjust amounts.`
      );
      return;
    }

    const payload = {
      sessionYear,
      paymentDate: payDate,
      paymentMode: payMode,
      totalAmount: totalSplitAmount,
      items: includedSiblings.map((s) => ({
        studentId: s.id,
        billingMonths: drafts[s.id].months,
        amount: childStats[s.id].amount,
        concessionAmount: childStats[s.id].concession,
        expectedConcessions: totalSplitAmount === 0
          ? concessionSnapshot(bills, s.id, drafts[s.id].months) : undefined,
        concessionNote: drafts[s.id].concessionNote.trim(),
      })),
      idempotencyKey: "",
    };

    const sig = JSON.stringify(payload);
    if (attemptRef.current.signature !== sig) {
      attemptRef.current = { signature: sig, key: crypto.randomUUID() };
    }
    payload.idempotencyKey = attemptRef.current.key;

    lockRef.current = true;
    setSaving(true);
    try {
      const res = await fetch("/api/fees/payments/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Family payment failed (${res.status}).`);
        return;
      }
      attemptRef.current = { signature: "", key: "" };
      await onSuccess({
        familyReceipt: data.familyReceipt || null,
        totalAmount: totalSplitAmount,
        totalConcession,
        childCount: includedSiblings.length,
      });
    } catch {
      setError("Network error while recording family fee. Please try again.");
    } finally {
      lockRef.current = false;
      setSaving(false);
    }
  }

  const parentLabel = siblings[0]?.fatherName || "Same Parent";

  return (
    <form
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-3xl border-2 border-amber-300 bg-white shadow-sm"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0F2942] to-[#163B5E] px-4 py-3.5 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
            <Users className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-extrabold">
              Combined Family Fee ({includedSiblings.length} Siblings)
            </p>
            <p className="truncate text-[11px] text-amber-200">
              Parent: {parentLabel} • Session {sessionYear}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/20"
        >
          <X className="h-3.5 w-3.5" />
          <span>Single</span>
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Step 1: Total Lump-Sum Cash / UPI Received */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs font-extrabold text-[#0F2942]">
                Total Cash / UPI Received from Parent (₹)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={lumpSumInput}
                onChange={(e) => {
                  setLumpSumInput(e.target.value);
                  setError("");
                }}
                placeholder="e.g. 10000"
                className="h-11 w-full rounded-xl border-2 border-[#0F2942]/25 bg-white px-3 text-lg font-extrabold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
            <button
              type="button"
              onClick={() => applyAutoSplit(targetLumpSum)}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto-Split</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-slate-600">
              Selected Months Due:{" "}
              <strong className="text-[#0F2942]">{fmt(totalSelectedDue)}</strong>
              {totalConcession > 0 && (
                <span className="text-amber-800">
                  {" "}
                  (− {fmt(totalConcession)} Concession)
                </span>
              )}
            </span>
            <span
              className={
                lumpMismatch ? "text-rose-700" : "text-emerald-700"
              }
            >
              Split Total: {fmt(totalSplitAmount)}
              {lumpMismatch ? ` ≠ ${fmt(targetLumpSum)}` : " ✓"}
            </span>
          </div>
        </div>

        {/* Step 2: Sibling Cards */}
        <div className="space-y-3">
          {siblings.map((s) => {
            const d = drafts[s.id];
            const st = childStats[s.id];
            if (!d || !st) return null;
            return (
              <div
                key={s.id}
                className={`rounded-2xl border p-3.5 transition-all ${
                  d.included
                    ? "border-slate-200 bg-slate-50/70"
                    : "border-slate-200/60 bg-slate-50/30 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={d.included}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDrafts((prev) => {
                          const next = {
                            ...prev,
                            [s.id]: { ...prev[s.id], included: checked },
                          };
                          syncLumpFromDrafts(next);
                          return next;
                        });
                      }}
                      className="h-4 w-4 rounded accent-[#0F2942]"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {s.studentName}
                      </span>
                      <span className="block text-[11px] font-semibold text-slate-500">
                        Class {s.currentClass}
                        {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""} •{" "}
                        {s.referenceId}
                      </span>
                    </span>
                  </label>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] border border-slate-200">
                    Due: {fmt(st.due)}
                  </span>
                </div>

                {d.included && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-3">
                    {/* Compact Month Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {sessionMonths.map((m) => {
                        const due = getMonthDue(s, m.value);
                        const isPaid =
                          bills.some(
                            (b) =>
                              b.studentId === s.id &&
                              b.billingMonth === m.value &&
                              b.dueAmount <= 0
                          );
                        const selected = d.months.includes(m.value);
                        return (
                          <button
                            key={m.value}
                            type="button"
                            disabled={isPaid}
                            onClick={() => toggleChildMonth(s, m.value)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                              isPaid
                                ? "cursor-default border border-blue-300 bg-blue-50 text-blue-800"
                                : selected
                                  ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#0F2942]/40"
                            }`}
                          >
                            {isPaid && (
                              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-blue-600 text-white">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                            <span>{shortMonth(m.label)}</span>
                            {!isPaid && due > 0 && (
                              <span className="opacity-75">
                                {fmt(due)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Child Amount + Optional Concession Toggle */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-[130px] flex-1">
                        <label className="mb-0.5 block text-[10.5px] font-bold text-slate-600">
                          Share for {s.studentName.split(" ")[0]} (₹)
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={d.amount}
                          onChange={(e) => {
                            const val = e.target.value;
                            setError("");
                            setDrafts((prev) => {
                              const next = {
                                ...prev,
                                [s.id]: { ...prev[s.id], amount: val },
                              };
                              syncLumpFromDrafts(next);
                              return next;
                            });
                          }}
                          className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-extrabold text-[#0F2942] outline-none focus:border-[#0F2942]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => ({
                            ...prev,
                            [s.id]: {
                              ...prev[s.id],
                              showConcession: !prev[s.id].showConcession,
                            },
                          }))
                        }
                        className="mt-4 inline-flex h-10 shrink-0 items-center rounded-xl border border-amber-300 bg-amber-50 px-3 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
                      >
                        {d.showConcession ? "Hide Concession" : "+ Concession"}
                      </button>
                    </div>

                    {d.showConcession && (
                      <div className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-0.5 block text-[10.5px] font-bold text-amber-900">
                            Concession (₹) — Auto-deducts
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={d.concession}
                            onChange={(e) =>
                              handleChildConcessionChange(s, e.target.value)
                            }
                            placeholder="e.g. 200"
                            className="h-9 w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-bold text-[#0F2942] outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10.5px] font-bold text-amber-900">
                            Reason (Optional)
                          </label>
                          <input
                            type="text"
                            value={d.concessionNote}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...prev[s.id],
                                  concessionNote: e.target.value,
                                },
                              }))
                            }
                            placeholder="e.g. Sibling Discount"
                            className="h-9 w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs font-semibold text-[#0F2942] outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Date & Payment Mode */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Payment Date
            </label>
            <RoyalDatePicker
              ariaLabel="Family Payment Date"
              value={payDate}
              onChange={setPayDate}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Paid By
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { val: "Offline (Cash)", label: "Cash" },
                { val: "Online (UPI / Bank)", label: "UPI / Bank" },
              ].map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => setPayMode(m.val)}
                  className={`h-9 rounded-lg text-xs font-extrabold transition-colors ${
                    payMode === m.val
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:bg-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving || includedSiblings.length < 2}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E] active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Recording Combined Family Fee...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              Confirm Family Fee • {fmt(totalSplitAmount)} (
              {includedSiblings.length} Siblings)
            </>
          )}
        </button>
      </div>
    </form>
  );
}
