"use client";

import { useEffect, useState } from "react";
import Link from "@/components/IntentLink";
import { ArrowRight, CheckCircle2, CreditCard, X } from "lucide-react";

interface ApprovedStudentMini {
  referenceId: string;
  studentName: string;
  currentClass: string;
  status: string;
  updatedAt?: string;
  createdAt?: string;
}

const SHOW_WINDOW_MS = 3 * 24 * 60 * 60 * 1000; // Auto-hide 3 days after first seen
const FRESH_APPROVAL_MS = 7 * 24 * 60 * 60 * 1000; // Only celebrate IDs approved/updated within last 7 days

export function ApprovedIdBanner() {
  const [student, setStudent] = useState<ApprovedStudentMini | null>(null);

  useEffect(() => {
    let mounted = true;
    function syncBanner() {
      if (!mounted || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem("emphss_student_profile");
        if (!raw) {
          setStudent(null);
          return;
        }
        const parsed = JSON.parse(raw) as ApprovedStudentMini;
        if (!parsed || !parsed.referenceId || parsed.status !== "Active") {
          setStudent(null);
          return;
        }

        const refKey = parsed.referenceId.toUpperCase();
        const dismissKey = `emphss_id_approved_dismissed_${refKey}`;
        const firstSeenKey = `emphss_id_approved_first_seen_${refKey}`;

        // 1. Respect explicit dismissal or ID card already opened
        if (window.localStorage.getItem(dismissKey) === "1") {
          setStudent(null);
          return;
        }

        // 2. If the profile was approved/updated more than 7 days ago, don't nag forever
        const refDateStr = parsed.updatedAt || parsed.createdAt;
        if (refDateStr) {
          const updatedTs = Date.parse(refDateStr);
          if (Number.isFinite(updatedTs) && Date.now() - updatedTs > FRESH_APPROVAL_MS) {
            setStudent(null);
            return;
          }
        }

        // 3. Auto-expire 3 days after the student first saw the celebration notice
        const seenRaw = window.localStorage.getItem(firstSeenKey);
        const now = Date.now();
        if (seenRaw) {
          const seenTs = Number(seenRaw);
          if (Number.isFinite(seenTs) && now - seenTs > SHOW_WINDOW_MS) {
            window.localStorage.setItem(dismissKey, "1");
            setStudent(null);
            return;
          }
        } else {
          window.localStorage.setItem(firstSeenKey, String(now));
        }

        setStudent(parsed);
      } catch {
        // ignore malformed cache
      }
    }

    queueMicrotask(syncBanner);
    window.addEventListener("emphss-student-auth", syncBanner);
    return () => {
      mounted = false;
      window.removeEventListener("emphss-student-auth", syncBanner);
    };
  }, []);

  function dismissBanner() {
    if (student && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          `emphss_id_approved_dismissed_${student.referenceId.toUpperCase()}`,
          "1"
        );
      } catch {
        // ignore
      }
    }
    setStudent(null);
  }

  if (!student) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
      <div className="relative flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 p-4 pr-10 shadow-xs sm:flex-row sm:items-center sm:px-5 sm:pr-12">
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss ID card approval notice"
          title="Dismiss"
          className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0F2942]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10.5px] font-extrabold tracking-wider text-emerald-700 uppercase">
              Official ID Card Approved • {student.referenceId}
            </p>
            <p className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Congratulations, {student.studentName}! Your EMPHSS ID Card is ready.
            </p>
          </div>
        </div>

        <Link
          href="/student"
          onClick={dismissBanner}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E]"
        >
          <CreditCard className="h-3.5 w-3.5" />
          <span>View &amp; Download ID Card</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
