"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  UserPlus,
  CreditCard,
  ShieldCheck,
  Trophy,
  Award,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NotificationBellButton } from "@/components/NotificationCenter";

interface ActiveStudentBadge {
  referenceId: string;
  studentName: string;
  photoData: string | null;
}

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activeStudent, setActiveStudent] = useState<ActiveStudentBadge | null>(
    null
  );
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let mounted = true;
    // Instant 0ms hydration from cached localStorage profile
    if (typeof window !== "undefined") {
      try {
        const cachedRaw = window.localStorage.getItem("emphss_student_profile");
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached && cached.referenceId && cached.studentName) {
            setActiveStudent({
              referenceId: cached.referenceId,
              studentName: cached.studentName,
              photoData: cached.photoData || null,
            });
          }
        }
      } catch {
        // Ignore parse errors
      }
    }

    function loadStudentBadge() {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      fetch("/api/students/me", {
        cache: "no-store",
        headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
      })
        .then((res) => res.json())
        .then((data) => {
          if (!mounted) return;
          if (data.student) {
            if (typeof window !== "undefined") {
              window.localStorage.setItem("emphss_has_student", "1");
              try {
                window.localStorage.setItem(
                  "emphss_student_profile",
                  JSON.stringify(data.student)
                );
              } catch {
                // Ignore quota exceeded
              }
              if (data.studentToken) {
                window.localStorage.setItem(
                  "emphss_student_token",
                  data.studentToken
                );
              }
            }
            setActiveStudent({
              referenceId: data.student.referenceId,
              studentName: data.student.studentName,
              photoData: data.student.photoData,
            });
          } else {
            if (typeof window !== "undefined") {
              window.localStorage.removeItem("emphss_has_student");
            }
            setActiveStudent(null);
          }
        })
        .catch(() => {});
    }
    loadStudentBadge();
    window.addEventListener("emphss-student-auth", loadStudentBadge);
    return () => {
      mounted = false;
      window.removeEventListener("emphss-student-auth", loadStudentBadge);
    };
  }, []);

  // Automatically close mobile burger menu when tapping anywhere outside the header
  useEffect(() => {
    if (!open) return;
    function handleOutsideTap(e: MouseEvent | TouchEvent) {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideTap);
    document.addEventListener("touchstart", handleOutsideTap);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideTap);
      document.removeEventListener("touchstart", handleOutsideTap);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const isActive = (href: string) => pathname === href;

  return (
    <>
      {/* Transparent outside-click backdrop so tapping anywhere below the navbar closes the mobile menu immediately */}
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/15 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <header
        ref={headerRef}
        className="no-print sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <Link href="/" className="group flex min-w-0 items-center gap-2.5">
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="font-heading block text-base font-bold tracking-tight text-[#0F2942] sm:text-lg">
                EMPHSS
              </span>
              <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                <span className="sm:hidden">Bawli • Nursery – 12th</span>
                <span className="hidden sm:inline">
                  English Medium Public H.S. School, Bawli
                </span>
              </p>
            </div>
          </Link>

          {/* Desktop Nav — Strictly Student & Parent Focused */}
          <nav className="hidden items-center gap-1.5 lg:flex">
            <Link
              href="/"
              prefetch={true}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive("/")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Home
            </Link>
            <Link
              href="/#notices"
              className="rounded-lg px-3.5 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F2942]"
            >
              Notice Board
            </Link>
            <Link
              href="/principal"
              prefetch={true}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive("/principal")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Principal
            </Link>
            <Link
              href="/hall-of-fame"
              prefetch={true}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive("/hall-of-fame")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <Trophy className="h-4 w-4 text-amber-600" />
              Hall of Fame
            </Link>
            <Link
              href="/results"
              prefetch={true}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive("/results")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <Award className="h-4 w-4 text-amber-600" />
              Exam Results
            </Link>

            {activeStudent ? (
              <Link
                href="/student"
                prefetch={true}
                className="ml-1 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 text-xs font-bold text-[#0F2942] shadow-2xs transition-all hover:border-[#0F2942]/30 hover:bg-white"
                title="Open My Student ID Card"
              >
                {activeStudent.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <CreditCard className="ml-1.5 h-4 w-4 text-amber-600" />
                )}
                <span>{activeStudent.referenceId}</span>
              </Link>
            ) : (
              <Link
                href="/student"
                prefetch={true}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive("/student")
                    ? "bg-slate-100 text-[#0F2942]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
                }`}
              >
                <CreditCard className="h-4 w-4 text-amber-600" />
                My ID Card
              </Link>
            )}

            <Link
              href="/login"
              prefetch={true}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive("/login") || pathname.startsWith("/teacher")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              Faculty Portal
            </Link>

            <div className="ml-1">
              <NotificationBellButton variant="light" />
            </div>
          </nav>

          {/* Mobile & Tablet Actions */}
          <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
            <NotificationBellButton variant="light" />

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className={`flex items-center gap-1.5 border border-slate-200 transition-colors hover:bg-slate-50 ${
                activeStudent
                  ? "rounded-full bg-slate-50 p-1 text-[#0F2942] shadow-2xs"
                  : "rounded-xl p-2 text-slate-700"
              }`}
            >
              {open ? (
                <X className="m-1 h-5 w-5" />
              ) : activeStudent?.photoData ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-7 w-7 rounded-full border border-amber-400 object-cover"
                  />
                  <Menu className="mr-1 h-4 w-4 text-[#0F2942]" />
                </>
              ) : activeStudent ? (
                <>
                  <CreditCard className="ml-1.5 h-4 w-4 text-amber-600" />
                  <Menu className="mr-1 h-4 w-4 text-[#0F2942]" />
                </>
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Dropdown */}
        {open && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 shadow-lg lg:hidden">
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Home
              </Link>
              <Link
                href="/#notices"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Notice Board
              </Link>
              <Link
                href="/principal"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Principal&apos;s Desk
              </Link>
              <Link
                href="/hall-of-fame"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <Trophy className="h-4 w-4 text-amber-600" />
                Hall of Fame (School Toppers)
              </Link>
              <Link
                href="/results"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <Award className="h-4 w-4 text-amber-600" />
                {activeStudent
                  ? `My Exam Result (${activeStudent.referenceId})`
                  : "Exam Result & Marks Card"}
              </Link>
              <Link
                href="/student"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <CreditCard className="h-4 w-4 text-amber-600" />
                {activeStudent
                  ? `My ID Card (${activeStudent.referenceId})`
                  : "My ID Card (Student Login)"}
              </Link>
              <Link
                href="/register"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <UserPlus className="h-4 w-4 text-amber-600" />
                Student Profile Form
              </Link>
              <Link
                href="/login"
                prefetch={true}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                Faculty &amp; Staff Portal
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
