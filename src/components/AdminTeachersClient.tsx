"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Check,
  CreditCard,
  KeyRound,
  MapPin,
  Phone,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import type { TeacherRecord } from "@/components/TeacherPortalClient";
import { IdCardPreview } from "@/components/IdCardPreview";

export function AdminTeachersClient({
  initialTeachers,
}: {
  initialTeachers: TeacherRecord[];
}) {
  const [teachers, setTeachers] = useState<TeacherRecord[]>(initialTeachers);
  const [pinEditId, setPinEditId] = useState<string | null>(null);
  const [newPinValue, setNewPinValue] = useState("");
  const [pinSavingId, setPinSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [idCardTeacher, setIdCardTeacher] = useState<TeacherRecord | null>(
    null
  );

  async function handleSetTeacherPin(teacher: TeacherRecord, e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newPinValue.trim();
    if (trimmed.length < 4 || trimmed.length > 32) {
      window.alert("Teacher PIN must be between 4 and 32 characters.");
      return;
    }
    setPinSavingId(teacher.id);
    try {
      const res = await fetch(`/api/teachers/${teacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_pin", pin: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || "Unable to update teacher PIN.");
        return;
      }
      setTeachers((prev) =>
        prev.map((t) => (t.id === teacher.id ? data.teacher : t))
      );
      setStatusMessage(
        `Updated Personal PIN for ${teacher.fullName} (${teacher.teacherCode} • Mobile: ${teacher.mobileNumber}).`
      );
      setPinEditId(null);
      setNewPinValue("");
    } finally {
      setPinSavingId(null);
    }
  }

  async function handleToggleActive(teacher: TeacherRecord) {
    const res = await fetch(`/api/teachers/${teacher.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: teacher.fullName,
        fatherName: teacher.fatherName,
        motherName: teacher.motherName,
        address: teacher.address,
        mobileNumber: teacher.mobileNumber,
        qualification: teacher.qualification,
        classesTaught: teacher.classesTaught,
        formTeacherClass: teacher.formTeacherClass || "None",
        subjects: teacher.subjects,
        roleSummary: teacher.roleSummary,
        isActive: !teacher.isActive,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setTeachers((prev) =>
        prev.map((t) => (t.id === teacher.id ? data.teacher : t))
      );
    }
  }

  async function handleDelete(teacher: TeacherRecord) {
    if (!window.confirm(`Delete ${teacher.fullName} (${teacher.teacherCode})?`))
      return;
    const res = await fetch(`/api/teachers/${teacher.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setTeachers((prev) => prev.filter((t) => t.id !== teacher.id));
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#0F2942] sm:text-2xl">
            Faculty Management ({teachers.length})
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            View faculty profiles, official ID cards, reset Personal PINs, or manage status.
          </p>
        </div>

        <Link
          href="/teacher/dashboard"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#163B5E] sm:w-auto"
        >
          <UserPlus className="h-4 w-4 text-amber-400" />
          Add / Edit in Teacher Portal
        </Link>
      </div>

      {statusMessage && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 sm:flex-row sm:items-center">
          <p className="font-bold">{statusMessage}</p>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="self-end rounded-xl border border-emerald-300 bg-white px-3 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100 sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {teachers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 sm:p-10">
          No teacher profiles registered yet. Teachers can log in on the Teacher
          Login tab to create their profile &amp; ID card.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {teachers.map((t) => {
            const isPrincipal =
              /\bprincipal\b/i.test(t.roleSummary || "") &&
              !/\bvice\s*principal\b/i.test(t.roleSummary || "");

            return (
              <div
                key={t.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 shadow-xs sm:p-5 ${
                  isPrincipal
                    ? "border-amber-300 ring-1 ring-amber-200/70"
                    : "border-slate-200"
                }`}
              >
                <div>
                  {/* 1. Clean Top Identity Header */}
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-15 w-15 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100 text-slate-400 sm:h-16 sm:w-16 ${
                        isPrincipal
                          ? "border-2 border-amber-500 shadow-xs"
                          : "border border-slate-200"
                      }`}
                    >
                      {t.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={t.photoData}
                          alt={t.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-6 w-6" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                          {t.teacherCode}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                            t.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {t.isActive ? "Active" : "Inactive"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                            isPrincipal
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isPrincipal && <Award className="h-3 w-3 text-amber-600" />}
                          {t.roleSummary || "Teaching Faculty"}
                        </span>
                      </div>

                      <h2 className="font-heading mt-1.5 truncate text-base font-extrabold text-[#0F2942] sm:text-lg">
                        {t.fullName}
                      </h2>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-bold text-amber-700">
                          {t.qualification}
                        </span>
                        <a
                          href={`tel:${t.mobileNumber}`}
                          className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-[#0F2942] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          {t.mobileNumber}
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* 2. Structured Details Grid (Clean Boxes Instead of Jammed Bullet Dots) */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                        Father&apos;s Name
                      </p>
                      <p className="mt-0.5 truncate font-semibold text-slate-800">
                        {t.fatherName || "—"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                        Mother&apos;s Name
                      </p>
                      <p className="mt-0.5 truncate font-semibold text-slate-800">
                        {t.motherName || "—"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                        Form Teacher
                      </p>
                      <p className="mt-0.5 truncate font-bold text-[#0F2942]">
                        {t.formTeacherClass
                          ? `Class ${t.formTeacherClass}`
                          : "Not Assigned"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                        Address / Village
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 truncate font-semibold text-slate-800">
                        <MapPin className="h-3 w-3 shrink-0 text-amber-600" />
                        <span className="truncate">{t.address || "—"}</span>
                      </p>
                    </div>

                    <div className="col-span-2 border-t border-slate-200/70 pt-2">
                      <div className="flex items-start gap-1.5">
                        <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2942]" />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#0F2942]">
                            {t.subjects}
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                            Classes: {t.classesTaught}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Single-Row Equal-Height Action Buttons Bar (Never Wraps or Breaks Lines) */}
                <div className="mt-3.5">
                  <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIdCardTeacher(t)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-2.5 text-xs font-bold whitespace-nowrap text-white shadow-2xs hover:bg-[#163B5E]"
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>ID Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (pinEditId === t.id) {
                          setPinEditId(null);
                          setNewPinValue("");
                        } else {
                          setPinEditId(t.id);
                          setNewPinValue("");
                        }
                      }}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold whitespace-nowrap text-amber-900 hover:bg-amber-100"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>Set PIN</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleActive(t)}
                      className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold whitespace-nowrap text-slate-700 hover:bg-slate-100"
                    >
                      {t.isActive ? "Deactivate" : "Activate"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(t)}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                      title="Delete Teacher"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {pinEditId === t.id && (
                    <form
                      onSubmit={(e) => handleSetTeacherPin(t, e)}
                      className="mt-2.5 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 sm:flex-row sm:items-center"
                    >
                      <input
                        type="text"
                        required
                        minLength={4}
                        maxLength={32}
                        autoFocus
                        value={newPinValue}
                        onChange={(e) => setNewPinValue(e.target.value)}
                        placeholder={`New PIN for ${t.mobileNumber} (4-32 chars)`}
                        className="w-full flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="submit"
                          disabled={pinSavingId === t.id}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0F2942] px-3 py-2 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-50 sm:flex-initial"
                        >
                          <Check className="h-3.5 w-3.5 text-amber-400" />
                          {pinSavingId === t.id ? "Saving..." : "Save PIN"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPinEditId(null);
                            setNewPinValue("");
                          }}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Teacher ID Card Preview Modal */}
      {idCardTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-4 shadow-2xl sm:p-6">
            <div className="no-print mb-3 flex items-center justify-between gap-2">
              <h3 className="font-heading truncate text-base font-extrabold text-[#0F2942] sm:text-lg">
                Official ID Card — {idCardTeacher.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setIdCardTeacher(null)}
                className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <IdCardPreview
              card={{
                type: "teacher",
                idNumber: idCardTeacher.teacherCode,
                name: idCardTeacher.fullName,
                photoData: idCardTeacher.photoData,
                primaryBadge: idCardTeacher.qualification,
                sessionOrRole:
                  idCardTeacher.roleSummary || "Teaching Faculty",
                fields: [
                  {
                    label: "Designation",
                    value: idCardTeacher.roleSummary || "Teaching Faculty",
                  },
                  {
                    label: "Form Teacher",
                    value: idCardTeacher.formTeacherClass
                      ? `Class ${idCardTeacher.formTeacherClass}`
                      : "Not Assigned",
                  },
                  {
                    label: "Mobile Number",
                    value: idCardTeacher.mobileNumber,
                  },
                  {
                    label: "Address",
                    value: idCardTeacher.address || "Bawli",
                  },
                  { label: "Subjects / Dept", value: idCardTeacher.subjects },
                  { label: "Classes / Wing", value: idCardTeacher.classesTaught },
                ],
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
