"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
} from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";

interface AlumniStudent {
  id: string;
  referenceId: string;
  alumniOriginalId: string | null;
  rollNumber: number;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  mobileNumber: string;
  currentClass: string;
  academicYear: string;
  graduatedBatch: string | null;
  graduatedStream: string | null;
  subjects: string;
  address: string;
  portalAccessRevoked: boolean;
  createdAt: string;
}

interface AlumniBatchGroup {
  batch: string;
  totalCount: number;
  revokedCount: number;
  freedIdsCount: number;
  students: AlumniStudent[];
}

export function AlumniBatchesPanel() {
  const [loading, setLoading] = useState(true);
  const [batches, setBatches] = useState<AlumniBatchGroup[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<string>("");
  const [search, setSearch] = useState("");
  const [busyBatch, setBusyBatch] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/alumni", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load Alumni Batches.");
        return;
      }
      const list: AlumniBatchGroup[] = Array.isArray(data.batches)
        ? data.batches
        : [];
      setBatches(list);
      if (list.length > 0) {
        setSelectedBatch((prev) =>
          prev && list.some((b) => b.batch === prev) ? prev : list[0].batch
        );
      }
    } catch {
      setError("Network error while loading Alumni Batches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const currentBatchObj = useMemo(
    () => batches.find((b) => b.batch === selectedBatch) || batches[0] || null,
    [batches, selectedBatch]
  );

  const filteredStudents = useMemo(() => {
    if (!currentBatchObj) return [];
    const q = search.trim().toLowerCase();
    if (!q) return currentBatchObj.students;
    return currentBatchObj.students.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.referenceId.toLowerCase().includes(q) ||
        (s.alumniOriginalId || "").toLowerCase().includes(q) ||
        (s.graduatedStream || "").toLowerCase().includes(q)
    );
  }, [currentBatchObj, search]);

  async function handleRevokeAndFreeBatch(batch: string) {
    if (!currentBatchObj) return;
    if (
      !window.confirm(
        `Permanently Logout & Close Student Portal IDs for Class 12th Batch ${batch}?\n\n• All ${currentBatchObj.totalCount} graduate(s) will be auto-logged out on their phones immediately.\n• Their EMPHSS-XXX ID numbers will be FREED for new school admissions.\n• Their full Alumni record, photos, Board Results & TC/Certificate history remain 100% safe in this Admin-Only archive.`
      )
    ) {
      return;
    }

    setBusyBatch(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/admin/alumni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_and_free_batch", batch }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to archive & logout batch.");
        return;
      }
      setSuccessMsg(
        `Batch ${batch} closed! ${data.revokedCount} graduate(s) permanently logged out and ${data.freedIdsCount} EMPHSS ID(s) freed for new admissions.`
      );
      await loadBatches();
    } catch {
      setError("Network error while closing Alumni Batch.");
    } finally {
      setBusyBatch(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-3xl border border-slate-200 bg-white py-14 text-xs font-semibold text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
        Loading Admin-Only Alumni Batches...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-heading flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942] sm:text-base">
                <GraduationCap className="h-4 w-4 text-amber-600" />
                <span>Class 12th Alumni Batches</span>
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                <Lock className="h-2.5 w-2.5" /> Admin Only
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Private permanent archive of Passed Out 12th batches. Logout any
              batch anytime to close student IDs &amp; free EMPHSS-XXX numbers
              without losing school records.
            </p>
          </div>

          {batches.length > 0 && currentBatchObj && (
            <div className="w-full sm:w-56">
              <CustomSelect
                ariaLabel="Select Alumni Batch"
                value={currentBatchObj.batch}
                onChange={setSelectedBatch}
                size="sm"
                options={batches.map((b) => ({
                  value: b.batch,
                  label: `Batch ${b.batch} (${b.totalCount})`,
                  badge: `${b.totalCount}`,
                }))}
              />
            </div>
          )}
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

        {!currentBatchObj ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs font-medium text-slate-500">
            No Class 12th Passed Out batches archived yet. When you promote Class
            12th students to <strong>Passed Out</strong>, their batch will appear
            here automatically.
          </div>
        ) : (
          <>
            {/* Batch KPI + 1-Click Logout & Free IDs Action */}
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-5">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">
                    Graduates
                  </p>
                  <p className="font-heading text-base font-black text-[#0F2942]">
                    {currentBatchObj.totalCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-emerald-700 uppercase">
                    Logged Out
                  </p>
                  <p className="font-heading text-base font-black text-emerald-800">
                    {currentBatchObj.revokedCount}/{currentBatchObj.totalCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-amber-800 uppercase">
                    IDs Freed
                  </p>
                  <p className="font-heading text-base font-black text-amber-900">
                    {currentBatchObj.freedIdsCount}/{currentBatchObj.totalCount}
                  </p>
                </div>
              </div>

              {currentBatchObj.revokedCount < currentBatchObj.totalCount ||
              currentBatchObj.freedIdsCount < currentBatchObj.totalCount ? (
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => handleRevokeAndFreeBatch(currentBatchObj.batch)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {busyBatch ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    Logout &amp; Free IDs (Batch {currentBatchObj.batch})
                  </span>
                </button>
              ) : (
                <span className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-100 px-3 text-xs font-extrabold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>All IDs Closed &amp; Freed</span>
                </span>
              )}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search Batch ${currentBatchObj.batch} alumni by name, stream, or original ID...`}
                className="h-9 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
              />
            </div>

            {/* Alumni Cards Grid */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        {stu.studentName}
                      </p>
                      {stu.graduatedStream && (
                        <span className="rounded bg-[#0F2942]/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0F2942]">
                          {stu.graduatedStream}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
                      S/D of {stu.fatherName} • Old ID:{" "}
                      <span className="font-mono font-bold text-slate-700">
                        {stu.alumniOriginalId || stu.referenceId}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                      stu.portalAccessRevoked
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {stu.portalAccessRevoked ? "Logged Out" : "ID Active"}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
