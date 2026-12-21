"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { getCurrentIstMonth, getSessionMonths } from "@/lib/constants";

interface ClassStudentRow {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  rollNumber: number;
  currentClass: string;
  photoData: string | null;
  rating: {
    uniform: number;
    behavior: number;
    discipline: number;
    regularity: number;
    totalScore: number;
    note: string;
    updatedAt: string;
  } | null;
}

interface DraftScores {
  uniform: number;
  behavior: number;
  discipline: number;
  regularity: number;
  note: string;
  dirty?: boolean;
}

const PILLARS: Array<{
  key: "uniform" | "behavior" | "discipline" | "regularity";
  label: string;
  hint: string;
}> = [
  { key: "uniform", label: "Uniform", hint: "Neatness & dress code" },
  { key: "behavior", label: "Behavior", hint: "Respect for teachers & peers" },
  { key: "discipline", label: "Discipline", hint: "Class & school conduct" },
  { key: "regularity", label: "Regularity", hint: "Attendance & punctuality" },
];

export function TeacherDisciplineDesk({
  formTeacherClass,
  sessionYear = "2026-27",
}: {
  formTeacherClass: string;
  sessionYear?: string;
}) {
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentIstMonth());
  const [students, setStudents] = useState<ClassStudentRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftScores>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const monthOptions = useMemo(() => {
    const months = getSessionMonths(sessionYear);
    const cur = getCurrentIstMonth();
    const list = months.map((m) => ({
      value: m.ym,
      label: m.label,
      badge: m.ym === cur ? "Current" : undefined,
    }));
    if (!list.some((m) => m.value === cur)) {
      list.unshift({ value: cur, label: cur, badge: "Current" });
    }
    return list;
  }, [sessionYear]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFeedback(null);
    fetch(
      `/api/discipline?scope=my-class&month=${encodeURIComponent(monthKey)}&className=${encodeURIComponent(formTeacherClass)}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const rows: ClassStudentRow[] = Array.isArray(data.students) ? data.students : [];
        setStudents(rows);
        const nextDrafts: Record<string, DraftScores> = {};
        for (const s of rows) {
          if (s.rating) {
            nextDrafts[s.id] = {
              uniform: s.rating.uniform,
              behavior: s.rating.behavior,
              discipline: s.rating.discipline,
              regularity: s.rating.regularity,
              note: s.rating.note || "",
            };
          }
        }
        setDrafts(nextDrafts);
      })
      .catch(() => {
        if (active) setFeedback({ type: "err", text: "Unable to load class roster." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [monthKey, formTeacherClass]);

  function setPillar(
    studentId: string,
    pillar: "uniform" | "behavior" | "discipline" | "regularity",
    value: number
  ) {
    setDrafts((prev) => {
      const cur = prev[studentId] || {
        uniform: 4,
        behavior: 4,
        discipline: 4,
        regularity: 4,
        note: "",
      };
      return {
        ...prev,
        [studentId]: { ...cur, [pillar]: value, dirty: true },
      };
    });
  }

  function setNote(studentId: string, note: string) {
    setDrafts((prev) => {
      const cur = prev[studentId] || {
        uniform: 4,
        behavior: 4,
        discipline: 4,
        regularity: 4,
        note: "",
      };
      return {
        ...prev,
        [studentId]: { ...cur, note, dirty: true },
      };
    });
  }

  function handleQuickFillUnrated(defaultScore: number) {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of students) {
        if (!next[s.id]) {
          next[s.id] = {
            uniform: defaultScore,
            behavior: defaultScore,
            discipline: defaultScore,
            regularity: defaultScore,
            note: "",
            dirty: true,
          };
        }
      }
      return next;
    });
  }

  async function handleSaveAll() {
    const payload = students
      .filter((s) => Boolean(drafts[s.id]))
      .map((s) => ({
        studentId: s.id,
        uniform: drafts[s.id].uniform,
        behavior: drafts[s.id].behavior,
        discipline: drafts[s.id].discipline,
        regularity: drafts[s.id].regularity,
        note: drafts[s.id].note || "",
      }));

    if (payload.length === 0) {
      setFeedback({
        type: "err",
        text: "Rate at least one student (1–5) before saving.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/discipline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthKey,
          className: formTeacherClass,
          ratings: payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Unable to save ratings." });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Saved discipline ratings for ${data.savedCount} student${data.savedCount === 1 ? "" : "s"} in Class ${formTeacherClass}!`,
      });
    } catch {
      setFeedback({ type: "err", text: "Network error while saving ratings." });
    } finally {
      setSaving(false);
    }
  }

  const ratedCount = students.filter((s) => Boolean(drafts[s.id])).length;
  const pctDone =
    students.length > 0 ? Math.round((ratedCount / students.length) * 100) : 0;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
    );
  }, [students, search]);

  return (
    <div className="space-y-4">
      {/* Compact Navy Executive Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              <ShieldCheck className="h-3 w-3" />
              Form Teacher Desk • Class {formTeacherClass}
            </span>
            <h2 className="font-heading mt-1 text-lg font-extrabold text-white sm:text-xl">
              Monthly Discipline &amp; Conduct Rating
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Rate each student (1–5) on Uniform, Behavior, Discipline &amp; Regularity. Updates student progress automatically.
            </p>
          </div>
          <div className="w-full shrink-0 sm:w-44">
            <CustomSelect
              ariaLabel="Select Rating Month"
              value={monthKey}
              onChange={setMonthKey}
              size="sm"
              align="right"
              options={monthOptions}
            />
          </div>
        </div>

        {/* Completion Progress Strip */}
        <div className="mt-3.5 rounded-2xl border border-white/12 bg-white/8 px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="text-slate-200">
              Class Progress: {ratedCount} / {students.length} Students Rated
            </span>
            <span className="text-amber-300">{pctDone}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              style={{ width: `${pctDone}%` }}
              className="h-full rounded-full bg-amber-400 transition-all duration-300"
            />
          </div>
        </div>
      </div>

      {/* Action & Search Bar */}
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search roll no., student name, or ID..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ratedCount < students.length && (
            <button
              type="button"
              onClick={() => handleQuickFillUnrated(4)}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Fill Remaining (4/5)
            </button>
          )}
          <button
            type="button"
            disabled={saving || ratedCount === 0}
            onClick={handleSaveAll}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Ratings ({ratedCount})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Student Rating Cards */}
      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading Class {formTeacherClass} roster...
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500">
          No active students found in Class {formTeacherClass}.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredStudents.map((stu) => {
            const d = drafts[stu.id];
            const total = d
              ? d.uniform + d.behavior + d.discipline + d.regularity
              : null;
            const pct = total !== null ? Math.round((total / 20) * 100) : null;

            return (
              <div
                key={stu.id}
                className={`rounded-2xl border bg-white p-3.5 shadow-2xs transition ${
                  d ? "border-emerald-200/90" : "border-slate-200"
                }`}
              >
                {/* Student Header */}
                <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 pb-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#0F2942] text-xs font-extrabold text-amber-300">
                      {stu.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={stu.photoData}
                          alt={stu.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        stu.studentName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        Roll #{stu.rollNumber} • {stu.studentName}
                      </p>
                      <p className="truncate text-[10.5px] font-medium text-slate-500">
                        {stu.referenceId} • S/D of {stu.fatherName}
                      </p>
                    </div>
                  </div>
                  {pct !== null ? (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                      {total}/20 ({pct}%)
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      Pending
                    </span>
                  )}
                </div>

                {/* 4 Pillars: 1–5 Pill Selectors */}
                <div className="mt-2.5 space-y-2">
                  {PILLARS.map((p) => {
                    const currentVal = d ? d[p.key] : 0;
                    return (
                      <div
                        key={p.key}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="block text-[11px] font-extrabold text-[#0F2942]">
                            {p.label}
                          </span>
                          <span className="hidden text-[10px] text-slate-400 sm:block">
                            {p.hint}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {[1, 2, 3, 4, 5].map((num) => {
                            const active = currentVal === num;
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setPillar(stu.id, p.key, num)}
                                className={`h-7 w-7 rounded-lg text-xs font-extrabold transition-all active:scale-95 ${
                                  active
                                    ? num >= 4
                                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                                      : num === 3
                                        ? "bg-amber-500 text-white shadow-2xs"
                                        : "bg-rose-600 text-white shadow-2xs"
                                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-[#0F2942]/40 hover:bg-white"
                                }`}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Optional 1-line Teacher Remark */}
                <input
                  type="text"
                  value={d?.note || ""}
                  onChange={(e) => setNote(stu.id, e.target.value)}
                  placeholder="Optional short remark (e.g., Neat uniform & polite)"
                  maxLength={160}
                  className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-700 outline-none focus:border-[#0F2942] focus:bg-white"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Sticky Save Bar */}
      {students.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving || ratedCount === 0}
            onClick={handleSaveAll}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 shadow-sm transition hover:bg-[#163B5E] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Class {formTeacherClass} Ratings ({ratedCount}/{students.length})
          </button>
        </div>
      )}
    </div>
  );
}
