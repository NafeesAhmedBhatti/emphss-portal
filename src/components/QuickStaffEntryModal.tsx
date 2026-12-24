"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  UserX,
  X,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { formatDateDMY } from "@/lib/constants";

export interface StaffEntryTeacherOption {
  id: string;
  fullName: string;
  teacherCode: string;
  roleSummary?: string;
}

export interface StaffEntrySupportOption {
  id: string;
  fullName: string;
  staffCode: string;
  staffType: string;
}

function getTodayIstIso(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

function getCurrentIstHHMM(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(11, 16);
}

/**
 * 1-Tap Staff Attendance Entry Modal (Late Arrival / Early Exit / Full-Day Absent).
 * Accessible directly from Monitor / Record / Fee desks so staff never have to hunt inside Payroll.
 */
export function QuickStaffEntryModal({
  open,
  onClose,
  teachers,
  supportStaff = [],
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  teachers: StaffEntryTeacherOption[];
  supportStaff?: StaffEntrySupportOption[];
  onSaved?: () => void;
}) {
  const [staffGroup, setStaffGroup] = useState<"all" | "teachers" | "support">("all");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id || "");
  const [kind, setKind] = useState<"LATE_ENTRY" | "HALF_DAY" | "FULL_DAY">(
    "LATE_ENTRY"
  );
  const [entryDate, setEntryDate] = useState(getTodayIstIso);
  const [entryTime, setEntryTime] = useState(getCurrentIstHHMM);
  const [note, setNote] = useState("");
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!open) return null;

  const combinedStaff = [
    ...teachers.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      code: t.teacherCode,
      description: t.roleSummary || "Teaching Faculty",
      isSupport: false,
    })),
    ...supportStaff.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      code: s.staffCode,
      description:
        s.staffType === "Driver"
          ? "School Driver (Support Staff)"
          : s.staffType === "Peon"
            ? "School Peon (Support Staff)"
            : `${s.staffType || "Support"} Staff`,
      isSupport: true,
    })),
  ];

  const visibleStaff =
    staffGroup === "teachers"
      ? combinedStaff.filter((s) => !s.isSupport)
      : staffGroup === "support"
        ? combinedStaff.filter((s) => s.isSupport)
        : combinedStaff;

  const selectedPerson =
    visibleStaff.find((s) => s.id === teacherId) ?? visibleStaff[0] ?? null;
  const effectiveTeacherId = selectedPerson?.id || "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || success) return;
    if (!effectiveTeacherId || !selectedPerson) {
      setError("Please select a staff member.");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const billingMonth = entryDate.slice(0, 7);
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_adjustment",
          staffCategory: selectedPerson.isSupport ? "SUPPORT" : "TEACHER",
          teacherId: effectiveTeacherId,
          billingMonth,
          entryDate,
          kind,
          departureTime: kind === "FULL_DAY" ? "" : entryTime,
          note: note.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not record entry.");
      } else {
        const tName = selectedPerson.fullName || "Staff Member";
        const kindLabel =
          kind === "LATE_ENTRY"
            ? "Late Arrival"
            : kind === "HALF_DAY"
              ? "Early Exit"
              : "Full-Day Absent";
        setSuccess(`${kindLabel} recorded for ${tName}.`);
        setNote("");
        onSaved?.();
        window.setTimeout(() => {
          setSuccess("");
          onClose();
        }, 1000);
      }
    } catch {
      setError("Network error while saving entry.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#0F2942] px-5 py-4 text-white">
          <div>
            <p className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              Daily Staff Attendance
            </p>
            <h3 className="font-heading text-base font-extrabold">
              Mark Late / Early / Absent
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Staff Entry"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* 3 Clear Type Pills */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
            {[
              { id: "LATE_ENTRY" as const, label: "Late In", icon: Clock },
              { id: "HALF_DAY" as const, label: "Early Out", icon: LogOut },
              { id: "FULL_DAY" as const, label: "Absent", icon: UserX },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = kind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setKind(opt.id);
                    setError("");
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all ${
                    active
                      ? "bg-[#0F2942] text-amber-300 shadow-xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                Select Staff Member
              </label>
              {supportStaff.length > 0 && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-extrabold">
                  {(
                    [
                      { id: "all", label: `All (${combinedStaff.length})` },
                      { id: "teachers", label: `Faculty (${teachers.length})` },
                      { id: "support", label: `Drivers & Peons (${supportStaff.length})` },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setStaffGroup(g.id);
                        const nextList =
                          g.id === "teachers"
                            ? combinedStaff.filter((s) => !s.isSupport)
                            : g.id === "support"
                              ? combinedStaff.filter((s) => s.isSupport)
                              : combinedStaff;
                        if (nextList.length > 0) setTeacherId(nextList[0].id);
                      }}
                      className={`rounded-md px-2 py-1 transition ${
                        staffGroup === g.id
                          ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                          : "text-slate-600 hover:text-[#0F2942]"
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <CustomSelect
              ariaLabel="Select Staff Member"
              value={effectiveTeacherId}
              onChange={setTeacherId}
              options={visibleStaff.map((s) => ({
                value: s.id,
                label: s.fullName,
                badge: s.code,
                description: s.description,
              }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                <span>Date</span>
                <span className="font-bold text-[#0F2942] normal-case">
                  {formatDateDMY(entryDate)}
                </span>
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            {kind !== "FULL_DAY" ? (
              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
                  {kind === "LATE_ENTRY" ? "Arrival Time" : "Exit Time"}
                </label>
                <input
                  type="time"
                  required
                  value={entryTime}
                  onChange={(e) => setEntryTime(e.target.value)}
                  className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            ) : (
              <div className="flex items-end">
                <div className="flex h-10.5 w-full items-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-[11px] font-bold text-rose-800">
                  Full-day absent
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-extrabold tracking-wide text-slate-600 uppercase">
              Reason / Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Bus delay, Personal work"
              className="h-10.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {error}
            </p>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !!success}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
