"use client";

import { useEffect, useMemo, useState } from "react";
import { Bus, CheckCircle2, Clock, Loader2, Search, User } from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";

interface RateItem {
  tuitionAmount: number;
  transportAmount: number | null;
  totalAmount: number;
  effectiveFromMonth: string;
}

interface SetupStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  rollNumber: number;
  academicYear: string;
  currentRate: RateItem | null;
}

export interface ReadOnlyBillRow {
  id: string;
  studentId: string;
  billingMonth: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
}

const MONTH_NAMES = [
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

function formatMonthLabel(ym: string): string {
  const parts = ym.split("-");
  if (parts.length !== 2) return ym;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return ym;
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

function fmt(n: number | null | undefined): string {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

export function ReadOnlyFeeOverview({ bills }: { bills: ReadOnlyBillRow[] }) {
  const [students, setStudents] = useState<SetupStudent[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(24);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/fees/setup?className=ALL", {
          cache: "no-store",
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load student fee overview.");
          return;
        }
        const order = ["Nursery", "LKG", "UKG", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
        const rawClasses: string[] =
          Array.isArray(data.classes) && data.classes.length > 0
            ? data.classes
            : Array.from(
                new Set(
                  ((data.students || []) as Array<{ currentClass?: string }>)
                    .map((s) => s.currentClass || "")
                    .filter(Boolean)
                )
              );
        const sortedClasses = [...rawClasses].sort((a, b) => {
          const ia = order.indexOf(a);
          const ib = order.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.localeCompare(b);
        });
        setStudents(data.students || []);
        setClasses(sortedClasses);
      } catch {
        if (active) setError("Network error while loading student overview.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const billsByStudent = useMemo(() => {
    const map = new Map<string, ReadOnlyBillRow[]>();
    for (const b of bills) {
      const list = map.get(b.studentId) || [];
      list.push(b);
      map.set(b.studentId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        (a.billingMonth || "").localeCompare(b.billingMonth || "")
      );
    }
    return map;
  }, [bills]);

  const enriched = useMemo(() => {
    return students.map((s) => {
      const sBills = billsByStudent.get(s.id) || [];
      const paidMonths = sBills.filter((b) => b.status === "PAID");
      const partialMonths = sBills.filter((b) => b.status === "PARTIAL");
      const unpaidMonths = sBills.filter((b) => b.status === "UNPAID");

      const totalBilled = sBills.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
      const totalPaid = sBills.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
      const totalPending = sBills.reduce((sum, b) => sum + (b.dueAmount || 0), 0);

      const usesTransport =
        Boolean(s.currentRate) &&
        s.currentRate?.transportAmount != null &&
        s.currentRate.transportAmount > 0;

      return {
        student: s,
        sBills,
        paidMonths,
        partialMonths,
        unpaidMonths,
        totalBilled,
        totalPaid,
        totalPending,
        usesTransport,
      };
    });
  }, [students, billsByStudent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((row) => {
      if (selectedClass !== "ALL" && row.student.currentClass !== selectedClass) {
        return false;
      }
      if (statusFilter === "PENDING" && row.totalPending <= 0) return false;
      if (
        statusFilter === "CLEARED" &&
        (row.sBills.length === 0 || row.totalPending > 0)
      ) {
        return false;
      }
      if (statusFilter === "NO_TRANSPORT" && row.usesTransport) return false;
      if (q) {
        const hay =
          `${row.student.studentName} ${row.student.fatherName} ${row.student.referenceId} ${row.student.currentClass}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, selectedClass, statusFilter, search]);

  const summary = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        paid: acc.paid + r.totalPaid,
        pending: acc.pending + r.totalPending,
      }),
      { paid: 0, pending: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-4">
      {/* Header + Filters */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Student Fee Overview (Read-Only)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Clear summary of each student&apos;s monthly fee, transport status, paid months, and pending balance.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="min-w-0">
            <CustomSelect
              value={selectedClass}
              onChange={(v) => {
                setSelectedClass(v);
                setVisibleCount(24);
              }}
              options={[
                { value: "ALL", label: "All Classes" },
                ...classes.map((c) => ({ value: c, label: `Class ${c}` })),
              ]}
            />
          </div>
          <div className="min-w-0">
            <CustomSelect
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setVisibleCount(24);
              }}
              options={[
                { value: "ALL", label: "All Students" },
                { value: "PENDING", label: "Has Pending Fees" },
                { value: "CLEARED", label: "All Cleared" },
                { value: "NO_TRANSPORT", label: "No Transport (Tuition Only)" },
              ]}
            />
          </div>
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name or ID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
            />
          </div>
        </div>

        {/* Quick Class Totals */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[10.5px] font-bold text-slate-500 uppercase">Students</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold text-[#0F2942]">
              {filtered.length}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
            <p className="text-[10.5px] font-bold text-emerald-700 uppercase">Paid So Far</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold text-emerald-800">
              {fmt(summary.paid)}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3">
            <p className="text-[10.5px] font-bold text-rose-700 uppercase">Pending Due</p>
            <p className="font-heading mt-0.5 text-lg font-extrabold text-rose-800">
              {fmt(summary.pending)}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading student fee cards...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No students match the selected class or filter.
        </div>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.slice(0, visibleCount).map((row) => {
            const {
              student,
              sBills,
              paidMonths,
              partialMonths,
              unpaidMonths,
              totalBilled,
              totalPaid,
              totalPending,
              usesTransport,
            } = row;
            const rate = student.currentRate;

            return (
              <div
                key={student.id}
                className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="space-y-3.5">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942]/10 text-[#0F2942]">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                          {student.studentName}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Class {student.currentClass} • Roll #{student.rollNumber} • S/o {student.fatherName}
                        </p>
                        <p className="text-[10.5px] text-slate-400">
                          ID: {student.referenceId}
                        </p>
                      </div>
                    </div>

                    {!rate ? (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-extrabold text-slate-600">
                        Fee Not Set
                      </span>
                    ) : sBills.length === 0 ? (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-900">
                        No Bills Yet
                      </span>
                    ) : totalPending === 0 ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10.5px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> All Cleared
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-[10.5px] font-extrabold text-rose-800">
                        <Clock className="h-3 w-3" /> Due {fmt(totalPending)}
                      </span>
                    )}
                  </div>

                  {/* Plain-English Monthly Fee Structure */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                    {!rate ? (
                      <p className="font-semibold text-slate-600">
                        Monthly fee has not been set for this student yet.
                      </p>
                    ) : usesTransport ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-[#0F2942]">
                          <Bus className="h-3.5 w-3.5 text-amber-600" />
                          <span>Uses School Transport</span>
                        </div>
                        <p className="text-slate-700">
                          Tuition Fee: <strong className="text-[#0F2942]">{fmt(rate.tuitionAmount)}</strong> + Transport:{" "}
                          <strong className="text-[#0F2942]">{fmt(rate.transportAmount || 0)}</strong> ={" "}
                          <strong className="text-[#0F2942]">{fmt(rate.totalAmount)} / month</strong>
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 rounded-md bg-sky-100/80 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                          <span>No Transport — Tuition Fee Only</span>
                        </div>
                        <p className="text-slate-700">
                          Does not use school van. Monthly Tuition:{" "}
                          <strong className="text-[#0F2942]">{fmt(rate.tuitionAmount)} / month</strong>
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Month-by-Month Payment Status */}
                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="text-[11px] font-bold text-emerald-800">
                        Paid Months:
                      </p>
                      {paidMonths.length === 0 ? (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          No full month paid yet.
                        </p>
                      ) : (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {paidMonths.map((b) => (
                            <span
                              key={b.id}
                              className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900"
                            >
                              {formatMonthLabel(b.billingMonth)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {partialMonths.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold text-amber-800">
                          Partially Paid Months:
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {partialMonths.map((b) => (
                            <span
                              key={b.id}
                              className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900"
                            >
                              {formatMonthLabel(b.billingMonth)} (Paid {fmt(b.paidAmount)}, Left {fmt(b.dueAmount)})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <p className="text-[11px] font-bold text-rose-800">
                        Pending / Unpaid Months:
                      </p>
                      {unpaidMonths.length === 0 && partialMonths.length === 0 ? (
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                          {sBills.length === 0
                            ? "No monthly bills generated yet."
                            : "No pending months — all billed months are cleared."}
                        </p>
                      ) : unpaidMonths.length === 0 ? (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Only the partial month above has a remaining balance.
                        </p>
                      ) : (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {unpaidMonths.map((b) => (
                            <span
                              key={b.id}
                              className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-900"
                            >
                              {formatMonthLabel(b.billingMonth)} ({fmt(b.dueAmount)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Session Totals */}
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                  <div className="rounded-xl bg-slate-50 p-2">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Billed</p>
                    <p className="font-heading text-xs font-extrabold text-[#0F2942]">
                      {fmt(totalBilled)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 p-2">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase">Paid</p>
                    <p className="font-heading text-xs font-extrabold text-emerald-800">
                      {fmt(totalPaid)}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl p-2 ${
                      totalPending > 0 ? "bg-rose-50/80" : "bg-emerald-50/70"
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold uppercase ${
                        totalPending > 0 ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      Pending
                    </p>
                    <p
                      className={`font-heading text-xs font-extrabold ${
                        totalPending > 0 ? "text-rose-800" : "text-emerald-800"
                      }`}
                    >
                      {fmt(totalPending)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {filtered.length > visibleCount && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 24)}
              className="rounded-2xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs hover:bg-slate-50 active:scale-[0.98]"
            >
              Show More Students ({filtered.length - visibleCount} remaining)
            </button>
          </div>
        )}
        </div>
      )}
    </div>
  );
}
