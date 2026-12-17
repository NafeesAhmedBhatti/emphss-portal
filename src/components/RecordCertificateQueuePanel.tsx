"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  Printer,
  Send,
  XCircle,
} from "lucide-react";
import { StudentCertificateModal } from "@/components/StudentCertificateModal";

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
  reviewedBy: string | null;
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

export default function RecordCertificateQueuePanel() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refMap, setRefMap] = useState<Record<string, string>>({});
  const [remarkMap, setRemarkMap] = useState<Record<string, string>>({});
  const [previewItem, setPreviewItem] = useState<QueueItem | null>(null);
  const [feeSearch, setFeeSearch] = useState("");
  const [stuFeeList, setStuFeeList] = useState<
    Array<{
      studentId: string;
      name: string;
      refId: string;
      className: string;
      dueAmount: number;
    }>
  >([]);

  async function load() {
    setLoading(true);
    try {
      const [res, billsRes] = await Promise.all([
        fetch("/api/certificates", { cache: "no-store" }),
        fetch("/api/fees/bills?month=ALL", { cache: "no-store" }),
      ]);
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data.items) ? data.items : []);
      }
      if (billsRes.ok) {
        const bData = await billsRes.json();
        const byStu = new Map<
          string,
          {
            studentId: string;
            name: string;
            refId: string;
            className: string;
            dueAmount: number;
          }
        >();
        for (const b of Array.isArray(bData.bills) ? bData.bills : []) {
          const cur = byStu.get(b.studentId) || {
            studentId: b.studentId,
            name: b.studentNameSnapshot || "Student",
            refId: b.referenceIdSnapshot || "",
            className: b.classSnapshot || "",
            dueAmount: 0,
          };
          cur.dueAmount += Number(b.dueAmount || 0);
          byStu.set(b.studentId, cur);
        }
        setStuFeeList(Array.from(byStu.values()));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAction(item: QueueItem, action: "issue" | "reject") {
    setBusyId(item.id);
    try {
      const res = await fetch("/api/certificates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          action,
          refNumber: refMap[item.id] ?? item.refNumber ?? "",
          issueDate: new Date().toISOString().slice(0, 10),
          remarks: remarkMap[item.id] ?? "",
        }),
      });
      if (res.ok) {
        await load();
      }
    } finally {
      setBusyId(null);
    }
  }

  const pendingItems = items.filter((i) => i.status === "Pending");
  const processedItems = items.filter((i) => i.status !== "Pending");

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                Record Office — Certificate Requests
              </h2>
              <p className="text-xs text-slate-500">
                Assign Ref. No. &amp; issue Bonafide / Character / TC directly to Student IDs
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
            {pendingItems.length} Pending
          </span>
        </div>
      </div>

      {/* Instant Student Fee Clearance Check (For Marks Card / TC / Bonafide) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
              Student Fee Clearance Check (Marks Card / TC)
            </h3>
            <p className="text-[11px] text-slate-500">
              Search any student to verify if their fees are cleared before issuing Marks Card or TC
            </p>
          </div>
          <input
            type="text"
            value={feeSearch}
            onChange={(e) => setFeeSearch(e.target.value)}
            placeholder="Search student name, ID, or class..."
            className="w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942]"
          />
        </div>
        {feeSearch.trim().length > 0 && (
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/50 px-3">
            {stuFeeList
              .filter((s) =>
                `${s.name} ${s.refId} ${s.className}`
                  .toLowerCase()
                  .includes(feeSearch.trim().toLowerCase())
              )
              .slice(0, 12)
              .map((s) => (
                <div
                  key={s.studentId}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#0F2942]">{s.name}</span>{" "}
                    <span className="text-slate-500">
                      ({s.className} • {s.refId})
                    </span>
                  </div>
                  {s.dueAmount === 0 ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-800">
                      Fee Cleared ✓
                    </span>
                  ) : (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-800">
                      Pending: ₹{s.dueAmount.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              ))}
          </div>
        )}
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

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={refMap[item.id] ?? ""}
                  onChange={(e) =>
                    setRefMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Enter Ref. No. (optional, e.g. EMPHSS/BF/2026/01)"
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
                {(item.feePendingAmount ?? 0) > 0 && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => {
                      const amt = (item.feePendingAmount ?? 0).toLocaleString("en-IN");
                      setRemarkMap((prev) => ({
                        ...prev,
                        [item.id]: `School fee balance of ₹${amt} is pending. Please clear dues at the Fee Section first.`,
                      }));
                      setTimeout(() => {
                        fetch("/api/certificates", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: item.id,
                            action: "reject",
                            remarks: `School fee balance of ₹${amt} is pending. Please clear dues at the Fee Section first.`,
                          }),
                        }).then(() => load());
                      }, 50);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Hold (Fee Pending)</span>
                  </button>
                )}
              </div>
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
                  <div>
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
                  </div>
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
          onClose={() => setPreviewItem(null)}
        />
      )}
    </div>
  );
}
