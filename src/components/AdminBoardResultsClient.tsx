"use client";

import {sessionRange} from "@/lib/constants";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Crown,
  EyeOff,
  Globe,
  Loader2,
  Plus,
  Save,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import {
  computeJkboseDivision,
  computeJkboseGrade,
  formatBoardPercentage,
  getJkbosePassThreshold,
  rankBoardPassedStudents,
} from "@/lib/jkbose-grading";

type BoardClass = "12th" | "11th" | "10th";

interface EditableBoardEntry {
  key: string;
  studentId: string | null;
  referenceId: string;
  studentName: string;
  fatherName: string;
  stream: string;
  photoData: string | null;
  jkboseRollNo: string;
  marksObtained: string;
  maxMarks: number;
  resultStatus: "PASS" | "REAPPEAR" | "ABSENT";
  jkboseMeritPosition: string;
}

interface RosterStudent {
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  stream: string;
  photoData: string | null;
  status: string;
}

function calcPreview(
  marksStr: string,
  maxMarks: number,
  status: string,
  boardClass: BoardClass
) {
  const m = Number.parseInt(marksStr, 10);
  if (status === "ABSENT") return { pct: 0, div: "Absent", grade: "AB" };
  if (status === "REAPPEAR" || Number.isNaN(m) || m <= 0) {
    return {
      pct: 0,
      div: status === "REAPPEAR" ? "Reappear" : "—",
      grade: status === "REAPPEAR" ? "E" : "",
    };
  }
  const safeM = Math.min(m, Math.max(1, maxMarks));
  const pct = Number(((safeM / Math.max(1, maxMarks)) * 100).toFixed(2));
  const divFull = computeJkboseDivision(pct, status, boardClass);
  const div = divFull
    .replace("1st Division", "1st Div")
    .replace("2nd Division", "2nd Div")
    .replace("3rd Division", "3rd Div");
  const grade = computeJkboseGrade(pct, status, boardClass);
  return { pct, div, grade };
}

export function AdminBoardResultsClient({currentSession}:{currentSession:string}) {
  const [session, setSession] = useState(currentSession);
  const [boardClass, setBoardClass] = useState<BoardClass>("12th");
  const [defaultMaxMarks, setDefaultMaxMarks] = useState(500);
  const [headlineNote, setHeadlineNote] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [entries, setEntries] = useState<EditableBoardEntry[]>([]);
  const [showAddManual, setShowAddManual] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualFather, setManualFather] = useState("");
  const [manualStream, setManualStream] = useState("Medical");

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadBoardData = useCallback(
    async (sess: string, cls: BoardClass) => {
      setLoading(true);
      setError("");
      setSuccessMsg("");
      try {
        const res = await fetch(
          `/api/board-results?mode=admin&session=${encodeURIComponent(
            sess
          )}&boardClass=${encodeURIComponent(cls)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load JKBOSE Board Results.");
          return;
        }
        const loadedRoster: RosterStudent[] = Array.isArray(data.roster)
          ? data.roster
          : [];
        setRoster(loadedRoster);

        if (data.batch) {
          setIsPublished(Boolean(data.batch.isPublished));
          setHeadlineNote(data.batch.headlineNote || "");
          const savedEntries: EditableBoardEntry[] = (
            data.batch.entries || []
          ).map(
            (e: {
              id: string;
              studentId: string | null;
              referenceId: string;
              studentName: string;
              fatherName: string;
              stream: string;
              photoData: string | null;
              jkboseRollNo: string;
              marksObtained: number;
              maxMarks: number;
              resultStatus: string;
              jkboseMeritPosition: string;
            }) => ({
              key: e.studentId || e.id,
              studentId: e.studentId,
              referenceId: e.referenceId || "",
              studentName: e.studentName,
              fatherName: e.fatherName || "",
              stream: e.stream || "",
              photoData: e.photoData || null,
              jkboseRollNo: e.jkboseRollNo || "",
              marksObtained: e.marksObtained > 0 ? String(e.marksObtained) : "",
              maxMarks: e.maxMarks || 500,
              resultStatus:
                e.resultStatus === "REAPPEAR" || e.resultStatus === "ABSENT"
                  ? e.resultStatus
                  : "PASS",
              jkboseMeritPosition: e.jkboseMeritPosition || "",
            })
          );
          setEntries(savedEntries);
        } else {
          setIsPublished(false);
          setHeadlineNote("");
          // Auto-populate directly from school/alumni roster so Admin NEVER types student names!
          setEntries(
            loadedRoster.map((r) => ({
              key: r.studentId,
              studentId: r.studentId,
              referenceId: r.referenceId,
              studentName: r.studentName,
              fatherName: r.fatherName,
              stream: r.stream,
              photoData: r.photoData,
              jkboseRollNo: "",
              marksObtained: "",
              maxMarks: 500,
              resultStatus: "PASS" as const,
              jkboseMeritPosition: "",
            }))
          );
        }
      } catch {
        setError("Network error while loading Board Results.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer=window.setTimeout(()=>void loadBoardData(session, boardClass),0);
    return ()=>window.clearTimeout(timer);
  }, [session, boardClass, loadBoardData]);

  function handleSyncFromRoster() {
    const existingIds = new Set(
      entries.map((e) => e.studentId).filter(Boolean) as string[]
    );
    const missing = roster.filter((r) => !existingIds.has(r.studentId));
    if (missing.length === 0) {
      setSuccessMsg(
        `All ${roster.length} Class ${boardClass} student(s) are already loaded with names & photos.`
      );
      return;
    }
    setEntries((prev) => [
      ...prev,
      ...missing.map((r) => ({
        key: r.studentId,
        studentId: r.studentId,
        referenceId: r.referenceId,
        studentName: r.studentName,
        fatherName: r.fatherName,
        stream: r.stream,
        photoData: r.photoData,
        jkboseRollNo: "",
        marksObtained: "",
        maxMarks: defaultMaxMarks,
        resultStatus: "PASS" as const,
        jkboseMeritPosition: "",
      })),
    ]);
    setSuccessMsg(
      `Loaded ${missing.length} additional Class ${boardClass} student(s) automatically!`
    );
  }

  function handleAddManualStudent() {
    const nm = manualName.trim().toUpperCase();
    if (!nm) return;
    setEntries((prev) => [
      ...prev,
      {
        key: `manual_${Date.now()}`,
        studentId: null,
        referenceId: "",
        studentName: nm,
        fatherName: manualFather.trim().toUpperCase(),
        stream: boardClass === "10th" ? "" : manualStream,
        photoData: null,
        jkboseRollNo: "",
        marksObtained: "",
        maxMarks: defaultMaxMarks,
        resultStatus: "PASS",
        jkboseMeritPosition: "",
      },
    ]);
    setManualName("");
    setManualFather("");
    setShowAddManual(false);
  }

  const liveStats = useMemo(() => {
    let entered = 0;
    let passed = 0;
    let positions = 0;
    let distinctions = 0;
    const passMin = getJkbosePassThreshold(boardClass);
    for (const e of entries) {
      const m = Number.parseInt(e.marksObtained, 10);
      if (e.resultStatus !== "PASS" || (!Number.isNaN(m) && m > 0)) {
        entered += 1;
      }
      if (e.resultStatus === "PASS" && !Number.isNaN(m) && m > 0) {
        const safeM = Math.min(m, Math.max(1, e.maxMarks));
        const pct = (safeM / Math.max(1, e.maxMarks)) * 100;
        if (pct >= passMin) passed += 1;
        if (pct >= 90) positions += 1;
        else if (pct >= 75) distinctions += 1;
      }
    }
    const passPct =
      entered > 0 ? Number(((passed / entered) * 100).toFixed(1)) : 0;
    return { entered, passed, passPct, positions, distinctions };
  }, [entries, boardClass]);

  const liveRankByKey = useMemo(() => {
    const passMin = getJkbosePassThreshold(boardClass);
    const items = entries
      .map((e) => {
        const m = Number.parseInt(e.marksObtained, 10);
        const safeM = Number.isNaN(m) ? 0 : Math.min(m, Math.max(1, e.maxMarks));
        const pct =
          safeM > 0 ? Number(((safeM / Math.max(1, e.maxMarks)) * 100).toFixed(2)) : 0;
        return {
          key: e.key,
          studentName: e.studentName,
          marksObtained: safeM,
          percentage: pct,
          resultStatus:
            e.resultStatus === "PASS" && pct >= passMin ? "PASS" : "REAPPEAR",
        };
      })
      .filter((x) => x.resultStatus === "PASS" && x.marksObtained > 0);

    const ranked = rankBoardPassedStudents(items);
    const map = new Map<string, number>();
    for (const r of ranked) {
      map.set(r.key, r.meritRank);
    }
    return map;
  }, [entries, boardClass]);

  async function handleSaveDraft(): Promise<boolean> {
    setSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const payloadEntries = entries
        .filter((e) => {
          const m = Number.parseInt(e.marksObtained, 10);
          return e.resultStatus !== "PASS" || (!Number.isNaN(m) && m > 0);
        })
        .map((e) => ({
          studentId: e.studentId,
          referenceId: e.referenceId,
          studentName: e.studentName,
          fatherName: e.fatherName,
          stream: e.stream,
          photoData: e.photoData,
          jkboseRollNo: e.jkboseRollNo,
          marksObtained: Number.parseInt(e.marksObtained, 10) || 0,
          maxMarks: e.maxMarks || defaultMaxMarks,
          resultStatus: e.resultStatus,
          jkboseMeritPosition: e.jkboseMeritPosition,
        }));

      const res = await fetch("/api/board-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_batch",
          session,
          boardClass,
          headlineNote,
          totalAppeared: payloadEntries.length,
          entries: payloadEntries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save JKBOSE Board Results.");
        return false;
      }
      setSuccessMsg(
        `Saved Class ${boardClass} (${session}) Board Result! ${data.savedCount} student record(s) stored (${data.totalPassed} Passed).`
      );
      return true;
    } catch {
      setError("Network error while saving Board Results.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(nextPublish: boolean) {
    if (nextPublish) {
      const ok = await handleSaveDraft();
      if (!ok) return;
      if (
        !window.confirm(
          `Publish Class ${boardClass} JKBOSE Board Results (${session}) LIVE to the Public Hall of Fame & send a celebratory school notification?`
        )
      ) {
        return;
      }
    }
    setPublishing(true);
    setError("");
    try {
      const res = await fetch("/api/board-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: nextPublish ? "publish" : "unpublish",
          session,
          boardClass,
          sendAlert: nextPublish,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update publish status.");
        return;
      }
      setIsPublished(Boolean(data.isPublished));
      setSuccessMsg(
        data.isPublished
          ? `LIVE! Class ${boardClass} JKBOSE Board Results are now showcased in VIP style on Hall of Fame!`
          : `Unpublished. Class ${boardClass} Board Results moved back to Draft.`
      );
    } catch {
      setError("Network error while updating publish status.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Control Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3.5 sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                <Crown className="h-4 w-4 text-amber-600" />
                <span>JKBOSE Board Results Desk (10th, 11th &amp; 12th)</span>
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  isPublished
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {isPublished ? "LIVE on Hall of Fame" : "Draft (Private)"}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Names, streams &amp; R2 photos load automatically (including Batch{" "}
              {session} Passed Out 12th alumni). Just type Marks Obtained and
              Publish!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <CustomSelect
                ariaLabel="Board Session"
                value={session}
                onChange={setSession}
                size="sm"
                options={sessionRange(currentSession,2026,0).map(value=>({value,label:"Session "+value}))}
              />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(["12th", "11th", "10th"] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setBoardClass(cls)}
                  className={`h-8 rounded-lg px-2.5 text-xs font-extrabold transition ${
                    boardClass === cls
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Auto-Calculated KPI Strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
            <p className="text-[9.5px] font-bold text-slate-500 uppercase">
              Pass %
            </p>
            <p className="font-heading text-base font-black text-[#0F2942]">
              {liveStats.passPct}%
            </p>
          </div>
          <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2 text-center">
            <p className="text-[9.5px] font-bold text-amber-900 uppercase">
              Positions (90%+)
            </p>
            <p className="font-heading text-base font-black text-[#0F2942]">
              {liveStats.positions}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-center">
            <p className="text-[9.5px] font-bold text-emerald-700 uppercase">
              Distinctions (75%+)
            </p>
            <p className="font-heading text-base font-black text-emerald-800">
              {liveStats.distinctions}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center">
            <p className="text-[9.5px] font-bold text-slate-500 uppercase">
              Passed / Entered
            </p>
            <p className="font-heading text-base font-black text-[#0F2942]">
              {liveStats.passed} / {liveStats.entered}
            </p>
          </div>
        </div>

        {/* Board Division Reference Strip */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-[10.5px] font-semibold text-slate-600">
          <strong className="text-[#0F2942]">Board Criteria (10th, 11th &amp; 12th):</strong>{" "}
          <span className="font-bold text-amber-800">90%+ = Position</span> •{" "}
          <span className="font-bold text-emerald-700">75%–89.9% = Distinction</span> •{" "}
          <span>60%–74.9% = 1st Div</span> •{" "}
          <span>48%–59.9% = 2nd Div</span> •{" "}
          <span>{boardClass === "10th" ? "33" : "36"}%–47.9% = 3rd Div</span>. Highest marks auto-rank as 🥇 1st, 🥈 2nd &amp; 🥉 3rd!
        </div>

        {/* Optional Headline + Max Marks + Action Buttons */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={headlineNote}
            onChange={(e) => setHeadlineNote(e.target.value)}
            placeholder="Optional Hall of Fame headline (e.g. 100% Pass Result — Pride of EMPHSS Bawli!)"
            className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942] sm:col-span-6"
          />
          <div className="flex items-center gap-1.5 sm:col-span-2">
            <span className="text-[10.5px] font-bold text-slate-500 whitespace-nowrap">
              Max:
            </span>
            <input
              type="number"
              min={100}
              max={1000}
              value={defaultMaxMarks}
              onChange={(e) => {
                const v = Number.parseInt(e.target.value, 10) || 500;
                setDefaultMaxMarks(v);
                setEntries((prev) => prev.map((row) => ({ ...row, maxMarks: v })));
              }}
              className="h-9 w-full rounded-xl border border-slate-300 bg-white px-2 text-center text-xs font-extrabold text-[#0F2942]"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:col-span-4">
            <button
              type="button"
              onClick={handleSyncFromRoster}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-100"
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Sync Students</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddManual((p) => !p)}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-extrabold text-[#0F2942] hover:bg-amber-100"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Add Manual</span>
            </button>
          </div>
        </div>

        {/* Manual Student Fallback Form */}
        {showAddManual && (
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-amber-200 bg-amber-50/50 p-3 sm:grid-cols-4">
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Student Full Name *"
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold uppercase"
            />
            <input
              type="text"
              value={manualFather}
              onChange={(e) => setManualFather(e.target.value)}
              placeholder="Father's Name"
              className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold uppercase"
            />
            {boardClass !== "10th" ? (
              <CustomSelect
                ariaLabel="Stream"
                value={manualStream}
                onChange={setManualStream}
                size="sm"
                options={[
                  { value: "Medical", label: "Medical" },
                  { value: "Non-Medical", label: "Non-Medical" },
                  { value: "Combined", label: "Combined" },
                  { value: "Arts", label: "Arts" },
                ]}
              />
            ) : (
              <div className="flex items-center text-xs font-bold text-slate-500 px-2">
                Class 10th (General)
              </div>
            )}
            <button
              type="button"
              onClick={handleAddManualStudent}
              className="h-9 rounded-xl bg-[#0F2942] text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
            >
              Add to List
            </button>
          </div>
        )}

        {/* Save & Publish Row */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={saving || publishing}
            onClick={handleSaveDraft}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4 shrink-0" />
            )}
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            disabled={saving || publishing}
            onClick={() => handleTogglePublish(!isPublished)}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white shadow-xs transition disabled:opacity-50 ${
              isPublished
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {publishing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPublished ? (
              <EyeOff className="h-4 w-4 shrink-0" />
            ) : (
              <Globe className="h-4 w-4 shrink-0" />
            )}
            <span>
              {isPublished ? "Unpublish" : "Publish to Hall of Fame"}
            </span>
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      {/* Fast Tabular Marks Entry Rows */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5 sm:rounded-3xl sm:p-5">
        <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
          Class {boardClass} Students ({entries.length}) — Enter JKBOSE Marks
          Out of {defaultMaxMarks}
        </p>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Class {boardClass} students &amp; photos...
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
            No students found in Class {boardClass} for {session}. Click{" "}
            <strong>Add Manual</strong> above to add students.
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((row, idx) => {
              const prev = calcPreview(
                row.marksObtained,
                row.maxMarks,
                row.resultStatus,
                boardClass
              );
              const liveRank = liveRankByKey.get(row.key) ?? null;
              return (
                <div
                  key={row.key}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Photo + Name + Stream */}
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white">
                      {row.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.photoData}
                          alt={row.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <User className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {liveRank !== null && liveRank <= 3 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-black ${
                              liveRank === 1
                                ? "bg-amber-400 text-[#0F2942]"
                                : liveRank === 2
                                ? "bg-[#0F2942] text-amber-300"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {liveRank === 1 ? "🥇 #1" : liveRank === 2 ? "🥈 #2" : "🥉 #3"}
                          </span>
                        )}
                        <p className="truncate text-xs font-extrabold text-[#0F2942]">
                          {row.studentName}
                        </p>
                        {row.stream && (
                          <span className="rounded bg-[#0F2942]/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0F2942]">
                            {row.stream}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10.5px] text-slate-500">
                        S/D of {row.fatherName || "—"}
                        {row.referenceId ? ` • ${row.referenceId}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Marks + Rank + Division Preview */}
                  <div className="grid grid-cols-12 items-center gap-1.5 sm:flex sm:shrink-0 sm:items-center">
                    <div className="col-span-4 sm:w-24">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={row.marksObtained}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
                          const num = Number.parseInt(raw, 10);
                          const clamped =
                            raw && !Number.isNaN(num) && num > row.maxMarks
                              ? String(row.maxMarks)
                              : raw;
                          setEntries((list) =>
                            list.map((item, i) =>
                              i === idx ? { ...item, marksObtained: clamped } : item
                            )
                          );
                        }}
                        placeholder={`/${row.maxMarks}`}
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-center font-heading text-xs font-black text-[#0F2942] outline-none focus:border-[#0F2942]"
                      />
                    </div>

                    <div className="col-span-4 sm:w-32">
                      <input
                        type="text"
                        value={row.jkboseMeritPosition}
                        onChange={(e) => {
                          const v = e.target.value;
                          setEntries((list) =>
                            list.map((item, i) =>
                              i === idx
                                ? { ...item, jkboseMeritPosition: v }
                                : item
                            )
                          );
                        }}
                        placeholder="JKBOSE Pos (opt)"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                      />
                    </div>

                    <div className="col-span-3 flex items-center justify-center sm:w-36">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-extrabold whitespace-nowrap ${
                          prev.div === "Position"
                            ? "bg-amber-400 text-[#0F2942] ring-1 ring-amber-500"
                            : prev.div === "Distinction"
                            ? "bg-emerald-100 text-emerald-800"
                            : prev.div === "1st Div"
                            ? "bg-amber-100 text-amber-900"
                            : prev.div === "Reappear"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-200/70 text-slate-600"
                        }`}
                      >
                        {(prev.div === "Position" || prev.div === "Distinction") && (
                          <Award className="h-3 w-3 shrink-0" />
                        )}
                        {prev.pct > 0
                          ? `${formatBoardPercentage(prev.pct)} • ${prev.div}`
                          : prev.div}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label="Remove row"
                      onClick={() =>
                        setEntries((list) => list.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex h-9 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
