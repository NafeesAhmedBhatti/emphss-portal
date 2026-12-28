"use client";

import { useState } from "react";
import { Award, Download, FileCheck2, Printer, X } from "lucide-react";
import { formatDobDisplay } from "@/lib/constants";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";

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
  admissionNumber?: string;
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
  initialRollNumber,
  initialAdmissionNumber,
  readOnlyMode = false,
}: {
  student: CertificateStudent;
  onClose: () => void;
  initialCertType?: CertType;
  initialRefNumber?: string;
  initialPurpose?: string;
  initialIssueDate?: string;
  initialRollNumber?: number | string;
  initialAdmissionNumber?: string;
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
  const [rollNumberInput, setRollNumberInput] = useState(() => {
    const v =
      initialRollNumber !== undefined ? initialRollNumber : student.rollNumber;
    return v !== undefined && v !== null && Number(v) > 0 ? String(v) : "";
  });
  const [admissionNumberInput, setAdmissionNumberInput] = useState(
    () => initialAdmissionNumber ?? student.admissionNumber ?? ""
  );
  const [issueDate, setIssueDate] = useState(
    () => initialIssueDate || new Date().toISOString().slice(0, 10)
  );
  const [downloading, setDownloading] = useState(false);

  const cleanRollNo = rollNumberInput.trim();
  const cleanAdmNo = admissionNumberInput.trim();

  const pronoun =
    student.gender?.toLowerCase() === "female"
      ? { sonDaughter: "D/o", heShe: "She", hisHer: "Her" }
      : { sonDaughter: "S/o", heShe: "He", hisHer: "His" };

  const formattedClass =
    student.currentClass === "Nursery" ||
    student.currentClass === "LKG" ||
    student.currentClass.startsWith("UKG") ||
    student.currentClass.toLowerCase().startsWith("class")
      ? student.currentClass
      : `Class ${student.currentClass}`;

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
      // Ultra-HD 2x 300 DPI A4 Certificate Canvas (2480 x 3508 px lossless PNG!)
      const HD_SCALE = 2;
      const canvas = document.createElement("canvas");
      canvas.width = 1240 * HD_SCALE;
      canvas.height = 1754 * HD_SCALE;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(HD_SCALE, HD_SCALE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Crisp A4 white background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 1240, 1754);

      // Subtle Ivory Tint inside inner frame
      ctx.fillStyle = "#FFFDF9";
      ctx.fillRect(58, 58, 1124, 1638);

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
      // Gold accent bar below header
      ctx.fillStyle = "#D97706";
      ctx.fillRect(58, 276, 1124, 6);

      // Load Official School Royal Crest Logo
      let loadedLogo: HTMLImageElement | null = null;
      try {
        const logo = new Image();
        logo.crossOrigin = "anonymous";
        await new Promise<void>((resolve, reject) => {
          logo.onload = () => resolve();
          logo.onerror = () => reject();
          logo.src = "/emphss-crest-v3.png?v=5";
        });
        loadedLogo = logo;
        ctx.drawImage(logo, 92, 92, 144, 144);
      } catch {
        // ignore logo error
      }

      // Subtle Center Crest Watermark
      if (loadedLogo) {
        ctx.save();
        ctx.globalAlpha = 0.045;
        ctx.drawImage(loadedLogo, 340, 690, 560, 560);
        ctx.restore();
      }

      // School Header Text — strictly centered in the right-of-logo zone (x=256..1156 -> center=706, maxWidth=860)
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 27px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL",
        706,
        132,
        860
      );

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 20px Arial, sans-serif";
      ctx.fillText(
        "Bawli • Affiliated with JKBOSE",
        706,
        176,
        860
      );
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 16px Arial, sans-serif";
      ctx.fillText(
        "Official Digital Portal: https://emphss.in  |  Office: 08:30 AM – 02:00 PM",
        706,
        214,
        860
      );

      // Ref No & Date
      ctx.fillStyle = "#334155";
      ctx.font = "bold 19px Arial, sans-serif";
      ctx.textAlign = "left";
      if (refCode) {
        ctx.fillText(`Ref. No.: ${refCode}`, 96, 330);
      }
      ctx.textAlign = "right";
      ctx.fillText(`Date: ${formatPrettyDate(issueDate)}`, 1144, 330);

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
      ctx.fillRect(220, 368, 800, 68);
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(220, 368, 800, 68);

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 28px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(titleText, 620, 412, 760);

      // Student Photo (if available) framed cleanly on the right
      let hasPhoto = false;
      if (student.photoData) {
        try {
          const img = new Image();
          img.crossOrigin = "anonymous";
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject();
            img.src = student.photoData!;
          });
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(980, 472, 164, 198);
          ctx.strokeStyle = "#0F2942";
          ctx.lineWidth = 3;
          ctx.strokeRect(980, 472, 164, 198);
          ctx.drawImage(img, 986, 478, 152, 186);
          hasPhoto = true;
        } catch {
          // ignore photo draw error
        }
      }

      // Structured Student Particulars Box
      const detailRows: Array<[string, string]> = [
        ["Student Name", student.studentName],
        ["Parentage", `${pronoun.sonDaughter} Mr. ${student.fatherName} & Mrs. ${student.motherName}`],
        [
          "Class & Session",
          `${formattedClass}${cleanRollNo ? `  •  Roll No: ${cleanRollNo}` : ""}  •  Session ${student.academicYear || "2026-27"}`,
        ],
        [
          "Date of Birth",
          `${formatDobDisplay(student.dateOfBirth)}  •  ID: ${student.referenceId}`,
        ],
        ...(cleanAdmNo ? ([["Admission No.", cleanAdmNo]] as Array<[string, string]>) : []),
      ];

      const boxHeight = Math.max(198, 60 + detailRows.length * 34);
      const boxWidth = hasPhoto ? 856 : 1048;
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(96, 472, boxWidth, boxHeight);
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(96, 472, boxWidth, boxHeight);

      ctx.fillStyle = "#0F2942";
      ctx.fillRect(96, 472, boxWidth, 38);
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 16px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("OFFICIAL STUDENT PARTICULARS", 116, 497);

      detailRows.forEach(([lbl, val], idx) => {
        const ry = 540 + idx * 34;
        ctx.fillStyle = "#64748B";
        ctx.font = "bold 16px Arial, sans-serif";
        ctx.fillText(`${lbl}:`, 116, ry);
        ctx.fillStyle = "#0F2942";
        ctx.font = "bold 17px Arial, sans-serif";
        ctx.fillText(val, 272, ry, boxWidth - 190);
      });

      // Certificate Body with proper word-wrapping
      function drawWrappedParagraph(
        c: CanvasRenderingContext2D,
        text: string,
        startX: number,
        startY: number,
        maxWidth: number,
        lineHeight: number
      ): number {
        const words = text.split(/\s+/);
        let line = "";
        let curY = startY;
        for (const word of words) {
          const testLine = line ? `${line} ${word}` : word;
          if (c.measureText(testLine).width > maxWidth && line) {
            c.fillText(line, startX, curY);
            line = word;
            curY += lineHeight;
          } else {
            line = testLine;
          }
        }
        if (line) {
          c.fillText(line, startX, curY);
          curY += lineHeight;
        }
        return curY;
      }

      const bodyParagraphs =
        certType === "bonafide"
          ? [
              `This is to certify that ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, resident of ${student.address || "Bawli"}, is a bonafide regular student of English Medium Public Higher Secondary School, Bawli, studying in ${formattedClass} during the academic session ${student.academicYear || "2026-27"}.`,
              `As per the official school admission register, ${pronoun.hisHer.toLowerCase()} Date of Birth is ${formatDobDisplay(student.dateOfBirth)}.`,
              `This Bonafide Certificate is issued on request for: ${purpose || "Official / Scholarship Purpose"}.`,
            ]
          : certType === "tc"
            ? [
                `This is to certify that ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, was a bonafide regular student of ${formattedClass} at English Medium Public Higher Secondary School, Bawli during the academic session ${student.academicYear || "2026-27"}.`,
                `As per the school admission register, ${pronoun.hisHer.toLowerCase()} Date of Birth is ${formatDobDisplay(student.dateOfBirth)}. All school tuition, transport, and office dues have been cleared up to date.`,
                `${pronoun.heShe} is eligible for admission / transfer to another institution. Purpose: ${purpose || "Higher Studies / Transfer"}.`,
              ]
            : certType === "provisional"
              ? [
                  `This is to certify that ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, appeared in and successfully passed the ${formattedClass} examination at English Medium Public Higher Secondary School, Bawli during the academic session ${student.academicYear || "2026-27"}.`,
                  `This Provisional Certificate is issued pending receipt of the regular board/school certificate for: ${purpose || "Further Admission / Official Use"}.`,
                ]
              : certType === "dob"
                ? [
                    `This is to certify that as per the School Admission Register maintained at English Medium Public Higher Secondary School, Bawli, the recorded Date of Birth of ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, student of ${formattedClass}, is ${formatDobDisplay(student.dateOfBirth)}.`,
                    `This Date of Birth Certificate is issued for: ${purpose || "Official Verification"}.`,
                  ]
                : certType === "nodues"
                  ? [
                      `This is to certify that ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, studying in ${formattedClass} during session ${student.academicYear || "2026-27"}, has cleared all tuition fees, transport charges, and school dues up to date.`,
                      `Nothing is pending against the student in the Accounts Section. Issued for: ${purpose || "Official Clearance"}.`,
                    ]
                  : [
                      `This is to certify that ${student.studentName}, ${pronoun.sonDaughter} Mr. ${student.fatherName} and Mrs. ${student.motherName}, resident of ${student.address || "Bawli"}, has been a bonafide student of ${formattedClass} at English Medium Public Higher Secondary School, Bawli during session ${student.academicYear || "2026-27"}.`,
                      `During ${pronoun.hisHer.toLowerCase()} stay in this institution, ${pronoun.hisHer.toLowerCase()} conduct, discipline, and moral character have been found to be GOOD and satisfactory.`,
                      `We wish ${pronoun.hisHer.toLowerCase()} every success in all future endeavours.`,
                    ];

      let y = 472 + boxHeight + 56;
      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 24px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("TO WHOMSOEVER IT MAY CONCERN", 96, y);
      y += 58;

      ctx.fillStyle = "#1E293B";
      ctx.font = "400 25px Georgia, serif";
      for (const para of bodyParagraphs) {
        y = drawWrappedParagraph(ctx, para, 96, y, 1048, 46);
        y += 28;
      }

      // Signature Footer
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(96, 1440);
      ctx.lineTo(1144, 1440);
      ctx.stroke();

      // Signature lines
      ctx.strokeStyle = "#0F2942";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(96, 1522);
      ctx.lineTo(380, 1522);
      ctx.moveTo(860, 1522);
      ctx.lineTo(1144, 1522);
      ctx.stroke();

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 21px Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Record Section / Office Seal", 96, 1556);
      ctx.font = "400 17px Arial, sans-serif";
      ctx.fillStyle = "#64748B";
      ctx.fillText("EMPHSS Bawli", 96, 1586);

      ctx.fillStyle = "#0F2942";
      ctx.font = "bold 21px Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Principal", 1144, 1556);
      ctx.font = "400 17px Arial, sans-serif";
      ctx.fillStyle = "#64748B";
      ctx.fillText("Mr. Kafayat Hussain • EMPHSS Bawli", 1144, 1586);

      ctx.textAlign = "center";
      ctx.fillStyle = "#94A3B8";
      ctx.font = "500 14px Arial, sans-serif";
      ctx.fillText(
        `Digitally generated official certificate • Reference ID: ${student.referenceId} • https://emphss.in`,
        620,
        1654
      );

      const url = canvas.toDataURL("image/png", 1.0);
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
      a.download = `EMPHSS-${fileTag}-${student.referenceId}.png`;
      a.click();
    } finally {
      setDownloading(false);
    }
  }

  function handlePrintCertificate() {
    const esc = (v: string | number | null | undefined) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;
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

    const paragraphs =
      certType === "bonafide"
        ? [
            `This is to certify that <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, resident of <strong>${esc(student.address || "Bawli")}</strong>, is a bonafide regular student of English Medium Public Higher Secondary School, Bawli, studying in <strong>${esc(formattedClass)}</strong> during the academic session <strong>${esc(student.academicYear || "2026-27")}</strong>.`,
            `As per the official school admission register, ${pronoun.hisHer.toLowerCase()} Date of Birth is <strong>${esc(formatDobDisplay(student.dateOfBirth))}</strong>.`,
            `This Bonafide Certificate is issued on request for: <strong>${esc(purpose || "Official / Scholarship Purpose")}</strong>.`,
          ]
        : certType === "tc"
          ? [
              `This is to certify that <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, was a bonafide regular student of <strong>${esc(formattedClass)}</strong> at English Medium Public Higher Secondary School, Bawli during the academic session <strong>${esc(student.academicYear || "2026-27")}</strong>.`,
              `As per the school admission register, ${pronoun.hisHer.toLowerCase()} Date of Birth is <strong>${esc(formatDobDisplay(student.dateOfBirth))}</strong>. All school tuition, transport, and office dues have been cleared up to date.`,
              `${pronoun.heShe} is eligible for admission / transfer to another institution. Purpose: <strong>${esc(purpose || "Higher Studies / Transfer")}</strong>.`,
            ]
          : certType === "provisional"
            ? [
                `This is to certify that <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, appeared in and successfully passed the <strong>${esc(formattedClass)}</strong> examination at English Medium Public Higher Secondary School, Bawli during the academic session <strong>${esc(student.academicYear || "2026-27")}</strong>.`,
                `This Provisional Certificate is issued pending receipt of the regular board/school certificate for: <strong>${esc(purpose || "Further Admission / Official Use")}</strong>.`,
              ]
            : certType === "dob"
              ? [
                  `This is to certify that as per the School Admission Register maintained at English Medium Public Higher Secondary School, Bawli, the recorded Date of Birth of <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, student of <strong>${esc(formattedClass)}</strong>, is <strong>${esc(formatDobDisplay(student.dateOfBirth))}</strong>.`,
                  `This Date of Birth Certificate is issued for: <strong>${esc(purpose || "Official Verification")}</strong>.`,
                ]
              : certType === "nodues"
                ? [
                    `This is to certify that <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, studying in <strong>${esc(formattedClass)}</strong> during session <strong>${esc(student.academicYear || "2026-27")}</strong>, has cleared all tuition fees, transport charges, and school dues up to date.`,
                    `Nothing is pending against the student in the Accounts Section. Issued for: <strong>${esc(purpose || "Official Clearance")}</strong>.`,
                  ]
                : [
                    `This is to certify that <strong>${esc(student.studentName)}</strong>, ${pronoun.sonDaughter} Mr. <strong>${esc(student.fatherName)}</strong> and Mrs. <strong>${esc(student.motherName)}</strong>, resident of <strong>${esc(student.address || "Bawli")}</strong>, has been a bonafide student of <strong>${esc(formattedClass)}</strong> at English Medium Public Higher Secondary School, Bawli during session <strong>${esc(student.academicYear || "2026-27")}</strong>.`,
                    `During ${pronoun.hisHer.toLowerCase()} stay in this institution, ${pronoun.hisHer.toLowerCase()} conduct, discipline, and moral character have been found to be <strong>GOOD</strong> and satisfactory.`,
                    `We wish ${pronoun.hisHer.toLowerCase()} every success in all future endeavours.`,
                  ];

    const photoHtml = student.photoData
      ? `<div class="photo-box"><img src="${esc(student.photoData)}" alt="${esc(student.studentName)}" /></div>`
      : "";

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>EMPHSS ${esc(titleText)} — ${esc(student.referenceId)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { background: #ffffff; color: #0F2942; font-family: Arial, Helvetica, sans-serif; }
    .sheet {
      position: relative;
      width: 100%;
      min-height: 274mm;
      border: 5px solid #0F2942;
      padding: 6px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
    }
    .inner {
      position: relative;
      flex: 1;
      border: 2px solid #D97706;
      background: #FFFDF9;
      display: flex;
      flex-direction: column;
    }
    .wm {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      z-index: 0;
    }
    .wm img { width: 320px; height: 320px; object-fit: contain; opacity: 0.045; }
    .hdr {
      background: #0F2942;
      border-bottom: 4px solid #D97706;
      padding: 18px 22px;
      display: flex;
      align-items: center;
      gap: 18px;
      position: relative;
      z-index: 1;
    }
    .hdr img { width: 82px; height: 82px; object-fit: contain; flex-shrink: 0; }
    .hdr-text { flex: 1; text-align: center; }
    .hdr-text h1 { font: 700 18px/1.2 Georgia, serif; color: #FCD34D; letter-spacing: 0.3px; }
    .hdr-text .sub { margin-top: 5px; font-size: 11.5px; font-weight: 700; color: #FFFFFF; }
    .hdr-text .portal { margin-top: 4px; font-size: 9.5px; color: #CBD5E1; }
    .content {
      position: relative;
      z-index: 1;
      flex: 1;
      padding: 20px 28px 18px;
      display: flex;
      flex-direction: column;
    }
    .meta-row { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 700; color: #334155; }
    .title-wrap { margin: 18px auto 20px; }
    .title-pill {
      display: inline-block;
      background: #FEF3C7;
      border: 1.8px solid #D97706;
      color: #0F2942;
      font: 700 17px/1.2 Georgia, serif;
      padding: 10px 28px;
      letter-spacing: 0.5px;
    }
    .particulars-row { display: flex; gap: 16px; align-items: stretch; }
    .part-box { flex: 1; border: 1.2px solid #94A3B8; background: #F8FAFC; }
    .part-hdr { background: #0F2942; color: #FCD34D; font-size: 10px; font-weight: 800; padding: 6px 12px; letter-spacing: 0.5px; }
    .part-rows { padding: 10px 12px; font-size: 11px; line-height: 1.75; }
    .part-rows div { display: flex; gap: 8px; }
    .part-lbl { width: 106px; color: #475569; font-weight: 700; flex-shrink: 0; }
    .part-val { color: #0F2942; font-weight: 800; }
    .photo-box { width: 96px; height: 116px; border: 2px solid #0F2942; background: #fff; padding: 3px; flex-shrink: 0; }
    .photo-box img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
    .salutation { margin-top: 26px; font-size: 13.5px; font-weight: 800; color: #0F2942; letter-spacing: 0.3px; }
    .body-text { margin-top: 14px; font: 400 14.5px/1.85 Georgia, serif; color: #1E293B; }
    .body-text p { margin-bottom: 14px; text-align: justify; }
    .footer-area { margin-top: auto; padding-top: 24px; border-top: 1.2px solid #94A3B8; }
    .sigs { margin-top: 44px; display: flex; justify-content: space-between; }
    .sig { width: 205px; }
    .sig.right { text-align: right; }
    .sig-line { border-top: 1.4px solid #0F2942; padding-top: 6px; font-size: 12px; font-weight: 800; color: #0F2942; }
    .sig-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .foot-note { margin-top: 22px; text-align: center; font-size: 8.8px; color: #64748B; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="inner">
      <div class="wm"><img src="${logoUrl}" alt="" /></div>
      <div class="hdr">
        <img src="${logoUrl}" alt="EMPHSS Crest" />
        <div class="hdr-text">
          <h1>ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL</h1>
          <div class="sub">Bawli &bull; Affiliated with JKBOSE</div>
          <div class="portal">Official Digital Portal: https://emphss.in &nbsp;|&nbsp; Office: 08:30 AM &ndash; 02:00 PM</div>
        </div>
      </div>
      <div class="content">
        <div class="meta-row">
          <span>${refCode ? `Ref. No.: ${esc(refCode)}` : ""}</span>
          <span>Date: ${esc(formatPrettyDate(issueDate))}</span>
        </div>
        <div class="title-wrap"><span class="title-pill">${esc(titleText)}</span></div>
        <div class="particulars-row">
          <div class="part-box">
            <div class="part-hdr">OFFICIAL STUDENT PARTICULARS</div>
            <div class="part-rows">
              <div><span class="part-lbl">Student Name:</span><span class="part-val">${esc(student.studentName)}</span></div>
              <div><span class="part-lbl">Parentage:</span><span class="part-val">${pronoun.sonDaughter} Mr. ${esc(student.fatherName)} &amp; Mrs. ${esc(student.motherName)}</span></div>
              <div><span class="part-lbl">Class &amp; Session:</span><span class="part-val">${esc(formattedClass)}${cleanRollNo ? ` &bull; Roll No: ${esc(cleanRollNo)}` : ""} &bull; Session ${esc(student.academicYear || "2026-27")}</span></div>
              <div><span class="part-lbl">Date of Birth:</span><span class="part-val">${esc(formatDobDisplay(student.dateOfBirth))} &bull; ID: ${esc(student.referenceId)}</span></div>
              ${cleanAdmNo ? `<div><span class="part-lbl">Admission No.:</span><span class="part-val">${esc(cleanAdmNo)}</span></div>` : ""}
            </div>
          </div>
          ${photoHtml}
        </div>
        <div class="salutation">TO WHOMSOEVER IT MAY CONCERN</div>
        <div class="body-text">
          ${paragraphs.map((p) => `<p>${p}</p>`).join("")}
        </div>
        <div class="footer-area">
          <div class="sigs">
            <div class="sig">
              <div class="sig-line">Record Section / Office Seal</div>
              <div class="sig-sub">EMPHSS Bawli</div>
            </div>
            <div class="sig right">
              <div class="sig-line">Principal</div>
              <div class="sig-sub">Mr. Kafayat Hussain &bull; EMPHSS Bawli</div>
            </div>
          </div>
          <div class="foot-note">Digitally generated official certificate &bull; Reference ID: ${esc(student.referenceId)} &bull; https://emphss.in</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    (function () {
      var fired = false;
      function triggerPrint() {
        if (fired) return;
        fired = true;
        setTimeout(function () { window.focus(); window.print(); }, 180);
      }
      var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
      if (imgs.length === 0) { window.onload = triggerPrint; return; }
      var pending = imgs.length;
      function done() { pending--; if (pending <= 0) triggerPrint(); }
      imgs.forEach(function (img) {
        if (img.complete && img.naturalWidth > 0) { done(); }
        else { img.addEventListener('load', done); img.addEventListener('error', done); }
      });
      setTimeout(triggerPrint, 2500);
    })();
  </script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      window.print();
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                    Roll Number (Record Office)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={rollNumberInput}
                    onChange={(e) =>
                      setRollNumberInput(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="e.g. 14"
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                    Admission Number (Register)
                  </label>
                  <input
                    type="text"
                    value={admissionNumberInput}
                    onChange={(e) =>
                      setAdmissionNumberInput(e.target.value.slice(0, 40))
                    }
                    placeholder="e.g. ADM-2026-104 or 1452"
                    className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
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
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-500 uppercase">
                    Issue Date
                  </label>
                  <RoyalDatePicker
                    ariaLabel="Certificate Issue Date"
                    value={issueDate}
                    onChange={setIssueDate}
                    size="sm"
                    align="right"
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
                  Bawli • JKBOSE Affiliated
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

            {(cleanRollNo || cleanAdmNo) && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-[#0F2942]">
                {cleanRollNo && (
                  <span className="rounded-md bg-white px-2 py-0.5 border border-slate-200">
                    Roll No.: {cleanRollNo}
                  </span>
                )}
                {cleanAdmNo && (
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 border border-amber-200 text-amber-950">
                    Admission No.: {cleanAdmNo}
                  </span>
                )}
              </div>
            )}

            <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
              {certType === "bonafide" ? (
                <>
                  This is to certify that{" "}
                  <strong className="text-[#0F2942]">{student.studentName}</strong>,{" "}
                  {pronoun.sonDaughter} Mr. <strong>{student.fatherName}</strong> &amp; Mrs.{" "}
                  <strong>{student.motherName}</strong>, resident of{" "}
                  <strong>{student.address || "Bawli"}</strong>, is a bonafide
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
                  <strong>{student.address || "Bawli"}</strong>, has been a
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
              onClick={handlePrintCertificate}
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
