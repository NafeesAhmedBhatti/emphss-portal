"use client";

import { useMemo, useState } from "react";
import {
  BadgePercent,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  Search,
  Send,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { CLASS_ORDER, getCurrentIstMonth } from "@/lib/constants";
import {
  buildConcessionsSummary,
  buildMonthlyClassFeeStatus,
  type FeeBillLite,
  type FeeStudentLite,
} from "@/lib/fee-helpers";
import {
  downloadClassFeeListPng,
  formatFeeReceiptMonth,
} from "@/lib/fee-receipt-image";

function sortClassNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = (CLASS_ORDER as readonly string[]).indexOf(a);
    const ib = (CLASS_ORDER as readonly string[]).indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

function fmt(n: number): string {
  return `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
}

function currentYm(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function FeeReportsPanel({
  students,
  bills,
  feeSession,
  sessionMonths,
  canWrite,
  canUpdateParents,
  messagingOpen,
  feedback,
  onSendReminder,
  reminderBusy,
}: {
  students: FeeStudentLite[];
  bills: FeeBillLite[];
  feeSession: string;
  sessionMonths: Array<{ value: string; label: string }>;
  canWrite: boolean;
  canUpdateParents: boolean;
  messagingOpen: boolean;
  feedback: string;
  onSendReminder: (
    studentIds: string[],
    single?: boolean,
    mode?: "status" | "pending" | "cleared"
  ) => Promise<void>;
  reminderBusy: string | null;
}) {
  const [subTab, setSubTab] = useState<"class_list" | "concessions">(
    "class_list"
  );
  const [summaryClassFilter, setSummaryClassFilter] = useState("ALL");

  // Bottom "Download Class Fee List" state (Class + Month picker)
  const defaultMonth = useMemo(() => {
    const cur = currentYm();
    if (sessionMonths.some((m) => m.value === cur)) return cur;
    return sessionMonths[0]?.value || cur;
  }, [sessionMonths]);

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) if (s.currentClass) set.add(s.currentClass);
    for (const b of bills) {
      if (b.studentId.startsWith("manual_")) continue;
      if (b.classSnapshot && b.classSnapshot !== "Unregistered") {
        set.add(b.classSnapshot);
      }
    }
    return sortClassNames(Array.from(set));
  }, [students, bills]);

  const [photoClass, setPhotoClass] = useState<string>("");
  const [photoMonth, setPhotoMonth] = useState<string>("");
  const [downloadingPhoto, setDownloadingPhoto] = useState(false);

  const effectivePhotoClass =
    photoClass && allClasses.includes(photoClass)
      ? photoClass
      : allClasses[0] || "ALL";
  const effectivePhotoMonth =
    photoMonth && sessionMonths.some((m) => m.value === photoMonth)
      ? photoMonth
      : defaultMonth;

  // Concessions Register filters
  const [concMonthFilter, setConcMonthFilter] = useState("ALL");
  const [concClassFilter, setConcClassFilter] = useState("ALL");
  const [concSearch, setConcSearch] = useState("");

  // School-wide & Class-wise statistics + separate Unregistered/Manual dues + exact pending & cleared recipients
  const { grandTotals, classRows, pendingList, clearedIds, manualDues } = useMemo(() => {
    const classStats = new Map<
      string,
      {
        className: string;
        students: Set<string>;
        expected: number;
        collected: number;
        concession: number;
        pending: number;
      }
    >();
    const manualByStudent = new Map<
      string,
      {
        studentId: string;
        name: string;
        fatherName: string;
        expected: number;
        collected: number;
        concession: number;
        pending: number;
      }
    >();
    for (const s of students) {
      if (!classStats.has(s.currentClass)) {
        classStats.set(s.currentClass, {
          className: s.currentClass,
          students: new Set(),
          expected: 0,
          collected: 0,
          concession: 0,
          pending: 0,
        });
      }
      classStats.get(s.currentClass)!.students.add(s.id);
    }

    const studentPending = new Map<
      string,
      {
        studentId: string;
        name: string;
        refId: string;
        className: string;
        dueAmount: number;
        dueCount: number;
      }
    >();
    const studentsWithCurrentCharges = new Set<string>();

    let expected = 0;
    let collected = 0;
    let concession = 0;
    let pending = 0;

    const current = getCurrentIstMonth();
    const roster = new Map(students.map(s => [s.id, s]));
    for (const b of bills) {
      expected += b.totalAmount || 0;
      collected += b.paidAmount || 0;
      concession += b.concessionAmount || 0;
      pending += b.dueAmount || 0;

      if (b.studentId.startsWith("manual_")) {
        const curM = manualByStudent.get(b.studentId) || {
          studentId: b.studentId,
          name: b.studentNameSnapshot || "Unregistered Student",
          fatherName:
            (b as { fatherNameSnapshot?: string }).fatherNameSnapshot || "",
          expected: 0,
          collected: 0,
          concession: 0,
          pending: 0,
        };
        curM.expected += b.totalAmount || 0;
        curM.collected += b.paidAmount || 0;
        curM.concession += b.concessionAmount || 0;
        curM.pending += b.dueAmount || 0;
        manualByStudent.set(b.studentId, curM);
        continue;
      }

      const cls = b.classSnapshot || "Other";
      if (!classStats.has(cls)) {
        classStats.set(cls, {
          className: cls,
          students: new Set(),
          expected: 0,
          collected: 0,
          concession: 0,
          pending: 0,
        });
      }
      const cs = classStats.get(cls)!;
      cs.students.add(b.studentId);
      cs.expected += b.totalAmount || 0;
      cs.collected += b.paidAmount || 0;
      cs.concession += b.concessionAmount || 0;
      cs.pending += b.dueAmount || 0;

      const pupil = roster.get(b.studentId);
      const isCurrentBill =
        b.billingMonth === "ADMISSION-FEE" ||
        b.billingMonth === "PREVIOUS-BALANCE" ||
        b.billingMonth <= current;
      if (pupil && isCurrentBill && (b.totalAmount || 0) > 0) {
        studentsWithCurrentCharges.add(b.studentId);
      }
      if (pupil && b.dueAmount > 0 && isCurrentBill) {
        const cur = studentPending.get(b.studentId) || {
          studentId: b.studentId,
          name: b.studentNameSnapshot,
          refId: b.referenceIdSnapshot,
          className: pupil.currentClass,
          dueAmount: 0,
          dueCount: 0,
        };
        cur.dueAmount += b.dueAmount;
        cur.dueCount += 1;
        studentPending.set(b.studentId, cur);
      }
    }

    const sortedClasses = sortClassNames(Array.from(classStats.keys())).map(
      (k) => classStats.get(k)!
    );
    const filteredPending = Array.from(studentPending.values())
      .filter(
        (p) =>
          summaryClassFilter === "ALL" || p.className === summaryClassFilter
      )
      .sort((a, b) => b.dueAmount - a.dueAmount);

    const filteredCleared = students
      .filter(
        (s) =>
          (summaryClassFilter === "ALL" ||
            s.currentClass === summaryClassFilter) &&
          studentsWithCurrentCharges.has(s.id) &&
          !studentPending.has(s.id)
      )
      .map((s) => s.id);

    const manualRows = Array.from(manualByStudent.values()).sort(
      (a, b) => b.pending - a.pending || a.name.localeCompare(b.name)
    );
    const manualTotals = manualRows.reduce(
      (acc, r) => ({
        expected: acc.expected + r.expected,
        collected: acc.collected + r.collected,
        concession: acc.concession + r.concession,
        pending: acc.pending + r.pending,
      }),
      { expected: 0, collected: 0, concession: 0, pending: 0 }
    );

    return {
      grandTotals: { expected, collected, concession, pending },
      classRows: sortedClasses,
      pendingList: filteredPending,
      clearedIds: filteredCleared,
      manualDues: { rows: manualRows, totals: manualTotals },
    };
  }, [students, bills, summaryClassFilter]);

  const photoPreview = useMemo(
    () =>
      buildMonthlyClassFeeStatus(
        students,
        bills,
        effectivePhotoClass,
        effectivePhotoMonth
      ),
    [students, bills, effectivePhotoClass, effectivePhotoMonth]
  );

  const concessionsData = useMemo(
    () =>
      buildConcessionsSummary(bills, {
        currentYm: defaultMonth,
        monthFilter: concMonthFilter,
        classFilter: concClassFilter,
        searchQuery: concSearch,
      }),
    [bills, defaultMonth, concMonthFilter, concClassFilter, concSearch]
  );

  const netExpected = Math.max(
    0,
    grandTotals.expected - grandTotals.concession
  );
  const overallPct =
    netExpected > 0
      ? Math.min(100, Math.round((grandTotals.collected / netExpected) * 100))
      : 0;

  async function handleDownloadClassFeePhoto() {
    setDownloadingPhoto(true);
    try {
      await downloadClassFeeListPng({
        className: effectivePhotoClass,
        targetMonth: effectivePhotoMonth,
        cleared: photoPreview.cleared,
        pending: photoPreview.pending,
      });
    } finally {
      setDownloadingPhoto(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. School-Wide Grand Total Strip */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase">
              School Fee Summary • Session {feeSession}
            </p>
            <p className="text-xs text-slate-500">
              Complete billed total, collection, school concession &amp; pending balance
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
            {overallPct}% Collected
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
            <p className="text-[10.5px] font-bold text-slate-500">Billed Total</p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
              {fmt(grandTotals.expected)}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
            <p className="text-[10.5px] font-bold text-emerald-700">Collected</p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-emerald-800 sm:text-lg">
              {fmt(grandTotals.collected)}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/90 bg-amber-50/70 p-3">
            <p className="text-[10.5px] font-bold text-amber-800">Concession</p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-amber-900 sm:text-lg">
              {fmt(grandTotals.concession)}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-3">
            <p className="text-[10.5px] font-bold text-rose-700">Pending</p>
            <p className="font-heading mt-0.5 text-base font-extrabold text-rose-800 sm:text-lg">
              {fmt(grandTotals.pending)}
            </p>
          </div>
        </div>

        {/* Clean 2-Sub-Tab Switcher: Class Fee List | Concessions */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab("class_list")}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition-colors ${
              subTab === "class_list"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>Class Fee List</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("concessions")}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition-colors ${
              subTab === "concessions"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-white"
            }`}
          >
            <BadgePercent className="h-3.5 w-3.5 shrink-0" />
            <span>
              Concessions ({concessionsData.uniqueStudentsSession})
            </span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: CLASS FEE LIST */}
      {subTab === "class_list" && (
        <div className="space-y-4">
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  {canUpdateParents ? "Parent fee updates" : canWrite ? "Pending fee reminders" : "Filter pending fees"}
                </h3>
                <p className="mt-1 text-xs text-slate-600">{canUpdateParents || canWrite ? "Class filter for messages and the pending list" : "Select a class to view pending fees."}</p>
              </div>
              <div className="w-full sm:w-48">
                <CustomSelect
                  size="md"
                  ariaLabel="Filter fee class"
                  value={summaryClassFilter}
                  onChange={setSummaryClassFilter}
                  options={[
                    { value: "ALL", label: "All Classes" },
                    ...classRows.map((c) => ({
                      value: c.className,
                      label: `Class ${c.className}`,
                    })),
                  ]}
                />
              </div>
            </div>
            {(canUpdateParents || canWrite) && (messagingOpen ? (
              <div className="space-y-3 border-t border-slate-100 pt-3">
                <p className="text-xs leading-5 text-slate-600">
                  Server verifies every balance live — paid parents never receive pending reminders, and unchanged balances are notified at most once a day.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={reminderBusy !== null || !pendingList.length}
                    onClick={() => {
                      const scope =
                        summaryClassFilter === "ALL"
                          ? "All Classes"
                          : `Class ${summaryClassFilter}`;
                      if (
                        window.confirm(
                          `Send pending fee reminder ONLY to ${pendingList.length} student(s) with dues in ${scope}? Cleared/paid parents will NOT receive any alert.`
                        )
                      ) {
                        void onSendReminder(
                          pendingList.map((p) => p.studentId),
                          false,
                          "pending"
                        );
                      }
                    }}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50 sm:flex-initial"
                  >
                    <Bell aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>
                      {reminderBusy === "ALL"
                        ? "Sending..."
                        : `Notify Pending Only (${pendingList.length})`}
                    </span>
                  </button>

                  {canUpdateParents && (
                    <button
                      type="button"
                      disabled={reminderBusy !== null || !clearedIds.length}
                      onClick={() => {
                        const scope =
                          summaryClassFilter === "ALL"
                            ? "All Classes"
                            : `Class ${summaryClassFilter}`;
                        if (
                          window.confirm(
                            `Send "Fees Cleared — Thank You" confirmation ONLY to ${clearedIds.length} paid/cleared student(s) in ${scope}? Pending students will NOT be included.`
                          )
                        ) {
                          void onSendReminder(clearedIds, false, "cleared");
                        }
                      }}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 sm:flex-initial"
                    >
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        {reminderBusy === "CLEARED"
                          ? "Sending..."
                          : `Thank Cleared Parents (${clearedIds.length})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Parent fee notifications are currently OFF. Turn ON &ldquo;Parent Fee Notifications &amp; Reminders&rdquo; in Admin Portal Controls when ready to notify parents.
              </p>
            ))}
            <p role="status" className="text-xs font-semibold leading-5 text-[#0F2942]">{feedback}</p>
          </section>
          {/* Class-Wise Cards */}
          <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Class-Wise Fee Collection Summary
                </h3>
                <p className="text-[11px] text-slate-500">
                  Expected, collected, concession &amp; pending balance per class
                </p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {classRows.map((c) => {
                const netExp = Math.max(0, c.expected - c.concession);
                const pct =
                  netExp > 0
                    ? Math.min(100, Math.round((c.collected / netExp) * 100))
                    : 0;
                return (
                  <div
                    key={c.className}
                    className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-xs font-extrabold text-[#0F2942]">
                        Class {c.className}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {c.students.size} Students
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div>
                        <span className="text-slate-500">Expected: </span>
                        <strong className="text-[#0F2942]">
                          {fmt(c.expected)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Collected: </span>
                        <strong className="text-emerald-700">
                          {fmt(c.collected)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Concession: </span>
                        <strong className="text-amber-700">
                          {fmt(c.concession)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Pending: </span>
                        <strong className="text-rose-700">
                          {fmt(c.pending)}
                        </strong>
                      </div>
                    </div>
                    <div>
                      <div className="mb-0.5 flex justify-between text-[10px] font-bold text-slate-500">
                        <span>Collection</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Separate Unregistered / Manual Old Dues Card (Never mixed into Active Classes!) */}
          {manualDues.rows.length > 0 && (
            <div className="space-y-3 rounded-3xl border border-amber-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Unregistered / Manual Old Dues ({manualDues.rows.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Maintained separately from registered class summaries
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-[#0F2942]">
                    Total: {fmt(manualDues.totals.expected)}
                  </span>
                  <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">
                    Paid: {fmt(manualDues.totals.collected)}
                  </span>
                  <span className="rounded-lg bg-rose-50 px-2 py-1 text-rose-700">
                    Due: {fmt(manualDues.totals.pending)}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {manualDues.rows.map((m) => (
                  <div
                    key={m.studentId}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-extrabold text-[#0F2942]">
                        {m.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        Parentage: {m.fatherName || "—"} • Unregistered
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        m.pending === 0
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {m.pending === 0 ? "Cleared ✓" : `Due ${fmt(m.pending)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pending Students List */}
          <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Pending Fee Students ({pendingList.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Active students with a balance due today in session {feeSession}
                </p>
              </div>
            </div>

            {pendingList.length === 0 ? (
              <p className="py-3 text-xs font-bold text-emerald-700">
                No outstanding bills due today for this selection.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingList.map((p) => {
                  const waText = encodeURIComponent(
                    `EMPHSS Bawli — Polite Fee Reminder: Monthly fee is pending for ${p.name} (Class ${p.className}, ID: ${p.refId}). Respected Parents, kindly visit the School Fee Office to clear pending dues on time.`
                  );
                  return (
                    <div
                      key={p.studentId}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-extrabold text-[#0F2942]">
                          {p.name}{" "}
                          <span className="font-semibold text-slate-500">
                            (Class {p.className} • {p.refId})
                          </span>
                        </p>
                        <p className="text-[11px] font-bold text-rose-700">
                          Pending: {fmt(p.dueAmount)} ({p.dueCount} bill
                          {p.dueCount > 1 ? "s" : ""})
                        </p>
                      </div>
                      {canWrite && messagingOpen && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={reminderBusy !== null}
                            onClick={() => void onSendReminder([p.studentId], true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E] disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" />
                            <span>
                              {reminderBusy === p.studentId ? "..." : "Remind"}
                            </span>
                          </button>
                          <a
                            href={`https://wa.me/?text=${waText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            WhatsApp
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dedicated Bottom Card: Download Class Fee List (WhatsApp Parent Group Ready — Zero Rupee Exposure) */}
          <div className="overflow-hidden rounded-3xl border-2 border-[#0F2942]/15 bg-gradient-to-br from-[#F8FAFC] via-white to-amber-50/40 p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 uppercase">
                  <CheckCircle2 className="h-3 w-3" />
                  WhatsApp Parent Group Ready
                </span>
                <h3 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942]">
                  Download Class Fee List
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Clean official school photo showing{" "}
                  <strong className="text-emerald-700">Fee Cleared</strong>{" "}
                  (Green) and{" "}
                  <strong className="text-rose-700">Fee Pending</strong> (Red)
                  students with S/o &amp; D/o — without showing any rupee
                  amounts.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Select Class
                </label>
                <CustomSelect
                  ariaLabel="Class for Fee List Photo"
                  value={effectivePhotoClass}
                  onChange={setPhotoClass}
                  options={allClasses.map((c) => ({
                    value: c,
                    label: `Class ${c}`,
                  }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Select Fee Month
                </label>
                <CustomSelect
                  ariaLabel="Month for Fee List Photo"
                  value={effectivePhotoMonth}
                  onChange={setPhotoMonth}
                  options={sessionMonths}
                />
              </div>
            </div>

            {/* Live Count Preview Before Download */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <span className="font-extrabold text-[#0F2942]">
                Class {effectivePhotoClass} •{" "}
                {formatFeeReceiptMonth(effectivePhotoMonth)} (
                {photoPreview.totalStudents} Students)
              </span>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                  ✓ {photoPreview.cleared.length} Cleared
                </span>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-800">
                  • {photoPreview.pending.length} Pending
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={downloadingPhoto || photoPreview.totalStudents === 0}
              onClick={() => void handleDownloadClassFeePhoto()}
              className="mt-3.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-center text-xs font-extrabold leading-snug text-amber-300 shadow-xs transition-all hover:bg-[#163B5E] active:scale-[0.99] disabled:opacity-50 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              <span>
                {downloadingPhoto
                  ? "Generating High-Res Class Fee List..."
                  : `Download Class Fee List (${effectivePhotoClass} • ${formatFeeReceiptMonth(effectivePhotoMonth)})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: DEDICATED CONCESSIONS REGISTER */}
      {subTab === "concessions" && (
        <div className="space-y-4">
          {/* 3 Concessions KPI Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-2xs">
              <p className="text-[11px] font-bold text-amber-800">
                This Month ({formatFeeReceiptMonth(defaultMonth)})
              </p>
              <p className="font-heading mt-1 text-xl font-black text-amber-950">
                {fmt(concessionsData.currentMonthTotal)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-amber-800/80">
                Concession waived this month
              </p>
            </div>
            <div className="rounded-2xl border border-[#0F2942]/15 bg-[#0F2942] p-4 text-white shadow-2xs">
              <p className="text-[11px] font-bold text-amber-300">
                Session Total ({feeSession})
              </p>
              <p className="font-heading mt-1 text-xl font-black text-white">
                {fmt(concessionsData.sessionTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300">
                All classes combined
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-bold text-slate-500">
                Students Benefited
              </p>
              <p className="font-heading mt-1 text-xl font-black text-[#0F2942]">
                {concessionsData.uniqueStudentsSession}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Unique students in {feeSession}
              </p>
            </div>
          </div>

          {/* Class-Wise Concession Breakdown Strip */}
          {concessionsData.byClass.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
              <h3 className="font-heading text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                Class-Wise Concession Totals
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {concessionsData.byClass.map((c) => (
                  <button
                    key={c.className}
                    type="button"
                    onClick={() =>
                      setConcClassFilter((prev) =>
                        prev === c.className ? "ALL" : c.className
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                      concClassFilter === c.className
                        ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                        : "border-amber-200 bg-amber-50/70 text-[#0F2942] hover:bg-amber-100/70"
                    }`}
                  >
                    <span>Class {c.className}:</span>
                    <span>{fmt(c.totalConcession)}</span>
                    <span className="opacity-70">({c.studentCount})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filterable Student-Wise Concession Ledger */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="space-y-3 border-b border-slate-100 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    School Concessions Register
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Showing {concessionsData.entries.length} record(s) •
                    Filtered Total:{" "}
                    <strong className="text-amber-800">
                      {fmt(concessionsData.filteredTotal)}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={concSearch}
                    onChange={(e) => setConcSearch(e.target.value)}
                    placeholder="Search student or reason..."
                    className="h-9.5 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-8.5 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                  />
                </div>
                <CustomSelect
                  size="sm"
                  ariaLabel="Filter Concession Month"
                  value={concMonthFilter}
                  onChange={setConcMonthFilter}
                  options={[
                    { value: "ALL", label: "All Months" },
                    ...sessionMonths,
                    { value: "ADMISSION-FEE", label: "Admission Fee" },
                    { value: "PREVIOUS-BALANCE", label: "Old Balance" },
                  ]}
                />
                <CustomSelect
                  size="sm"
                  ariaLabel="Filter Concession Class"
                  value={concClassFilter}
                  onChange={setConcClassFilter}
                  options={[
                    { value: "ALL", label: "All Classes" },
                    ...allClasses.map((c) => ({
                      value: c,
                      label: `Class ${c}`,
                    })),
                  ]}
                />
              </div>
            </div>

            {concessionsData.entries.length === 0 ? (
              <p className="p-6 text-center text-xs font-semibold text-slate-500">
                No concessions recorded for the selected filters.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {concessionsData.entries.map((e) => (
                  <li
                    key={e.billId}
                    className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {e.studentName}{" "}
                        <span className="font-semibold text-slate-500">
                          • Class {e.className}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                        {formatFeeReceiptMonth(e.billingMonth)} • Reason:{" "}
                        <span className="text-slate-700">{e.note}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-heading text-sm font-black text-amber-800 sm:text-base">
                        − {fmt(e.concessionAmount)}
                      </p>
                      <p className="text-[10.5px] font-semibold text-slate-400">
                        of {fmt(e.originalFee)} • {e.recordedBy}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
