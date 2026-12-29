"use client";

import { useDirectoryBatch } from "./useDirectoryBatch";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  BarChart3,
  Camera,
  Check,
  CreditCard,
  Download,
  FileCheck2,
  Loader2,
  Pencil,
  Phone,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CLASS_ORDER,
  formatDobDisplay,
  GENDER_OPTIONS,
  PASSED_OUT_STATUS,
  TRANSPORT_ROUTES,
} from "@/lib/constants";
import { IdCardPreview } from "@/components/IdCardPreview";
import { StudentReportCard } from "@/components/StudentReportCard";
import { StudentProgressModal } from "@/components/StudentProgressGraph";
import { StudentCertificateModal } from "@/components/StudentCertificateModal";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";
import { CustomSelect } from "@/components/CustomSelect";
import { useVisibleClassOptions } from "@/components/ActiveClassesContext";
import { compressStudentPhotoFile } from "@/lib/compress-photo";
import { DobPicker } from "@/components/DobPicker";

export interface StudentRecord {
  id: string;
  referenceId: string;
  rollNumber?: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  mobileNumber: string;
  currentClass: string;
  academicYear: string;
  subjects?: string;
  address: string;
  transportMode: string;
  vehicleRoute: string | null;
  photoData: string | null;
  status: string;
  createdAt: string;
}

export function AdminStudentsClient({
  initialStudents,
  initialClassFilter = "All",
  initialTransportFilter = "All",
  initialRouteFilter = "All",
  initialStatusFilter = "All",
}: {
  initialStudents: StudentRecord[];
  initialClassFilter?: string;
  initialTransportFilter?: string;
  initialRouteFilter?: string;
  initialStatusFilter?: string;
}) {
  const router = useRouter();
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const rosterClasses = useMemo(
    () =>
      students
        .filter((s) => s.status === "Active")
        .map((s) => s.currentClass),
    [students]
  );
  const visibleClasses = useVisibleClassOptions(rosterClasses);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState(initialClassFilter);
  const [transportFilter, setTransportFilter] = useState(initialTransportFilter);
  const [routeFilter, setRouteFilter] = useState(initialRouteFilter);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [genderFilter, setGenderFilter] = useState("All");

  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [student360Id, setStudent360Id] = useState<string | null>(null);
  const [progressStudent, setProgressStudent] = useState<{
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber?: number;
  } | null>(null);
  const [certStudent, setCertStudent] = useState<StudentRecord | null>(null);
  const [editRollInput, setEditRollInput] = useState<string>("1");
  const [idCardStudent, setIdCardStudent] = useState<StudentRecord | null>(null);

  async function handleOpenIdCard(student: StudentRecord) {
    setIdCardStudent(student);
    if (!student.photoData) {
      try {
        const res = await fetch(`/api/admin/students/${student.id}`);
        const data = await res.json();
        if (data.photoData) {
          setStudents((prev) =>
            prev.map((s) => s.id === student.id && !s.photoData
              ? { ...s, photoData: data.photoData }
              : s)
          );
          setIdCardStudent((current) =>
            current?.id === student.id && !current.photoData
              ? { ...current, photoData: data.photoData }
              : current
          );
        }
      } catch {
        // ignore
      }
    }
  }

  async function handleOpenEdit(student: StudentRecord) {
    setEditing(student);
    setEditRollInput(String(student.rollNumber ?? 1));
    setError("");
    if (!student.photoData) {
      try {
        const res = await fetch(`/api/admin/students/${student.id}`);
        const data = await res.json();
        if (data.photoData) {
          setStudents((prev) =>
            prev.map((s) => s.id === student.id && !s.photoData
              ? { ...s, photoData: data.photoData }
              : s)
          );
          setEditing((current) =>
            current?.id === student.id && !current.photoData
              ? { ...current, photoData: data.photoData }
              : current
          );
        }
      } catch {
        // ignore
      }
    }
  }
  const [modalTab, setModalTab] = useState<"idcard" | "result">("idcard");
  const [deletingStudent, setDeletingStudent] = useState<StudentRecord | null>(
    null
  );
  const [deleteReason, setDeleteReason] = useState("");
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [photoUploadingId, setPhotoUploadingId] = useState<string | null>(null);
  const [editPhotoBusy, setEditPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleQuickStudentPhoto(student: StudentRecord, file: File) {
    setPhotoUploadingId(student.id);
    setPhotoError(null);
    try {
      const dataUrl = await compressStudentPhotoFile(file);
      const res = await fetch(`/api/admin/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_photo", photoData: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoError(data.error || "Unable to upload student photo.");
        return;
      }
      const nextPhoto = data.student?.photoData ?? dataUrl;
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, photoData: nextPhoto } : s
        )
      );
      setIdCardStudent((prev) =>
        prev?.id === student.id ? { ...prev, photoData: nextPhoto } : prev
      );
      setEditing((prev) =>
        prev?.id === student.id ? { ...prev, photoData: nextPhoto } : prev
      );
      setPhotoNotice(
        `Updated photo for ${student.studentName} (${student.referenceId}).`
      );
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Unable to process student photo."
      );
    } finally {
      setPhotoUploadingId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== "All" && s.currentClass !== classFilter) return false;
      if (transportFilter !== "All" && s.transportMode !== transportFilter)
        return false;
      if (
        routeFilter !== "All" &&
        (s.vehicleRoute || "").trim().toUpperCase() !==
          routeFilter.trim().toUpperCase()
      ) {
        return false;
      }
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (genderFilter !== "All" && s.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.mobileNumber.includes(q) ||
        s.address.toLowerCase().includes(q) ||
        (s.vehicleRoute || "").toLowerCase().includes(q)
      );
    });
  }, [
    students,
    search,
    classFilter,
    transportFilter,
    routeFilter,
    statusFilter,
    genderFilter,
  ]);

  const register = useDirectoryBatch(
    filtered,
    JSON.stringify([search, classFilter, transportFilter, routeFilter, statusFilter, genderFilter])
  );

  const pendingInFiltered = useMemo(
    () => filtered.filter((s) => s.status === "Pending"),
    [filtered]
  );

  async function handleApproveAllFiltered() {
    if (pendingInFiltered.length === 0) return;
    if (
      !window.confirm(
        `Approve all ${pendingInFiltered.length} pending student(s) matching the current filters, including any below the loaded rows? Each student will receive their official ID Card approval notification.`
      )
    ) {
      return;
    }
    const targetIds = new Set(pendingInFiltered.map((s) => s.id));
    setStudents((prev) =>
      prev.map((s) => (targetIds.has(s.id) ? { ...s, status: "Active" } : s))
    );
    setApprovingAll(true);
    try {
      await Promise.all(
        pendingInFiltered.map((stu) =>
          fetch(`/api/admin/students/${stu.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "approve" }),
          })
        )
      );
      router.refresh();
    } finally {
      setApprovingAll(false);
    }
  }

  async function handleQuickApprove(student: StudentRecord) {
    // Instant optimistic UI update so approval feels 0ms immediate
    setStudents((prev) =>
      prev.map((s) => (s.id === student.id ? { ...s, status: "Active" } : s))
    );
    setApprovingId(student.id);
    try {
      const res = await fetch(`/api/admin/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (!res.ok) {
        setStudents((prev) =>
          prev.map((s) =>
            s.id === student.id ? { ...s, status: student.status } : s
          )
        );
      } else {
        router.refresh();
      }
    } catch {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, status: student.status } : s
        )
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/students/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to update student record.");
        setSaving(false);
        return;
      }
      setStudents((prev) =>
        prev.map((s) => (s.id === editing.id ? data.student : s))
      );
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(student: StudentRecord) {
    setDeletingStudent(student);
    setDeleteReason("Incorrect or incomplete details submitted in form");
  }

  async function confirmDeleteWithReason(e: React.FormEvent) {
    e.preventDefault();
    if (!deletingStudent) return;
    const cleanReason =
      deleteReason.trim() ||
      "Incorrect or incomplete registration details submitted.";
    setDeletingBusy(true);
    try {
      const exitCategory = /left school|tc issued|transfer/i.test(cleanReason)
        ? "LEFT_SCHOOL"
        : "FORM_REJECTED";
      const res = await fetch(`/api/admin/students/${deletingStudent.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cleanReason, exitCategory }),
      });
      if (res.ok) {
        setStudents((prev) => prev.filter((s) => s.id !== deletingStudent.id));
        setDeletingStudent(null);
        router.refresh();
      }
    } finally {
      setDeletingBusy(false);
    }
  }

  const exportUrl = `/api/admin/students/export?class=${encodeURIComponent(
    classFilter
  )}&transport=${encodeURIComponent(
    transportFilter
  )}&route=${encodeURIComponent(routeFilter)}&status=${encodeURIComponent(
    statusFilter
  )}`;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-3.5 rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:flex-row sm:items-center sm:rounded-3xl sm:p-5">
        <div className="min-w-0">
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
            Student Directory
          </span>
          <h1 className="font-heading mt-1 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
            Student Register ({filtered.length})
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
            Search, filter by class or route, approve pending entries, view ID cards, or export CSV.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pendingInFiltered.length > 0 && (
            <button
              type="button"
              disabled={approvingAll}
              onClick={handleApproveAllFiltered}
              className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-extrabold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-emerald-600 disabled:opacity-60 sm:flex-initial sm:px-4"
            >
              <Check className="h-3.5 w-3.5" />
              <span>
                {approvingAll
                  ? "Approving..."
                  : `Approve (${pendingInFiltered.length})`}
              </span>
            </button>
          )}
          <a
            href={exportUrl}
            className="inline-flex h-9.5 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-sm transition-colors hover:bg-amber-300 sm:flex-initial sm:px-4"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {photoNotice && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 sm:flex-row sm:items-center">
          <p className="font-bold">{photoNotice}</p>
          <button
            type="button"
            onClick={() => setPhotoNotice(null)}
            className="self-end rounded-xl border border-emerald-300 bg-white px-3 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100 sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {photoError && (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 sm:flex-row sm:items-center">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{photoError}</span>
          </p>
          <button
            type="button"
            onClick={() => setPhotoError(null)}
            className="self-end rounded-xl border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-900 hover:bg-rose-100 sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters Bar */}
      <div className="space-y-2.5 rounded-3xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="relative">
          <Search className="absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student by name, ID, father name, mobile number, or bus route..."
            className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <CustomSelect
            ariaLabel="Filter by Class"
            value={classFilter}
            onChange={setClassFilter}
            size="sm"
            options={[
              { value: "All", label: "All Classes" },
              ...visibleClasses.map((cls) => ({
                value: cls,
                label:
                  cls === "Nursery" || cls === "LKG" || cls.startsWith("UKG")
                    ? cls
                    : `Class ${cls}`,
              })),
              { value: PASSED_OUT_STATUS, label: "Passed Out" },
            ]}
          />

          <CustomSelect
            ariaLabel="Filter by Transport Mode"
            value={transportFilter}
            onChange={(val) => {
              setTransportFilter(val);
              if (val === "Local") setRouteFilter("All");
            }}
            size="sm"
            options={[
              { value: "All", label: "All Transport" },
              { value: "Local", label: "Local" },
              { value: "School Transport", label: "School Transport" },
            ]}
          />

          <CustomSelect
            ariaLabel="Filter by Bus"
            value={routeFilter}
            onChange={(val) => {
              setRouteFilter(val);
              if (val !== "All") {
                setTransportFilter("School Transport");
              }
            }}
            size="sm"
            options={[
              { value: "All", label: "All Buses" },
              ...TRANSPORT_ROUTES.map((r) => ({
                value: r,
                label: `Bus: ${r}`,
              })),
            ]}
          />

          <CustomSelect
            ariaLabel="Filter by Status"
            value={statusFilter}
            onChange={setStatusFilter}
            size="sm"
            options={[
              { value: "All", label: "All Status" },
              { value: "Active", label: "Active" },
              { value: "Pending", label: "Pending" },
            ]}
          />

          <div className="col-span-2 sm:col-span-1">
            <CustomSelect
              ariaLabel="Filter by Gender"
              value={genderFilter}
              onChange={setGenderFilter}
              size="sm"
              align="right"
              options={[
                { value: "All", label: "All Genders" },
                ...GENDER_OPTIONS.map((g) => ({ value: g, label: g })),
              ]}
            />
          </div>
        </div>
      </div>

      {/* Students List: Mobile Cards + Desktop Table */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No students match the selected filters.
        </div>
      ) : (
        <>
          {/* Mobile Cards View */}
          <div className="space-y-3.5 md:hidden">
            {register.visible.map((s) => (
              <div
                key={s.id}
                className={`overflow-hidden rounded-3xl border bg-white p-4 shadow-xs transition-all ${
                  s.status === "Pending"
                    ? "border-amber-300 ring-1 ring-amber-200/60"
                    : "border-slate-200"
                }`}
              >
                {/* Top Header: Photo (1-Tap Quick Upload) + Badges + Student Name + Tap-to-Call Mobile */}
                <div className="flex items-start gap-3.5">
                  <label
                    title={`Upload or change photo for ${s.studentName}`}
                    aria-label={`Upload photo for ${s.studentName}`}
                    className="group relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-[#0F2942] to-[#1a446c] text-white shadow-2xs transition hover:ring-2 hover:ring-amber-400"
                  >
                    <input
                      type="file"
                      accept="image/*"
                      disabled={photoUploadingId === s.id}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          void handleQuickStudentPhoto(s, file);
                        }
                      }}
                    />
                    <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[15px]">
                      {photoUploadingId === s.id ? (
                        <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
                      ) : s.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          loading="lazy"
                          decoding="async"
                          src={s.photoData}
                          alt={s.studentName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-heading text-sm font-extrabold text-amber-300">
                          {s.studentName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className="pointer-events-none absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0F2942] text-amber-300 shadow-xs ring-2 ring-white transition group-hover:scale-105">
                      <Camera className="h-2.5 w-2.5" />
                    </span>
                  </label>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-[#0F2942]">
                        {s.referenceId}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                          s.status === "Active"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {s.status === "Pending" ? "Pending Approval" : s.status}
                      </span>
                      <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-bold text-amber-300">
                        Class {s.currentClass}
                        {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStudent360Id(s.id)}
                      className="font-heading mt-1.5 block max-w-full truncate text-left text-base font-extrabold text-[#0F2942] hover:text-amber-700 hover:underline"
                    >
                      {s.studentName}
                    </button>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      <a
                        href={`tel:${s.mobileNumber}`}
                        className="inline-flex items-center gap-1 font-bold text-[#0F2942] hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{s.mobileNumber}</span>
                      </a>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {s.gender} • DOB: {formatDobDisplay(s.dateOfBirth)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Touch-Friendly Action Bar */}
                <div
                  className={`mt-3.5 grid items-center gap-2 border-y border-slate-100 py-2.5 ${
                    s.status === "Pending"
                      ? "grid-cols-2"
                      : "grid-cols-[1fr_1fr_auto]"
                  }`}
                >
                  {s.status === "Pending" && (
                    <button
                      type="button"
                      disabled={approvingId === s.id}
                      onClick={() => handleQuickApprove(s)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold whitespace-nowrap text-white shadow-2xs transition-colors hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4 shrink-0" />
                      <span>Approve</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenIdCard(s)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 text-xs font-bold whitespace-nowrap text-amber-900 transition-colors hover:bg-amber-100"
                  >
                    <CreditCard className="h-4 w-4 shrink-0 text-amber-700" />
                    <span>ID Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProgressStudent({
                        referenceId: s.referenceId,
                        studentName: s.studentName,
                        currentClass: s.currentClass,
                        rollNumber: s.rollNumber,
                      })
                    }
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 text-xs font-bold whitespace-nowrap text-emerald-900 transition-colors hover:bg-emerald-100"
                  >
                    <BarChart3 className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>Progress</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCertStudent(s)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3 text-xs font-bold whitespace-nowrap text-indigo-900 transition-colors hover:bg-indigo-100"
                  >
                    <FileCheck2 className="h-4 w-4 shrink-0 text-indigo-700" />
                    <span>Cert.</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(s)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold whitespace-nowrap text-[#0F2942] transition-colors hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(s)}
                    aria-label="Delete Student"
                    title="Delete Student"
                    className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/80 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 ${
                      s.status === "Pending" ? "px-3" : "w-10 shrink-0"
                    }`}
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    {s.status === "Pending" && <span>Delete</span>}
                  </button>
                </div>

                {/* Clean 2x2 Structured Details Grid */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Father&apos;s Name
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-slate-700">
                      {s.fatherName || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Mother&apos;s Name
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-slate-700">
                      {s.motherName || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Transport Mode
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-[#0F2942]">
                      {s.transportMode === "School Transport"
                        ? `Bus: ${s.vehicleRoute || "School Transport"}`
                        : "Local (Self)"}
                    </p>
                  </div>
                  {s.subjects && (
                    <div className="col-span-2 rounded-xl bg-amber-50/70 px-2.5 py-2 border border-amber-200/70">
                      <p className="text-[10px] font-bold tracking-wider text-amber-800 uppercase">
                        Selected Subjects
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug font-semibold text-[#0F2942]">
                        {s.subjects}
                      </p>
                    </div>
                  )}
                  <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Village / Address
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-slate-700">
                      {s.address || "—"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs md:block">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Class</th>
                  <th className="px-4 py-3.5">Parents</th>
                  <th className="px-4 py-3.5">Mobile &amp; DOB</th>
                  <th className="px-4 py-3.5">Address &amp; Transport</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {register.visible.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <label
                          title={`Upload or change photo for ${s.studentName}`}
                          aria-label={`Upload photo for ${s.studentName}`}
                          className="group relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-gradient-to-br from-[#0F2942] to-[#1a446c] text-white transition hover:ring-2 hover:ring-amber-400"
                        >
                          <input
                            type="file"
                            accept="image/*"
                            disabled={photoUploadingId === s.id}
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                void handleQuickStudentPhoto(s, file);
                              }
                            }}
                          />
                          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[11px]">
                            {photoUploadingId === s.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                            ) : s.photoData ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                loading="lazy"
                                decoding="async"
                                src={s.photoData}
                                alt={s.studentName}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <span className="font-heading text-xs font-extrabold text-amber-300">
                                {s.studentName.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </span>
                          <span className="pointer-events-none absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#0F2942] text-amber-300 shadow-xs ring-2 ring-white transition group-hover:scale-105">
                            <Camera className="h-2.5 w-2.5" />
                          </span>
                        </label>
                        <div>
                          <button
                            type="button"
                            onClick={() => setStudent360Id(s.id)}
                            className="text-left font-bold text-[#0F2942] hover:text-amber-700 hover:underline"
                          >
                            {s.studentName}
                          </button>
                          <p className="whitespace-nowrap text-xs font-semibold text-amber-700">
                            {s.referenceId}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex whitespace-nowrap rounded-lg bg-[#0F2942]/10 px-2.5 py-1 text-xs font-bold text-[#0F2942]">
                        {s.currentClass}
                        {s.rollNumber ? ` • Roll ${s.rollNumber}` : ""}
                      </span>
                      <p className="mt-1 text-xs text-slate-500">{s.gender}</p>
                      {s.subjects && (
                        <p className="mt-1 max-w-[200px] text-[10.5px] leading-snug font-semibold text-amber-800">
                          {s.subjects}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <p>
                        <span className="text-slate-400">F:</span> {s.fatherName}
                      </p>
                      <p className="mt-0.5">
                        <span className="text-slate-400">M:</span> {s.motherName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <p className="font-semibold">{s.mobileNumber}</p>
                      <p className="mt-0.5 whitespace-nowrap text-slate-500">
                        DOB: {formatDobDisplay(s.dateOfBirth)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <p className="font-medium">{s.address}</p>
                      <p className="mt-0.5 text-slate-500">
                        {s.transportMode === "School Transport"
                          ? `Transport: ${s.vehicleRoute}`
                          : "Local"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {s.status === "Pending" && (
                          <button
                            type="button"
                            disabled={approvingId === s.id}
                            onClick={() => handleQuickApprove(s)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            title="Approve Student"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenIdCard(s)}
                          className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-800 hover:bg-amber-100"
                          title="View / Download Student ID Card"
                        >
                          <CreditCard className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setProgressStudent({
                              referenceId: s.referenceId,
                              studentName: s.studentName,
                              currentClass: s.currentClass,
                              rollNumber: s.rollNumber,
                            })
                          }
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-800 hover:bg-emerald-100"
                          title="View U1–T2 Academic Progress Graph"
                        >
                          <BarChart3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCertStudent(s)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 p-2 text-indigo-800 hover:bg-indigo-100"
                          title="Generate Bonafide / Character Certificate"
                        >
                          <FileCheck2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(s)}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]"
                          title="Edit Student"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                          title="Delete Student"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {register.more}
        </>
      )}

      {/* Student ID Card & Report Card Preview Modal */}
      {idCardStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#F8FAFC] p-4 shadow-2xl sm:p-6">
            <div className="no-print mb-3 flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                {idCardStudent.studentName} ({idCardStudent.referenceId})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIdCardStudent(null);
                  setModalTab("idcard");
                }}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="no-print mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setModalTab("idcard")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all ${
                  modalTab === "idcard"
                    ? "bg-[#0F2942] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 text-amber-400" />
                <span>Digital ID Card</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab("result")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all ${
                  modalTab === "result"
                    ? "bg-[#0F2942] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Award className="h-3.5 w-3.5 text-amber-400" />
                <span>Exam Report Card</span>
              </button>
            </div>

            {modalTab === "result" ? (
              <StudentReportCard referenceId={idCardStudent.referenceId} />
            ) : (
              <IdCardPreview
                card={{
                  type: "student",
                  idNumber: idCardStudent.referenceId,
                  name: idCardStudent.studentName,
                  photoData: idCardStudent.photoData,
                  primaryBadge: `Class: ${idCardStudent.currentClass}${
                    idCardStudent.rollNumber
                      ? ` • Roll No: ${idCardStudent.rollNumber}`
                      : ""
                  }`,
                  sessionOrRole: `Session ${idCardStudent.academicYear}`,
                  fields: [
                    { label: "Father's Name", value: idCardStudent.fatherName },
                    { label: "Mother's Name", value: idCardStudent.motherName },
                    {
                      label: "Date of Birth",
                      value: `${formatDobDisplay(idCardStudent.dateOfBirth)} (${idCardStudent.gender})`,
                    },
                    { label: "Mobile Number", value: idCardStudent.mobileNumber },
                    { label: "Address", value: idCardStudent.address },
                    {
                      label: "Transport",
                      value:
                        idCardStudent.transportMode === "School Transport"
                          ? `${idCardStudent.vehicleRoute}`
                          : "Local",
                    },
                  ],
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0F2942]">
                  Edit Student Record
                </h3>
                <p className="text-xs font-semibold text-amber-700">
                  {editing.referenceId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5 text-sm">
              {/* Student Photo Upload / Update */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white">
                  {editPhotoBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#0F2942]" />
                  ) : editing.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editing.photoData}
                      alt={editing.studentName}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-400">
                      No Photo
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-[#0F2942]">
                    Student Photo
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Upload a new passport photo to update ID card immediately.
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
                          setEditing((prev) =>
                            prev ? { ...prev, photoData: dataUrl } : prev
                          );
                          setError("");
                        } catch (err) {
                          setError(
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
                        : editing.photoData
                          ? "Change Photo"
                          : "Upload Photo"}
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Student Name
                </label>
                <input
                  type="text"
                  autoCorrect="off"
                  spellCheck={false}
                  value={editing.studentName}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      studentName: e.target.value,
                    })
                  }
                  onBlur={() =>
                    setEditing({
                      ...editing,
                      studentName: editing.studentName.toUpperCase(),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 uppercase outline-none focus:border-[#0F2942]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[1.45fr_0.75fr_1fr]">
                <div className="col-span-2 sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Class
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Class"
                    value={editing.currentClass}
                    onChange={(val) =>
                      setEditing({ ...editing, currentClass: val })
                    }
                    options={[
                      ...(editing.currentClass &&
                      editing.currentClass !== PASSED_OUT_STATUS &&
                      !visibleClasses.includes(editing.currentClass)
                        ? [
                            {
                              value: editing.currentClass,
                              label: editing.currentClass,
                            },
                          ]
                        : []),
                      ...visibleClasses.map((c) => ({ value: c, label: c })),
                      { value: PASSED_OUT_STATUS, label: "Passed Out" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Roll No.
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editRollInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                      setEditRollInput(digits);
                      const parsed = Number.parseInt(digits, 10);
                      if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 500) {
                        setEditing({ ...editing, rollNumber: parsed });
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number.parseInt(editRollInput, 10);
                      const valid =
                        !Number.isNaN(parsed) && parsed >= 1 && parsed <= 500
                          ? parsed
                          : editing.rollNumber || 1;
                      setEditRollInput(String(valid));
                      setEditing({ ...editing, rollNumber: valid });
                    }}
                    placeholder="e.g. 12"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Gender
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Gender"
                    value={editing.gender}
                    onChange={(val) =>
                      setEditing({ ...editing, gender: val })
                    }
                    align="right"
                    options={GENDER_OPTIONS.map((g) => ({
                      value: g,
                      label: g,
                    }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Date of Birth (Day / Month / Year)
                  </label>
                  <DobPicker
                    value={editing.dateOfBirth}
                    onChange={(val) =>
                      setEditing({ ...editing, dateOfBirth: val })
                    }
                    compact
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={editing.mobileNumber}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        mobileNumber: e.target.value.replace(/\D/g, ""),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-[#0F2942]"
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
                    value={editing.fatherName}
                    onChange={(e) =>
                      setEditing({ ...editing, fatherName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Mother&apos;s Name
                  </label>
                  <input
                    type="text"
                    value={editing.motherName}
                    onChange={(e) =>
                      setEditing({ ...editing, motherName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-[#0F2942]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Village / Address
                </label>
                <input
                  type="text"
                  value={editing.address}
                  onChange={(e) =>
                    setEditing({ ...editing, address: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-[#0F2942]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Transport Mode
                  </label>
                  <CustomSelect
                    ariaLabel="Edit Transport Mode"
                    value={editing.transportMode}
                    direction="up"
                    onChange={(val) =>
                      setEditing({
                        ...editing,
                        transportMode: val,
                        vehicleRoute:
                          val === "Local"
                            ? ""
                            : editing.vehicleRoute || TRANSPORT_ROUTES[0],
                      })
                    }
                    options={[
                      { value: "Local", label: "Local" },
                      {
                        value: "School Transport",
                        label: "School Transport",
                      },
                    ]}
                  />
                </div>
                {editing.transportMode === "School Transport" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Vehicle / Route
                    </label>
                    <CustomSelect
                      ariaLabel="Edit Vehicle Route"
                      value={editing.vehicleRoute ?? ""}
                      direction="up"
                      align="right"
                      onChange={(val) =>
                        setEditing({
                          ...editing,
                          vehicleRoute: val,
                        })
                      }
                      placeholder="Select Route"
                      options={[
                        { value: "", label: "Select Route" },
                        ...TRANSPORT_ROUTES.map((r) => ({
                          value: r,
                          label: r,
                        })),
                        ...(editing.vehicleRoute &&
                        !TRANSPORT_ROUTES.some(
                          (r) =>
                            r.toLowerCase() ===
                            editing.vehicleRoute?.trim().toLowerCase()
                        )
                          ? [
                              {
                                value: editing.vehicleRoute,
                                label: editing.vehicleRoute,
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 sm:flex sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Student With Reason Modal */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b-2 border-rose-500 bg-gradient-to-r from-[#0F2942] to-[#1E3A5F] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500 text-white">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-white sm:text-base">
                    Delete Student ID &amp; Send Reason
                  </h3>
                  <p className="text-[11px] text-amber-200">
                    {deletingStudent.studentName} ({deletingStudent.referenceId} • Class{" "}
                    {deletingStudent.currentClass})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={confirmDeleteWithReason} className="space-y-3.5 p-5">
              <p className="text-xs leading-relaxed text-slate-600">
                Select or type why this student&apos;s ID is being deleted. The
                student will see this exact reason on their screen and be guided
                to fill the form again.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {[
                  "Student Left School / TC Issued",
                  "Wrong / unclear student photo uploaded",
                  "Incorrect Class or Roll Number entered",
                  "Spelling mistake in Student or Parent Name",
                  "Duplicate or fake registration entry",
                ].map((preset) => {
                  const isExit = preset === "Student Left School / TC Issued";
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDeleteReason(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        deleteReason === preset
                          ? "border-[#0F2942] bg-[#0F2942] text-amber-300"
                          : isExit
                            ? "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason Shown to Student *
                </label>
                <textarea
                  rows={2}
                  required
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Write reason why this ID is being deleted..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-[#0F2942] sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingBusy}
                  onClick={() => setDeletingStudent(null)}
                  className="rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deletingBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
                >
                  {deletingBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>Delete &amp; Notify Student</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {progressStudent && (
        <StudentProgressModal
          student={progressStudent}
          onClose={() => setProgressStudent(null)}
        />
      )}
      {certStudent && (
        <StudentCertificateModal
          student={certStudent}
          onClose={() => setCertStudent(null)}
        />
      )}
      <AdminStudent360Drawer
        studentId={student360Id}
        onClose={() => setStudent360Id(null)}
        canEditPhoto
        onPhotoUpdated={(updatedId, nextPhoto) => {
          setStudents((prev) =>
            prev.map((s) =>
              s.id === updatedId ? { ...s, photoData: nextPhoto } : s
            )
          );
          setIdCardStudent((prev) =>
            prev?.id === updatedId ? { ...prev, photoData: nextPhoto } : prev
          );
        }}
      />
    </div>
  );
}
