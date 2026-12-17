"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Printer,
  Users,
  X,
} from "lucide-react";

const INITIAL_TEACHERS = [
  {
    id: "t1",
    teacherCode: "EMP-T01",
    fullName: "Ms. Shabnam Ara",
    roleSummary: "Science Teacher",
    baseSalary: 13000,
    perDayRate: 419,
    fullDayCut: 419,
    halfDayCut: 197,
    totalCut: 616,
    netPayable: 12384,
    status: "PENDING" as "PENDING" | "PAID",
    logs: [
      { date: "04 Dec", label: "1st Leave (Free Maaf)", cut: 0 },
      { date: "10 Dec", label: "2nd Leave (1 Day Cut)", cut: 419 },
      { date: "14 Dec", label: "Half-Day (Left 11:20 AM)", cut: 197 },
    ],
  },
  {
    id: "t2",
    teacherCode: "EMP-T02",
    fullName: "Mr. Tariq Mehmood",
    roleSummary: "Maths Teacher",
    baseSalary: 10000,
    perDayRate: 323,
    fullDayCut: 0,
    halfDayCut: 0,
    totalCut: 0,
    netPayable: 10000,
    status: "PENDING" as "PENDING" | "PAID",
    logs: [{ date: "06 Dec", label: "1st Leave (Free Maaf)", cut: 0 }],
  },
  {
    id: "t3",
    teacherCode: "EMP-T03",
    fullName: "Ms. Nazia Kouser",
    roleSummary: "Primary Teacher",
    baseSalary: 5000,
    perDayRate: 161,
    fullDayCut: 0,
    halfDayCut: 81,
    totalCut: 81,
    netPayable: 4919,
    status: "PENDING" as "PENDING" | "PAID",
    logs: [{ date: "12 Dec", label: "Half-Day (Left 11:10 AM)", cut: 81 }],
  },
];

function fmt(n: number) {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export default function SalaryDemoClient() {
  const [view, setView] = useState<"aaqib" | "teacher">("aaqib");
  const [aaqibTab, setAaqibTab] = useState<"sheet" | "setup">("sheet");
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [payMode, setPayMode] = useState("Offline (Cash)");
  const [showSlipForId, setShowSlipForId] = useState<string | null>(null);
  const [downloadingSheet, setDownloadingSheet] = useState(false);

  const totalPayroll = teachers.reduce((acc, t) => acc + t.netPayable, 0);
  const allPaid = teachers.every((t) => t.status === "PAID");
  const demoTeacher = teachers[0];
  const activeSlip = teachers.find((t) => t.id === showSlipForId) || null;

  function handlePayAll() {
    setTeachers((prev) => prev.map((t) => ({ ...t, status: "PAID" })));
  }

  async function handleDownloadSheet() {
    setDownloadingSheet(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1240;
      canvas.height = 1754;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 1240, 1754);
      ctx.strokeStyle = "#0F2942";
      ctx.lineWidth = 8;
      ctx.strokeRect(40, 40, 1160, 1674);

      ctx.fillStyle = "#0F2942";
      ctx.fillRect(40, 40, 1160, 175);
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 32px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL", 620, 108);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.fillText("CONSOLIDATED STAFF SALARY SHEET — DECEMBER 2026", 620, 152);
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 17px Arial, sans-serif";
      ctx.fillText("Fee & Accounts Section (Mr. Aaqib Abbas Bhatti)", 620, 186);

      let y = 250;
      ctx.fillStyle = "#0F2942";
      ctx.fillRect(72, y, 1096, 52);
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 18px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Teacher Name", 92, y + 33);
      ctx.textAlign = "right";
      ctx.fillText("Base", 640, y + 33);
      ctx.fillText("Cut", 820, y + 33);
      ctx.fillText("Net Payable", 1010, y + 33);
      ctx.fillText("Status", 1146, y + 33);
      y += 52;

      for (const t of teachers) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(72, y, 1096, 54);
        ctx.strokeStyle = "#E2E8F0";
        ctx.strokeRect(72, y, 1096, 54);
        ctx.textAlign = "left";
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 18px Arial, sans-serif";
        ctx.fillText(t.fullName, 92, y + 34);
        ctx.textAlign = "right";
        ctx.fillStyle = "#334155";
        ctx.fillText(fmt(t.baseSalary), 640, y + 34);
        ctx.fillStyle = t.totalCut > 0 ? "#BE123C" : "#64748B";
        ctx.fillText(`- ${fmt(t.totalCut)}`, 820, y + 34);
        ctx.fillStyle = "#047857";
        ctx.font = "bold 19px Arial, sans-serif";
        ctx.fillText(fmt(t.netPayable), 1010, y + 34);
        ctx.fillStyle = t.status === "PAID" ? "#047857" : "#B45309";
        ctx.fillText(t.status, 1146, y + 34);
        y += 54;
      }

      y += 14;
      ctx.fillStyle = "#FEF3C7";
      ctx.fillRect(72, y, 1096, 64);
      ctx.strokeStyle = "#D97706";
      ctx.strokeRect(72, y, 1096, 64);
      ctx.textAlign = "left";
      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.fillText(`GRAND TOTAL (${teachers.length} TEACHERS)`, 92, y + 40);
      ctx.textAlign = "right";
      ctx.font = "bold 26px Arial, sans-serif";
      ctx.fillText(fmt(totalPayroll), 1146, y + 41);

      const url = canvas.toDataURL("image/jpeg", 0.92);
      const a = document.createElement("a");
      a.href = url;
      a.download = "EMPHSS-Salary-Sheet-Dec-2026.jpg";
      a.click();
    } finally {
      setDownloadingSheet(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-4 sm:p-6">
      <div className="mx-auto max-w-2xl space-y-3.5">
        {/* Compact Clean Demo Switcher */}
        <div className="rounded-2xl bg-[#0F2942] p-3.5 text-white shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-heading text-sm sm:text-base font-extrabold">
              Salary &amp; Payroll Demo
            </h1>
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
              December 2026
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setView("aaqib")}
              className={`rounded-lg py-2 text-xs font-extrabold transition ${
                view === "aaqib"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white hover:bg-white/10"
              }`}
            >
              Aaqib Sir (All Sheet)
            </button>
            <button
              type="button"
              onClick={() => setView("teacher")}
              className={`rounded-lg py-2 text-xs font-extrabold transition ${
                view === "teacher"
                  ? "bg-amber-400 text-[#0F2942]"
                  : "text-white hover:bg-white/10"
              }`}
            >
              Teacher (My Salary)
            </button>
          </div>
        </div>

        {view === "aaqib" ? (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setAaqibTab("sheet")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold ${
                  aaqibTab === "sheet"
                    ? "bg-[#0F2942] text-amber-300"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Monthly Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => setAaqibTab("setup")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold ${
                  aaqibTab === "setup"
                    ? "bg-[#0F2942] text-amber-300"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <IndianRupee className="h-3.5 w-3.5" />
                <span>Set Salaries</span>
              </button>
            </div>

            {aaqibTab === "sheet" ? (
              <div className="space-y-3">
                {/* Consolidated Payroll Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
                    <span className="text-xs font-extrabold text-[#0F2942]">
                      All Teachers Salary List ({teachers.length})
                    </span>
                    <button
                      type="button"
                      disabled={downloadingSheet}
                      onClick={handleDownloadSheet}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50"
                    >
                      <Download className="h-3 w-3" />
                      <span>{downloadingSheet ? "Saving..." : "Download Sheet"}</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {teachers.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-[#0F2942] truncate">
                              {t.fullName}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                                t.status === "PAID"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Base {fmt(t.baseSalary)} • Cut{" "}
                            <span className="font-bold text-rose-600">
                              -{fmt(t.totalCut)}
                            </span>
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-black text-emerald-700">
                            {fmt(t.netPayable)}
                          </p>
                          <p className="text-[10px] text-slate-400">Net Payable</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t-2 border-amber-400 bg-amber-50/80 px-3.5 py-2.5 text-xs font-extrabold text-[#0F2942]">
                    <span>GRAND TOTAL</span>
                    <span className="text-sm">{fmt(totalPayroll)}</span>
                  </div>
                </div>

                {/* ONE Single Pay All Button */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  {allPaid ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>All Paid ✓ — Salary Slips Sent to All Teachers!</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        value={payMode}
                        onChange={(e) => setPayMode(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#0F2942]"
                      >
                        <option value="Offline (Cash)">Mode: Cash</option>
                        <option value="Online (UPI / Bank)">Mode: Online / UPI</option>
                      </select>
                      <button
                        type="button"
                        onClick={handlePayAll}
                        className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Pay All Staff Salaries ({fmt(totalPayroll)})</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Set Salaries */
              <div className="space-y-2.5">
                {teachers.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0F2942] truncate">
                        {t.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Net: {fmt(t.netPayable)}
                      </p>
                    </div>
                    <input
                      type="number"
                      value={t.baseSalary}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setTeachers((prev) =>
                          prev.map((row) =>
                            row.id === t.id
                              ? {
                                  ...row,
                                  baseSalary: val,
                                  netPayable: Math.max(0, val - row.totalCut),
                                }
                              : row
                          )
                        );
                      }}
                      className="w-28 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold text-[#0F2942] text-right"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* TEACHER PERSONAL VIEW */
          <div className="space-y-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] to-[#173B5E] p-4 text-white shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-amber-300">
                    {demoTeacher.fullName} • Dec 2026
                  </p>
                  <p className="mt-0.5 text-2xl font-black">
                    {fmt(demoTeacher.netPayable)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      demoTeacher.status === "PAID"
                        ? "bg-emerald-500 text-white"
                        : "bg-amber-400 text-[#0F2942]"
                    }`}
                  >
                    {demoTeacher.status === "PAID" ? "PAID ✓" : "PENDING"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSlipForId(demoTeacher.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-white/25"
                  >
                    <FileText className="h-3.5 w-3.5 text-amber-300" />
                    <span>Salary Slip</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-white/10 p-2">
                  <p className="text-blue-100/80">Base</p>
                  <p className="font-extrabold">{fmt(demoTeacher.baseSalary)}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-2">
                  <p className="text-blue-100/80">Per Day</p>
                  <p className="font-extrabold">₹{demoTeacher.perDayRate}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-2">
                  <p className="text-blue-100/80">Total Cut</p>
                  <p className="font-extrabold text-rose-300">
                    -{fmt(demoTeacher.totalCut)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs">
              <p className="text-xs font-extrabold text-[#0F2942]">
                Leave &amp; Half-Day Log
              </p>
              {demoTeacher.logs.map((l, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#0F2942]">{l.date}</span>{" "}
                    <span className="text-slate-600">{l.label}</span>
                  </div>
                  <span
                    className={`font-extrabold shrink-0 ${
                      l.cut > 0 ? "text-rose-600" : "text-emerald-700"
                    }`}
                  >
                    {l.cut > 0 ? `-${fmt(l.cut)}` : "Free"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Personal Teacher Salary Slip Modal */}
        {activeSlip && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs"
            onClick={() => setShowSlipForId(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#0F2942] px-4 py-3 text-white">
                <span className="text-xs font-extrabold">
                  Salary Slip • December 2026
                </span>
                <button
                  type="button"
                  onClick={() => setShowSlipForId(null)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div className="rounded-2xl border-2 border-[#0F2942] overflow-hidden bg-white">
                  {/* Official School Letterhead + Royal Crest Logo */}
                  <div className="flex items-center gap-3 bg-[#0F2942] px-3.5 py-3 text-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-v3.png?v=5"
                      alt="EMPHSS Crest"
                      className="h-10 w-10 shrink-0 rounded-full bg-white/10 p-0.5 object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-[11px] sm:text-xs font-extrabold text-amber-300 tracking-wide leading-tight">
                        ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL
                      </p>
                      <p className="mt-0.5 text-[10px] text-blue-100/90">
                        Bawli, Saaj, Thana Mandi, Rajouri (J&amp;K) • Official Salary Slip
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#0F2942]">{activeSlip.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {activeSlip.teacherCode} • {activeSlip.roleSummary} • Dec 2026
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          activeSlip.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {activeSlip.status}
                      </span>
                    </div>

                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Base Monthly Salary</span>
                      <strong>{fmt(activeSlip.baseSalary)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Leaves + Half-Day Cut</span>
                      <strong className="text-rose-600">-{fmt(activeSlip.totalCut)}</strong>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                      <strong className="text-[#0F2942]">Net Payable</strong>
                      <strong className="text-emerald-700">{fmt(activeSlip.netPayable)}</strong>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[10px] font-bold text-[#0F2942]">
                      <span>Accountant (Mr. Aaqib)</span>
                      <span>Principal (Mr. Kafayat)</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] py-2.5 font-extrabold text-amber-300"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print / Save Slip</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
