"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  XCircle,
} from "lucide-react";

import { formatDateDMY } from "@/lib/constants";
import { CustomSelect, type CustomSelectOption } from "@/components/CustomSelect";

interface PendingOldStudentItem {
  id: string;
  referenceId: string;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  currentClass: string;
  mobileNumber: string;
  transportMode: string;
}

interface AdmissionStatsInfo {
  session: string;
  graduating12thCount: number;
  reAdmittedCount: number;
  pendingOldCount: number;
  eligibleOldCount: number;
  reAdmissionPct: number;
}

interface CompletedAdmissionItem {
  id: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  currentClass: string;
  sessionYear: string;
  isNewAdmission: boolean;
  photoPending: boolean;
  admissionTotal: number;
  paidAmount: number;
  dueAmount: number;
  receiptNo: string;
  paymentDate: string;
  monthlyTotal: number | null;
  createdBy: string;
  createdAt: string;
}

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
  isPrincipal?: boolean;
  canToggleOpen?: boolean;
  canApprove: boolean;
  canEdit: boolean;
  canDelete: boolean;
  actorName: string;
  actorRole: string;
}

export function AdmissionsManagerClient({
  initialAdmissionsOpen = false,
  admissionSession: initialSession = "",
  allowOpenClose,
}: {
  initialAdmissionsOpen?: boolean;
  admissionSession?: string;
  allowOpenClose?: boolean;
}) {
  const [items, setItems] = useState<AdmissionItem[]>([]);
  const [completedList, setCompletedList] = useState<CompletedAdmissionItem[]>([]);
  const [pendingOldList, setPendingOldList] = useState<PendingOldStudentItem[]>([]);
  const [admissionStats, setAdmissionStats] = useState<AdmissionStatsInfo | null>(null);
  const [sectionTab, setSectionTab] = useState<"completed" | "pending_old" | "enquiries">("completed");
  const [completedFilter, setCompletedFilter] = useState<"ALL" | "NEW" | "READM">("ALL");
  const [pendingClassFilter, setPendingClassFilter] = useState<string>("ALL");
  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [admissionSession, setAdmissionSession] = useState(initialSession);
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
      setCompletedList(Array.isArray(data.completedAdmissions) ? data.completedAdmissions : []);
      setPendingOldList(Array.isArray(data.pendingOldStudents) ? data.pendingOldStudents : []);
      setAdmissionStats(data.admissionStats || null);
      setActor(data.actor || null);
      if (typeof data.admissionsOpen === "boolean") {
        if(data.admissionSession) setAdmissionSession(data.admissionSession);
        setAdmissionsOpen(data.admissionsOpen);
      }
    } catch {
      setError("Network error while loading admissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer=window.setTimeout(()=>void loadData(),0);
    return ()=>window.clearTimeout(timer);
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
    const newAdm = completedList.filter((c) => c.isNewAdmission).length;
    const reAdm = completedList.filter((c) => !c.isNewAdmission).length;
    return {
      total: items.length,
      completedTotal: completedList.length,
      newAdm,
      reAdm,
      pending: items.filter((i) => i.status === "New" || i.status === "Contacted")
        .length,
      approved: items.filter((i) => i.status === "Approved").length,
      rejected: items.filter((i) => i.status === "Rejected").length,
      transport: items.filter((i) => i.transportNeeded).length,
    };
  }, [items, completedList]);

  const pendingClassOptions: CustomSelectOption[] = useMemo(() => {
    const classCounts = new Map<string, number>();
    for (const s of pendingOldList) {
      classCounts.set(s.currentClass, (classCounts.get(s.currentClass) || 0) + 1);
    }
    return [
      {
        value: "ALL",
        label: "All Classes",
        badge: String(pendingOldList.length),
      },
      ...Array.from(classCounts.entries()).map(([cls, count]) => ({
        value: cls,
        label: `Class ${cls}`,
        badge: String(count),
      })),
    ];
  }, [pendingOldList]);

  const filteredPendingOld = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingOldList.filter((s) => {
      if (pendingClassFilter !== "ALL" && s.currentClass !== pendingClassFilter) {
        return false;
      }
      if (!q) return true;
      return `${s.studentName} ${s.fatherName} ${s.referenceId} ${s.currentClass} ${s.mobileNumber}`
        .toLowerCase()
        .includes(q);
    });
  }, [pendingOldList, pendingClassFilter, search]);

  const filteredCompleted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return completedList.filter((c) => {
      if (completedFilter === "NEW" && !c.isNewAdmission) return false;
      if (completedFilter === "READM" && c.isNewAdmission) return false;
      if (q) {
        const hay =
          `${c.studentName} ${c.fatherName} ${c.referenceId} ${c.currentClass} ${c.receiptNo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [completedList, completedFilter, search]);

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

  const canShowToggle =
    typeof allowOpenClose === "boolean"
      ? allowOpenClose && Boolean(actor?.canToggleOpen)
      : Boolean(actor?.canToggleOpen);

  return (
    <div className="space-y-4">
      {/* Compact Royal Navy Header (Open/Close restricted strictly to Admin & Principal) */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                Session {admissionSession}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  admissionsOpen
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-200"
                }`}
              >
                {admissionsOpen ? (
                  <Unlock className="h-2.5 w-2.5" />
                ) : (
                  <Lock className="h-2.5 w-2.5" />
                )}
                {admissionsOpen ? "Admissions Open" : "Admissions Closed"}
              </span>
            </div>
            <h1 className="font-heading mt-1.5 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
              Admissions Desk
            </h1>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              Confirmed new &amp; re-admissions, pending continuing students, and online enquiries.
            </p>
          </div>

          {canShowToggle && (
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
              {togglingOpen ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : admissionsOpen ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
              <span>{admissionsOpen ? "Close Admissions" : "Open Admissions"}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Clean White Executive KPI Cards (2x2 Mobile / 4-Col Desktop — Matches Overview & Strength!) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setSectionTab("completed");
            setCompletedFilter("ALL");
          }}
          className={`rounded-2xl border border-t-4 border-t-[#0F2942] bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
            sectionTab === "completed" && completedFilter === "ALL"
              ? "border-[#0F2942]/50 ring-1 ring-[#0F2942]/15"
              : "border-slate-200"
          }`}
        >
          <p className="text-[11px] font-bold text-slate-500">Total Confirmed</p>
          <p className="font-heading mt-1 text-2xl font-extrabold tabular-nums text-[#0F2942]">
            {counts.completedTotal}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
            Session {admissionSession}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSectionTab("completed");
            setCompletedFilter("NEW");
          }}
          className={`rounded-2xl border border-t-4 border-t-emerald-500 bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
            sectionTab === "completed" && completedFilter === "NEW"
              ? "border-emerald-400 ring-1 ring-emerald-200"
              : "border-slate-200"
          }`}
        >
          <p className="text-[11px] font-bold text-slate-500">New Admissions</p>
          <p className="font-heading mt-1 text-2xl font-extrabold tabular-nums text-emerald-700">
            {counts.newAdm}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-emerald-700">
            Fresh students
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSectionTab("completed");
            setCompletedFilter("READM");
          }}
          className={`rounded-2xl border border-t-4 border-t-sky-600 bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
            sectionTab === "completed" && completedFilter === "READM"
              ? "border-sky-400 ring-1 ring-sky-200"
              : "border-slate-200"
          }`}
        >
          <p className="text-[11px] font-bold text-slate-500">Re-Admissions</p>
          <p className="font-heading mt-1 text-2xl font-extrabold tabular-nums text-sky-700">
            {counts.reAdm}
          </p>
          <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
            Continuing roster
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSectionTab("pending_old")}
          className={`rounded-2xl border border-t-4 border-t-amber-500 bg-white p-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-sm ${
            sectionTab === "pending_old"
              ? "border-amber-400 ring-1 ring-amber-200"
              : "border-slate-200"
          }`}
        >
          <p className="text-[11px] font-bold text-slate-500">Pending Old</p>
          <p className="font-heading mt-1 text-2xl font-extrabold tabular-nums text-amber-700">
            {admissionStats?.pendingOldCount ?? pendingOldList.length}
          </p>
          <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-500">
            {(admissionStats?.graduating12thCount ?? 0) > 0
              ? `Excl. ${admissionStats?.graduating12thCount} in 12th`
              : "Nursery–11th left"}
          </p>
        </button>
      </div>

      {/* Clean White Re-Admission Progress Bar Card */}
      {admissionStats && admissionStats.eligibleOldCount > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-[#0F2942]">
              Re-Admission Progress ({admissionStats.session})
            </span>
            <span className="font-extrabold tabular-nums text-amber-700">
              {admissionStats.reAdmittedCount} / {admissionStats.eligibleOldCount} Done ({admissionStats.reAdmissionPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0F2942] to-amber-500 transition-all duration-700"
              style={{ width: `${Math.min(100, Math.max(0, admissionStats.reAdmissionPct))}%` }}
            />
          </div>
        </div>
      )}

      {/* Clean 3-Section Switcher: Confirmed Admissions, Pending Old Students, Online Requests */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setSectionTab("completed")}
          className={`h-9 rounded-xl px-2 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:text-xs ${
            sectionTab === "completed"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Confirmed ({counts.completedTotal})
        </button>
        <button
          type="button"
          onClick={() => setSectionTab("pending_old")}
          className={`h-9 rounded-xl px-2 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:text-xs ${
            sectionTab === "pending_old"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Pending ({admissionStats?.pendingOldCount ?? pendingOldList.length})
        </button>
        <button
          type="button"
          onClick={() => setSectionTab("enquiries")}
          className={`h-9 rounded-xl px-2 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:text-xs ${
            sectionTab === "enquiries"
              ? "bg-[#0F2942] text-amber-300 shadow-xs"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Online ({counts.total})
        </button>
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

      {sectionTab === "completed" ? (
        <div className="space-y-3">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { key: "ALL", label: `All (${counts.completedTotal})` },
                  { key: "NEW", label: `New (${counts.newAdm})` },
                  { key: "READM", label: `Re-Adm (${counts.reAdm})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCompletedFilter(tab.key)}
                  className={`rounded-lg px-2.5 py-1.5 text-center text-[11px] font-extrabold whitespace-nowrap transition-colors sm:text-xs ${
                    completedFilter === tab.key
                      ? "bg-[#0F2942] text-amber-300"
                      : "text-slate-600 hover:bg-white"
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
                placeholder="Search student, ID, class..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200 bg-white p-10 text-xs font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading admissions...
            </div>
          ) : filteredCompleted.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <UserPlus className="h-5 w-5" />
              </div>
              <p className="font-heading mt-2.5 text-sm font-extrabold text-[#0F2942]">
                No completed admissions recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                New Admissions &amp; Re-Admissions recorded from the Fee Desk appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filteredCompleted.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-heading text-sm font-extrabold text-[#0F2942]">
                          {c.studentName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            c.isNewAdmission
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-[#0F2942]"
                          }`}
                        >
                          {c.isNewAdmission ? "New Admission" : "Re-Admission"}
                        </span>
                        {c.photoPending && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            Photo Pending
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {c.referenceId} • Class {c.currentClass}
                        {c.fatherName ? ` • S/o ${c.fatherName}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-bold text-slate-400">
                      {formatDateDMY(c.paymentDate)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px]">
                    <span className="rounded-lg bg-emerald-50 px-2 py-1 font-extrabold text-emerald-800">
                      Adm Paid: ₹{Math.round(c.paidAmount).toLocaleString("en-IN")}
                      {c.dueAmount > 0
                        ? ` (Due ₹${Math.round(c.dueAmount).toLocaleString("en-IN")})`
                        : ""}
                    </span>
                    {c.monthlyTotal !== null && (
                      <span className="rounded-lg bg-[#0F2942]/8 px-2 py-1 font-extrabold text-[#0F2942]">
                        Monthly: ₹{Math.round(c.monthlyTotal).toLocaleString("en-IN")}/mo
                      </span>
                    )}
                    {c.receiptNo && (
                      <span className="ml-auto font-mono text-[10.5px] font-bold text-slate-400">
                        {c.receiptNo}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : sectionTab === "pending_old" ? (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                Pending Old Students ({filteredPendingOld.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Existing students (Nursery–11th) who have not completed Re-Admission for Session{" "}
                {admissionStats?.session || admissionSession}.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="w-full sm:w-44">
                <CustomSelect
                  size="sm"
                  align="right"
                  ariaLabel="Filter pending students by class"
                  value={pendingClassFilter}
                  onChange={setPendingClassFilter}
                  options={pendingClassOptions}
                />
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ID, phone..."
                  className="h-9.5 w-full rounded-xl border border-slate-300 pr-3 pl-8 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
                />
              </div>
            </div>
          </div>

          {filteredPendingOld.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 py-10 text-center text-xs font-bold text-emerald-800">
              All existing students in this selection have completed Re-Admission!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredPendingOld.slice(0, 120).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-[#0F2942] px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                        Class {s.currentClass}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {s.referenceId} • Roll #{s.rollNumber}
                      </span>
                    </div>
                    <p className="font-heading mt-1 truncate text-xs font-extrabold text-[#0F2942] sm:text-sm">
                      {s.studentName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      C/O <strong>{s.fatherName}</strong>
                    </p>
                  </div>
                  {s.mobileNumber && (
                    <a
                      href={`tel:${s.mobileNumber}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-extrabold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <Phone className="h-3 w-3" />
                      <span>Call</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
          {filteredPendingOld.length > 120 && (
            <p className="text-center text-[11px] font-semibold text-slate-500">
              Showing first 120 students — select a Class above to view all pending students in that class.
            </p>
          )}
        </div>
      ) : (
        <>
      {/* Filter & Search Bar — Zero Horizontal Scroll on Mobile (Clean 4-Col Equal Grid!) */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between sm:p-3">
        <div className="grid w-full grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto">
          {(
            [
              { key: "ALL", label: "All", count: counts.total },
              { key: "New", label: "Pending", count: counts.pending },
              { key: "Approved", label: "Approved", count: counts.approved },
              { key: "Rejected", label: "Rejected", count: counts.rejected },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`flex min-w-0 flex-col items-center justify-center rounded-lg px-1 py-1.5 text-center transition-all sm:flex-row sm:gap-1.5 sm:px-3 ${
                statusFilter === tab.key
                  ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                  : "text-slate-600 hover:bg-white/70 hover:text-[#0F2942]"
              }`}
            >
              <span className="truncate text-[10.5px] leading-tight font-extrabold sm:text-xs">
                {tab.label}
              </span>
              <span
                className={`mt-0.5 rounded-full px-1.5 py-0.2 text-[9.5px] font-extrabold sm:mt-0 sm:text-[10.5px] ${
                  statusFilter === tab.key
                    ? "bg-amber-400/20 text-amber-200"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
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
            Online admission &amp; campus enquiries submitted by parents will
            appear right here for review and follow-up.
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
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200/70 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 uppercase">
                      {item.enquiryNo} • {item.sessionYear}
                    </span>
                    <h2 className="font-heading mt-1.5 truncate text-base font-extrabold text-[#0F2942]">
                      {item.studentName}
                    </h2>
                    <p className="text-xs font-medium text-slate-600">
                      S/o / D/o {item.fatherName} •{" "}
                      <strong className="text-[#0F2942]">
                        {item.applyingClass.startsWith("Class ") ||
                        item.applyingClass === "Nursery" ||
                        item.applyingClass === "LKG" ||
                        item.applyingClass === "UKG"
                          ? item.applyingClass
                          : `Class ${item.applyingClass}`}
                      </strong>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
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
                <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
                  {/* Primary Decision Row — Clean Equal-Width Buttons */}
                  <div
                    className={`grid gap-2 ${
                      item.status !== "Approved" && item.status !== "Rejected"
                        ? "grid-cols-2"
                        : "grid-cols-1"
                    }`}
                  >
                    {item.status !== "Approved" && (
                      <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() =>
                          void handleStatusChange(item.id, "Approved")
                        }
                        className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-2xs transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Approve</span>
                      </button>
                    )}
                    {item.status !== "Rejected" && (
                      <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() =>
                          void handleStatusChange(item.id, "Rejected")
                        }
                        className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 active:scale-[0.98] disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>

                  {/* Secondary Utility Row — Clean Even 2-Col Edit & Delete (Zero Awkward Wrapping!) */}
                  {actor?.canEdit && (
                    <div className={actor.canDelete ? "grid grid-cols-2 gap-2" : "grid"}>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11.5px] font-bold text-[#0F2942] transition hover:border-[#0F2942]/30 hover:bg-white active:scale-[0.98]"
                      >
                        <Edit3 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span>Edit Details</span>
                      </button>
                      {actor.canDelete && <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() => void handleDelete(item)}
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Delete</span>
                      </button>}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
}
