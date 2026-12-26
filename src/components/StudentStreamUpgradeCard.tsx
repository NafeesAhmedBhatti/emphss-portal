"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Lock,
  PencilLine,
  Sparkles,
} from "lucide-react";
import {
  HIGHER_SECONDARY_STREAMS,
  STREAM_SUBJECT_CATALOG,
  type HigherSecondaryStream,
} from "@/lib/constants";

interface ExistingStreamRequest {
  id: string;
  requestedStream: string;
  requestedClass: string;
  requestedSubjects: string;
  status: string;
  updatedAt: string;
}

export function StudentStreamUpgradeCard({
  studentName,
  studentAuthHeaders,
  demoMode = false,
}: {
  studentName: string;
  studentAuthHeaders: Record<string, string>;
  demoMode?: boolean;
}) {
  const [loading, setLoading] = useState(!demoMode);
  const [stream, setStream] = useState<HigherSecondaryStream>("Medical");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([
    ...STREAM_SUBJECT_CATALOG.Medical.defaultSelected,
  ]);
  const [existingReq, setExistingReq] = useState<ExistingStreamRequest | null>(
    null
  );
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (demoMode) {
      setLoading(false);
      return;
    }
    let active = true;
    fetch("/api/students/stream-upgrade", {
      cache: "no-store",
      headers: studentAuthHeaders,
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.request) {
          setExistingReq(data.request);
          const reqStream = data.request.requestedStream as HigherSecondaryStream;
          if (STREAM_SUBJECT_CATALOG[reqStream]) {
            setStream(reqStream);
            const subs = String(data.request.requestedSubjects || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            setSelectedSubjects(
              subs.length > 0
                ? subs
                : [...STREAM_SUBJECT_CATALOG[reqStream].defaultSelected]
            );
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentAuthHeaders, demoMode]);

  function handleSelectStream(next: HigherSecondaryStream) {
    setStream(next);
    setSelectedSubjects([...STREAM_SUBJECT_CATALOG[next].defaultSelected]);
    setError("");
    setSuccessMsg("");
  }

  function handleToggleSubject(sub: string) {
    const rule = STREAM_SUBJECT_CATALOG[stream];
    if (rule.compulsory.includes(sub)) return;
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
    setError("");
  }

  async function handleSubmit() {
    const rule = STREAM_SUBJECT_CATALOG[stream];
    if (selectedSubjects.length < rule.minSubjects) {
      setError(
        `Kindly select at least ${rule.minSubjects} subjects for ${rule.label}.`
      );
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccessMsg("");

    if (demoMode) {
      const requestedClass = `11th (${stream})`;
      setTimeout(() => {
        setExistingReq({
          id: "demo-req-1",
          requestedStream: stream,
          requestedClass,
          requestedSubjects: selectedSubjects.join(", "),
          status: "Pending",
          updatedAt: new Date().toISOString(),
        });
        setEditing(false);
        setSuccessMsg(
          `Your choice for Class ${requestedClass} has been recorded! Your Digital ID Card will update automatically once confirmed by the School Office.`
        );
        setSubmitting(false);
      }, 280);
      return;
    }

    try {
      const res = await fetch("/api/students/stream-upgrade", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...studentAuthHeaders,
        },
        body: JSON.stringify({ stream, subjects: selectedSubjects }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit stream selection.");
        return;
      }
      setExistingReq(data.request);
      setEditing(false);
      setSuccessMsg(
        `Your choice for Class ${data.request.requestedClass} has been submitted! Your Digital ID Card will update automatically once confirmed by the School Office.`
      );
    } catch {
      setError("Network error. Kindly check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return null;

  const rule = STREAM_SUBJECT_CATALOG[stream];
  const allStreamSubjects = Array.from(
    new Set([...rule.compulsory, ...rule.electives])
  );
  const submittedSubjectList = existingReq
    ? existingReq.requestedSubjects
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="no-print overflow-hidden rounded-3xl border border-[#0F2942]/15 bg-white shadow-[0_14px_38px_-22px_rgba(15,41,66,0.35)]">
      {/* Royal Navy & Gold Header */}
      <div className="relative bg-gradient-to-br from-[#08192B] via-[#0F2942] to-[#163B5E] px-4 py-4 text-white sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 left-0 h-[2.5px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
        />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300 shadow-2xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                <Sparkles className="h-2.5 w-2.5" />
                Class 10th → Class 11th Upgrade
              </span>
              <h2 className="font-heading mt-1 text-base font-extrabold tracking-tight text-white sm:text-lg">
                Choose Your Class 11th Stream &amp; Subjects
              </h2>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {existingReq && !editing ? (
          <div className="space-y-3.5">
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-heading text-sm font-extrabold text-emerald-950">
                      Stream Preference Submitted
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-emerald-800">
                      Selected Class:{" "}
                      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-extrabold text-emerald-950">
                        Class {existingReq.requestedClass}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl border border-[#0F2942]/20 bg-white px-3 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-colors hover:bg-slate-50"
                >
                  <PencilLine className="h-3.5 w-3.5 text-amber-600" />
                  <span>Change Choice</span>
                </button>
              </div>

              <div className="mt-3 border-t border-emerald-200/70 pt-3">
                <p className="text-[10.5px] font-extrabold tracking-wider text-emerald-900 uppercase">
                  Selected Subjects ({submittedSubjectList.length})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {submittedSubjectList.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2942]"
                    >
                      <Check className="h-3 w-3 text-emerald-600" />
                      {sub}
                    </span>
                  ))}
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Thank you, <strong>{studentName}</strong>. No new registration
                form is needed — your existing EMPHSS Digital ID Card &amp; Roll
                Number will update automatically once confirmed by the School
                Office.
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs leading-relaxed text-slate-600 sm:text-[13px]">
              Respected Parent &amp; Dear <strong>{studentName}</strong>, kindly
              select your preferred <strong>Class 11th Stream</strong> and
              subjects below. You do <strong>not</strong> need to fill a new
              registration form — your existing EMPHSS ID Card will update
              automatically once approved.
            </p>

            {/* Step 1: Pick Stream */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                  1. Select Your Stream
                </p>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800 border border-amber-200">
                  Class 11th ({stream})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {HIGHER_SECONDARY_STREAMS.map((st) => {
                  const active = stream === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleSelectStream(st)}
                      className={`relative flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all active:scale-[0.98] ${
                        active
                          ? "bg-gradient-to-r from-[#0A1D32] to-[#163B5E] text-amber-300 shadow-sm ring-2 ring-amber-400/60"
                          : "border border-slate-200 bg-slate-50/80 text-[#0F2942] hover:border-[#0F2942]/35 hover:bg-white"
                      }`}
                    >
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      )}
                      <span>{st}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-[11.5px] font-medium text-slate-600 border border-slate-100">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{rule.shortDesc}</span>
              </p>
            </div>

            {/* Step 2: Confirm Valid Subjects ONLY for Selected Stream */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-[11px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                  2. Confirm Your {stream} Subjects
                </p>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-600">
                  {selectedSubjects.length} selected • min {rule.minSubjects}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {allStreamSubjects.map((sub) => {
                  const isComp = rule.compulsory.includes(sub);
                  const checked = selectedSubjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      disabled={isComp}
                      onClick={() => handleToggleSubject(sub)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                        checked
                          ? isComp
                            ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                            : "bg-emerald-600 text-white shadow-2xs hover:bg-emerald-700"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-[#0F2942] hover:text-[#0F2942]"
                      }`}
                    >
                      {isComp ? (
                        <Lock className="h-3 w-3 shrink-0 opacity-85" />
                      ) : checked ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" />
                      )}
                      <span>{sub}</span>
                      {isComp && (
                        <span className="rounded bg-white/12 px-1 py-0.2 text-[9px] font-extrabold tracking-wide text-amber-200 uppercase">
                          Core
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Core subjects are fixed for {stream}. Tap optional subjects to
                add or remove them.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A1D32] via-[#0F2942] to-[#173D61] px-5 text-xs font-extrabold text-amber-300 shadow-md ring-1 ring-amber-400/30 transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] disabled:opacity-50 sm:text-sm"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>Submit Class 11th ({stream}) Choice</span>
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="h-11 rounded-2xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
