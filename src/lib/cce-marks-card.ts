import type { CceFaCode } from "./constants";
import type { ExamReportCard } from "../app/api/students/results/route";

const CCE_FA_CODES: readonly CceFaCode[] = ["F1", "F2", "F3", "F4", "F5", "F6"];

const CANONICAL_ORDER = [
  "English",
  "Urdu",
  "Hindi",
  "Math",
  "Mathematics",
  "Science",
  "EVS",
  "Social Science",
  "SST",
  "Arabic",
  "Kashmiri",
  "Computer",
  "Computer Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Botany",
  "Zoology",
  "Political Science",
  "Geography",
  "History",
  "Economics",
  "Physical Education",
];

function isBoardClassLocal(className?: string | null): boolean {
  if (!className) return false;
  const trimmed = className.trim();
  return (
    trimmed === "10th" ||
    trimmed === "11th" ||
    trimmed === "12th" ||
    trimmed.startsWith("11th (") ||
    trimmed.startsWith("12th (")
  );
}

function formatCleanMarkLocal(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function roundGrandTotalLocal(rawTotal: number): number {
  return Math.round(rawTotal);
}

function formatDobLocal(dob?: string | null): string {
  const clean = String(dob || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split("-");
    return `${d}-${m}-${y}`;
  }
  return clean;
}

function sortSubjectsLocal(subjects: string[]): string[] {
  const rank = new Map<string, number>();
  CANONICAL_ORDER.forEach((s, idx) => rank.set(s.toLowerCase(), idx));
  return [...subjects].sort((a, b) => {
    const ra = rank.get(a.trim().toLowerCase()) ?? 999;
    const rb = rank.get(b.trim().toLowerCase()) ?? 999;
    return ra !== rb ? ra - rb : a.localeCompare(b);
  });
}

export interface UnifiedCceAssessmentStatus {
  code: string;
  short: string;
  maxMarks: number;
  isPublished: boolean;
  hasMarks: boolean;
}

export interface UnifiedCceSubjectRow {
  subject: string;
  faCells: Record<CceFaCode, string>;
  faObtained: number;
  faMax: number;
  faEnteredCount: number;
  saCell: string;
  saObtained: number | null;
  saMax: number;
  subjectTotal: number;
  subjectMax: number;
  percentage: number;
  grade: string;
  passed: boolean | null;
}

export interface UnifiedCceMarksCardData {
  session: string;
  isBoard: boolean;
  assessments: UnifiedCceAssessmentStatus[];
  publishedCount: number;
  hasAnyMarks: boolean;
  isFinalComplete: boolean;
  rows: UnifiedCceSubjectRow[];
  rawGrandTotal: number;
  /** Strictly whole integer — decimals never appear in Grand Total (e.g. 168.5 -> 169) */
  grandTotal: number;
  grandMax: number;
  overallPercentage: number;
  overallGrade: string;
  resultStatus: "PASSED" | "NEEDS IMPROVEMENT" | "IN PROGRESS";
  preBoardExam: ExamReportCard | null;
}

function gradeForPct(pct: number): string {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 33) return "D";
  return "E";
}

function remarkForCce(pct: number, status: UnifiedCceMarksCardData["resultStatus"]): string {
  if (status === "IN PROGRESS") {
    return "Progressive CCE Report — Updates Automatically as Each Assessment Is Published";
  }
  if (status === "NEEDS IMPROVEMENT") return "Needs Focused Revision & Improvement";
  if (pct >= 90) return "Outstanding Excellence • Keep Shining!";
  if (pct >= 80) return "Excellent Academic Performance";
  if (pct >= 70) return "Very Good Performance • Keep Working Hard";
  if (pct >= 60) return "Good Performance • Aim Higher";
  return "Satisfactory • Passed Examination";
}

/**
 * Merges all published (or staff-previewed) F1–F6 + SA award rolls for a student
 * into a single progressive Unified Marks Card:
 * - Decimals are preserved in F1–F6, FA Total (out of 30), SA (out of 70), and Subject Total (out of 100)
 * - Grand Total is strictly rounded to the nearest whole integer (e.g. 168.5 -> 169)
 */
export function buildUnifiedCceMarksCard(
  exams: ExamReportCard[],
  defaultSubjects: string[],
  session: string,
  className?: string | null
): UnifiedCceMarksCardData {
  const isBoard = isBoardClassLocal(className);
  const byCode = new Map<string, ExamReportCard>();
  for (const ex of exams) {
    byCode.set(ex.examName.toUpperCase(), ex);
  }

  const assessments: UnifiedCceAssessmentStatus[] = [
    ...CCE_FA_CODES.map((code) => {
      const ex = byCode.get(code);
      return {
        code,
        short: code,
        maxMarks: ex?.maxMarksPerSubject ?? 5,
        isPublished: Boolean(ex?.isPublished),
        hasMarks: (ex?.enteredCount ?? 0) > 0,
      };
    }),
    ...(isBoard
      ? [
          {
            code: "Pre-Board",
            short: "Pre-Board",
            maxMarks: byCode.get("PRE-BOARD")?.maxMarksPerSubject ?? 80,
            isPublished: Boolean(byCode.get("PRE-BOARD")?.isPublished),
            hasMarks: (byCode.get("PRE-BOARD")?.enteredCount ?? 0) > 0,
          },
        ]
      : [
          {
            code: "SA",
            short: "SA",
            maxMarks: byCode.get("SA")?.maxMarksPerSubject ?? 70,
            isPublished: Boolean(byCode.get("SA")?.isPublished),
            hasMarks: (byCode.get("SA")?.enteredCount ?? 0) > 0,
          },
        ]),
  ];

  // Collect only subjects that actually have entered marks in at least one F1–F6 or SA roll
  const relevantCodes = [...CCE_FA_CODES, ...(isBoard ? [] : ["SA" as const])];
  const seenSubjects = new Set<string>();
  for (const code of relevantCodes) {
    const ex = byCode.get(code.toUpperCase());
    if (!ex) continue;
    for (const s of ex.subjects) {
      if (s.rawMark && s.rawMark !== "—") {
        seenSubjects.add(s.subject);
      }
    }
  }

  const orderedSubjects =
    seenSubjects.size > 0
      ? sortSubjectsLocal(Array.from(seenSubjects))
      : sortSubjectsLocal(defaultSubjects);

  const saRoll = isBoard ? undefined : byCode.get("SA");
  const isFinalComplete = Boolean(
    !isBoard && saRoll && saRoll.enteredCount > 0 && saRoll.isPublished
  );

  let rawGrandTotal = 0;
  let grandMax = 0;
  let anySubjectFailed = false;
  let anyMarksAtAll = false;

  const rows: UnifiedCceSubjectRow[] = orderedSubjects.map((subject) => {
    const faCells: Record<CceFaCode, string> = {
      F1: "—",
      F2: "—",
      F3: "—",
      F4: "—",
      F5: "—",
      F6: "—",
    };
    let faObtained = 0;
    let faMax = 0;
    let faEnteredCount = 0;

    for (const code of CCE_FA_CODES) {
      const ex = byCode.get(code);
      const item = ex?.subjects.find((s) => s.subject === subject);
      if (item && item.rawMark && item.rawMark !== "—") {
        faCells[code] = item.rawMark;
        faEnteredCount += 1;
        anyMarksAtAll = true;
        faMax += item.maxMarks;
        if (item.numericMark !== null) {
          faObtained = Math.round((faObtained + item.numericMark) * 100) / 100;
        }
      }
    }

    let saCell = "—";
    let saObtained: number | null = null;
    let saMax = 0;
    let saPassed: boolean | null = null;

    if (saRoll) {
      const saItem = saRoll.subjects.find((s) => s.subject === subject);
      if (saItem && saItem.rawMark && saItem.rawMark !== "—") {
        saCell = saItem.rawMark;
        saMax = saItem.maxMarks;
        saObtained = saItem.numericMark ?? 0;
        saPassed = saItem.passed;
        anyMarksAtAll = true;
      }
    }

    const subjectTotal =
      Math.round((faObtained + (saObtained ?? 0)) * 100) / 100;
    const subjectMax = faMax + saMax;
    const percentage =
      subjectMax > 0
        ? Number(((subjectTotal / subjectMax) * 100).toFixed(2))
        : 0;
    const grade = subjectMax > 0 ? gradeForPct(percentage) : "—";

    let passed: boolean | null = null;
    if (subjectMax > 0) {
      if (saRoll && saMax > 0) {
        passed = saPassed !== false && percentage >= 33;
      } else {
        passed = percentage >= 33;
      }
      if (passed === false) anySubjectFailed = true;
      rawGrandTotal = Math.round((rawGrandTotal + subjectTotal) * 100) / 100;
      grandMax += subjectMax;
    }

    return {
      subject,
      faCells,
      faObtained,
      faMax,
      faEnteredCount,
      saCell,
      saObtained,
      saMax,
      subjectTotal,
      subjectMax,
      percentage,
      grade,
      passed,
    };
  });

  const grandTotal = roundGrandTotalLocal(rawGrandTotal);
  const overallPercentage =
    grandMax > 0 ? Number(((grandTotal / grandMax) * 100).toFixed(2)) : 0;
  const overallGrade = grandMax > 0 ? gradeForPct(overallPercentage) : "—";

  const resultStatus: UnifiedCceMarksCardData["resultStatus"] = !anyMarksAtAll
    ? "IN PROGRESS"
    : !isFinalComplete && !isBoard
      ? "IN PROGRESS"
      : anySubjectFailed
        ? "NEEDS IMPROVEMENT"
        : "PASSED";

  const publishedCount = assessments.filter((a) => a.hasMarks).length;

  return {
    session,
    isBoard,
    assessments,
    publishedCount,
    hasAnyMarks: anyMarksAtAll,
    isFinalComplete,
    rows,
    rawGrandTotal,
    grandTotal,
    grandMax,
    overallPercentage,
    overallGrade,
    resultStatus,
    preBoardExam: byCode.get("PRE-BOARD") ?? null,
  };
}

export interface UnifiedCceStudentHeader {
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  dateOfBirth: string;
  currentClass: string;
  photoData: string | null;
}

function esc(v: string | number | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildUnifiedCcePrintHtml(
  student: UnifiedCceStudentHeader,
  card: UnifiedCceMarksCardData,
  qrDataUrl: string,
  origin: string
): string {
  const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;
  const issuedDate = new Date().toLocaleDateString("en-GB").replace(/\//g, "-");
  const remark = remarkForCce(card.overallPercentage, card.resultStatus);
  const titleBadge = card.isFinalComplete
    ? `FINAL STATEMENT OF MARKS (CCE) — SESSION ${card.session}`
    : `PROGRESSIVE CCE STATEMENT OF MARKS — SESSION ${card.session}`;

  const rowsHtml = card.rows
    .map((r, idx) => {
      const faTotalLabel =
        r.faMax > 0 ? `${formatCleanMarkLocal(r.faObtained)}/${r.faMax}` : "—";
      const totalLabel =
        r.subjectMax > 0
          ? `${formatCleanMarkLocal(r.subjectTotal)}/${r.subjectMax}`
          : "—";
      return `<tr class="${idx % 2 === 1 ? "alt" : ""}">
        <td class="sub">${esc(r.subject)}</td>
        <td>${esc(r.faCells.F1)}</td>
        <td>${esc(r.faCells.F2)}</td>
        <td>${esc(r.faCells.F3)}</td>
        <td>${esc(r.faCells.F4)}</td>
        <td>${esc(r.faCells.F5)}</td>
        <td>${esc(r.faCells.F6)}</td>
        <td class="fa-sum">${esc(faTotalLabel)}</td>
        ${card.isBoard ? "" : `<td class="sa-col">${esc(r.saCell)}</td>`}
        <td class="tot-col">${esc(totalLabel)}</td>
        <td><span class="grd">${esc(r.grade)}</span></td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(student.referenceId || student.studentName)} — CCE Marks Card (${esc(card.session)})</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { background: #fff; color: #0F2942; font-family: "Segoe UI", Arial, sans-serif; }
    .outer { border: 4px solid #0F2942; padding: 4px; background: #FFFDF9; }
    .inner { border: 1.8px solid #F59E0B; padding: 12px 16px; }
    .hdr { background: linear-gradient(135deg, #071829, #0F2942 60%, #163B5E); color: #fff; padding: 12px 18px; border-bottom: 3.5px solid #F59E0B; display: flex; align-items: center; justify-content: space-between; gap: 14px; }
    .hdr-left { display: flex; align-items: center; gap: 12px; }
    .hdr img { width: 58px; height: 58px; object-fit: contain; }
    .hdr h1 { font-size: 17px; font-weight: 800; letter-spacing: 0.2px; }
    .hdr .loc { font-size: 11px; color: #CBD5E1; margin-top: 2px; }
    .hdr .pill { display: inline-block; margin-top: 5px; background: #F59E0B; color: #071829; font-size: 10px; font-weight: 800; padding: 2px 10px; border-radius: 5px; }
    .id-box { border: 1px solid rgba(245,158,11,0.55); background: rgba(255,255,255,0.08); border-radius: 8px; padding: 6px 12px; text-align: right; }
    .id-box small { display: block; font-size: 8.5px; color: #FDE68A; font-weight: 700; text-transform: uppercase; }
    .id-box strong { font-size: 14px; }
    .stu-strip { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 14px; margin: 10px 0; }
    .stu-info { display: flex; align-items: center; gap: 12px; }
    .stu-info img { width: 54px; height: 64px; object-fit: cover; object-position: top; border: 2px solid #0F2942; border-radius: 8px; }
    .stu-info h2 { font-size: 15px; font-weight: 800; }
    .stu-meta { font-size: 11px; color: #334155; margin-top: 2px; }
    .score-box { background: #0F2942; color: #fff; border-radius: 8px; padding: 8px 14px; text-align: center; min-width: 148px; }
    .score-box small { font-size: 9px; color: #FDE68A; font-weight: 800; text-transform: uppercase; display: block; }
    .score-box strong { font-size: 20px; display: block; line-height: 1.15; }
    .score-box span { font-size: 10.5px; color: #E2E8F0; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    thead th { background: #0F2942; color: #FDE68A; padding: 7px 6px; text-align: center; font-weight: 800; border: 1px solid #1E3A5F; }
    thead th.sub { text-align: left; padding-left: 10px; }
    tbody td { padding: 6.5px 6px; text-align: center; border: 1px solid #CBD5E1; font-weight: 600; }
    tbody tr.alt { background: #F8FAFC; }
    tbody td.sub { text-align: left; padding-left: 10px; font-weight: 800; color: #0F2942; }
    .fa-sum { background: #EFF6FF; color: #1E3A8A; font-weight: 800; }
    .sa-col { background: #FEFCE8; color: #854D0E; font-weight: 800; }
    .tot-col { font-weight: 800; color: #0F2942; }
    .grd { display: inline-block; background: #FEF3C7; border: 1px solid #F59E0B; color: #92400E; font-weight: 800; padding: 1px 7px; border-radius: 5px; font-size: 10.5px; }
    tfoot td { background: #FEF3C7; border: 1.5px solid #F59E0B; padding: 8px 10px; font-weight: 800; font-size: 12px; color: #0F2942; }
    .remark { margin-top: 8px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 6px 12px; font-size: 11px; font-weight: 700; }
    .bottom { margin-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; gap: 14px; }
    .qr { display: flex; align-items: center; gap: 8px; border: 1px solid #CBD5E1; border-radius: 8px; padding: 6px 10px; background: #F8FAFC; }
    .qr img { width: 58px; height: 58px; image-rendering: pixelated; }
    .sigs { flex: 1; display: flex; justify-content: space-around; text-align: center; padding-top: 26px; }
    .sig { width: 165px; border-top: 1.2px solid #64748B; padding-top: 4px; font-size: 11px; font-weight: 800; }
    .sig small { display: block; font-size: 9.5px; font-weight: 600; color: #64748B; }
    .foot { margin-top: 10px; background: #0F2942; color: #FDE68A; padding: 5px 12px; font-size: 9.5px; font-weight: 700; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="outer"><div class="inner">
    <div class="hdr">
      <div class="hdr-left">
        <img src="${esc(logoUrl)}" alt="EMPHSS Crest" />
        <div>
          <h1>English Medium Public Higher Secondary School</h1>
          <div class="loc">Bawli &bull; Academic Session ${esc(card.session)}</div>
          <span class="pill">${esc(titleBadge)}</span>
        </div>
      </div>
      <div class="id-box">
        <small>${student.referenceId ? "Student ID" : "Roll Number"}</small>
        <strong>${esc(student.referenceId || `Roll #${student.rollNumber ?? "-"}`)}</strong>
      </div>
    </div>

    <div class="stu-strip">
      <div class="stu-info">
        ${student.photoData ? `<img src="${esc(student.photoData)}" alt="${esc(student.studentName)}" />` : ""}
        <div>
          <h2>${esc(student.studentName)}</h2>
          <div class="stu-meta">
            Class: <strong>${esc(student.currentClass)}</strong> &bull;
            Roll No: <strong>${esc(student.rollNumber ?? "-")}</strong>
            ${student.fatherName ? ` &bull; Father: <strong>${esc(student.fatherName)}</strong>` : ""}
            ${student.motherName ? ` &bull; Mother: <strong>${esc(student.motherName)}</strong>` : ""}
            ${student.dateOfBirth ? ` &bull; DOB: <strong>${esc(formatDobLocal(student.dateOfBirth))}</strong>` : ""}
          </div>
        </div>
      </div>
      <div class="score-box">
        <small>Overall Percentage</small>
        <strong>${card.overallPercentage}%</strong>
        <span>Grand Total: ${card.grandTotal} / ${card.grandMax} &bull; Grade ${esc(card.overallGrade)}</span>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="sub">Subject</th>
          <th>F1<br/><small>(5)</small></th>
          <th>F2<br/><small>(5)</small></th>
          <th>F3<br/><small>(5)</small></th>
          <th>F4<br/><small>(5)</small></th>
          <th>F5<br/><small>(5)</small></th>
          <th>F6<br/><small>(5)</small></th>
          <th>FA Total<br/><small>(30)</small></th>
          ${card.isBoard ? "" : `<th>SA<br/><small>(70)</small></th>`}
          <th>Total<br/><small>(${card.isBoard ? "30" : "100"})</small></th>
          <th>Grade</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="${card.isBoard ? 8 : 9}">GRAND TOTAL &amp; OVERALL RESULT (Rounded to Whole Integer)</td>
          <td style="text-align:center;">${card.grandTotal} / ${card.grandMax} (${card.overallPercentage}%)</td>
          <td style="text-align:center;">${esc(card.overallGrade)} &bull; ${esc(card.resultStatus)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="remark">PRINCIPAL'S REMARK: ${esc(remark)}</div>

    <div class="bottom">
      <div class="qr">
        ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR" />` : ""}
        <div style="font-size:9.5px;line-height:1.35;"><strong>SCAN TO VERIFY</strong><br/>100% Authentic<br/>EMPHSS Digital Record</div>
      </div>
      <div class="sigs">
        <div class="sig">Class Form Teacher<small>Class ${esc(student.currentClass)} &bull; EMPHSS</small></div>
        <div class="sig">Examination Cell<small>EMPHSS Bawli</small></div>
        <div class="sig">Mr. Kafayat Hussain<small>Principal &bull; EMPHSS Bawli</small></div>
      </div>
    </div>

    <div class="foot">
      <span>★ OFFICIAL CCE DIGITAL MARKS CERTIFICATE &bull; EMPHSS BAWLI</span>
      <span>Issued: ${esc(issuedDate)}</span>
    </div>
  </div></div>
  <script>
    (function(){
      var done=false;
      function go(){if(done)return;done=true;setTimeout(function(){window.focus();window.print();},180);}
      var imgs=Array.prototype.slice.call(document.querySelectorAll('img'));
      if(!imgs.length){window.onload=go;return;}
      var left=imgs.length;
      function tick(){left--;if(left<=0)go();}
      imgs.forEach(function(im){if(im.complete&&im.naturalWidth>0)tick();else{im.addEventListener('load',tick);im.addEventListener('error',tick);}});
      setTimeout(go,2000);
    })();
  </script>
</body>
</html>`;
}
