"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CreditCard, Sparkles } from "lucide-react";

interface StudentStatusData {
  loaded: boolean;
  isLoggedInStudent: boolean;
  studentName: string;
  currentClass: string;
  points: number;
}

export function QuizLeaderboardStatusBanner() {
  const [status, setStatus] = useState<StudentStatusData>({
    loaded: false,
    isLoggedInStudent: false,
    studentName: "",
    currentClass: "",
    points: 0,
  });

  useEffect(() => {
    let active = true;
    async function checkStudent() {
      try {
        const savedToken =
          typeof window !== "undefined"
            ? window.localStorage.getItem("emphss_student_token")
            : null;
        const res = await fetch("/api/quiz-leaderboard", {
          cache: "no-store",
          headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        setStatus({
          loaded: true,
          isLoggedInStudent: Boolean(data.isLoggedInStudent),
          studentName:
            data.studentProfile?.studentName || data.myScore?.studentName || "",
          currentClass:
            data.studentProfile?.currentClass ||
            data.myScore?.currentClass ||
            "",
          points: Number(data.myScore?.points) || 0,
        });
      } catch {
        if (active) {
          setStatus((prev) => ({ ...prev, loaded: true }));
        }
      }
    }
    checkStudent();
    return () => {
      active = false;
    };
  }, []);

  if (!status.loaded) return null;

  if (status.isLoggedInStudent) {
    return (
      <div className="mt-4 flex flex-col justify-between gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
          <p className="text-xs font-bold text-emerald-950 sm:text-sm">
            Connected as <strong>{status.studentName}</strong> (Class{" "}
            {status.currentClass}) • Your Score:{" "}
            <strong className="text-emerald-700">{status.points} pts</strong>
          </p>
        </div>
        <Link
          href="/#daily-learning"
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Earn More Points →</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col justify-between gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 sm:flex-row sm:items-center">
      <p className="text-xs font-semibold text-[#0F2942]">
        Want your Name &amp; Class on this Leaderboard? Open your{" "}
        <strong>Student ID Card</strong> once on this phone so your quiz points
        are saved!
      </p>
      <Link
        href="/student"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
      >
        <CreditCard className="h-3.5 w-3.5" />
        <span>Connect My ID Card</span>
      </Link>
    </div>
  );
}
