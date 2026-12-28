"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  EyeOff,
  Loader2,
  Pencil,
  Printer,
  Save,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  getCurrentAcademicSession,
  getDefaultMarksForExam,
  getExamOptionsForSession,
  isCceSession,
  parseClassSelection,
} from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";

const SCHOOL_NAME = "English Medium Public Higher Secondary School, Bawli";
const SCHOOL_CREST = "/emphss-crest-v3.png?v=5";

function escapeHtml(val: string | number | null | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface AwardRollStudent {
  id: string;
  manualDbId?: string;
  isManual?: boolean;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  subjects: string;
}

export function AwardRollClient({
  formTeacherClass,
  readOnly = false,
}: {
  formTeacherClass: string;
  readOnly?: boolean;
}) {
  const { baseClass, subOption } = parseClassSelection(formTeacherClass);
  const fixedSection = subOption.startsWith("Section ");
  const classLabel = fixedSection ? baseClass : formTeacherClass;
  const [examName, setExamName] = useState("");
  const [savedExamStatuses, setSavedExamStatuses] = useState<
    Array<{ examName: string; isPublished: boolean; hasMarks: boolean }>
  >([]);
  const [section, setSection] = useState("A");
  const [maxMarks, setMaxMarks] = useState(50);
  const [maxMarksInput, setMaxMarksInput] = useState("50");
  const [passMarks, setPassMarks] = useState(17);
  const [passMarksInput, setPassMarksInput] = useState("17");
  const [sessionName, setSessionName] = useState(() =>
    getCurrentAcademicSession()
  );
  const [selectedSession, setSelectedSession] = useState<string>("");
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [students, setStudents] = useState<AwardRollStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, Record<string, string>>>(
    {}
  );
  const [isPublished, setIsPublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [blankPrintMode, setBlankPrintMode] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  // Manual Unregistered Student Entry State (for students without an online ID Card)
  const [showManualForm, setShowManualForm] = useState(false);
  const [editingManualId, setEditingManualId] = useState<string>("");
  const [manualRoll, setManualRoll] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualFather, setManualFather] = useState("");
  const [manualBusy, setManualBusy] = useState(false);

  function suggestNextRollNumber(list: AwardRollStudent[]): string {
    const used = new Set(list.map((s) => s.rollNumber));
    let r = 1;
    while (used.has(r) && r < 500) r += 1;
    return String(r);
  }

  async function handleSaveManualStudent(e: React.FormEvent) {
    e.preventDefault();
    setManualBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/teacher/award-roll", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: formTeacherClass,
          manualDbId: editingManualId || undefined,
          rollNumber: manualRoll,
          studentName: manualName,
          fatherName: manualFather,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to add student manually.");
        return;
      }
      const savedStu: AwardRollStudent = data.student;
      setStudents((prev) => {
        const filtered = prev.filter((p) => p.id !== savedStu.id);
        const next = [...filtered, savedStu].sort((a, b) => {
          const rA = Number(a.rollNumber) || 0;
          const rB = Number(b.rollNumber) || 0;
          if (rA !== rB) return rA - rB;
          return a.studentName.localeCompare(b.studentName);
        });
        setManualRoll(suggestNextRollNumber(next));
        return next;
      });
      setManualName("");
      setManualFather("");
      if (editingManualId) {
        setEditingManualId("");
        setShowManualForm(false);
        setSavedMsg(`Updated Roll No. ${savedStu.rollNumber} — ${savedStu.studentName}.`);
      } else {
        setSavedMsg(
          `Added Roll No. ${savedStu.rollNumber} — ${savedStu.studentName} to Class ${formTeacherClass} Award Roll! Now enter their marks and click Save Draft.`
        );
      }
    } catch {
      setError("Network error while saving manual student.");
    } finally {
      setManualBusy(false);
    }
  }

  async function handleDeleteManualStudent(stu: AwardRollStudent) {
    if (!stu.manualDbId) return;
    if (
      !window.confirm(
        `Remove manual entry "${stu.studentName}" (Roll No. ${stu.rollNumber}) from Class ${formTeacherClass} Award Roll?`
      )
    ) {
      return;
    }
    setManualBusy(true);
    try {
      const res = await fetch(
        `/api/teacher/award-roll?manualDbId=${encodeURIComponent(stu.manualDbId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setStudents((prev) => prev.filter((p) => p.id !== stu.id));
        setSavedMsg(`Removed manual entry "${stu.studentName}".`);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Unable to remove manual entry.");
      }
    } finally {
      setManualBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadRoll() {
      setLoading(true);
      setStudents([]);
      setMarks({});
      setAvailableSubjects([]);
      setError("");
      setSavedMsg("");
      try {
        const sessionQuery = selectedSession
          ? `&session=${encodeURIComponent(selectedSession)}`
          : "";
        const examQuery = examName
          ? `&examName=${encodeURIComponent(examName)}`
          : "";
        const res = await fetch(
          `/api/teacher/award-roll?className=${encodeURIComponent(
            formTeacherClass
          )}${examQuery}${sessionQuery}`
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load Award Roll.");
          setLoading(false);
          return;
        }
        const resolvedExam = data.examName || examName || "U3";
        if (resolvedExam !== examName) {
          setExamName(resolvedExam);
        }
        const defaultsForExam = getDefaultMarksForExam(resolvedExam);
        const loadedMax = Number(data.maxMarksPerSubject) || defaultsForExam.maxMarks;
        const loadedPass =
          Number(data.passMarksPerSubject) || Math.ceil(loadedMax * 0.33);
        const resolvedSession = data.session || getCurrentAcademicSession();
        setSessionName(resolvedSession);
        if (Array.isArray(data.savedExams)) {
          setSavedExamStatuses(data.savedExams);
        }
        if (Array.isArray(data.availableSessions) && data.availableSessions.length > 0) {
          setAvailableSessions(data.availableSessions);
        } else {
          setAvailableSessions([resolvedSession]);
        }
        setSection(data.section || "A");
        setMaxMarks(loadedMax);
        setMaxMarksInput(String(loadedMax));
        setPassMarks(loadedPass);
        setPassMarksInput(String(loadedPass));
        const loadedSubjects: string[] = data.subjects || [];
        const loadedAvailable: string[] =
          Array.isArray(data.availableSubjects) && data.availableSubjects.length > 0
            ? data.availableSubjects
            : loadedSubjects;
        setAvailableSubjects(loadedAvailable);
        setSubjects(loadedSubjects);
        setStudents(data.students || []);
        setMarks(data.marks || {});
        setIsPublished(Boolean(data.isPublished));
      } catch {
        if (active) setError("Network error while loading Award Roll.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRoll();
    return () => {
      active = false;
    };
  }, [formTeacherClass, examName, selectedSession]);

  function toggleSubject(sub: string) {
    setSavedMsg("");
    setSubjects((prev) => {
      if (prev.includes(sub)) {
        if (prev.length <= 1) return prev; // keep at least 1 subject active
        return prev.filter((s) => s !== sub);
      }
      const nextSet = new Set([...prev, sub]);
      return availableSubjects.filter((s) => nextSet.has(s));
    });
  }

  function handleMarkChange(studentId: string, subject: string, raw: string) {
    const val = raw.toUpperCase().trim();
    if (val !== "" && val !== "A" && val !== "AB") {
      if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{0,2})$/.test(val)) {
        return;
      }
      const num = Number(val);
      if (val !== "." && (Number.isNaN(num) || num < 0 || num > maxMarks)) {
        return;
      }
    }
    setSavedMsg("");
    setMarks((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [subject]: val,
      },
    }));
  }

  async function handleSaveDraft(publishAction?: "publish" | "unpublish") {
    if (publishAction) {
      const confirmText =
        publishAction === "publish"
          ? `Publish Class ${formTeacherClass} (${examName}) Result Cards to all students now? Students will immediately see their marks and receive a notification.`
          : `Unpublish Class ${formTeacherClass} (${examName}) Result Cards? Students will see "Result Not Declared Yet" until you publish again.`;
      if (!window.confirm(confirmText)) return;
      setPublishing(true);
    } else {
      setSaving(true);
    }
    setError("");
    setSavedMsg("");
    try {
      const res = await fetch("/api/teacher/award-roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: formTeacherClass,
          examName,
          session: sessionName,
          section,
          maxMarksPerSubject: maxMarks,
          passMarksPerSubject: passMarks,
          subjects,
          marks,
          publishAction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save Award Roll.");
        return;
      }
      if (data.awardRoll) {
        const nextPub = Boolean(data.awardRoll.isPublished);
        setIsPublished(nextPub);
        setSavedExamStatuses((prev) => {
          const rest = prev.filter((item) => item.examName !== examName);
          return [...rest, { examName, isPublished: nextPub, hasMarks: true }];
        });
      }
      if (publishAction === "publish") {
        setSavedMsg(
          `🎉 Class ${formTeacherClass} (${examName}) Result Published! Every student of Class ${formTeacherClass} can now view & download their official Marks Card.`
        );
      } else if (publishAction === "unpublish") {
        setSavedMsg(
          `Class ${formTeacherClass} (${examName}) Result is now hidden (Draft Mode). Students will see "Result Not Declared Yet".`
        );
      } else {
        setSavedMsg(
          `Draft saved for Class ${formTeacherClass} (${examName})!${
            isPublished
              ? " (Live Published Result cards also updated)"
              : " (Not visible to students until you tap Publish Result)"
          }`
        );
      }
    } catch {
      setError("Network error while saving Award Roll.");
    } finally {
      setSaving(false);
      setPublishing(false);
    }
  }

  // In Principal / Read-Only view, show ONLY subjects that actually have marks entered
  // (so unchecked/empty subjects like Computer never inflate Total Marks or show blank columns).
  const displaySubjects = useMemo(() => {
    if (!readOnly || students.length === 0) return subjects;
    const withMarks = subjects.filter((sub) =>
      students.some((stu) => (marks[stu.id]?.[sub] || "").trim() !== "")
    );
    return withMarks.length > 0 ? withMarks : subjects;
  }, [readOnly, students, subjects, marks]);

  const totalMaxPerStudent = displaySubjects.length * maxMarks;

  // Calculations for each student and class summary
  const summary = useMemo(() => {
    const passThreshold = passMarks;
    const subjectStats = displaySubjects.map((sub) => {
      let sum = 0;
      let passed = 0;
      let entered = 0;

      for (const stu of students) {
        const raw = (marks[stu.id]?.[sub] || "").trim().toUpperCase();
        if (raw === "AB") {
          entered += 1;
        } else if (raw !== "") {
          const n = Number(raw);
          if (!Number.isNaN(n)) {
            entered += 1;
            sum += n;
            if (n >= passThreshold) passed += 1;
          }
        }
      }

      const avgPct =
        entered > 0 && maxMarks > 0
          ? ((sum / (entered * maxMarks)) * 100).toFixed(2)
          : "0.00";
      const passPct =
        entered > 0 ? ((passed / entered) * 100).toFixed(2) : "0.00";

      return {
        subject: sub,
        avgPct: Number(avgPct),
        passPct: Number(passPct),
        entered,
      };
    });

    let totalObtainedAll = 0;
    let totalMaxAll = 0;

    for (const stu of students) {
      for (const sub of displaySubjects) {
        const raw = (marks[stu.id]?.[sub] || "").trim().toUpperCase();
        if (raw !== "" && raw !== "AB") {
          const n = Number(raw);
          if (!Number.isNaN(n)) {
            totalObtainedAll += n;
            totalMaxAll += maxMarks;
          }
        } else if (raw === "AB") {
          totalMaxAll += maxMarks;
        }
      }
    }

    const overallPct =
      totalMaxAll > 0 ? ((totalObtainedAll / totalMaxAll) * 100).toFixed(2) : "0.00";

    const enteredSubjects = subjectStats.filter((s) => s.entered > 0);
    const bestSubject =
      enteredSubjects.length > 0
        ? enteredSubjects.reduce((a, b) => (b.avgPct > a.avgPct ? b : a)).subject
        : "-";
    const lowestSubject =
      enteredSubjects.length > 0
        ? enteredSubjects.reduce((a, b) => (b.avgPct < a.avgPct ? b : a)).subject
        : "-";

    return {
      subjectStats,
      totalObtainedAll,
      totalMaxAll,
      overallPct,
      bestSubject,
      lowestSubject,
    };
  }, [students, displaySubjects, marks, maxMarks, passMarks]);

  function handlePrintAwardRoll() {
    if (typeof window === "undefined" || students.length === 0) return;

    const subjectHeadersHtml = displaySubjects
      .map(
        (sub) =>
          `<th class="num-col"><div>${escapeHtml(sub)}</div><div class="sub-mm">MM ${escapeHtml(maxMarks)}</div></th>`
      )
      .join("");

    const rowsHtml = students
      .map((stu, idx) => {
        let rowSum = 0;
        let hasAnyMark = false;
        for (const sub of displaySubjects) {
          const raw = (marks[stu.id]?.[sub] || "").trim();
          if (raw !== "" && raw !== "AB") {
            const n = Number(raw);
            if (!Number.isNaN(n)) {
              rowSum += n;
              hasAnyMark = true;
            }
          }
        }
        const rowPct =
          hasAnyMark && totalMaxPerStudent > 0
            ? `${((rowSum / totalMaxPerStudent) * 100).toFixed(2)}%`
            : "";

        const marksCells = displaySubjects
          .map((sub) => {
            const val = blankPrintMode ? "" : (marks[stu.id]?.[sub] ?? "").trim();
            return `<td class="num-col mark-cell">${escapeHtml(val)}</td>`;
          })
          .join("");

        return `<tr>
          <td class="roll-col">${escapeHtml(stu.rollNumber || idx + 1)}</td>
          <td class="name-col">${escapeHtml(stu.studentName)}</td>
          <td class="parent-col">${escapeHtml(stu.fatherName)}</td>
          ${marksCells}
          <td class="num-col bold">${blankPrintMode ? "" : hasAnyMark ? `${rowSum} / ${totalMaxPerStudent}` : ""}</td>
          <td class="num-col bold">${blankPrintMode ? "" : escapeHtml(rowPct)}</td>
        </tr>`;
      })
      .join("");

    const statsRowsHtml = blankPrintMode
      ? ""
      : `<tr class="stat-row">
          <td colspan="3" class="stat-label">Pass Percentage (%)</td>
          ${summary.subjectStats
            .map(
              (st) =>
                `<td class="num-col">${st.entered > 0 ? `${st.passPct.toFixed(2)}%` : "-"}</td>`
            )
            .join("")}
          <td colspan="2"></td>
        </tr>
        <tr class="stat-row">
          <td colspan="3" class="stat-label">Subject Average (%)</td>
          ${summary.subjectStats
            .map(
              (st) =>
                `<td class="num-col">${st.entered > 0 ? `${st.avgPct.toFixed(2)}%` : "-"}</td>`
            )
            .join("")}
          <td colspan="2"></td>
        </tr>`;

    const summaryBoxHtml = blankPrintMode
      ? ""
      : `<div class="summary-grid">
          <div><span class="s-lbl">Total Students</span><span class="s-val">${students.length}</span></div>
          <div><span class="s-lbl">Marks Obtained / Max</span><span class="s-val">${summary.totalObtainedAll} / ${summary.totalMaxAll}</span></div>
          <div><span class="s-lbl">Overall Class %</span><span class="s-val">${escapeHtml(summary.overallPct)}%</span></div>
          <div><span class="s-lbl">Best Subject</span><span class="s-val">${escapeHtml(summary.bestSubject)}</span></div>
          <div><span class="s-lbl">Lowest Subject</span><span class="s-val">${escapeHtml(summary.lowestSubject)}</span></div>
        </div>`;

    const title = `EMPHSS Award Roll — Class ${formTeacherClass} (${examName} • ${sessionName})`;
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; color: #000000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      background: #ffffff;
      color: #000000;
      font-size: 11px;
      line-height: 1.3;
    }
    .sheet-header {
      margin-bottom: 10px;
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding-bottom: 7px;
      border-bottom: 2.5px double #000000;
    }
    .header-crest {
      width: 56px;
      height: 56px;
      object-fit: contain;
      filter: none !important;
      flex-shrink: 0;
      display: block;
    }
    .header-title-stack {
      text-align: center;
    }
    .header-title-stack h1 {
      font: 700 21px/1.15 "Times New Roman", Georgia, serif;
      letter-spacing: 0.4px;
      white-space: nowrap;
      text-transform: uppercase;
      color: #000000;
    }
    .award-badge-wrap {
      margin-top: 5px;
      text-align: center;
    }
    .award-badge {
      display: inline-block;
      border: 1.5px solid #000000;
      padding: 2px 16px;
      font: 800 10.5px/1.25 "Segoe UI", Arial, Helvetica, sans-serif;
      letter-spacing: 1.6px;
      text-transform: uppercase;
      background: #ffffff;
    }
    .meta-bar {
      margin-top: 7px;
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      border: 1.5px solid #000000;
      background: #ffffff;
    }
    .meta-cell {
      padding: 4px 6px;
      border-right: 1px solid #000000;
      text-align: center;
    }
    .meta-cell:last-child {
      border-right: none;
    }
    .meta-lbl {
      display: block;
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-transform: uppercase;
    }
    .meta-val {
      display: block;
      margin-top: 1px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000000;
      table-layout: auto;
    }
    thead {
      display: table-header-group;
    }
    tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    th, td {
      border: 1px solid #000000;
      padding: 4px 6px;
      background: #ffffff;
      vertical-align: middle;
    }
    th {
      font-weight: 800;
      font-size: 10px;
      text-align: center;
    }
    .sub-mm {
      font-size: 9px;
      font-weight: 700;
      margin-top: 1px;
    }
    .roll-col {
      width: 44px;
      text-align: center;
      font-weight: 700;
    }
    .name-col {
      text-align: left;
      font-weight: 700;
      min-width: 125px;
    }
    .parent-col {
      text-align: left;
      font-weight: 500;
      min-width: 120px;
    }
    .num-col {
      text-align: center;
      min-width: 46px;
    }
    .mark-cell {
      font-weight: 700;
      height: 22px;
    }
    .bold {
      font-weight: 800;
    }
    .stat-row td {
      font-weight: 800;
      padding: 5px 6px;
    }
    .stat-label {
      text-align: right;
    }
    .summary-grid {
      margin-top: 12px;
      border: 1.5px solid #000000;
      padding: 8px 12px;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .s-lbl {
      display: block;
      font-size: 9.5px;
      font-weight: 600;
    }
    .s-val {
      display: block;
      font-size: 11px;
      font-weight: 800;
      margin-top: 2px;
    }
    .signatures {
      margin-top: 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 8px;
      font-size: 11px;
      font-weight: 800;
      page-break-inside: avoid;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="sheet-header">
    <div class="header-top">
      <img class="header-crest" src="${escapeHtml(new URL(SCHOOL_CREST, window.location.origin).href)}" alt="EMPHSS Crest" />
      <div class="header-title-stack">
        <h1>${escapeHtml(SCHOOL_NAME)}</h1>
        <div class="award-badge-wrap">
          <span class="award-badge">Official Award Roll</span>
        </div>
      </div>
    </div>
    <div class="meta-bar">
      <div class="meta-cell"><span class="meta-lbl">Class</span><span class="meta-val">${escapeHtml(classLabel)}</span></div>
      <div class="meta-cell"><span class="meta-lbl">Section</span><span class="meta-val">${escapeHtml(section)}</span></div>
      <div class="meta-cell"><span class="meta-lbl">Examination</span><span class="meta-val">${escapeHtml(examName)}</span></div>
      <div class="meta-cell"><span class="meta-lbl">Session</span><span class="meta-val">${escapeHtml(sessionName)}</span></div>
      <div class="meta-cell"><span class="meta-lbl">Max Marks</span><span class="meta-val">${escapeHtml(maxMarks)}</span></div>
      <div class="meta-cell"><span class="meta-lbl">Pass Marks</span><span class="meta-val">${escapeHtml(passMarks)}</span></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="roll-col">Roll No.</th>
        <th class="name-col">Student Name</th>
        <th class="parent-col">Parentage</th>
        ${subjectHeadersHtml}
        <th class="num-col"><div>Total Marks</div><div class="sub-mm">MM ${escapeHtml(totalMaxPerStudent)}</div></th>
        <th class="num-col"><div>Percentage</div><div class="sub-mm">(%)</div></th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      ${statsRowsHtml}
    </tbody>
  </table>
  ${summaryBoxHtml}
  <div class="signatures">
    <span>PREPARED BY ____________________</span>
    <span>CHECKED BY ____________________</span>
    <span>PRINCIPAL ____________________</span>
  </div>
</body>
</html>`;

    // Popup-blocker-proof hidden iframe print engine (never falls back to broken live webpage print!)
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    };

    const imgs = Array.from(doc.querySelectorAll("img"));
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 120);
      return;
    }
    let settled = false;
    let remaining = imgs.length;
    const doneOne = () => {
      remaining -= 1;
      if (remaining <= 0 && !settled) {
        settled = true;
        setTimeout(triggerPrint, 120);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) doneOne();
      else {
        img.onload = doneOne;
        img.onerror = doneOne;
      }
    });
    setTimeout(() => {
      if (!settled) {
        settled = true;
        triggerPrint();
      }
    }, 1200);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0F2942]" />
        Loading Class {formTeacherClass} Award Roll...
      </div>
    );
  }

  const examOptions = getExamOptionsForSession(sessionName, formTeacherClass);
  const cceMode = isCceSession(sessionName);

  return (
    <div className="space-y-5">
      {/* Controls Bar (Hidden on Print) — Crisp Assessment Switcher + Config */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4 space-y-3">
        {/* Direct Clickable Assessment Pill Switcher (F1-F6 + SA in 2027-28+ | U3/T2 in 2026-27) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-extrabold tracking-wide text-slate-500 uppercase">
              {cceMode
                ? `CCE Assessments — Session ${sessionName} (Tap any pill to open Award Roll)`
                : `Examination — Session ${sessionName}`}
            </span>
            {cceMode && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200">
                F1–F6 (5m each = 30) + SA (70m) = 100
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {examOptions.map((ex) => {
              const st = savedExamStatuses.find((s) => s.examName === ex);
              const active = ex === examName;
              const defMarks = getDefaultMarksForExam(ex);
              return (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    if (ex !== examName) {
                      setLoading(true);
                      setExamName(ex);
                    }
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all ${
                    active
                      ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-xs"
                      : st?.isPublished
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400"
                        : st?.hasMarks
                          ? "border-amber-200 bg-amber-50/70 text-[#0F2942] hover:border-amber-400"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <span>{ex}</span>
                  {cceMode && (
                    <span
                      className={`text-[10px] font-bold ${
                        active ? "text-white/75" : "text-slate-400"
                      }`}
                    >
                      {ex === "Pre-Board" ? "Board" : `${defMarks.maxMarks}m`}
                    </span>
                  )}
                  {st?.isPublished ? (
                    <span
                      title="Published to Students"
                      className={`h-2 w-2 rounded-full ${
                        active ? "bg-emerald-400" : "bg-emerald-500"
                      }`}
                    />
                  ) : st?.hasMarks ? (
                    <span
                      title="Saved Draft"
                      className="h-2 w-2 rounded-full bg-amber-400"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-t border-slate-100 pt-3">
          {/* Uniform Exam Config Inputs */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:max-w-lg sm:flex-1">
            {availableSessions.length > 1 && (
              <div className="min-w-0">
                <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                  Session
                </label>
                <CustomSelect
                  ariaLabel="Academic Session"
                  value={selectedSession || sessionName}
                  onChange={(nextSess) => {
                    if (nextSess !== (selectedSession || sessionName)) {
                      setLoading(true);
                      setSelectedSession(nextSess);
                      const nextExams = getExamOptionsForSession(
                        nextSess,
                        formTeacherClass
                      );
                      if (!nextExams.includes(examName)) {
                        setExamName(nextExams[0] || "F1");
                      }
                    }
                  }}
                  size="sm"
                  options={availableSessions.map((s) => ({
                    value: s,
                    label: s,
                  }))}
                />
              </div>
            )}

            <div className="min-w-0">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Section
              </label>
              <input
                type="text"
                readOnly={readOnly || fixedSection}
                value={section}
                onChange={(e) => setSection(e.target.value.toUpperCase())}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-center text-xs font-bold text-[#0F2942] shadow-2xs outline-none focus:border-[#0F2942]"
              />
            </div>

            <div className="min-w-0">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Max Marks
              </label>
              <input
                type="text"
                inputMode="numeric"
                readOnly={readOnly}
                value={maxMarksInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setMaxMarksInput(digits);
                  setSavedMsg("");
                  const parsed = Number.parseInt(digits, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 1000) {
                    setMaxMarks(parsed);
                    if (passMarks > parsed) {
                      const nextPass = Math.ceil(parsed * 0.33);
                      setPassMarks(nextPass);
                      setPassMarksInput(String(nextPass));
                    }
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(maxMarksInput, 10);
                  const valid =
                    !Number.isNaN(parsed) && parsed >= 1 && parsed <= 1000
                      ? parsed
                      : maxMarks || 50;
                  setMaxMarks(valid);
                  setMaxMarksInput(String(valid));
                }}
                placeholder="e.g. 20"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-center text-xs font-bold text-[#0F2942] shadow-2xs outline-none focus:border-[#0F2942] focus:ring-2 focus:ring-amber-400/40"
              />
            </div>

            <div className="min-w-0">
              <label className="mb-1 block truncate text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                Pass Marks
              </label>
              <input
                type="text"
                inputMode="numeric"
                readOnly={readOnly}
                value={passMarksInput}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setPassMarksInput(digits);
                  setSavedMsg("");
                  const parsed = Number.parseInt(digits, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= maxMarks) {
                    setPassMarks(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(passMarksInput, 10);
                  const valid =
                    !Number.isNaN(parsed) && parsed >= 1 && parsed <= maxMarks
                      ? parsed
                      : Math.min(passMarks, Math.ceil(maxMarks * 0.33));
                  setPassMarks(valid);
                  setPassMarksInput(String(valid));
                }}
                placeholder="e.g. 10"
                className="h-10 w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-2.5 text-center text-xs font-bold text-emerald-900 shadow-2xs outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-400/30"
              />
            </div>
          </div>

          {/* Live Status Indicator */}
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <span className="text-[11px] font-bold text-slate-500 sm:hidden">
              Result Status:
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                isPublished
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isPublished ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {isPublished
                ? `Published (${examName})`
                : `Draft Mode (${examName} — Hidden from Students)`}
            </span>
          </div>
        </div>

        {/* Clean Action Toolbar — Spaced & Non-Cramped on Both Mobile & Laptop */}
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {!readOnly && (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => {
                  setEditingManualId("");
                  setManualName("");
                  setManualFather("");
                  setManualRoll(suggestNextRollNumber(students));
                  setShowManualForm((prev) => !prev);
                }}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold whitespace-nowrap shadow-2xs transition-colors ${
                  showManualForm
                    ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                    : "border-amber-300 bg-amber-50 text-[#0F2942] hover:bg-amber-100"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>+ Add Student</span>
              </button>

              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100">
                <input
                  type="checkbox"
                  checked={blankPrintMode}
                  onChange={(e) => setBlankPrintMode(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                <span>Blank Sheet</span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {!readOnly && (
              <>
                <button
                  type="button"
                  disabled={saving || publishing || students.length === 0}
                  onClick={() => handleSaveDraft()}
                  className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold whitespace-nowrap text-[#0F2942] shadow-2xs hover:bg-slate-50 disabled:opacity-50 sm:col-span-1"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  <span>Save Draft</span>
                </button>

                {isPublished ? (
                  <button
                    type="button"
                    disabled={saving || publishing || students.length === 0}
                    onClick={() => handleSaveDraft("unpublish")}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-extrabold whitespace-nowrap text-amber-900 shadow-2xs hover:bg-amber-100 disabled:opacity-50"
                    title="Hide result from students while making edits"
                  >
                    {publishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                    )}
                    <span>Unpublish (Hide)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving || publishing || students.length === 0}
                    onClick={() => handleSaveDraft("publish")}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold whitespace-nowrap text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50"
                    title="Save and publish Marks Card to students"
                  >
                    {publishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Award className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    )}
                    <span>Publish Result</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              disabled={students.length === 0}
              onClick={handlePrintAwardRoll}
              className={`${readOnly ? "col-span-2 " : ""}inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-bold whitespace-nowrap text-white shadow-2xs hover:bg-[#163B5E] disabled:opacity-50`}
            >
              <Printer className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Mobile-Friendly Subject Selector for This Class / Exam */}
        {!readOnly && availableSubjects.length > 0 && (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold tracking-wide text-[#0F2942] uppercase">
                  Active Subjects in Award Roll
                </span>
                <span className="rounded-full bg-[#0F2942] px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  {subjects.length} / {availableSubjects.length}
                </span>
              </div>
              {subjects.length < availableSubjects.length && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedMsg("");
                    setSubjects([...availableSubjects]);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#0F2942] hover:bg-slate-100"
                >
                  Select All
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableSubjects.map((sub) => {
                const active = subjects.includes(sub);
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => toggleSubject(sub)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                      active
                        ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                        : "border-slate-300 bg-white text-slate-500 line-through hover:border-slate-400"
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 items-center justify-center rounded text-[9px] font-black ${
                        active
                          ? "bg-amber-400 text-[#0F2942]"
                          : "border border-slate-300 bg-slate-100 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <span>{sub}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10.5px] text-slate-500">
              Tap any subject to include or remove it from this class&apos;s Award Roll &amp; Marks Card. Unticked subjects won&apos;t appear below.
            </p>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {savedMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{savedMsg}</span>
          </div>
        )}

        {/* Inline Manual Student Entry Form (For Unregistered Students Without Online ID) */}
        {!readOnly && showManualForm && (
          <form
            onSubmit={handleSaveManualStudent}
            className="mt-3 rounded-2xl border border-amber-300 bg-amber-50/60 p-3.5 sm:p-4"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                  {editingManualId
                    ? "Edit Manual Student Entry"
                    : `Add Unregistered Student to Class ${formTeacherClass} Award Roll`}
                </h3>
                <p className="text-[11px] text-slate-600">
                  For students who haven&apos;t registered an online ID yet — enter Roll No., Student Name &amp; Father&apos;s Name to prepare their Award Roll &amp; Teacher Marks Card.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowManualForm(false);
                  setEditingManualId("");
                }}
                className="rounded-lg bg-white p-1.5 text-slate-500 shadow-2xs hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Roll No. *
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  required
                  value={manualRoll}
                  onChange={(e) => setManualRoll(e.target.value)}
                  placeholder="e.g. 14"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Enter Student Full Name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-[#0F2942] outline-none placeholder:normal-case focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-[10.5px] font-bold text-slate-700 uppercase">
                  Father&apos;s Name *
                </label>
                <input
                  type="text"
                  required
                  value={manualFather}
                  onChange={(e) => setManualFather(e.target.value)}
                  placeholder="Enter Father's Name"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-[#0F2942] outline-none placeholder:normal-case focus:border-[#0F2942]"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={manualBusy}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {manualBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  <span>{editingManualId ? "Update" : "Add Row"}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Printable Official Black & White Award Roll Sheet */}
      {students.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-400 bg-white p-8 text-center text-sm text-neutral-700">
          <p>
            No students listed in <strong>Class {formTeacherClass}</strong> yet.
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                setManualRoll("1");
                setShowManualForm(true);
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-neutral-800"
            >
              <UserPlus className="h-4 w-4" />
              <span>+ Add Student Manually to Start Award Roll</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border-2 border-black bg-white p-4 text-black shadow-xs sm:p-6">
          {/* Official Executive Monochrome Sheet Header (Full-Color School Crest hugging right beside Single-Line Title) */}
          <div className="text-black">
            <div className="@container border-b-[3px] border-double border-black pb-3 text-center">
              <div className="inline-flex max-w-full items-center justify-center gap-2.5 sm:gap-3.5">
                {/* Full-color official EMPHSS Crest directly beside school name */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={SCHOOL_CREST}
                  alt="EMPHSS Crest"
                  width={54}
                  height={54}
                  className="h-10 w-10 sm:h-13 sm:w-13 shrink-0 object-contain"
                />
                <h2
                  className="font-bold uppercase leading-tight tracking-[0.02em] text-black sm:whitespace-nowrap"
                  style={{
                    fontFamily: '"Times New Roman", Georgia, Times, serif',
                    fontSize: "clamp(11px, 2.55cqw, 23px)",
                  }}
                >
                  {SCHOOL_NAME}
                </h2>
              </div>
              <div className="mt-1.5">
                <span className="inline-block border-[1.5px] border-black bg-white px-4 py-0.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.16em] text-black">
                  Official Award Roll
                </span>
              </div>
            </div>

            {/* Structured Pure B&W Examination Metadata Bar */}
            <div className="mt-2.5 grid grid-cols-3 sm:grid-cols-6 border-[1.5px] border-black bg-white text-center text-black">
              <div className="border-b sm:border-b-0 border-r border-black px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Class
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {classLabel}
                </span>
              </div>
              <div className="border-b sm:border-b-0 border-r border-black px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Section
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {section}
                </span>
              </div>
              <div className="border-b sm:border-b-0 sm:border-r border-black px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Examination
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {examName}
                </span>
              </div>
              <div className="border-r border-black px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Session
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {sessionName}
                </span>
              </div>
              <div className="border-r border-black px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Max Marks
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {maxMarks}
                </span>
              </div>
              <div className="px-2 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-black">
                  Pass Marks
                </span>
                <span className="mt-0.5 block text-xs font-extrabold uppercase text-black">
                  {passMarks}
                </span>
              </div>
            </div>
          </div>

          {/* Pure Black & White Award Roll Table */}
          <div className="mt-4 overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse border border-black text-xs text-black">
              <thead>
                <tr className="bg-white text-black">
                  <th className="border border-black px-2 py-2 text-center font-extrabold text-black">
                    Roll No.
                  </th>
                  <th className="sticky left-0 z-10 border border-black bg-white px-2.5 py-2 text-left font-extrabold text-black print:static">
                    Student Name
                  </th>
                  <th className="border border-black px-2.5 py-2 text-left font-extrabold text-black">
                    Parentage
                  </th>
                  {displaySubjects.map((sub) => (
                    <th
                      key={sub}
                      className="min-w-[68px] border border-black px-2 py-2 text-center font-extrabold text-black"
                    >
                      <div>{sub}</div>
                      <div className="text-[10px] font-bold text-black">
                        MM {maxMarks}
                      </div>
                    </th>
                  ))}
                  <th className="min-w-[74px] border border-black bg-white px-2 py-2 text-center font-extrabold text-black">
                    <div>Total Marks</div>
                    <div className="text-[10px] font-bold text-black">
                      MM {totalMaxPerStudent}
                    </div>
                  </th>
                  <th className="min-w-[74px] border border-black bg-white px-2 py-2 text-center font-extrabold text-black">
                    <div>Percentage</div>
                    <div className="text-[10px] font-bold text-black">
                      (%)
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((stu, idx) => {
                  let rowSum = 0;
                  let hasAnyMark = false;
                  for (const sub of displaySubjects) {
                    const raw = (marks[stu.id]?.[sub] || "").trim();
                    if (raw !== "" && raw !== "AB") {
                      const n = Number(raw);
                      if (!Number.isNaN(n)) {
                        rowSum += n;
                        hasAnyMark = true;
                      }
                    }
                  }
                  const rowPct =
                    hasAnyMark && totalMaxPerStudent > 0
                      ? ((rowSum / totalMaxPerStudent) * 100).toFixed(2)
                      : "";

                  return (
                    <tr key={stu.id} className="bg-white hover:bg-neutral-50">
                      <td className="border border-black px-2 py-1.5 text-center font-bold text-black">
                        {stu.rollNumber || idx + 1}
                      </td>
                      <td className="sticky left-0 z-10 border border-black bg-white px-2.5 py-1.5 font-bold text-black print:static">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <span>{stu.studentName}</span>
                            {stu.isManual && (
                              <span className="no-print ml-1.5 inline-block rounded border border-black bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-black">
                                Manual
                              </span>
                            )}
                          </div>
                          {!readOnly && stu.isManual && (
                            <div className="no-print flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                title="Edit Name / Roll No."
                                onClick={() => {
                                  setEditingManualId(stu.manualDbId || "");
                                  setManualRoll(String(stu.rollNumber));
                                  setManualName(stu.studentName);
                                  setManualFather(stu.fatherName);
                                  setShowManualForm(true);
                                }}
                                className="rounded-md border border-neutral-400 bg-white p-1 text-black hover:bg-neutral-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                title="Remove Manual Row"
                                onClick={() => handleDeleteManualStudent(stu)}
                                className="rounded-md border border-neutral-400 bg-white p-1 text-black hover:bg-neutral-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="border border-black px-2.5 py-1.5 font-medium text-black">
                        {stu.fatherName}
                      </td>
                      {displaySubjects.map((sub) => (
                        <td
                          key={sub}
                          className="border border-black p-1 text-center"
                        >
                          {blankPrintMode ? (
                            <div className="h-6 w-full" />
                          ) : readOnly ? (
                            <span className="font-bold">{marks[stu.id]?.[sub] || "—"}</span>
                          ) : (
                            <input
                              type="text"
                              value={marks[stu.id]?.[sub] ?? ""}
                              onChange={(e) =>
                                handleMarkChange(stu.id, sub, e.target.value)
                              }
                              placeholder="-"
                              className="w-full rounded bg-transparent py-1 text-center font-bold text-black outline-none focus:bg-neutral-100"
                            />
                          )}
                        </td>
                      ))}
                      <td className="border border-black bg-white px-2 py-1.5 text-center font-extrabold text-black">
                        {blankPrintMode
                          ? ""
                          : hasAnyMark
                          ? `${rowSum} / ${totalMaxPerStudent}`
                          : ""}
                      </td>
                      <td className="border border-black bg-white px-2 py-1.5 text-center font-extrabold text-black">
                        {blankPrintMode ? "" : rowPct ? `${rowPct}%` : ""}
                      </td>
                    </tr>
                  );
                })}

                {!blankPrintMode && (
                  <>
                    <tr className="bg-white font-bold text-black">
                      <td
                        colSpan={3}
                        className="border border-black px-2.5 py-2 text-right"
                      >
                        Pass Percentage (%)
                      </td>
                      {summary.subjectStats.map((st) => (
                        <td
                          key={st.subject}
                          className="border border-black px-2 py-2 text-center"
                        >
                          {st.entered > 0 ? `${st.passPct.toFixed(2)}%` : "-"}
                        </td>
                      ))}
                      <td
                        colSpan={2}
                        className="border border-black px-2 py-2"
                      />
                    </tr>
                    <tr className="bg-white font-bold text-black">
                      <td
                        colSpan={3}
                        className="border border-black px-2.5 py-2 text-right"
                      >
                        Subject Average (%)
                      </td>
                      {summary.subjectStats.map((st) => (
                        <td
                          key={st.subject}
                          className="border border-black px-2 py-2 text-center"
                        >
                          {st.entered > 0 ? `${st.avgPct.toFixed(2)}%` : "-"}
                        </td>
                      ))}
                      <td
                        colSpan={2}
                        className="border border-black px-2 py-2"
                      />
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>

          {/* Pure Black & White Class Summary */}
          {!blankPrintMode && (
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-black bg-white p-4 text-xs text-black sm:grid-cols-5">
              <div>
                <p className="font-semibold text-neutral-700">Total Students</p>
                <p className="font-extrabold text-black">{students.length}</p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Marks Obtained / Max</p>
                <p className="font-extrabold text-black">
                  {summary.totalObtainedAll} / {summary.totalMaxAll}
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Overall Class %</p>
                <p className="font-extrabold text-black">
                  {summary.overallPct}%
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Best Subject</p>
                <p className="font-extrabold text-black">{summary.bestSubject}</p>
              </div>
              <div>
                <p className="font-semibold text-neutral-700">Lowest Subject</p>
                <p className="font-extrabold text-black">
                  {summary.lowestSubject}
                </p>
              </div>
            </div>
          )}

          {/* Official Signature Footer */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-6 px-2 pt-4 text-xs font-extrabold text-black">
            <span>PREPARED BY ____________________</span>
            <span>CHECKED BY ____________________</span>
            <span>PRINCIPAL ____________________</span>
          </div>
        </div>
      )}
    </div>
  );
}
