"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/IntentLink";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  HIGHER_SECONDARY_STREAMS,
  STREAM_SUBJECT_CATALOG,
  type HigherSecondaryStream,
} from "@/lib/constants";

interface TenthStudentItem {
  id: string;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  mobileNumber: string;
  currentClass: string;
  subjects: string;
  request: {
    id: string;
    requestedStream: string;
    requestedClass: string;
    requestedSubjects: string;
    status: string;
    updatedAt: string;
  } | null;
}

interface StudentDraft {
  action: "promote" | "hold" | "left";
  stream: HigherSecondaryStream;
  subjects: string[];
}

function isStream(v: string): v is HigherSecondaryStream {
  return (HIGHER_SECONDARY_STREAMS as readonly string[]).includes(v);
}

export function TenthStreamUpgradePanel({
  onPromoted,
}: {
  onPromoted?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [streamUpgradeOpen, setStreamUpgradeOpen] = useState(false);
  const [currentSession, setCurrentSession] = useState("2026-27");
  const [students, setStudents] = useState<TenthStudentItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, StudentDraft>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadTenthStudents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/students/stream-upgrade", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load Class 10th students.");
        return;
      }
      setStreamUpgradeOpen(Boolean(data.streamUpgradeOpen));
      setCurrentSession(data.currentSession || "2026-27");
      const list: TenthStudentItem[] = Array.isArray(data.students)
        ? data.students
        : [];
      setStudents(list);

      const initialDrafts: Record<string, StudentDraft> = {};
      for (const s of list) {
        if (s.request && isStream(s.request.requestedStream)) {
          const parsedSubs = s.request.requestedSubjects
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
          initialDrafts[s.id] = {
            action: "promote",
            stream: s.request.requestedStream,
            subjects:
              parsedSubs.length > 0
                ? parsedSubs
                : [...STREAM_SUBJECT_CATALOG[s.request.requestedStream].defaultSelected],
          };
        } else {
          initialDrafts[s.id] = {
            action: "hold",
            stream: "Medical",
            subjects: [...STREAM_SUBJECT_CATALOG.Medical.defaultSelected],
          };
        }
      }
      setDrafts(initialDrafts);
    } catch {
      setError("Network error while loading Class 10th stream requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTenthStudents(), 0);
    return () => window.clearTimeout(timer);
  }, [loadTenthStudents]);

  const counts = useMemo(() => {
    let medical = 0;
    let nonMedical = 0;
    let combined = 0;
    let arts = 0;
    let hold = 0;
    let left = 0;
    let studentSubmitted = 0;
    for (const s of students) {
      if (s.request) studentSubmitted += 1;
      const d = drafts[s.id];
      if (!d || d.action === "hold") hold += 1;
      else if (d.action === "left") left += 1;
      else if (d.stream === "Medical") medical += 1;
      else if (d.stream === "Non-Medical") nonMedical += 1;
      else if (d.stream === "Combined") combined += 1;
      else if (d.stream === "Arts") arts += 1;
    }
    return {
      medical,
      nonMedical,
      combined,
      arts,
      promoteTotal: medical + nonMedical + combined + arts,
      hold,
      left,
      studentSubmitted,
    };
  }, [students, drafts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
    );
  }, [students, search]);

  function setStudentStream(stuId: string, stream: HigherSecondaryStream) {
    setDrafts((prev) => {
      const cur = prev[stuId];
      const keepSameStreamSubs =
        cur && cur.stream === stream && cur.subjects.length > 0
          ? cur.subjects
          : [...STREAM_SUBJECT_CATALOG[stream].defaultSelected];
      return {
        ...prev,
        [stuId]: {
          action: "promote",
          stream,
          subjects: keepSameStreamSubs,
        },
      };
    });
    if (stream === "Arts") {
      setExpandedId(stuId);
    }
  }

  function setStudentAction(stuId: string, action: "hold" | "left") {
    setDrafts((prev) => ({
      ...prev,
      [stuId]: {
        ...(prev[stuId] || {
          stream: "Medical" as HigherSecondaryStream,
          subjects: [...STREAM_SUBJECT_CATALOG.Medical.defaultSelected],
        }),
        action,
      },
    }));
  }

  function toggleSubject(stuId: string, subject: string) {
    setDrafts((prev) => {
      const cur = prev[stuId];
      if (!cur) return prev;
      const rule = STREAM_SUBJECT_CATALOG[cur.stream];
      if (rule.compulsory.includes(subject)) return prev; // Compulsory locked
      const exists = cur.subjects.includes(subject);
      const nextSubs = exists
        ? cur.subjects.filter((s) => s !== subject)
        : [...cur.subjects, subject];
      return {
        ...prev,
        [stuId]: { ...cur, subjects: nextSubs },
      };
    });
  }

  async function handleApproveAndPromote() {
    if (counts.promoteTotal === 0 && counts.left === 0) {
      setError("Assign at least one Class 10th student to a Stream (or Left) first.");
      return;
    }
    if (
      !window.confirm(
        `Approve & Promote ${counts.promoteTotal} Class 10th student(s) into Class 11th?\n• Medical: ${counts.medical}\n• Non-Medical: ${counts.nonMedical}\n• Combined: ${counts.combined}\n• Arts: ${counts.arts}\n• Hold: ${counts.hold} | Left: ${counts.left}\n\nTheir Digital ID Cards will update automatically with their chosen Stream & Subjects.`
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMsg("");
    try {
      const assignments = students.map((s) => {
        const d = drafts[s.id];
        return {
          studentId: s.id,
          action: d?.action || "hold",
          stream: d?.stream,
          subjects: d?.subjects,
        };
      });

      const res = await fetch("/api/students/stream-upgrade", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to promote Class 10th students.");
        return;
      }

      setSuccessMsg(
        `Done! Promoted ${data.promotedCount} student(s) to Class 11th with exact Stream & Subjects (${data.leftCount} marked Left, ${data.heldCount} Held). Digital ID Cards updated & students notified!`
      );
      await loadTenthStudents();
      onPromoted?.();
    } catch {
      setError("Network error while promoting Class 10th students.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Top Status & Action Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                <GraduationCap className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Class 10th → 11th Stream &amp; Subject Desk</span>
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  streamUpgradeOpen
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {streamUpgradeOpen ? "Self-Update OPEN" : "Self-Update CLOSED"}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Session {currentSession} • Review student stream choices or assign
              streams directly, then approve in 1 click.
            </p>
          </div>

          <Link
            href="/admin/settings?tab=controls"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-[11px] font-extrabold text-[#0F2942] hover:bg-amber-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            <span>
              {streamUpgradeOpen
                ? "Close Self-Update"
                : "Open for 10th Students"}
            </span>
          </Link>
        </div>

        {/* Live Stream Counters */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-emerald-800 uppercase">Medical</p>
            <p className="font-heading text-sm font-black text-emerald-900">{counts.medical}</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-[#0F2942] uppercase">Non-Med</p>
            <p className="font-heading text-sm font-black text-[#0F2942]">{counts.nonMedical}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-amber-900 uppercase">Combined</p>
            <p className="font-heading text-sm font-black text-amber-950">{counts.combined}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-slate-600 uppercase">Arts</p>
            <p className="font-heading text-sm font-black text-[#0F2942]">{counts.arts}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-slate-500 uppercase">Hold</p>
            <p className="font-heading text-sm font-black text-slate-700">{counts.hold}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 px-2 py-1.5 text-center">
            <p className="text-[9.5px] font-bold text-rose-700 uppercase">Left</p>
            <p className="font-heading text-sm font-black text-rose-800">{counts.left}</p>
          </div>
        </div>

        {/* Search + Primary Approve Button */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Class 10th student by name, ID or roll..."
              className="h-9 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-8 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
            />
          </div>
          <button
            type="button"
            disabled={saving || (counts.promoteTotal === 0 && counts.left === 0)}
            onClick={handleApproveAndPromote}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E] disabled:opacity-45"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <TrendingUp className="h-4 w-4 shrink-0" />
            )}
            <span>Approve &amp; Promote ({counts.promoteTotal}) to 11th</span>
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

      {/* Class 10th Student Rows */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5 sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
            Active Class 10th Students ({students.length})
          </p>
          {counts.studentSubmitted > 0 && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
              {counts.studentSubmitted} Submitted Online
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
            Loading Class 10th students...
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
            No active Class 10th students remaining to promote.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((s) => {
              const d = drafts[s.id] || {
                action: "hold" as const,
                stream: "Medical" as HigherSecondaryStream,
                subjects: [...STREAM_SUBJECT_CATALOG.Medical.defaultSelected],
              };
              const isExpanded = expandedId === s.id;
              const rule = STREAM_SUBJECT_CATALOG[d.stream];
              const allStreamSubs = Array.from(
                new Set([...rule.compulsory, ...rule.electives])
              );

              return (
                <div
                  key={s.id}
                  className={`rounded-2xl border p-3 transition ${
                    d.action === "promote"
                      ? "border-emerald-200 bg-emerald-50/30"
                      : d.action === "left"
                      ? "border-rose-200 bg-rose-50/40"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-heading text-xs font-extrabold text-[#0F2942]">
                          #{s.rollNumber} • {s.studentName}
                        </span>
                        {s.request && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800">
                            Student Picked: {s.request.requestedStream}
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-500">
                        S/D of {s.fatherName} •{" "}
                        <span className="font-mono font-semibold">
                          {s.referenceId}
                        </span>
                      </p>
                    </div>

                    {/* Stream + Hold/Left Quick Pills */}
                    <div className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap sm:items-center">
                      {HIGHER_SECONDARY_STREAMS.map((st) => {
                        const active = d.action === "promote" && d.stream === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setStudentStream(s.id, st)}
                            className={`h-8 rounded-lg px-2 text-[10.5px] font-extrabold whitespace-nowrap transition ${
                              active
                                ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                : "border border-slate-200 bg-white text-slate-700 hover:border-[#0F2942]/40"
                            }`}
                          >
                            {st === "Non-Medical" ? "Non-Med" : st}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setStudentAction(s.id, "hold")}
                        className={`h-8 rounded-lg px-2 text-[10.5px] font-extrabold whitespace-nowrap transition ${
                          d.action === "hold"
                            ? "bg-amber-400 text-[#0F2942]"
                            : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                        }`}
                      >
                        Hold
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudentAction(s.id, "left")}
                        className={`h-8 rounded-lg px-2 text-[10.5px] font-extrabold whitespace-nowrap transition ${
                          d.action === "left"
                            ? "bg-rose-600 text-white"
                            : "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                        }`}
                      >
                        Left
                      </button>
                    </div>
                  </div>

                  {/* Subject Summary & Toggle when Promoting */}
                  {d.action === "promote" && (
                    <div className="mt-2 border-t border-slate-200/70 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : s.id)
                        }
                        className="flex w-full items-center justify-between gap-2 text-left text-[11px] font-bold text-[#0F2942]"
                      >
                        <span className="truncate">
                          11th ({d.stream}) Subjects ({d.subjects.length}):{" "}
                          <span className="font-medium text-slate-600">
                            {d.subjects.join(", ")}
                          </span>
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {allStreamSubs.map((sub) => {
                            const isComp = rule.compulsory.includes(sub);
                            const checked = d.subjects.includes(sub);
                            return (
                              <button
                                key={sub}
                                type="button"
                                disabled={isComp}
                                onClick={() => toggleSubject(s.id, sub)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                  checked
                                    ? isComp
                                      ? "bg-[#0F2942] text-amber-300 opacity-95"
                                      : "bg-emerald-600 text-white"
                                    : "border border-slate-300 bg-white text-slate-600 hover:border-[#0F2942]"
                                }`}
                              >
                                {checked && <Check className="h-3 w-3 shrink-0" />}
                                <span>{sub}</span>
                                {isComp && (
                                  <span className="text-[9px] opacity-80">
                                    (Core)
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
