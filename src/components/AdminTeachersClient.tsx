"use client";

import { useState } from "react";
import { useDirectoryBatch } from "./useDirectoryBatch";
import Link from "@/components/IntentLink";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  KeyRound,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Search,
  Trash2,
  Trophy,
  User,
  UserPlus,
  X,
} from "lucide-react";
import type { TeacherRecord } from "@/components/TeacherPortalClient";
import { IdCardPreview } from "@/components/IdCardPreview";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import { TEACHER_SUBJECT_OPTIONS } from "@/lib/constants";
import { compressStudentPhotoFile } from "@/lib/compress-photo";

const TeacherPerformanceDashboard = dynamic(
  () =>
    import("@/components/TeacherPerformanceDashboard").then(
      (m) => m.TeacherPerformanceDashboard
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
        Loading Teacher Performance Analytics...
      </div>
    ),
  }
);

const STAFF_ROLE_OPTIONS = [
  {
    value: "Teaching Faculty",
    label: "Teaching Faculty (Subject / Class Teacher)",
    badge: "Teacher",
  },
  {
    value: "Principal",
    label: "Principal (Head of Institution)",
    badge: "Executive ID",
  },
  {
    value: "Vice Principal",
    label: "Vice Principal",
    badge: "Admin",
  },
  {
    value: "Accountant (Fee Section)",
    label: "Accountant (Fee & Finance Section)",
    badge: "Accounts",
  },
  {
    value: "Office & Administrative Staff",
    label: "Office & Administrative Staff",
    badge: "Office",
  },
];

export function AdminTeachersClient({
  initialTeachers,
}: {
  initialTeachers: TeacherRecord[];
  initialTeacherRegistrationOpen?: boolean;
}) {
  const [teachers, setTeachers] = useState<TeacherRecord[]>(initialTeachers);
  const [pinEditId, setPinEditId] = useState<string | null>(null);
  const [newPinValue, setNewPinValue] = useState("");
  const [pinSavingId, setPinSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewTab, setViewTab] = useState<"directory" | "performance">(
    "directory"
  );
  const [inspectPerfTeacherId, setInspectPerfTeacherId] = useState<
    string | undefined
  >(undefined);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [idCardTeacher, setIdCardTeacher] = useState<TeacherRecord | null>(
    null
  );

  // Direct Admin Edit Modal State (No Redirect Needed)
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(
    null
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [editPhotoBusy, setEditPhotoBusy] = useState(false);
  const [editClassesOpen, setEditClassesOpen] = useState(false);
  const [photoUploadingId, setPhotoUploadingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [editError, setEditError] = useState("");
  const visibleClasses = useVisibleClassOptions();

  async function handleQuickTeacherPhoto(teacher: TeacherRecord, file: File) {
    setPhotoUploadingId(teacher.id);
    setErrorBanner(null);
    try {
      const dataUrl = await compressStudentPhotoFile(file);
      const res = await fetch(`/api/teachers/${teacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_photo", photoData: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Unable to upload teacher photo.");
        return;
      }
      setTeachers((prev) =>
        prev.map((t) => (t.id === teacher.id ? data.teacher : t))
      );
      setIdCardTeacher((prev) =>
        prev?.id === teacher.id ? data.teacher : prev
      );
      setStatusMessage(
        `Updated photo for ${data.teacher.fullName} (${data.teacher.teacherCode}).`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Unable to process teacher photo."
      );
    } finally {
      setPhotoUploadingId(null);
    }
  }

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

  async function handleSaveTeacherEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTeacher) return;
    setSavingEdit(true);
    setEditError("");
    try {
      const res = await fetch(`/api/teachers/${editingTeacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editingTeacher.fullName,
          fatherName: editingTeacher.fatherName,
          motherName: editingTeacher.motherName,
          address: editingTeacher.address,
          mobileNumber: editingTeacher.mobileNumber,
          qualification: editingTeacher.qualification,
          classesTaught: editingTeacher.classesTaught,
          formTeacherClass: editingTeacher.formTeacherClass || "None",
          subjects: editingTeacher.subjects,
          roleSummary: editingTeacher.roleSummary,
          isActive: editingTeacher.isActive,
          ...(editingTeacher.photoData
            ? { photoData: editingTeacher.photoData }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Unable to update teacher profile.");
        setSavingEdit(false);
        return;
      }
      setTeachers((prev) =>
        prev.map((t) => (t.id === editingTeacher.id ? data.teacher : t))
      );
      setStatusMessage(
        `Saved profile changes for ${data.teacher.fullName} (${data.teacher.teacherCode}).`
      );
      setEditingTeacher(null);
    } catch {
      setEditError("Network error while saving teacher profile.");
    } finally {
      setSavingEdit(false);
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

  const query = searchQuery.trim().toLowerCase();
  const directory = useDirectoryBatch(
    teachers.filter((t) => !query ||
      [t.fullName, t.teacherCode, t.roleSummary, t.subjects, t.classesTaught]
        .join(" ").toLowerCase().includes(query)
    ),
    JSON.stringify([viewTab, query])
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
            Faculty &amp; Staff
          </span>
          <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
            Teachers ({teachers.length})
          </h1>
          <p className="mt-0.5 text-xs text-slate-300">
            Edit profiles, view ID cards, reset PINs, or inspect teacher performance.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <Link
            href="/admin/settings?tab=controls#teacher-invite"
            className="inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-extrabold whitespace-nowrap text-white transition-colors hover:bg-white/20 sm:px-4"
          >
            <UserPlus className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>Invite Teacher</span>
          </Link>
          <Link
            href="/teacher/dashboard"
            className="inline-flex h-9.5 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-sm transition-colors hover:bg-amber-300 sm:px-4"
          >
            <User className="h-3.5 w-3.5 shrink-0" />
            <span>Teacher Portal</span>
          </Link>
        </div>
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

      {errorBanner && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 sm:flex-row sm:items-center">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorBanner}</span>
          </p>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="self-end rounded-xl border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-900 hover:bg-rose-100 sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Faculty Directory / Performance / Teacher of the Year Bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-full rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setViewTab("directory");
              setInspectPerfTeacherId(undefined);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap transition sm:flex-initial ${
              viewTab === "directory"
                ? "bg-[#0F2942] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
            }`}
          >
            <User className="h-3.5 w-3.5 shrink-0" />
            <span>Staff Directory ({teachers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab("performance")}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap transition sm:flex-initial ${
              viewTab === "performance"
                ? "bg-[#0F2942] text-amber-300 shadow-xs"
                : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>Performance</span>
          </button>
        </div>

        <Link
          href="/admin/awards?group=teacher"
          className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-2xs transition hover:bg-amber-100"
        >
          <Trophy className="h-3.5 w-3.5 text-amber-600" />
          <span>Teacher of the Year &amp; Voting →</span>
        </Link>
      </div>

      {viewTab === "performance" ? (
        <TeacherPerformanceDashboard
          mode="manage"
          initialInspectTeacherId={inspectPerfTeacherId}
        />
      ) : teachers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 sm:p-10">
          No teacher profiles registered yet. Teachers can log in on the Teacher
          Login tab to create their profile &amp; ID card.
        </div>
      ) : (
        <div className="space-y-3">
          {/* Clean Search Bar for Mobile & Desktop */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher by name, code, subject, or role..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-xs font-semibold text-[#0F2942] shadow-2xs outline-none focus:border-[#0F2942]"
            />
          </div>

          {(() => {
            const renderTeacherCard = (t: TeacherRecord) => {
            const isExpanded = expandedId === t.id;
            const isPrincipal =
              /\bprincipal\b/i.test(t.roleSummary || "") &&
              !/\bvice\s*principal\b/i.test(t.roleSummary || "");
            const hasMonitorDesk = /principal|office|admin/i.test(
              t.roleSummary || ""
            );

            return (
              <div
                key={t.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white p-3.5 shadow-xs transition-shadow hover:shadow-sm sm:p-4 ${
                  isExpanded
                    ? "border-[#0F2942]/35 ring-1 ring-[#0F2942]/10"
                    : isPrincipal
                      ? "border-amber-200/90"
                      : "border-slate-200"
                }`}
              >
                {/* Compact Tap-to-Expand Header Row with 1-Tap Quick Photo Upload */}
                <div className="flex w-full items-center gap-3">
                  <label
                    title={`Upload or change photo for ${t.fullName}`}
                    aria-label={`Upload photo for ${t.fullName}`}
                    className={`group relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-slate-100 text-slate-400 transition hover:ring-2 hover:ring-amber-400 ${
                      isPrincipal
                        ? "border-2 border-amber-500 shadow-xs"
                        : "border border-slate-200"
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      disabled={photoUploadingId === t.id}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          void handleQuickTeacherPhoto(t, file);
                        }
                      }}
                    />
                    <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[10px] bg-[#0F2942]/10 text-[#0F2942]">
                      {photoUploadingId === t.id ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#0F2942]" />
                      ) : t.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          decoding="async"
                          src={t.photoData}
                          alt={t.fullName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-heading text-xs font-extrabold text-[#0F2942]">
                          {t.fullName
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join("")
                            .toUpperCase() || "ST"}
                        </span>
                      )}
                    </span>
                    <span className="pointer-events-none absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0F2942] text-amber-300 shadow-xs ring-2 ring-white transition group-hover:scale-105">
                      <Camera className="h-2.5 w-2.5" />
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : t.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#0F2942] px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {t.teacherCode}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            isPrincipal
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {t.roleSummary || "Teaching Faculty"}
                        </span>
                      </div>
                      <h2 className="font-heading mt-0.5 truncate text-sm font-extrabold text-[#0F2942]">
                        {t.fullName}
                      </h2>
                      <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                        {t.formTeacherClass ? `Class ${t.formTeacherClass} • ` : ""}
                        {t.subjects || t.classesTaught || "Staff Member"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942]">
                      <span>{isExpanded ? "Hide" : "Manage"}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </button>
                </div>

                {isExpanded && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                <div>
                  {/* 1. Open Portal + Performance + Contact */}
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/teacher/dashboard?teacherId=${t.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E]"
                      >
                        <UserPlus className="h-3 w-3" />
                        Open Portal
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectPerfTeacherId(t.id);
                          setViewTab("performance");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        <BarChart3 className="h-3 w-3" />
                        Performance
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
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

                  {/* 2. Structured Details Grid */}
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
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-1.5">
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
                        {hasMonitorDesk && (
                          <Link
                            href={`/teacher/dashboard?teacherId=${encodeURIComponent(
                              t.id
                            )}&tab=monitoring`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10.5px] font-bold text-amber-900 hover:bg-amber-100"
                            title="Preview this teacher's School Monitoring Desk"
                          >
                            <BarChart3 className="h-3 w-3 text-amber-700" />
                            <span>Monitoring Desk</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Single-Row Equal-Height Action Buttons Bar (ID Card | Edit | Set PIN | Delete) */}
                <div className="mt-3.5">
                  <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIdCardTeacher(t)}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#0F2942] px-2 text-xs font-bold whitespace-nowrap text-white shadow-2xs hover:bg-[#163B5E]"
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>ID Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeacher({ ...t });
                        setEditClassesOpen(false);
                        setEditError("");
                      }}
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold whitespace-nowrap text-[#0F2942] hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>Edit</span>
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
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 text-xs font-bold whitespace-nowrap text-amber-900 hover:bg-amber-100"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>Set PIN</span>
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
                )}
              </div>
            );
            };
            const leftCol = directory.visible.filter((_, idx) => idx % 2 === 0);
            const rightCol = directory.visible.filter((_, idx) => idx % 2 === 1);
            return (
              <>
                {/* Mobile: Single Ordered Column */}
                <div className="flex flex-col gap-3 md:hidden">
                  {directory.visible.map(renderTeacherCard)}
                </div>
                {/* Desktop: Two Independent Vertical Columns (Zero Empty Void When Expanding Any Card!) */}
                <div className="hidden md:grid md:grid-cols-2 md:items-start md:gap-3">
                  <div className="flex flex-col gap-3">
                    {leftCol.map(renderTeacherCard)}
                  </div>
                  <div className="flex flex-col gap-3">
                    {rightCol.map(renderTeacherCard)}
                  </div>
                </div>
              </>
            );
          })()}
          {directory.more}
        </div>
      )}

      {/* Direct Admin Edit Teacher Modal (No Redirect to Personal Teacher Profile) */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0F2942]">
                  Edit Teacher Profile
                </h3>
                <p className="text-xs font-bold text-amber-700">
                  {editingTeacher.teacherCode} • {editingTeacher.fullName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <form
              onSubmit={handleSaveTeacherEdit}
              className="mt-4 space-y-3.5 text-sm"
            >
              {/* Teacher Photo Upload / Update */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white">
                  {editPhotoBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#0F2942]" />
                  ) : editingTeacher.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editingTeacher.photoData}
                      alt={editingTeacher.fullName}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <User className="h-6 w-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-[#0F2942]">
                    Teacher / Staff Photo
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Upload a clear passport photo to update profile &amp; ID card immediately.
                  </p>
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0F2942] px-3 py-1.5 text-[11px] font-extrabold text-amber-300 hover:bg-[#163B5E]">
                    <Camera className="h-3.5 w-3.5 shrink-0" />
                    <input
                      type="file"
                      accept="image/*"
                      disabled={editPhotoBusy}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setEditPhotoBusy(true);
                        try {
                          const dataUrl = await compressStudentPhotoFile(file);
                          setEditingTeacher((prev) =>
                            prev ? { ...prev, photoData: dataUrl } : prev
                          );
                          setEditError("");
                        } catch (err) {
                          setEditError(
                            err instanceof Error
                              ? err.message
                              : "Unable to process photo."
                          );
                        } finally {
                          setEditPhotoBusy(false);
                        }
                      }}
                    />
                    <span>
                      {editPhotoBusy
                        ? "Processing..."
                        : editingTeacher.photoData
                          ? "Change Photo"
                          : "Upload Photo"}
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoCorrect="off"
                  spellCheck={false}
                  value={editingTeacher.fullName}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      fullName: e.target.value,
                    })
                  }
                  onBlur={() =>
                    setEditingTeacher({
                      ...editingTeacher,
                      fullName: editingTeacher.fullName.toUpperCase(),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Designation / Role *
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Teacher Role"
                    value={editingTeacher.roleSummary || "Teaching Faculty"}
                    onChange={(val) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        roleSummary: val,
                      })
                    }
                    options={STAFF_ROLE_OPTIONS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Form Teacher Of (Class)
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Form Teacher Class"
                    value={editingTeacher.formTeacherClass || "None"}
                    onChange={(val) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        formTeacherClass: val === "None" ? null : val,
                      })
                    }
                    align="right"
                    options={[
                      { value: "None", label: "Not a Form Teacher" },
                      ...(editingTeacher.formTeacherClass &&
                      editingTeacher.formTeacherClass !== "None" &&
                      !visibleClasses.includes(editingTeacher.formTeacherClass)
                        ? [
                            {
                              value: editingTeacher.formTeacherClass,
                              label: `Class ${editingTeacher.formTeacherClass}`,
                            },
                          ]
                        : []),
                      ...visibleClasses.map((c) => ({
                        value: c,
                        label:
                          c === "Nursery" || c === "LKG" || c.startsWith("UKG")
                            ? c
                            : `Class ${c}`,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Qualification *
                  </label>
                  <input
                    type="text"
                    required
                    autoCorrect="off"
                    spellCheck={false}
                    value={editingTeacher.qualification}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        qualification: e.target.value,
                      })
                    }
                    onBlur={() =>
                      setEditingTeacher({
                        ...editingTeacher,
                        qualification: editingTeacher.qualification.toUpperCase(),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={editingTeacher.mobileNumber}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        mobileNumber: e.target.value.replace(/\D/g, ""),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Father&apos;s Name
                  </label>
                  <input
                    type="text"
                    autoCorrect="off"
                    spellCheck={false}
                    value={editingTeacher.fatherName}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        fatherName: e.target.value,
                      })
                    }
                    onBlur={() =>
                      setEditingTeacher({
                        ...editingTeacher,
                        fatherName: editingTeacher.fatherName.toUpperCase(),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mother&apos;s Name
                  </label>
                  <input
                    type="text"
                    autoCorrect="off"
                    spellCheck={false}
                    value={editingTeacher.motherName}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        motherName: e.target.value,
                      })
                    }
                    onBlur={() =>
                      setEditingTeacher({
                        ...editingTeacher,
                        motherName: editingTeacher.motherName.toUpperCase(),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Address / Village
                </label>
                <input
                  type="text"
                  autoCorrect="off"
                  spellCheck={false}
                  value={editingTeacher.address}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      address: e.target.value,
                    })
                  }
                  onBlur={() =>
                    setEditingTeacher({
                      ...editingTeacher,
                      address: editingTeacher.address.toUpperCase(),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                />
              </div>

              {/* Primary & Secondary Subject Selectors */}
              {(() => {
                const isOfficeRole = /principal|accountant|fee|record|office|admin/i.test(
                  editingTeacher.roleSummary || ""
                );
                const parsedSubjects = (editingTeacher.subjects || "")
                  .split(",")
                  .map((s) => s.trim().toUpperCase())
                  .filter(Boolean);
                const primarySub = parsedSubjects[0] || "";
                const secondarySub = parsedSubjects[1] || "";
                const subjectChoices = Array.from(
                  new Set([
                    ...TEACHER_SUBJECT_OPTIONS.map((s) => s.toUpperCase()),
                    ...parsedSubjects,
                  ])
                );
                const updateSubjects = (nextPrimary: string, nextSecondary: string) => {
                  const list = [nextPrimary, nextPrimary ? nextSecondary : ""]
                    .map((s) => s.trim().toUpperCase())
                    .filter(Boolean);
                  setEditingTeacher({
                    ...editingTeacher,
                    subjects: list.join(", "),
                  });
                };

                const selectedClassList = (editingTeacher.classesTaught || "")
                  .replace(/Awaiting timetable/gi, "")
                  .split(",")
                  .map((c) => c.trim())
                  .filter((c) => visibleClasses.includes(c));

                const toggleAdminClass = (cls: string) => {
                  const next = selectedClassList.includes(cls)
                    ? selectedClassList.filter((c) => c !== cls)
                    : [...selectedClassList, cls];
                  setEditingTeacher({
                    ...editingTeacher,
                    classesTaught:
                      next.length > 0
                        ? next.join(", ")
                        : isOfficeRole
                          ? /principal/i.test(editingTeacher.roleSummary || "")
                            ? "All Wings (Nursery – 12th)"
                            : "School Office & Administration"
                          : "Awaiting timetable",
                  });
                };

                return (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-[#0F2942]">
                          Primary Subject {!isOfficeRole && "*"}
                        </label>
                        <CustomSelect
                          ariaLabel="Primary Subject"
                          value={primarySub}
                          onChange={(val) =>
                            updateSubjects(
                              val,
                              val === secondarySub ? "" : secondarySub
                            )
                          }
                          options={[
                            {
                              value: "",
                              label: isOfficeRole
                                ? "Optional (Office / Leadership)"
                                : "Select Primary Subject",
                            },
                            ...subjectChoices.map((s) => ({
                              value: s,
                              label: s,
                            })),
                          ]}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          Secondary Subject (Optional)
                        </label>
                        <CustomSelect
                          ariaLabel="Secondary Subject"
                          disabled={!primarySub}
                          value={primarySub ? secondarySub : ""}
                          align="right"
                          onChange={(val) => updateSubjects(primarySub, val)}
                          options={[
                            { value: "", label: "None (Only 1 Subject)" },
                            ...subjectChoices
                              .filter((s) => s !== primarySub)
                              .map((s) => ({
                                value: s,
                                label: s,
                              })),
                          ]}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#0F2942]">
                        Classes Taught
                      </label>
                      <button
                        type="button"
                        onClick={() => setEditClassesOpen((p) => !p)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-xs transition-all ${
                          editClassesOpen
                            ? "border-[#0F2942] ring-2 ring-[#0F2942]/15"
                            : "border-slate-300 hover:border-[#0F2942]/50"
                        }`}
                      >
                        <span
                          className={`truncate ${
                            selectedClassList.length > 0
                              ? "font-bold text-[#0F2942]"
                              : "font-medium text-slate-400"
                          }`}
                        >
                          {selectedClassList.length > 0
                            ? selectedClassList.join(", ")
                            : editingTeacher.classesTaught ||
                              "Tap to select classes taught"}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {selectedClassList.length > 0 && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                              {selectedClassList.length}
                            </span>
                          )}
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-slate-500 transition-transform ${
                              editClassesOpen ? "rotate-180" : ""
                            }`}
                          />
                        </span>
                      </button>

                      {editClassesOpen && (
                        <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
                          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                            {visibleClasses.map((cls) => {
                              const picked = selectedClassList.includes(cls);
                              return (
                                <button
                                  key={cls}
                                  type="button"
                                  onClick={() => toggleAdminClass(cls)}
                                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-[11.5px] font-bold transition ${
                                    picked
                                      ? "border-[#0F2942] bg-[#0F2942] text-white"
                                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0F2942]/40"
                                  }`}
                                >
                                  <span className="truncate">{cls}</span>
                                  {picked && (
                                    <Check className="h-3 w-3 shrink-0 text-amber-300" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingTeacher({
                                  ...editingTeacher,
                                  classesTaught: isOfficeRole
                                    ? /principal/i.test(
                                        editingTeacher.roleSummary || ""
                                      )
                                      ? "All Wings (Nursery – 12th)"
                                      : "School Office & Administration"
                                    : "Awaiting timetable",
                                })
                              }
                              className="text-[11px] font-bold text-slate-500 hover:text-rose-600"
                            >
                              Clear All
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditClassesOpen(false)}
                              className="rounded-lg bg-[#0F2942] px-3 py-1 text-[11px] font-bold text-amber-300"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="font-bold text-slate-700">
                  Account Status:{" "}
                  <strong
                    className={
                      editingTeacher.isActive
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }
                  >
                    {editingTeacher.isActive ? "Active" : "Inactive"}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingTeacher({
                      ...editingTeacher,
                      isActive: !editingTeacher.isActive,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-[#0F2942] hover:bg-slate-100"
                >
                  Toggle Active / Inactive
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 sm:flex sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {savingEdit && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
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
                    label: "Primary Subject",
                    value:
                      idCardTeacher.subjects
                        ?.split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)[0] || "",
                  },
                  {
                    label: "Qualification",
                    value: idCardTeacher.qualification || "Faculty",
                  },
                  {
                    label: "Father's Name",
                    value: idCardTeacher.fatherName || "—",
                  },
                  {
                    label: "Mobile Number",
                    value: idCardTeacher.mobileNumber,
                  },
                  {
                    label: "Address",
                    value: idCardTeacher.address || "Bawli",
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
