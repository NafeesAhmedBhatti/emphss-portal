"use client";

import { useState } from "react";
import { Award, Download, FileCheck2, Printer, X } from "lucide-react";
import { formatDobDisplay } from "@/lib/constants";

export interface CertificateStudent {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  currentClass: string;
  rollNumber?: number;
  academicYear: string;
  address: string;
  photoData?: string | null;
}

type CertType =
  | "bonafide"
  | "character"
  | "tc"
  | "provisional"
  | "dob"
  | "nodues";

export function StudentCertificateModal({
  student,
  onClose,
  initialCertType = "bonafide",
  initialRefNumber,
  initialPurpose,
  initialIssueDate,
  readOnlyMode = false,
}: {
  student: CertificateStudent;
  onClose: () => void;
  initialCertType?: CertType;
  initialRefNumber?: string;
  initialPurpose?: string;
  initialIssueDate?: string;
  readOnlyMode?: boolean;
}) {
  const [certType, setCertType] = useState<CertType>(initialCertType);
  const [purpose, setPurpose] = useState(
    initialPurpose ?? "NSP Scholarship / Official Purpose"
  );
  const [refNumber, setRefNumber] = useState(
    () =>
      initialRefNumber !== undefined
        ? initialRefNumber
        : `EMPHSS/BF/${student.academicYear || "2026-27"}/${student.referenceId.replace("EMPHSS-", "")}`
  );
  const [issueDate, setIssueDate] = useState(
    () => initialIssueDate || new Date().toISOString().slice(0, 10)
  );
  const [downloading, setDownloading] = useState(false);

  const pronoun =
    student.gender?.toLowerCase() === "female"
      ? { sonDaughter: "D/o", heShe: "She", hisHer: "Her" }
      : { sonDaughter: "S/o", heShe: "He", hisHer: "His" };

  const refCode = refNumber.trim();

  function formatPrettyDate(iso: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const [y, m, d] = iso.split("-");
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    return `${d} ${months[Number(m) - 1] || m} ${y}`;
  }

  async function handleDownloadJpg() {
    setDownloading(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1240;
      canvas.height = 1754;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Crisp A4 white background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 1240, 1754);

      // Double Royal Border
      ctx.strokeStyle = "#0F2942";
      ctx.lineWidth = 10;
      ctx.strokeRect(42, 42, 1156, 1670);
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 3;
      ctx.strokeRect(58, 58, 1124, 1638);

      // Header Band
      ctx.fillStyle = "#0F2942";
      ctx.fillRect(58, 58, 1124, 218);

      // Official School Royal Crest Logo
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((resolve, reject) => {
          logo.onload = () => resolve();
          logo.onerror = () => reject();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        ctx.drawImage(logo, 92, 92, 146, 146);
      } catch {
        // ignore logo error
      }

      // School Name
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 36px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL",
        680,
        134
      );

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 21px Arial, sans-serif";
      ctx.fillText(
        "Bawli, Saaj, Tehsil Thana Mandi, District Rajouri (J&K) • Affiliated with JKBOSE",
        680,
        180
      );
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 17px Arial, sans-serif";
      ctx.fillText(
        "Official Digital Portal: https://emphss.vercel.app  |  Office: 09:00 AM – 02:00 PM",
        680,
        216
      );

      // Ref No & Date
      ctx.fillStyle = "#334155";
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.textAlign = "left";
      if (refCode) {
        ctx.fillText(`Ref. No.: ${refCode}`, 96, 326);
      }
      ctx.textAlign = "right";
      ctx.fillText(`Date: ${formatPrettyDate(issueDate)}`, 1144, 326);

      // Certificate Title Pill
      const titleText =
        certType === "bonafide"
          ? "BONAFIDE STUDENT CERTIFICATE"
          : certType === "tc"
            ? "TRANSFER CERTIFICATE (TC)"
            : certType === "provisional"
              ? "PROVISIONAL / PASS CERTIFICATE"
              : certType === "dob"
                ? "DATE OF BIRTH CERTIFICATE"
                : certType === "nodues"
                  ? "FEE CLEARANCE / NO-DUES CERTIFICATE"
                  : "CHARACTER CERTIFICATE";
      ctx.fillStyle = "#FEF3C7";
      ctx.fillRect(280, 372, 680, 72);
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(280, 372, 680, 72);

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 30px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(titleText, 620, 419);

      // Student Photo (if available)
      if (student.photoData) {
        try {
          const img = new Image();
          img.crossOrigin = "anonymous";
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject();
            img.src = student.photoData!;
          });
          ctx.strokeStyle = "#0F2942";
          ctx.lineWidth = 3;
          ctx.strokeRect(984, 480, 150, 180);
          ctx.drawImage(img, 987, 483, 144, 174);
        } catch {
          // ignore photo draw error
        }
      }

      // Certificate Body
      ctx.fillStyle = "#1E293B";
      ctx.font = "400 26px Georgia, serif";
      ctx.textAlign = "left";

      const lines =
        certType === "bonafide"
          ? [
              "TO WHOMSOEVER IT MAY CONCERN",
              "",
              `This is to certify that ${student.studentName},`,
              `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
              `resident of ${student.address || "Bawli, Thana Mandi, Rajouri"},`,
              `is a bonafide regular student of this institution`,
              `studying in ${student.currentClass} during session ${student.academicYear || "2026-27"}.`,
              "",
              `As per school records, ${pronoun.hisHer.toLowerCase()} Date of Birth is ${formatDobDisplay(student.dateOfBirth)}.`,
              `This certificate is issued for: ${purpose || "Official Use"}.`,
            ]
          : certType === "tc"
            ? [
                "TRANSFER CERTIFICATE (TC)",
                "",
                `This is to certify that ${student.studentName},`,
                `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
                `was a regular student of ${student.currentClass}`,
                `at English Medium Public Higher Secondary School, Bawli`,
                `during academic session ${student.academicYear || "2026-27"}.`,
                "",
                `Date of Birth as per admission register: ${formatDobDisplay(student.dateOfBirth)}.`,
                `All school dues have been cleared. ${pronoun.heShe} is eligible for transfer.`,
                `Reason / Purpose: ${purpose || "Higher Studies / Transfer"}.`,
              ]
            : certType === "provisional"
              ? [
                  "PROVISIONAL / PASS CERTIFICATE",
                  "",
                  `This is to certify that ${student.studentName},`,
                  `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
                  `appeared and passed the ${student.currentClass} examination`,
                  `during academic session ${student.academicYear || "2026-27"}.`,
                  "",
                  `This provisional certificate is issued pending regular certificate`,
                  `for: ${purpose || "Admission / Official Use"}.`,
                ]
              : certType === "dob"
                ? [
                    "DATE OF BIRTH CERTIFICATE",
                    "",
                    `This is to certify that as per the School Admission Register,`,
                    `the Date of Birth of ${student.studentName},`,
                    `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
                    `student of ${student.currentClass},`,
                    `is ${formatDobDisplay(student.dateOfBirth)}.`,
                    "",
                    `Issued for: ${purpose || "Official Verification"}.`,
                  ]
                : certType === "nodues"
                  ? [
                      "FEE CLEARANCE / NO-DUES CERTIFICATE",
                      "",
                      `This is to certify that ${student.studentName},`,
                      `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
                      `studying in ${student.currentClass},`,
                      `has cleared all tuition, transport, and school fees`,
                      `up to date for session ${student.academicYear || "2026-27"}.`,
                      "",
                      `Nothing is pending against the student. Issued for: ${purpose || "Official Use"}.`,
                    ]
                  : [
                      "TO WHOMSOEVER IT MAY CONCERN",
                      "",
                      `This is to certify that ${student.studentName},`,
                      `${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName},`,
                      `resident of ${student.address || "Bawli, Thana Mandi, Rajouri"},`,
                      `has been a bonafide student of ${student.currentClass}`,
                      `at English Medium Public Higher Secondary School, Bawli`,
                      `during academic session ${student.academicYear || "2026-27"}.`,
                      "",
                      `During ${pronoun.hisHer.toLowerCase()} stay in this institution, ${pronoun.hisHer.toLowerCase()} conduct,`,
                      `discipline, and moral character have been found to be`,
                      `GOOD and satisfactory. ${pronoun.heShe} bears a good moral character.`,
                      "",
                      `We wish ${pronoun.hisHer.toLowerCase()} every success in future endeavours.`,
                    ];

      let y = 520;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (i === 0) {
          ctx.font = "bold 24px Arial, sans-serif";
          ctx.fillStyle = "#0F2942";
          ctx.fillText(line, 96, y);
          ctx.font = "400 26px Georgia, serif";
          ctx.fillStyle = "#1E293B";
        } else {
          ctx.fillText(line, 96, y);
        }
        y += line === "" ? 28 : 48;
      }

      // Signature Footer
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(96, 1460);
      ctx.lineTo(1144, 1460);
      ctx.stroke();

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Record Section / Office Seal", 96, 1550);
      ctx.font = "400 18px Arial, sans-serif";
      ctx.fillStyle = "#64748B";
      ctx.fillText("EMPHSS Bawli (Saaj)", 96, 1582);

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Principal", 1144, 1550);
      ctx.font = "400 18px Arial, sans-serif";
      ctx.fillStyle = "#64748B";
      ctx.fillText("Mr. Kafayat Hussain • EMPHSS Bawli", 1144, 1582);

      const url = canvas.toDataURL("image/jpeg", 0.94);
      const a = document.createElement("a");
      a.href = url;
      const fileTag =
        certType === "bonafide"
          ? "Bonafide"
          : certType === "tc"
            ? "TC"
            : certType === "provisional"
              ? "Provisional"
              : certType === "dob"
                ? "DOB"
                : certType === "nodues"
                  ? "NoDues"
                  : "Character";
      a.download = `EMPHSS-${fileTag}-${student.referenceId}.jpg`;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-5 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Control Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#0F2942] px-4 py-3 text-white sm:px-5">
          <div className="flex items-center gap-2 min-w-0">
            <FileCheck2 className="h-5 w-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold truncate">
                Official Certificate Generator
              </h3>
              <p className="text-[10.5px] text-blue-100/80 truncate">
                {student.studentName} • {student.referenceId} • {student.currentClass}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {!readOnlyMode && (
            <>
              {/* Type Switcher + Purpose & Date */}
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                {[
                  { id: "bonafide" as const, label: "Bonafide" },
                  { id: "character" as const, label: "Character" },
                  { id: "tc" as const, label: "TC" },
                  { id: "provisional" as const, label: "Provisional" },
                  { id: "dob" as const, label: "DOB" },
                  { id: "nodues" as const, label: "No-Dues" },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCertType(c.id)}
                    className={`rounded-xl py-2 text-xs font-extrabold transition ${
                      certType === c.id
                        ? "bg-[#0F2942] text-amber-300 shadow-xs"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                    Ref. No. (Record Office)
                  </label>
                  <input
                    type="text"
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    placeholder="Leave blank to omit"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
                {certType === "bonafide" && (
                  <div>
                    <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                      Purpose (Optional)
                    </label>
                    <input
                      type="text"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {/* Live Certificate Preview Card */}
          <div className="rounded-2xl border-2 border-[#0F2942] bg-white p-4 sm:p-6 shadow-xs">
            <div className="flex items-center gap-3 rounded-xl bg-[#0F2942] px-3 py-3 text-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Crest"
                className="h-11 w-11 shrink-0 rounded-full bg-white/10 p-0.5 object-contain"
              />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="font-heading text-xs sm:text-sm font-extrabold text-amber-300 tracking-wide">
                  ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL
                </p>
                <p className="mt-0.5 text-[10px] text-blue-100/90">
                  Bawli, Saaj, Thana Mandi, Rajouri (J&amp;K) • JKBOSE Affiliated
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-[10.5px] font-bold text-slate-500">
              <span>{refCode ? `Ref: ${refCode}` : ""}</span>
              <span>Date: {formatPrettyDate(issueDate)}</span>
            </div>

            <div className="my-3 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-[#0F2942]">
                <Award className="h-3.5 w-3.5 text-amber-600" />
                {certType === "bonafide"
                  ? "BONAFIDE STUDENT CERTIFICATE"
                  : certType === "tc"
                    ? "TRANSFER CERTIFICATE (TC)"
                    : certType === "provisional"
                      ? "PROVISIONAL / PASS CERTIFICATE"
                      : certType === "dob"
                        ? "DATE OF BIRTH CERTIFICATE"
                        : certType === "nodues"
                          ? "FEE CLEARANCE / NO-DUES CERTIFICATE"
                          : "CHARACTER CERTIFICATE"}
              </span>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
              {certType === "bonafide" ? (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, resident of{" "}
                  <strong>{student.address || "Bawli, Thana Mandi, Rajouri"}</strong>, is a bonafide
                  regular student of <strong>{student.currentClass}</strong> during session{" "}
                  <strong>{student.academicYear || "2026-27"}</strong>. As per school records,{" "}
                  {pronoun.hisHer.toLowerCase()} Date of Birth is{" "}
                  <strong>{formatDobDisplay(student.dateOfBirth)}</strong>. Issued for:{" "}
                  <strong>{purpose || "Official Use"}</strong>.
                </>
              ) : certType === "tc" ? (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, was a regular student of{" "}
                  <strong>{student.currentClass}</strong> during academic session{" "}
                  <strong>{student.academicYear || "2026-27"}</strong>. Date of Birth as per
                  admission register: <strong>{formatDobDisplay(student.dateOfBirth)}</strong>. All
                  school dues have been cleared and {pronoun.heShe.toLowerCase()} is eligible for
                  transfer. Reason: <strong>{purpose || "Higher Studies / Transfer"}</strong>.
                </>
              ) : certType === "provisional" ? (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, appeared and passed the{" "}
                  <strong>{student.currentClass}</strong> examination during academic session{" "}
                  <strong>{student.academicYear || "2026-27"}</strong>. This provisional
                  certificate is issued for: <strong>{purpose || "Admission / Official Use"}</strong>.
                </>
              ) : certType === "dob" ? (
                <>
                  This is to certify that as per the School Admission Register, the Date of Birth of{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, student of{" "}
                  <strong>{student.currentClass}</strong>, is{" "}
                  <strong>{formatDobDisplay(student.dateOfBirth)}</strong>. Issued for:{" "}
                  <strong>{purpose || "Official Verification"}</strong>.
                </>
              ) : certType === "nodues" ? (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, studying in{" "}
                  <strong>{student.currentClass}</strong> during session{" "}
                  <strong>{student.academicYear || "2026-27"}</strong>, has cleared all tuition,
                  transport, and school fees up to date with <strong>No Dues</strong> pending.
                </>
              ) : (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, resident of{" "}
                  <strong>{student.address || "Bawli, Thana Mandi, Rajouri"}</strong>, has been a
                  bonafide student of <strong>{student.currentClass}</strong> during session{" "}
                  <strong>{student.academicYear || "2026-27"}</strong>. During{" "}
                  {pronoun.hisHer.toLowerCase()} stay, {pronoun.hisHer.toLowerCase()} conduct and
                  moral character have been <strong>GOOD</strong> and satisfactory.
                </>
              )}
            </p>

            <div className="mt-5 flex items-end justify-between border-t border-slate-200 pt-3 text-[11px] font-bold text-[#0F2942]">
              <span>Record Section Seal</span>
              <span>Principal (Mr. Kafayat Hussain)</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadJpg}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-sm hover:bg-[#163B5E] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{downloading ? "Generating..." : "Download Certificate"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] hover:bg-slate-100"
            >
              <Printer className="h-4 w-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
