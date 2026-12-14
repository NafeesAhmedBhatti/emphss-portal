"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  XCircle,
} from "lucide-react";

interface AdmissionItem {
  id: string;
  enquiryNo: string;
  sessionYear: string;
  studentName: string;
  fatherName: string;
  applyingClass: string;
  dateOfBirth: string;
  mobileNumber: string;
  address: string;
  transportNeeded: boolean;
  status: "New" | "Contacted" | "Approved" | "Rejected";
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
}

interface ActorInfo {
  isAdmin: boolean;
  canApprove: boolean;
  canEdit: boolean;
  actorName: string;
  actorRole: string;
}

export function AdmissionsManagerClient({
  initialAdmissionsOpen = false,
  admissionSession = "2027-28",
}: {
  initialAdmissionsOpen?: boolean;
  admissionSession?: string;
}) {
  const [items, setItems] = useState<AdmissionItem[]>([]);
  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [admissionsOpen, setAdmissionsOpen] = useState(initialAdmissionsOpen);
  const [togglingOpen, setTogglingOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "New" | "Approved" | "Rejected"
  >("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    studentName: "",
    fatherName: "",
    applyingClass: "",
    mobileNumber: "",
    address: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admissions", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load admission enquiries.");
        return;
      }
      setItems(data.enquiries || []);
      setActor(data.actor || null);
    } catch {
      setError("Network error while loading admissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleToggleAdmissions() {
    setTogglingOpen(true);
    setError("");
    setBanner("");
    try {
      const next = !admissionsOpen;
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admissionsOpen: next }),
      });
      if (!res.ok) {
        setError("Unable to update admission status.");
        return;
      }
      setAdmissionsOpen(next);
      setBanner(
        next
          ? `Online Admissions for Session ${admissionSession} are now OPEN.`
          : `Online Admissions for Session ${admissionSession} are now CLOSED.`
      );
    } finally {
      setTogglingOpen(false);
    }
  }

  async function handleStatusChange(
    id: string,
    status: "Approved" | "Contacted" | "Rejected"
  ) {
    setActingId(id);
    setBanner("");
    setError("");
    try {
      const res = await fetch("/api/admissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update status.");
        return;
      }
      setBanner(
        `${data.enquiry.studentName} (${data.enquiry.enquiryNo}) marked as ${status}.`
      );
      await loadData();
    } catch {
      setError("Network error while updating admission status.");
    } finally {
      setActingId(null);
    }
  }

  function startEdit(item: AdmissionItem) {
    setEditingId(item.id);
    setEditForm({
      studentName: item.studentName,
      fatherName: item.fatherName,
      applyingClass: item.applyingClass,
      mobileNumber: item.mobileNumber,
      address: item.address,
    });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setBanner("");
    setError("");
    const res = await fetch("/api/admissions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editingId, ...editForm }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save changes.");
      return;
    }
    setEditingId(null);
    setBanner(`Updated details for ${data.enquiry.enquiryNo}.`);
    await loadData();
  }

  async function handleDelete(item: AdmissionItem) {
    if (
      !window.confirm(
        `Delete admission enquiry ${item.enquiryNo} (${item.studentName}) permanently?`
      )
    ) {
      return;
    }
    setActingId(item.id);
    setBanner("");
    setError("");
    try {
      const res = await fetch(
        `/api/admissions?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to delete enquiry.");
        return;
      }
      setBanner(`Deleted ${item.enquiryNo} (${item.studentName}).`);
      await loadData();
    } catch {
      setError("Network error while deleting enquiry.");
    } finally {
      setActingId(null);
    }
  }

  const counts = useMemo(() => {
    return {
      total: items.length,
      pending: items.filter((i) => i.status === "New" || i.status === "Contacted")
        .length,
      approved: items.filter((i) => i.status === "Approved").length,
      rejected: items.filter((i) => i.status === "Rejected").length,
      transport: items.filter((i) => i.transportNeeded).length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter === "New" && i.status !== "New" && i.status !== "Contacted") {
        return false;
      }
      if (statusFilter === "Approved" && i.status !== "Approved") return false;
      if (statusFilter === "Rejected" && i.status !== "Rejected") return false;
      if (q) {
        const hay =
          `${i.studentName} ${i.fatherName} ${i.enquiryNo} ${i.mobileNumber} ${i.applyingClass}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, statusFilter, search]);

  return (
    <div className="space-y-5">
      {/* Clean Navy Header with Inline Admissions OPEN/CLOSE Control */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133352] to-[#0B1F33] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-xs sm:h-11 sm:w-11">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Session {admissionSession}
                </span>
                {actor && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                    <ShieldCheck className="h-3 w-3 text-amber-300" />
                    {actor.canEdit ? "Full Access" : "Approve Only"}
                  </span>
                )}
              </div>
              <h1 className="font-heading mt-1 text-lg font-extrabold sm:text-2xl">
                Admissions Management
              </h1>
            </div>
          </div>

          {/* Inline Admissions OPEN / CLOSED Control Bar */}
          <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs lg:w-auto">
            <div className="flex items-center gap-2.5">
              {admissionsOpen ? (
                <Unlock className="h-4 w-4 shrink-0 text-emerald-300" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-rose-300" />
              )}
              <div>
                <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                  Admission Form
                </p>
                <p
                  className={`text-xs font-extrabold ${
                    admissionsOpen ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {admissionsOpen ? "OPEN" : "CLOSED"}
                </p>
              </div>
            </div>

            {actor?.canEdit && (
              <button
                type="button"
                disabled={togglingOpen}
                onClick={handleToggleAdmissions}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold text-white shadow-xs transition-colors ${
                  admissionsOpen
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-emerald-600 hover:bg-emerald-500"
                }`}
              >
                {togglingOpen && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {admissionsOpen ? "Close" : "Open"}
              </button>
            )}
          </div>
        </div>

        {/* 4 Summary KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Total Enquiries
            </p>
            <p className="font-heading mt-0.5 text-xl font-extrabold text-white">
              {counts.total}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              Pending Review
            </p>
            <p className="font-heading mt-0.5 text-xl font-extrabold text-amber-300">
              {counts.pending}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
              Approved
            </p>
            <p className="font-heading mt-0.5 text-xl font-extrabold text-emerald-300">
              {counts.approved}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              Van Requested
            </p>
            <p className="font-heading mt-0.5 text-xl font-extrabold text-sky-300">
              {counts.transport}
            </p>
          </div>
        </div>
      </div>

      {banner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "ALL", label: `All (${counts.total})` },
              { key: "New", label: `Pending (${counts.pending})` },
              { key: "Approved", label: `Approved (${counts.approved})` },
              { key: "Rejected", label: `Rejected (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors ${
                statusFilter === tab.key
                  ? "bg-[#0F2942] text-amber-300"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, class..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
          />
        </div>
      </div>

      {/* Enquiries Grid */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading admission enquiries...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <UserPlus className="h-6 w-6" />
          </div>
          <h3 className="font-heading mt-3 text-sm font-extrabold text-[#0F2942]">
            No Admission Enquiries Yet
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            {admissionsOpen
              ? "New admission forms submitted by parents will appear right here for approval."
              : "Admissions are currently CLOSED. Click 'Open Admissions' above whenever you are ready to accept new forms."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm sm:p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 uppercase">
                      {item.enquiryNo} • {item.sessionYear}
                    </span>
                    <h2 className="font-heading mt-1 text-base font-extrabold text-[#0F2942]">
                      {item.studentName}
                    </h2>
                    <p className="text-xs font-medium text-slate-600">
                      S/o {item.fatherName} •{" "}
                      <strong className="text-[#0F2942]">
                        Class {item.applyingClass}
                      </strong>
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                      item.status === "Approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : item.status === "Rejected"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {item.status === "Approved" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : item.status === "Rejected" ? (
                      <XCircle className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {item.status}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={`tel:${item.mobileNumber}`}
                      className="inline-flex items-center gap-1.5 font-bold text-[#0F2942] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5 text-amber-600" />
                      {item.mobileNumber}
                    </a>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <Bus className="h-3.5 w-3.5 text-slate-400" />
                      {item.transportNeeded ? "School Van" : "Local"}
                    </span>
                  </div>
                  {item.address && (
                    <p className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {item.address}
                    </p>
                  )}
                  {item.approvedBy && (
                    <p className="pt-1 text-[11px] font-semibold text-emerald-700">
                      Approved by {item.approvedBy}
                    </p>
                  )}
                </div>
              </div>

              {editingId === item.id && actor?.canEdit ? (
                <form onSubmit={saveEdit} className="mt-3 space-y-2 text-xs">
                  <input
                    type="text"
                    required
                    value={editForm.studentName}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, studentName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold text-[#0F2942]"
                    placeholder="Student Name"
                  />
                  <input
                    type="text"
                    required
                    value={editForm.fatherName}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, fatherName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold text-[#0F2942]"
                    placeholder="Father's Name"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={editForm.applyingClass}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          applyingClass: e.target.value,
                        }))
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 font-semibold text-[#0F2942]"
                      placeholder="Class"
                    />
                    <input
                      type="tel"
                      required
                      value={editForm.mobileNumber}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          mobileNumber: e.target.value,
                        }))
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 font-semibold text-[#0F2942]"
                      placeholder="Mobile"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-[#0F2942] px-4 py-2 font-extrabold text-amber-300"
                    >
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
                  {item.status !== "Approved" && (
                    <button
                      type="button"
                      disabled={actingId === item.id}
                      onClick={() => void handleStatusChange(item.id, "Approved")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  )}
                  {item.status !== "Rejected" && (
                    <button
                      type="button"
                      disabled={actingId === item.id}
                      onClick={() => void handleStatusChange(item.id, "Rejected")}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                  {actor?.canEdit && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-[#0F2942] hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() => void handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
