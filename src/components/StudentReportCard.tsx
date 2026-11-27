"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import type { ExamReportCard } from "@/app/api/students/results/route";

interface ReportCardStudent {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  currentClass: string;
  academicYear: string;
  photoData: string | null;
  status: string;
}

// Strictly the 2 remaining examinations for Session 2026-27
const EXAM_TABS = [
  { code: "U3", short: "U3", label: "Unit Test 3 (U3)" },
  { code: "T2", short: "T2", label: "Final Term 2 (T2)" },
];

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderReportCardCanvasDataUrl(
  student: ReportCardStudent,
  exam: ExamReportCard
): Promise<string | null> {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  const rowsCount = Math.max(exam.subjects.length, 5);
  canvas.height = 560 + rowsCount * 46;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const [logoImg, photoImg] = await Promise.all([
    loadImg("/emphss-crest-v3.png?v=5"),
    student.photoData ? loadImg(student.photoData) : Promise.resolve(null),
  ]);

  // Background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer Royal Navy & Gold double border
  ctx.strokeStyle = "#0F2942";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Header Banner
  const hdrGrad = ctx.createLinearGradient(20, 20, canvas.width - 20, 148);
  hdrGrad.addColorStop(0, "#071829");
  hdrGrad.addColorStop(0.5, "#0F2942");
  hdrGrad.addColorStop(1, "#163B5E");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(20, 20, canvas.width - 40, 126);

  ctx.fillStyle = "#F59E0B";
  ctx.fillRect(20, 146, canvas.width - 40, 5);

  if (logoImg) {
    ctx.drawImage(logoImg, 42, 39, 88, 88);
  }

  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(
    `OFFICIAL ACADEMIC PROGRESS REPORT CARD • SESSION ${exam.session}`,
    150,
    58
  );

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText(
    "English Medium Public Higher Secondary School, Bawli",
    150,
    92
  );

  ctx.fillStyle = "#FDE68A";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(`${exam.examFullLabel.toUpperCase()}`, 150, 122);

  // Student Profile Box
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(36, 170, canvas.width - 72, 134);
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 170, canvas.width - 72, 134);

  if (photoImg) {
    ctx.save();
    ctx.strokeStyle = "#0F2942";
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 184, 92, 106);
    ctx.drawImage(photoImg, 53, 185, 90, 104);
    ctx.restore();
  }

  const infoX = photoImg ? 164 : 56;
  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(student.studentName, infoX, 208);

  ctx.fillStyle = "#475569";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(
    `Student ID: ${student.referenceId}   •   Class: ${student.currentClass}   •   Roll No: ${
      student.rollNumber ?? "—"
    }`,
    infoX,
    236
  );
  ctx.fillText(
    `Father's Name: ${student.fatherName}   •   Mother's Name: ${student.motherName}`,
    infoX,
    262
  );
  ctx.fillText(
    `Date of Birth: ${student.dateOfBirth} (${student.gender})`,
    infoX,
    288
  );

  // Right Percentage Badge inside Profile Box
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(736, 186, 172, 102);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.strokeRect(736, 186, 172, 102);

  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("PERCENTAGE & GRADE", 754, 210);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(
    exam.enteredCount > 0 ? `${exam.percentage}%` : "Pending",
    754,
    248
  );

  ctx.fillStyle = "#34D399";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText(`Grade: ${exam.overallGrade}`, 754, 274);

  // Marks Table Header
  const tableTop = 324;
  ctx.fillStyle = "#0F2942";
  ctx.fillRect(36, tableTop, canvas.width - 72, 44);

  ctx.fillStyle = "#FBBF24";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("S.NO", 54, tableTop + 27);
  ctx.fillText("SUBJECT", 120, tableTop + 27);
  ctx.fillText("MAX MARKS", 470, tableTop + 27);
  ctx.fillText("MARKS OBTAINED", 610, tableTop + 27);
  ctx.fillText("GRADE", 775, tableTop + 27);
  ctx.fillText("STATUS", 848, tableTop + 27);

  let rowY = tableTop + 44;
  exam.subjects.forEach((sub, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
    ctx.fillRect(36, rowY, canvas.width - 72, 44);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1;
    ctx.strokeRect(36, rowY, canvas.width - 72, 44);

    ctx.fillStyle = "#64748B";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(String(idx + 1).padStart(2, "0"), 54, rowY + 27);

    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(sub.subject, 120, rowY + 27);

    ctx.fillStyle = "#475569";
    ctx.font = "600 15px sans-serif";
    ctx.fillText(String(sub.maxMarks), 495, rowY + 27);

    ctx.fillStyle = "#0F2942";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(sub.rawMark, 650, rowY + 27);

    ctx.fillStyle = "#B45309";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(sub.grade, 788, rowY + 27);

    ctx.fillStyle =
      sub.passed === true
        ? "#047857"
        : sub.passed === false
        ? "#BE123C"
        : "#64748B";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(
      sub.passed === true
        ? "PASS"
        : sub.passed === false
        ? sub.rawMark === "AB"
          ? "ABSENT"
          : "NEEDS IMP."
        : "PENDING",
      848,
      rowY + 27
    );

    rowY += 44;
  });

  // Total Footer Row
  ctx.fillStyle = "#FEF3C7";
  ctx.fillRect(36, rowY, canvas.width - 72, 48);
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, rowY, canvas.width - 72, 48);

  ctx.fillStyle = "#0F2942";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("GRAND TOTAL", 120, rowY + 30);
  ctx.fillText(String(exam.totalMax), 495, rowY + 30);
  ctx.fillText(
    `${exam.totalObtained} / ${exam.totalMax} (${exam.percentage}%)`,
    610,
    rowY + 30
  );
  ctx.fillText(exam.overallGrade, 788, rowY + 30);

  // Signatures & Official Stamp Row
  const footerY = rowY + 95;
  ctx.fillStyle = "#64748B";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("Class Form Teacher", 70, footerY);
  ctx.fillText("Examination Cell (EMPHSS)", 400, footerY);
  ctx.fillText("Principal • EMPHSS Bawli", 730, footerY);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "12px sans-serif";
  ctx.fillText(
    `Generated from Official EMPHSS Bawli Digital Portal • Student ID: ${student.referenceId}`,
    36,
    canvas.height - 28
  );

  return canvas.toDataURL("image/png");
}

export function StudentReportCard({
  referenceId,
}: {
  referenceId?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<ReportCardStudent | null>(null);
  const [session, setSession] = useState("2026-27");
  const [defaultSubjects, setDefaultSubjects] = useState<string[]>([]);
  const [isStaffViewer, setIsStaffViewer] = useState(false);
  const [exams, setExams] = useState<ExamReportCard[]>([]);
  const [selectedExamCode, setSelectedExamCode] = useState<string>("U3");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadResults() {
      setLoading(true);
      try {
        const savedToken =
          typeof window !== "undefined"
            ? window.localStorage.getItem("emphss_student_token")
            : null;
        const url = referenceId
          ? `/api/students/results?referenceId=${encodeURIComponent(referenceId)}`
          : "/api/students/results";
        const res = await fetch(url, {
          cache: "no-store",
          headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
        });
        const data = await res.json();
        if (!active) return;
        if (data.student) {
          setStudent(data.student);
          setSession(data.session || "2026-27");
          setDefaultSubjects(data.defaultSubjects || []);
          setIsStaffViewer(Boolean(data.isStaffViewer));
          const allowedCodes = new Set(EXAM_TABS.map((t) => t.code));
          const list: ExamReportCard[] = (
            Array.isArray(data.exams) ? data.exams : []
          ).filter((e: ExamReportCard) => allowedCodes.has(e.examName));
          setExams(list);
          // Automatically select the latest published exam (or default to U3)
          const publishedWithMarks = [...list]
            .reverse()
            .find((e) => e.isPublished && e.enteredCount > 0);
          const anyWithMarks = [...list]
            .reverse()
            .find((e) => e.enteredCount > 0);
          if (publishedWithMarks) {
            setSelectedExamCode(publishedWithMarks.examName);
          } else if (anyWithMarks) {
            setSelectedExamCode(anyWithMarks.examName);
          } else {
            setSelectedExamCode("U3");
          }
        }
      } catch {
        // ignore network error
      } finally {
        if (active) setLoading(false);
      }
    }
    loadResults();
    return () => {
      active = false;
    };
  }, [referenceId]);

  const activeExam: ExamReportCard = useMemo(() => {
    const found = exams.find((e) => e.examName === selectedExamCode);
    if (found) return found;
    const tabMeta = EXAM_TABS.find((t) => t.code === selectedExamCode);
    return {
      examName: selectedExamCode,
      examFullLabel: tabMeta
        ? `${tabMeta.label} (${tabMeta.code})`
        : `Examination (${selectedExamCode})`,
      session,
      isPublished: false,
      publishedAt: null,
      maxMarksPerSubject: 50,
      subjects: defaultSubjects.map((sub) => ({
        subject: sub,
        rawMark: "—",
        numericMark: null,
        maxMarks: 50,
        passed: null,
        grade: "—",
      })),
      enteredCount: 0,
      totalObtained: 0,
      totalMax: defaultSubjects.length * 50,
      percentage: 0,
      overallGrade: "—",
      resultStatus: "IN PROGRESS",
      updatedAt: new Date().toISOString(),
    };
  }, [exams, selectedExamCode, session, defaultSubjects]);

  async function handleDownloadPng() {
    if (!student) return;
    setDownloading(true);
    try {
      const dataUrl = await renderReportCardCanvasDataUrl(student, activeExam);
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.download = `${student.referenceId}-${student.studentName.replace(
        /\s+/g,
        "_"
      )}-${activeExam.examName}-Report-Card.png`;
      a.href = dataUrl;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  async function handlePrintPdf() {
    if (!student) return;
    setDownloading(true);
    try {
      const dataUrl = await renderReportCardCanvasDataUrl(student, activeExam);
      if (!dataUrl) {
        window.print();
        return;
      }
      const win = window.open("", "_blank");
      if (win) {
        win.document.open();
        win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${student.referenceId} — ${activeExam.examFullLabel} Report Card</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { margin: 0; padding: 16px; display: flex; justify-content: center; background: #fff; font-family: sans-serif; }
    img { width: 100%; max-width: 720px; height: auto; border-radius: 8px; }
  </style>
</head>
<body>
  <img src="${dataUrl}" onload="setTimeout(function(){ window.focus(); window.print(); }, 180);" />
</body>
</html>`);
        win.document.close();
      } else {
        window.print();
      }
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-14 text-sm text-slate-500 shadow-xs">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
        Loading Academic Report Card...
      </div>
    );
  }

  if (!student) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Exam Selector Tabs (U1, U2, T1, U3, T2) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Select Examination Term
          </span>
          <span className="text-[11px] font-semibold text-amber-700">
            Session {session}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {EXAM_TABS.map((tab) => {
            const match = exams.find((e) => e.examName === tab.code);
            const hasMarks = (match?.enteredCount ?? 0) > 0;
            const isSelected = selectedExamCode === tab.code;
            return (
              <button
                key={tab.code}
                type="button"
                onClick={() => setSelectedExamCode(tab.code)}
                className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-center transition-all ${
                  isSelected
                    ? "bg-[#0F2942] text-white shadow-sm"
                    : hasMarks
                    ? "border border-emerald-200 bg-emerald-50/60 text-[#0F2942] hover:bg-emerald-100/70"
                    : "border border-slate-200/80 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="text-xs font-extrabold sm:text-sm">
                  {tab.label}
                </span>
                {hasMarks && (
                  <span
                    title="Result Published"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isSelected ? "bg-amber-400" : "bg-emerald-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Official Report Card Container */}
      <div className="overflow-hidden rounded-3xl border-2 border-[#0F2942] bg-white shadow-xl">
        {/* Royal Navy & Gold Header */}
        <div className="relative border-b-4 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full drop-shadow-md sm:h-14 sm:w-14">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Bawli Royal Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-xs">
                  <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Official Academic Report Card • {session}</span>
                </p>
                <h2 className="font-heading mt-0.5 truncate text-sm font-extrabold text-white sm:text-lg">
                  English Medium Public Higher Secondary School, Bawli
                </h2>
                <p className="mt-0.5 text-xs font-bold text-amber-200">
                  {activeExam.examFullLabel}
                </p>
              </div>
            </div>

            <div className="hidden shrink-0 rounded-2xl border border-amber-400/50 bg-amber-400/15 px-3.5 py-2 text-right sm:block">
              <p className="text-[9.5px] font-extrabold tracking-widest text-amber-200 uppercase">
                Student ID
              </p>
              <p className="font-heading text-sm font-extrabold text-white">
                {student.referenceId}
              </p>
            </div>
          </div>
        </div>

        {/* Student Profile Summary Strip + Score Highlights */}
        <div className="border-b border-slate-200 bg-slate-50/80 p-4 sm:p-5">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3.5">
              <div className="h-16 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-white shadow-xs sm:h-18 sm:w-16">
                {student.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={student.photoData}
                    alt={student.studentName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <User className="h-6 w-6" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                    Class {student.currentClass}
                    {student.rollNumber ? ` • Roll No. ${student.rollNumber}` : ""}
                  </span>
                  <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-bold text-[#0F2942]">
                    {student.referenceId}
                  </span>
                </div>
                <h3 className="font-heading mt-1 text-base font-extrabold text-[#0F2942] sm:text-xl">
                  {student.studentName}
                </h3>
                <p className="text-xs text-slate-600">
                  Father: <strong>{student.fatherName}</strong> • Mother:{" "}
                  <strong>{student.motherName}</strong>
                </p>
              </div>
            </div>

            {/* 3 Full-Width Balanced Score Pills (Marks, Percentage, Grade) */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                  Total Marks
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                  {activeExam.enteredCount > 0 &&
                  (activeExam.isPublished || isStaffViewer)
                    ? `${activeExam.totalObtained} / ${activeExam.totalMax}`
                    : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                  Percentage
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-[#0F2942] sm:text-lg">
                  {activeExam.enteredCount > 0 &&
                  (activeExam.isPublished || isStaffViewer)
                    ? `${activeExam.percentage}%`
                    : "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3 py-2.5 text-center shadow-2xs">
                <p className="text-[10px] font-extrabold tracking-wider text-emerald-800 uppercase">
                  Overall Grade
                </p>
                <p className="font-heading mt-0.5 text-sm font-extrabold text-emerald-800 sm:text-lg">
                  {activeExam.enteredCount > 0 &&
                  (activeExam.isPublished || isStaffViewer)
                    ? activeExam.overallGrade
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Marks Table or Pending / Not Declared State */}
        <div className="p-4 sm:p-5">
          {!activeExam.isPublished && !isStaffViewer ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center sm:p-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-2xs">
                <Clock className="h-6 w-6" />
              </div>
              <span className="mt-3 inline-block rounded-full bg-amber-200/80 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-950 uppercase">
                {activeExam.examName === "T2"
                  ? "Examination Not Conducted Yet"
                  : "Upcoming Examination • Result Not Declared Yet"}
              </span>
              <h4 className="font-heading mt-2 text-base font-extrabold text-[#0F2942] sm:text-lg">
                {activeExam.examName === "T2"
                  ? "Final / Term 2 Examination (T2) Will Be Conducted After Unit Test 3 (U3)"
                  : "Unit Test 3 (U3) Examination & Result Pending"}
              </h4>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
                {activeExam.examName === "T2" ? (
                  <>
                    The <strong>Final / Term 2 Examination (T2)</strong> for
                    Class {student.currentClass} has not been conducted yet.
                    Currently, <strong>Unit Test 3 (U3)</strong> is the upcoming
                    examination. Once T2 is conducted and published by your
                    Class Form Teacher, your official T2 Marks Card will appear
                    here!
                  </>
                ) : (
                  <>
                    The <strong>Unit Test 3 (U3)</strong> examination for Class{" "}
                    {student.currentClass} is upcoming / awaiting result
                    publication. As soon as your Class Form Teacher publishes the
                    U3 Award Roll, you will receive an instant notification and
                    your official Marks Card will appear here!
                  </>
                )}
              </p>

              {activeExam.subjects.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  {activeExam.subjects.map((s) => (
                    <span
                      key={s.subject}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942]"
                    >
                      {s.subject}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : activeExam.enteredCount === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Clock className="h-5 w-5" />
              </div>
              <h4 className="font-heading mt-2.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                {activeExam.examFullLabel} — No Marks Entered Yet
              </h4>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                No subject marks have been entered in the Class{" "}
                {student.currentClass} Award Roll for this examination yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {!activeExam.isPublished && isStaffViewer && (
                <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
                  <span>
                    🔒 Teacher Draft Preview — Students cannot see this Marks
                    Card until the Form Teacher clicks &ldquo;Publish Result to
                    Students&rdquo; in the Award Roll.
                  </span>
                </div>
              )}
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#0F2942] text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase sm:text-xs">
                    <tr>
                      <th className="px-3 py-3 sm:px-4">Subject</th>
                      <th className="px-2.5 py-3 text-center">Max</th>
                      <th className="px-2.5 py-3 text-center">Obtained</th>
                      <th className="px-2.5 py-3 text-center">Grade</th>
                      <th className="px-3 py-3 text-right sm:px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeExam.subjects.map((sub) => (
                      <tr
                        key={sub.subject}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="px-3 py-3 font-bold text-[#0F2942] sm:px-4">
                          <div className="flex items-center gap-2">
                            <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>{sub.subject}</span>
                          </div>
                        </td>
                        <td className="px-2.5 py-3 text-center font-semibold text-slate-500">
                          {sub.maxMarks}
                        </td>
                        <td className="px-2.5 py-3 text-center font-extrabold text-[#0F2942]">
                          {sub.rawMark}
                        </td>
                        <td className="px-2.5 py-3 text-center">
                          <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                            {sub.grade}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right sm:px-4">
                          {sub.passed === true ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Pass
                            </span>
                          ) : sub.passed === false ? (
                            <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-800">
                              {sub.rawMark === "AB" ? "Absent" : "Needs Imp."}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                              Pending
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-amber-300 bg-amber-50/80 font-extrabold text-[#0F2942]">
                      <td className="px-3 py-3 sm:px-4">Grand Total</td>
                      <td className="px-2.5 py-3 text-center">
                        {activeExam.totalMax}
                      </td>
                      <td className="px-2.5 py-3 text-center text-base text-[#0F2942]">
                        {activeExam.totalObtained}
                      </td>
                      <td className="px-2.5 py-3 text-center">
                        <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-xs text-amber-300">
                          {activeExam.overallGrade}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right sm:px-4">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-1 text-[11px] font-extrabold text-amber-300">
                          <Trophy className="h-3 w-3" />
                          {activeExam.percentage}%
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
            </div>
          )}
        </div>

        {/* Bottom Verification Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600 sm:px-6">
          <span className="flex items-center gap-1.5 font-bold text-[#0F2942]">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Official Digital Marks Sheet • EMPHSS Bawli
          </span>
          <span className="font-semibold text-slate-500">
            Synced with Class {student.currentClass} Award Roll
          </span>
        </div>
      </div>

      {/* Download PNG & Print PDF Action Buttons (Only when result is available) */}
      {(activeExam.isPublished || isStaffViewer) && activeExam.enteredCount > 0 && (
        <div className="no-print grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F2942] px-5 py-3.5 text-xs font-extrabold text-white shadow-md transition-all hover:bg-[#163B5E] disabled:opacity-60 sm:text-sm"
          >
            <Download className="h-4 w-4 text-amber-400" />
            <span>
              {downloading
                ? "Preparing Marks Card..."
                : `Download ${activeExam.examName} Marks Card (PNG)`}
            </span>
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handlePrintPdf}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#0F2942] bg-white px-5 py-3.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition-all hover:bg-slate-50 disabled:opacity-60 sm:text-sm"
          >
            <Printer className="h-4 w-4 text-amber-600" />
            <span>Print / Save Marks Card PDF</span>
          </button>
        </div>
      )}
    </div>
  );
}
