"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Briefcase,
  Check,
  CreditCard,
  KeyRound,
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
            View teacher records, reset Personal Login PINs, or activate/deactivate profiles.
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
          Login tab with their 10-digit Mobile Number and Personal PIN to create
          their profile &amp; ID card.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {teachers.map((t) => (
            <div
              key={t.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
            >
              {/* Teacher Identity Header */}
              <div className="flex items-start gap-3.5">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-400 sm:h-14 sm:w-14">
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
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {t.teacherCode}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        t.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {t.isActive ? "Active" : "Inactive"}
                    </span>
                    {t.formTeacherClass && (
                      <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        Form Teacher: {t.formTeacherClass}
                      </span>
                    )}
                  </div>

                  <h2 className="font-heading mt-1.5 truncate text-base font-extrabold text-[#0F2942]">
                    {t.fullName}
                  </h2>
                  <p className="truncate text-xs font-semibold text-amber-700">
                    {t.qualification}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <a
                      href={`tel:${t.mobileNumber}`}
                      className="hover:underline"
                    >
                      Mobile: {t.mobileNumber}
                    </a>
                  </p>
                </div>
              </div>

              {/* Clean Mobile-Responsive Action Buttons Bar */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIdCardTeacher(t)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 sm:flex-initial"
                  title="View / Download Official Teacher ID Card"
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#0F2942]" />
                  ID Card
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
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 sm:flex-initial"
                  title="Change or Reset Teacher's Personal Login PIN"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  Change PIN
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(t)}
                  className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 sm:flex-initial"
                >
                  {t.isActive ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t)}
                  className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 p-2 text-rose-600 hover:bg-rose-100"
                  title="Delete Teacher"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {pinEditId === t.id && (
                <form
                  onSubmit={(e) => handleSetTeacherPin(t, e)}
                  className="mt-3 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:flex-row sm:items-center"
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
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={pinSavingId === t.id}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-50 sm:flex-initial"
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
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3 text-xs">
                {(t.fatherName || t.motherName || t.address) && (
                  <p className="leading-relaxed text-slate-600">
                    {t.fatherName && (
                      <>
                        <strong>Father:</strong> {t.fatherName} •{" "}
                      </>
                    )}
                    {t.motherName && (
                      <>
                        <strong>Mother:</strong> {t.motherName} •{" "}
                      </>
                    )}
                    {t.address && (
                      <>
                        <strong>Address:</strong> {t.address}
                      </>
                    )}
                  </p>
                )}
                <p className="flex items-start gap-1.5 text-slate-700">
                  <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2942]" />
                  <span>
                    <strong>{t.subjects}</strong> • Classes: {t.classesTaught}
                  </span>
                </p>
                <p className="flex items-start gap-1.5 text-slate-600">
                  <Briefcase className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{t.roleSummary}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Teacher ID Card Preview Modal */}
      {idCardTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-4 shadow-2xl sm:p-6">
            <div className="no-print mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                Teacher ID Card — {idCardTeacher.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setIdCardTeacher(null)}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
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
                  { label: "Subjects / Dept", value: idCardTeacher.subjects },
                  { label: "Classes / Wing", value: idCardTeacher.classesTaught },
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
                ],
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
