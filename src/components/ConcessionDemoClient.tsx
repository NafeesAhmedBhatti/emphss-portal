"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, FileCheck2, ImageIcon, User, Wallet } from "lucide-react";
import {
  StudentDigitalFeeCard,
  type ParentCardData,
} from "@/components/StudentDigitalFeeCard";
import { CustomSelect } from "@/components/CustomSelect";

function fmt(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

const MONTHS = [
  { ym: "2026-03", label: "March 2026" },
  { ym: "2026-04", label: "April 2026" },
  { ym: "2026-05", label: "May 2026" },
  { ym: "2026-06", label: "June 2026" },
  { ym: "2026-07", label: "July 2026" },
  { ym: "2026-08", label: "August 2026" },
  { ym: "2026-09", label: "September 2026" },
  { ym: "2026-10", label: "October 2026" },
  { ym: "2026-11", label: "November 2026" },
  { ym: "2026-12", label: "December 2026" },
  { ym: "2027-01", label: "January 2027" },
  { ym: "2027-02", label: "February 2027" },
];

export default function ConcessionDemoClient() {
  const [view, setView] = useState<"aaqib" | "parent" | "jpg" | "khalid">("aaqib");
  const [khalidSearch, setKhalidSearch] = useState("");
  const [jpgClassFilter, setJpgClassFilter] = useState("ALL");
  const [jpgPreviewUrl, setJpgPreviewUrl] = useState("");

  // Real Fee State (mirrors FeeBill + FeePayment)
  const [febPaid, setFebPaid] = useState(0);
  const [febConcession, setFebConcession] = useState(0);
  const [febReason, setFebReason] = useState("");

  // Exact FeeManagementWorkspace Form State
  const [feeKind, setFeeKind] = useState<"current" | "admission" | "previous">("current");
  const [selectedMonth, setSelectedMonth] = useState("2027-02");
  const [payAmount, setPayAmount] = useState("");
  const [concessionAmount, setConcessionAmount] = useState("");
  const [concessionNote, setConcessionNote] = useState("");
  const [payDate, setPayDate] = useState("2026-12-16");
  const [payMode, setPayMode] = useState("Offline (Cash)");
  const [errorBanner, setErrorBanner] = useState("");
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (errorBanner && errorBannerRef.current) {
      errorBannerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [errorBanner]);

  const febNet = Math.max(0, 2000 - febConcession);
  const febDue = Math.max(0, febNet - febPaid);
  const febStatus: "PAID" | "PARTIAL" | "UNPAID" =
    febDue === 0 && (febNet > 0 || febConcession > 0)
      ? "PAID"
      : febPaid > 0
        ? "PARTIAL"
        : "UNPAID";

  const demoParentData: ParentCardData = useMemo(() => {
    const bills = MONTHS.map((m, idx) => {
      const isFeb = m.ym === "2027-02";
      if (!isFeb) {
        return {
          id: `demo-bill-${idx}`,
          billingMonth: m.ym,
          tuitionAmount: 1500,
          transportAmount: 500,
          totalAmount: 2000,
          concessionAmount: 0,
          concessionNote: null,
          paidAmount: 2000,
          dueAmount: 0,
          status: "PAID" as const,
          isFuture: false,
        };
      }
      return {
        id: "demo-bill-feb",
        billingMonth: m.ym,
        tuitionAmount: 1500,
        transportAmount: 500,
        totalAmount: 2000,
        concessionAmount: febConcession,
        concessionNote: febReason || null,
        paidAmount: febPaid,
        dueAmount: febDue,
        status: febStatus,
        isFuture: false,
      };
    });

    const receipts = [
      {
        id: "rcpt-adm",
        billingMonth: "ADMISSION-FEE",
        amount: 3000,
        paymentMode: "Offline (Cash)",
        paymentDate: "2026-03-02",
        receiptNo: "RCPT-2026-00001",
        status: "CONFIRMED" as const,
        reversalReason: null,
        recordedBy: "Mr. Aaqib Abbas Bhatti",
      },
      {
        id: "rcpt-prev",
        billingMonth: "PREVIOUS-BALANCE",
        amount: 1000,
        paymentMode: "Offline (Cash)",
        paymentDate: "2026-03-02",
        receiptNo: "RCPT-2026-00002",
        status: "CONFIRMED" as const,
        reversalReason: null,
        recordedBy: "Mr. Aaqib Abbas Bhatti",
      },
      {
        id: "rcpt-11mo",
        billingMonth: "2026-03",
        amount: 22000,
        paymentMode: "Offline (Cash)",
        paymentDate: "2026-12-10",
        receiptNo: "RCPT-2026-00118",
        status: "CONFIRMED" as const,
        reversalReason: null,
        recordedBy: "Mr. Aaqib Abbas Bhatti",
      },
      ...(febPaid > 0
        ? [
            {
              id: "rcpt-feb",
              billingMonth: "2027-02",
              amount: febPaid,
              paymentMode: payMode,
              paymentDate: payDate,
              receiptNo: "RCPT-2026-00199",
              status: "CONFIRMED" as const,
              reversalReason: null,
              recordedBy: "Mr. Aaqib Abbas Bhatti",
            },
          ]
        : []),
    ];

    const paidTotal = 3000 + 1000 + 22000 + febPaid;
    return {
      student: {
        referenceId: "EMPHSS-042",
        studentName: "Aayat Fatima",
        fatherName: "Mohd Tariq",
        currentClass: "Class 6th",
        rollNumber: 4,
        academicYear: "2026-27",
      },
      asOfMonth: "2027-02",
      currentRate: {
        tuitionAmount: 1500,
        transportAmount: 500,
        totalAmount: 2000,
        effectiveFromMonth: "2026-03",
      },
      admissionFee: {
        setAmount: 3000,
        paid: 3000,
        remaining: 0,
        status: "CONFIRMED",
      },
      previousBalance: {
        opening: 1000,
        paid: 1000,
        remaining: 0,
      },
      summary: {
        paidTotal,
        dueNow: febDue,
        futureCharges: 0,
        sessionBalance: febDue,
      },
      bills,
      receipts,
    };
  }, [febPaid, febConcession, febReason, febDue, febStatus, payMode, payDate]);

  const [statusBanner, setStatusBanner] = useState("");

  const demoKhalidStudents = useMemo(
    () => [
      {
        studentId: "stu-1",
        name: "Aayat Fatima",
        fatherName: "Mohd Tariq",
        refId: "EMPHSS-042",
        className: "Class 6th",
        paidUpto: febDue === 0 ? "2027-02" : "2027-01",
        dueMonths: febDue === 0 ? 0 : 1,
        dueAmount: febDue,
      },
      {
        studentId: "stu-2",
        name: "Zainab Tariq",
        fatherName: "Tariq Mehmood",
        refId: "EMPHSS-019",
        className: "Class 6th",
        paidUpto: "2026-12",
        dueMonths: 0,
        dueAmount: 0,
      },
      {
        studentId: "stu-3",
        name: "Hamza Bhatti",
        fatherName: "Shabir Ahmed",
        refId: "EMPHSS-055",
        className: "Class 6th",
        paidUpto: "2026-10",
        dueMonths: 2,
        dueAmount: 4000,
      },
      {
        studentId: "stu-4",
        name: "Sana Kouser",
        fatherName: "Mohd Aslam",
        refId: "EMPHSS-071",
        className: "Class 8th",
        paidUpto: "2026-12",
        dueMonths: 0,
        dueAmount: 0,
      },
      {
        studentId: "stu-5",
        name: "Bilal Ahmed",
        fatherName: "Nazir Hussain",
        refId: "EMPHSS-088",
        className: "Class 10th",
        paidUpto: "2026-09",
        dueMonths: 3,
        dueAmount: 6600,
      },
    ],
    [febDue]
  );

  useEffect(() => {
    if (view !== "jpg" || typeof document === "undefined") return;
    let active = true;
    (async () => {
      const filtered = demoKhalidStudents.filter(
        (s) => jpgClassFilter === "ALL" || s.className === jpgClassFilter
      );
      const cleared = filtered.filter((s) => s.dueAmount === 0);
      const pending = filtered.filter((s) => s.dueAmount > 0);
      const totalRows = Math.max(1, cleared.length) + Math.max(1, pending.length);
      const canvas = document.createElement("canvas");
      canvas.width = 1140;
      canvas.height = 380 + totalRows * 42;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#FAF8F4";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "#0F2942";
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

      ctx.fillStyle = "#0F2942";
      ctx.fillRect(30, 30, canvas.width - 60, 150);

      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((res, rej) => {
          logo.onload = () => res();
          logo.onerror = () => rej();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        ctx.drawImage(logo, 58, 44, 120, 120);
      } catch {
        // ignore
      }

      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 27px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL", 620, 82);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 17px Arial, sans-serif";
      ctx.fillText(
        "Bawli, Saaj, Thana Mandi, Rajouri (J&K)  •  OFFICIAL CLASS FEE STATUS LIST",
        620,
        116
      );
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "600 15px Arial, sans-serif";
      ctx.fillText(
        `Class: ${jpgClassFilter === "ALL" ? "All Classes" : jpgClassFilter}   •   Date: ${new Date().toISOString().slice(0, 10)}`,
        620,
        148
      );

      let y = 224;
      ctx.textAlign = "left";
      ctx.fillStyle = "#047857";
      ctx.font = "bold 19px Arial, sans-serif";
      ctx.fillText(`SECTION 1: FEE CLEARED / UP-TO-DATE (${cleared.length})`, 54, y);
      y += 30;
      ctx.font = "bold 15px Arial, sans-serif";
      if (cleared.length === 0) {
        ctx.fillStyle = "#64748B";
        ctx.fillText("No students in this list.", 64, y);
        y += 36;
      } else {
        for (const s of cleared) {
          ctx.fillStyle = "#ECFDF5";
          ctx.fillRect(54, y - 20, canvas.width - 108, 34);
          ctx.strokeStyle = "#A7F3D0";
          ctx.lineWidth = 1;
          ctx.strokeRect(54, y - 20, canvas.width - 108, 34);
          ctx.fillStyle = "#0F2942";
          ctx.fillText(
            `${s.name} (C/O ${s.fatherName})  •  ${s.className}  •  ${s.refId}`,
            68,
            y + 3
          );
          ctx.textAlign = "right";
          ctx.fillStyle = "#047857";
          ctx.fillText(`Paid upto ${s.paidUpto} ✓`, canvas.width - 68, y + 3);
          ctx.textAlign = "left";
          y += 40;
        }
      }

      y += 24;
      ctx.fillStyle = "#BE123C";
      ctx.font = "bold 19px Arial, sans-serif";
      ctx.fillText(`SECTION 2: PENDING FEE — PLEASE VISIT FEE OFFICE (${pending.length})`, 54, y);
      y += 30;
      ctx.font = "bold 15px Arial, sans-serif";
      if (pending.length === 0) {
        ctx.fillStyle = "#047857";
        ctx.fillText("All students cleared!", 64, y);
      } else {
        for (const s of pending) {
          ctx.fillStyle = "#FFF1F2";
          ctx.fillRect(54, y - 20, canvas.width - 108, 34);
          ctx.strokeStyle = "#FECDD3";
          ctx.lineWidth = 1;
          ctx.strokeRect(54, y - 20, canvas.width - 108, 34);
          ctx.fillStyle = "#0F2942";
          ctx.fillText(
            `${s.name} (C/O ${s.fatherName})  •  ${s.className}  •  ${s.refId}`,
            68,
            y + 3
          );
          ctx.textAlign = "right";
          ctx.fillStyle = "#BE123C";
          ctx.fillText(
            `Paid upto ${s.paidUpto}  •  ${s.dueMonths} mo(s) due`,
            canvas.width - 68,
            y + 3
          );
          ctx.textAlign = "left";
          y += 40;
        }
      }

      if (active) {
        setJpgPreviewUrl(canvas.toDataURL("image/jpeg", 0.94));
      }
    })();
    return () => {
      active = false;
    };
  }, [view, demoKhalidStudents, jpgClassFilter]);

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setErrorBanner("");
    setStatusBanner("");
    const amt = Math.max(0, Math.round(Number(payAmount) || 0));
    const conc = Math.max(0, Math.round(Number(concessionAmount) || 0));
    if (amt <= 0 && conc <= 0) {
      setErrorBanner("Please enter a positive payment or concession amount.");
      return;
    }

    if (feeKind === "previous") {
      setErrorBanner(
        "Previous Session Balance is already ₹0 (Cleared). You cannot collect any payment here."
      );
      return;
    }
    if (feeKind === "admission") {
      setErrorBanner(
        "Admission Fee is already ₹0 (Paid ✓). You cannot collect any payment here."
      );
      return;
    }
    if (febDue <= 0) {
      setErrorBanner(
        "February 2027 fee is already ₹0 (Paid ✓). Cannot collect extra payment."
      );
      return;
    }
    if (amt + conc > febDue) {
      setErrorBanner(
        `Error: Entered amount + concession (${fmt(amt + conc)}) exceeds remaining due (${fmt(febDue)}). Please enter ${fmt(febDue)} or less.`
      );
      return;
    }

    setFebPaid((prev) => prev + amt);
    setFebConcession((prev) => prev + conc);
    if (concessionNote.trim()) setFebReason(concessionNote.trim());

    setStatusBanner(
      conc > 0 && amt === 0
        ? `School Concession of ${fmt(conc)} applied — pending balance cleared!`
        : `Payment confirmed! Receipt RCPT-2026-00199 (${fmt(amt)}${
            conc > 0 ? ` + ${fmt(conc)} Concession` : ""
          }) synced to Budget.`
    );
    setPayAmount("");
    setConcessionAmount("");
    setConcessionNote("");
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] pb-20">
      <header className="sticky top-0 z-30 border-b border-amber-200/60 bg-[#0F2942] px-4 py-3 text-white shadow-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
          <span className="font-heading text-sm font-extrabold">
            EMPHSS • Fee Desk &amp; Parent Card
          </span>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setView("aaqib")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
                view === "aaqib"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white/80 hover:bg-white/10"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              Aaqib Desk
            </button>
            <button
              type="button"
              onClick={() => setView("parent")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
                view === "parent"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white/80 hover:bg-white/10"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Parent Card
            </button>
            <button
              type="button"
              onClick={() => setView("jpg")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
                view === "jpg"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white/80 hover:bg-white/10"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Class JPG
            </button>
            <button
              type="button"
              onClick={() => setView("khalid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition ${
                view === "khalid"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white/80 hover:bg-white/10"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Khalid Check
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 space-y-4">
        {errorBanner && (
          <div
            ref={errorBannerRef}
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-extrabold text-rose-900 shadow-xs"
          >
            {errorBanner}
          </div>
        )}
        {statusBanner && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-extrabold text-emerald-900">
            {statusBanner}
          </div>
        )}

        {view === "aaqib" ? (
          /* EXACT FeeManagementWorkspace Collect Fee Card */
          <form
            onSubmit={handleConfirm}
            className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4"
          >
            <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
              Record Fee Payment
            </h2>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Select Student *
                </label>
                <CustomSelect
                  ariaLabel="Select Student"
                  value="demo-stu"
                  onChange={() => {}}
                  options={[
                    {
                      value: "demo-stu",
                      label: "Aayat Fatima • Class 6th (EMPHSS-042)",
                    },
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Fee Type
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {[
                    { id: "current" as const, label: "Monthly Fee" },
                    { id: "admission" as const, label: "Admission Fee" },
                    { id: "previous" as const, label: "Previous Balance" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFeeKind(t.id)}
                      className={`rounded-lg py-2 text-[11px] sm:text-xs font-extrabold transition ${
                        feeKind === t.id
                          ? "bg-[#0F2942] text-amber-300 shadow-xs"
                          : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {feeKind === "current" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Billing Month *
                  </label>
                  <CustomSelect
                    ariaLabel="Billing Month"
                    value={selectedMonth}
                    onChange={setSelectedMonth}
                    options={MONTHS.map((m) => ({
                      value: m.ym,
                      label:
                        m.ym === "2027-02"
                          ? `${m.label} (${febDue > 0 ? `Due ${fmt(febDue)}` : "Paid ✓"})`
                          : `${m.label} (Paid ✓)`,
                    }))}
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Amount to collect (₹) *
                </label>
                <p className="mb-1 text-[11px] text-slate-500">
                  {feeKind === "admission"
                    ? "Admission fee due: ₹0 (Paid ✓)"
                    : feeKind === "previous"
                      ? "Old balance due: ₹0 (Cleared ✓)"
                      : `Total for selected month: ${fmt(febDue)}`}
                </p>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="e.g. 1800 (or 0 if full waiver)"
                  className="h-12 w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg font-extrabold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    School Concession / Discount (₹)
                  </label>
                  <p className="mb-1 text-[10.5px] text-slate-500">
                    Waived amount will NOT show as pending
                  </p>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={concessionAmount}
                    onChange={(e) => setConcessionAmount(e.target.value)}
                    placeholder="e.g. 2000 (optional)"
                    className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Concession Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={concessionNote}
                    onChange={(e) => setConcessionNote(e.target.value)}
                    placeholder="e.g. 1 Month Waived / Sibling"
                    className="mt-5 h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-[#0F2942]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Paid By
                  </label>
                  <CustomSelect
                    ariaLabel="Payment Mode"
                    value={payMode}
                    onChange={setPayMode}
                    options={[
                      { value: "Offline (Cash)", label: "Cash" },
                      { value: "Online (UPI / Bank)", label: "Online (UPI / Bank)" },
                    ]}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 text-sm font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm Payment{payAmount ? ` • ${fmt(Number(payAmount) || 0)}` : ""}
            </button>
          </form>
        ) : view === "parent" ? (
          /* EXACT Parent Digital Fee Card */
          <StudentDigitalFeeCard demoData={demoParentData} />
        ) : view === "jpg" ? (
          /* EXACT 2-Section WhatsApp Class Fee List JPG Preview */
          <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Exact Downloadable Class Fee Status JPG (WhatsApp Group)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Public-safe 2-section image: Section 1 Cleared ✓ &amp; Section 2 Pending
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-36">
                  <CustomSelect
                    size="sm"
                    ariaLabel="Select Class"
                    value={jpgClassFilter}
                    onChange={setJpgClassFilter}
                    options={[
                      { value: "ALL", label: "All Classes" },
                      { value: "Class 6th", label: "Class 6th" },
                      { value: "Class 8th", label: "Class 8th" },
                      { value: "Class 10th", label: "Class 10th" },
                    ]}
                  />
                </div>
                {jpgPreviewUrl && (
                  <a
                    href={jpgPreviewUrl}
                    download={`EMPHSS-Fee-Status-${jpgClassFilter}.jpg`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Class List (JPG)</span>
                  </a>
                )}
              </div>
            </div>
            {jpgPreviewUrl && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
                <img
                  src={jpgPreviewUrl}
                  alt="EMPHSS Class Fee Status List JPG"
                  className="w-full h-auto block"
                />
              </div>
            )}
          </div>
        ) : (
          /* EXACT Khalid Sir Student Fee Clearance Check (from RecordCertificateQueuePanel) */
          <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                  Student Fee Clearance Check (Marks Card / TC)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Search any student to verify if their fees are cleared before issuing Marks Card or TC
                </p>
              </div>
              <input
                type="text"
                value={khalidSearch}
                onChange={(e) => setKhalidSearch(e.target.value)}
                placeholder="Search student name, ID, or class..."
                className="w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/50 px-3">
              {demoKhalidStudents
                .filter((s) =>
                  `${s.name} ${s.refId} ${s.className}`
                    .toLowerCase()
                    .includes(khalidSearch.trim().toLowerCase())
                )
                .map((s) => (
                  <div
                    key={s.studentId}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#0F2942]">{s.name}</span>{" "}
                      <span className="text-slate-500">
                        ({s.className} • {s.refId})
                      </span>
                    </div>
                    {s.dueAmount === 0 ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                        Fee Cleared ✓
                      </span>
                    ) : (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-800">
                        Pending: ₹{s.dueAmount.toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
