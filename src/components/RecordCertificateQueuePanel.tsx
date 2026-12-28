"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Printer,
  Send,
  XCircle,
} from "lucide-react";
import {
  StudentCertificateModal,
  type CertificateStudent,
} from "@/components/StudentCertificateModal";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";

interface QueueItem {
  id: string;
  studentId: string;
  referenceId: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  currentClass: string;
  rollNumber: number;
  academicYear: string;
  address: string;
  photoData: string | null;
  certType: "bonafide" | "character" | "tc";
  purpose: string;
  status: "Pending" | "Issued" | "Rejected";
  refNumber: string;
  issueDate: string;
  remarks: string;
  admissionNumber?: string;
  reviewedBy: string | null;
  updatedAt:string;
  createdAt: string;
  feePendingAmount?: number;
  feeCleared?: boolean;
}

function certLabel(type: string): string {
  if (type === "character") return "Character Certificate";
  if (type === "tc") return "Transfer Certificate (TC)";
  if (type === "provisional") return "Provisional / Pass Certificate";
  if (type === "dob") return "Date of Birth (DOB) Certificate";
  if (type === "nodues") return "Fee Clearance / No-Dues Certificate";
  return "Bonafide Certificate";
}

function formalizePurpose(raw: string, certType: string): string {
  const txt = (raw || "").trim();
  const low = txt.toLowerCase();
  if (!txt || low.length < 3) {
    return certType === "tc"
      ? "Admission to Another Institution"
      : certType === "character"
        ? "Higher Studies & Official Verification"
        : "Official / Academic Verification";
  }
  if (/scholar|nsp|wazifa|stipend|post.?matric|pre.?matric/.test(low)) {
    return "Scholarship Verification";
  }
  if (/pass.?port|visa|travel/.test(low)) {
    return "Passport & Identity Verification";
  }
  if (/bank|account|khata|passbook/.test(low)) {
    return "Bank Account Opening / KYC Verification";
  }
  if (/aadha?r|adhar|uid/.test(low)) {
    return "Aadhaar Card Update / Verification";
  }
  if (/domicile|prc|resident|state subject|category|sc|st|rba|ews|obc/.test(low)) {
    return "Domicile / Category Certificate Verification";
  }
  if (/tc|transfer|school change|doosre school|dusre school|leave school|shift/.test(low)) {
    return "Transfer & Admission to Another Institution";
  }
  if (/admis|college|universit|further stud|higher stud|aage padh/.test(low)) {
    return "Higher Studies / Admission";
  }
  if (/dob|birth|janam|age/.test(low)) {
    return "Date of Birth & Age Verification";
  }
  // Clean long Roman/casual sentences to concise capitalized English if short enough
  return txt.length > 85 ? `${txt.slice(0, 82).trim()}...` : txt;
}

export default function RecordCertificateQueuePanel({
  readOnly = false,
}: {
  readOnly?: boolean;
} = {}) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [activeSession, setActiveSession] = useState("2026-27");
  const [canDelete,allowDelete]=useState(false);
  const [serverReadOnly, setServerReadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refMap, setRefMap] = useState<Record<string, string>>({});
  const [rollMap, setRollMap] = useState<Record<string, string>>({});
  const [admMap, setAdmMap] = useState<Record<string, string>>({});
  const [purposeMap, setPurposeMap] = useState<Record<string, string>>({});
  const [remarkMap, setRemarkMap] = useState<Record<string, string>>({});
  const [previewItem, setPreviewItem] = useState<QueueItem | null>(null);
  const [directCertStudent, setDirectCertStudent] =
    useState<CertificateStudent | null>(null);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [feeSearch, setFeeSearch] = useState("");
  const [stuFeeList, setStuFeeList] = useState<
    Array<{
      studentId: string;
      name: string;
      fatherName?: string;
      motherName?: string;
      gender?: string;
      dateOfBirth?: string;
      refId: string;
      className: string;
      rollNumber?: number;
      academicYear?: string;
      address?: string;
      photoData?: string | null;
      transportMode?: string;
      vehicleRoute?: string;
      hasFeeSetup?: boolean;
      totalBilled?: number;
      totalPaid?: number;
      dueAmount: number;
    }>
  >([]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/certificates", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data.items) ? data.items : []);
        if (typeof data.currentSession === "string" && data.currentSession) {
          setActiveSession(data.currentSession);
        }
        allowDelete(data.canDelete===true);
        setPreviewItem(old=>old && data.items.some((r:QueueItem)=>r.id===old.id)?old:null);
        setServerReadOnly(Boolean(data.readOnly));
        if (Array.isArray(data.studentFeeRoster)) {
          setStuFeeList(data.studentFeeRoster);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const refresh=()=>void load();
    const timer=window.setTimeout(refresh,0);
    window.addEventListener("focus", refresh);
    return ()=>{window.clearTimeout(timer);window.removeEventListener("focus",refresh)};
  }, []);

  function removeButton(item:QueueItem){
    if(!canDelete || readOnly) return null;
    return <button type="button" disabled={busyId!==null}
      className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-800 hover:bg-red-50"
      onClick={async()=>{
        if(!confirm("Delete "+certLabel(item.certType)+" for "+item.studentName+" ("+item.referenceId+") from all portals? This cannot be undone."+
          (item.certType==="tc"?" The student's enrolment status will remain unchanged.":"")))return;
        setBusyId(item.id);
        try{
          const res=await fetch("/api/certificates",{method:"DELETE",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({id:item.id,updatedAt:item.updatedAt})});
          if(!res.ok) alert((await res.json()).error);
          await load();
        }catch{alert("Could not confirm deletion. Refresh the queue to check.")}
        finally{setBusyId(null)}
      }}>Delete</button>
  }

  async function handleAction(item: QueueItem, action: "issue" | "reject", holdReason?: string) {
    setBusyId(item.id);
    try {
      const res = await fetch("/api/certificates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          action,
          refNumber: refMap[item.id] ?? item.refNumber ?? "",
          rollNumber: rollMap[item.id] ?? String(item.rollNumber || ""),
          admissionNumber: admMap[item.id] ?? item.admissionNumber ?? "",
          purpose:
            purposeMap[item.id] ??
            formalizePurpose(item.purpose, item.certType),
          issueDate: new Date().toISOString().slice(0, 10),
          remarks: holdReason ?? remarkMap[item.id] ?? "",
        }),
      });
      if (!res.ok) alert((await res.json()).error || "Check the certificate queue.");
      await load();
    } catch {
      alert("Could not confirm the action. Refresh the queue before trying again.");
    } finally {
      setBusyId(null);
    }
  }

  const effectiveReadOnly = readOnly || serverReadOnly;
  const pendingItems = items.filter((i) => i.status === "Pending");
  const processedItems = items.filter((i) => i.status !== "Pending");

  return (
    <div className="space-y-4">
      {/* Matching Compact Royal Navy Certificate Desk Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              Records &amp; Clearance
            </span>
            <h2 className="font-heading mt-1 truncate text-lg font-extrabold text-white sm:text-2xl">
              Certificate Desk
            </h2>
            <p className="mt-0.5 text-[11.5px] text-slate-300 sm:text-xs">
              Check student fee clearance and issue Bonafide, Character &amp; TC certificates.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {effectiveReadOnly && (
              <span className="whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-slate-200">
                View Only
              </span>
            )}
            <span className="whitespace-nowrap rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-[#0F2942]">
              {pendingItems.length} Pending
            </span>
          </div>
        </div>
      </div>

      {/* Any-Student Instant Fee Clearance Lookup — Tap Any Student for Deep Fee & 360° Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Student Fee Clearance Check
            </h3>
            <p className="text-[11px] text-slate-500">
              Search any student ({stuFeeList.length} active) &amp; tap name for full fee details
            </p>
          </div>
          <input
            type="text"
            value={feeSearch}
            onChange={(e) => setFeeSearch(e.target.value)}
            placeholder="Search name, ID, roll no, or class..."
            className="w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] focus:bg-white"
          />
        </div>
        {feeSearch.trim().length > 0 && (() => {
          const q = feeSearch.trim().toLowerCase();
          const matched = stuFeeList.filter((s) =>
            `${s.name} ${s.fatherName || ""} ${s.refId} ${s.className} ${s.rollNumber ?? ""}`
              .toLowerCase()
              .includes(q)
          );
          if (matched.length === 0) {
            return (
              <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-center text-xs font-semibold text-slate-500">
                No student found matching &ldquo;{feeSearch.trim()}&rdquo;.
              </p>
            );
          }
          return (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pt-1">
              {matched.slice(0, 15).map((s) => (
                <div
                  key={s.studentId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/50 px-3 py-2.5 transition-all hover:border-[#0F2942]/40 hover:bg-white hover:shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setDrawerStudentId(s.studentId)}
                    className="group min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-extrabold text-[#0F2942] group-hover:underline">
                        {s.name}
                      </p>
                      <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600">
                        {s.refId}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      {s.fatherName ? `S/D of ${s.fatherName} • ` : ""}Class {s.className}
                      {s.rollNumber ? ` • Roll #${s.rollNumber}` : ""}
                      {s.transportMode === "School Transport"
                        ? ` • Van${s.vehicleRoute ? ` (${s.vehicleRoute})` : ""}`
                        : " • Local"}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {!s.hasFeeSetup ? (
                      <span className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                        Fee Not Set
                      </span>
                    ) : s.dueAmount === 0 ? (
                      <span className="whitespace-nowrap rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        Fee Cleared ✓
                      </span>
                    ) : (
                      <span className="whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800">
                        Due: ₹{s.dueAmount.toLocaleString("en-IN")}
                      </span>
                    )}
                    {!effectiveReadOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          setDirectCertStudent({
                            id: s.studentId,
                            referenceId: s.refId,
                            studentName: s.name,
                            fatherName: s.fatherName || "",
                            motherName: s.motherName || "",
                            gender: s.gender || "",
                            dateOfBirth: s.dateOfBirth || "",
                            currentClass: s.className,
                            rollNumber: s.rollNumber,
                            academicYear: activeSession || s.academicYear || "2026-27",
                            address: s.address || "Bawli",
                            photoData: s.photoData ?? null,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
                      >
                        <Award className="h-3 w-3" />
                        <span>Certificate</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Open Student 360"
                      onClick={() => setDrawerStudentId(s.studentId)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0F2942]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#0F2942]" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No certificate requests submitted by students yet.
        </div>
      ) : (
        <>
          {pendingItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                      {certLabel(item.certType)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                      <Clock className="h-3 w-3" />
                      Pending
                    </span>
                    {(item.feePendingAmount ?? 0) > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-800">
                        <AlertTriangle className="h-3 w-3" />
                        Fee Pending: ₹{(item.feePendingAmount ?? 0).toLocaleString("en-IN")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Fee Cleared (₹0 Due)
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-sm font-extrabold text-[#0F2942]">
                    {item.studentName} ({item.referenceId})
                  </h3>
                  <p className="text-xs text-slate-600">
                    {item.currentClass} • Roll #{item.rollNumber} • S/D of {item.fatherName}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-amber-800">
                    Purpose: {item.purpose}
                  </p>
                  {(item.feePendingAmount ?? 0) > 0 && (
                    <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
                      ⚠ Caution: This student has ₹{(item.feePendingAmount ?? 0).toLocaleString("en-IN")} pending fee balance. Ask parent to clear dues at Fee Section before issuing documents.
                    </div>
                  )}
                </div>
              </div>

              {!effectiveReadOnly && (
                <>
                  <div className="space-y-2">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-extrabold text-[#0F2942] uppercase">
                        Official Purpose Printed on Certificate (Editable)
                      </label>
                      <input
                        type="text"
                        value={
                          purposeMap[item.id] ??
                          formalizePurpose(item.purpose, item.certType)
                        }
                        onChange={(e) =>
                          setPurposeMap((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g., Scholarship Verification / Higher Studies"
                        className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-extrabold text-slate-600 uppercase">
                          Roll Number (Editable)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={rollMap[item.id] ?? (item.rollNumber ? String(item.rollNumber) : "")}
                          onChange={(e) =>
                            setRollMap((prev) => ({
                              ...prev,
                              [item.id]: e.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                          placeholder="e.g., 14"
                          className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-extrabold text-slate-600 uppercase">
                          Admission Number (Register)
                        </label>
                        <input
                          type="text"
                          value={admMap[item.id] ?? item.admissionNumber ?? ""}
                          onChange={(e) =>
                            setAdmMap((prev) => ({
                              ...prev,
                              [item.id]: e.target.value.slice(0, 40),
                            }))
                          }
                          placeholder="e.g., ADM-2026-104 or 1452"
                          className="w-full rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-bold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={refMap[item.id] ?? ""}
                        onChange={(e) =>
                          setRefMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Official Ref. No. (e.g., EMPHSS/BF/2026/01)"
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={remarkMap[item.id] ?? ""}
                        onChange={(e) =>
                          setRemarkMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Office note / rejection reason (optional)"
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleAction(item, "issue")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {busyId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>Approve &amp; Issue to Student ID</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleAction(item, "reject")}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                    {removeButton(item)}
                    {(item.feePendingAmount ?? 0) > 0 && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => {
                          const amt = (item.feePendingAmount ?? 0).toLocaleString("en-IN");
                          void handleAction(item, "reject", `School fee balance of ₹${amt} is pending. Please clear dues at the Fee Section first.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Hold (Fee Pending)</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}

          {processedItems.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase px-1">
                Issued &amp; Processed History ({processedItems.length})
              </p>
              {processedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-[#0F2942]">
                        {item.studentName} ({item.currentClass})
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        • {certLabel(item.certType)}
                      </span>
                      {item.status === "Issued" ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Issued {item.refNumber ? `(${item.refNumber})` : ""}
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                          Rejected
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Purpose: <strong className="text-slate-700">{item.purpose}</strong>
                      {item.rollNumber ? ` • Roll #${item.rollNumber}` : ""}
                      {item.admissionNumber ? ` • Adm No: ${item.admissionNumber}` : ""}
                      {item.issueDate ? ` • Issued: ${item.issueDate.split("-").reverse().join("-")}` : ""}
                      {item.reviewedBy ? ` • By: ${item.reviewedBy}` : ""}
                    </p>
                  </div>
                  {removeButton(item)}
                  {item.status === "Issued" && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>View / Print</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {previewItem && (
        <StudentCertificateModal
          student={{
            id: previewItem.studentId,
            referenceId: previewItem.referenceId,
            studentName: previewItem.studentName,
            fatherName: previewItem.fatherName,
            motherName: previewItem.motherName,
            gender: previewItem.gender,
            dateOfBirth: previewItem.dateOfBirth,
            currentClass: previewItem.currentClass,
            rollNumber: previewItem.rollNumber,
            academicYear: previewItem.academicYear,
            address: previewItem.address,
            photoData: previewItem.photoData,
          }}
          initialCertType={previewItem.certType}
          initialRefNumber={previewItem.refNumber}
          initialPurpose={previewItem.purpose}
          initialIssueDate={previewItem.issueDate}
          initialRollNumber={previewItem.rollNumber}
          initialAdmissionNumber={previewItem.admissionNumber}
          onClose={() => setPreviewItem(null)}
        />
      )}
      {directCertStudent && (
        <StudentCertificateModal
          student={directCertStudent}
          initialRollNumber={directCertStudent.rollNumber}
          initialAdmissionNumber={directCertStudent.admissionNumber}
          onClose={() => setDirectCertStudent(null)}
        />
      )}
      <AdminStudent360Drawer
        studentId={drawerStudentId}
        initialTab="fees"
        onClose={() => setDrawerStudentId(null)}
      />
    </div>
  );
}
