"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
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
}: {
  studentName: string;
  studentAuthHeaders: Record<string, string>;
}) {
  const [loading, setLoading] = useState(true);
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
  }, [studentAuthHeaders]);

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
        `Please select at least ${rule.minSubjects} subjects for ${rule.label}.`
      );
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccessMsg("");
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
        `Submitted ${data.request.requestedClass}! Your Digital ID Card will update automatically once School Office confirms.`
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return null;

  const rule = STREAM_SUBJECT_CATALOG[stream];
  const allStreamSubjects = Array.from(
    new Set([...rule.compulsory, ...rule.electives])
  );

  return (
    <div className="no-print overflow-hidden rounded-2xl border-2 border-amber-400 bg-white shadow-sm sm:rounded-3xl">
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              Class 10th → Class 11th Upgrade
            </p>
            <h2 className="font-heading truncate text-sm font-extrabold text-white">
              Choose Your Class 11th Stream &amp; Subjects
            </h2>
          </div>
        </div>
        <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
      </div>

      <div className="space-y-3.5 p-4">
        {existingReq && !editing ? (
          <div className="space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-xs font-extrabold text-emerald-950">
                    Stream Choice Submitted — {existingReq.requestedClass}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-900">
                    <strong>Subjects:</strong> {existingReq.requestedSubjects}
                  </p>
                  <p className="mt-1 text-[10.5px] font-semibold text-slate-600">
                    No need to fill a new registration form, {studentName}. Your
                    existing ID Card will update automatically once School Office
                    confirms your stream!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="shrink-0 rounded-lg border border-[#0F2942]/20 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] hover:bg-slate-50"
              >
                Change
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs leading-relaxed text-slate-600">
              Select your preferred <strong>Class 11th Stream</strong> and
              subjects below. You do <strong>not</strong> need to re-register —
              your existing EMPHSS ID Card will update automatically once
              approved.
            </p>

            {/* Step 1: Pick Stream */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#0F2942] uppercase tracking-wide">
                1. Choose Stream
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {HIGHER_SECONDARY_STREAMS.map((st) => {
                  const active = stream === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleSelectStream(st)}
                      className={`h-9.5 rounded-xl px-2.5 text-xs font-extrabold transition ${
                        active
                          ? "bg-[#0F2942] text-amber-300 shadow-xs"
                          : "border border-slate-200 bg-slate-50 text-[#0F2942] hover:border-[#0F2942]/40"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                {rule.shortDesc}
              </p>
            </div>

            {/* Step 2: Tick Valid Subjects ONLY for Selected Stream */}
            <div>
              <p className="mb-1.5 text-[11px] font-extrabold text-[#0F2942] uppercase tracking-wide">
                2. Confirm Your {stream} Subjects ({selectedSubjects.length}{" "}
                selected • min {rule.minSubjects})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allStreamSubjects.map((sub) => {
                  const isComp = rule.compulsory.includes(sub);
                  const checked = selectedSubjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      disabled={isComp}
                      onClick={() => handleToggleSubject(sub)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        checked
                          ? isComp
                            ? "bg-[#0F2942] text-amber-300"
                            : "bg-emerald-600 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-[#0F2942]"
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                      <span>{sub}</span>
                      {isComp && (
                        <span className="text-[9.5px] opacity-80">(Core)</span>
                      )}
                    </button>
                  );
                })}
              </div>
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-[#0F2942] shadow-xs transition hover:bg-amber-300 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>Submit {stream} Choice for Approval</span>
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="h-10 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"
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
