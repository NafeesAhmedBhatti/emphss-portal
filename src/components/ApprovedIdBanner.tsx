"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CreditCard } from "lucide-react";

interface ApprovedStudentMini {
  referenceId: string;
  studentName: string;
  currentClass: string;
  status: string;
}

export function ApprovedIdBanner() {
  const [student, setStudent] = useState<ApprovedStudentMini | null>(null);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem("emphss_student_profile");
        if (raw) {
          const parsed = JSON.parse(raw) as ApprovedStudentMini;
          if (parsed && parsed.referenceId && parsed.status === "Active") {
            setStudent(parsed);
          }
        }
      } catch {
        // ignore malformed cache
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!student) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50/70 p-4 shadow-xs sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10.5px] font-extrabold tracking-wider text-emerald-700 uppercase">
              Official ID Card Approved • {student.referenceId}
            </p>
            <p className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Welcome back, {student.studentName}! Your EMPHSS ID Card is ready.
            </p>
          </div>
        </div>

        <Link
          href="/student"
          prefetch={true}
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
