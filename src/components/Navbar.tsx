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
  LogOut,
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
      const hasStudent =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_has_student")
          : null;

      // Skip unnecessary server query if visitor has never logged in as a student
      if (!savedToken && !hasStudent) return;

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

  async function handleStudentSignOutFromNavbar() {
    try {
      await fetch("/api/students/lookup", { method: "DELETE" });
    } catch {
      // ignore
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("emphss_has_student");
      window.localStorage.removeItem("emphss_student_profile");
      window.localStorage.removeItem("emphss_student_token");
      window.dispatchEvent(new Event("emphss-student-auth"));
    }
    setActiveStudent(null);
    setOpen(false);
  }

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
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3.5 py-2.5 sm:px-6 sm:py-3">
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2.5"
          >
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="font-heading block text-base font-extrabold tracking-tight whitespace-nowrap text-[#0F2942] sm:text-lg">
                EMPHSS
              </span>
              <p className="text-[11px] font-medium whitespace-nowrap text-slate-500 sm:text-xs">
                <span className="xl:hidden">Bawli • Nursery – 12th</span>
                <span className="hidden xl:inline">
                  English Medium Public H.S. School, Bawli
                </span>
              </p>
            </div>
          </Link>

          {/* Desktop Nav — Strictly Single-Line (`whitespace-nowrap`) across 90%, 100%, 110% zoom & all laptop screens */}
          <nav className="hidden shrink-0 items-center gap-1 lg:flex xl:gap-1.5">
            <Link
              href="/"
              prefetch={true}
              className={`shrink-0 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
                isActive("/")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Home
            </Link>
            <Link
              href="/#notices"
              className="shrink-0 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F2942] xl:px-3.5 xl:text-sm"
            >
              Notice Board
            </Link>
            <Link
              href="/principal"
              prefetch={true}
              className={`shrink-0 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
                isActive("/hall-of-fame")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-600 xl:h-4 xl:w-4" />
              <span>Hall of Fame</span>
            </Link>
            <Link
              href="/results"
              prefetch={true}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
                isActive("/results")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <Award className="h-3.5 w-3.5 shrink-0 text-amber-600 xl:h-4 xl:w-4" />
              <span>Exam Results</span>
            </Link>

            {activeStudent ? (
              <Link
                href="/student"
                prefetch={true}
                className="ml-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 text-xs font-bold whitespace-nowrap text-[#0F2942] shadow-2xs transition-all hover:border-[#0F2942]/30 hover:bg-white"
                title="Open My Student ID Card"
              >
                {activeStudent.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-6 w-6 shrink-0 rounded-full object-cover xl:h-7 xl:w-7"
                  />
                ) : (
                  <CreditCard className="ml-1.5 h-3.5 w-3.5 shrink-0 text-amber-600 xl:h-4 xl:w-4" />
                )}
                <span>{activeStudent.referenceId}</span>
              </Link>
            ) : (
              <Link
                href="/student"
                prefetch={true}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
                  isActive("/student")
                    ? "bg-slate-100 text-[#0F2942]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 shrink-0 text-amber-600 xl:h-4 xl:w-4" />
                <span>My ID Card</span>
              </Link>
            )}

            <Link
              href="/login"
              prefetch={true}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3.5 xl:text-sm ${
                isActive("/login") || pathname.startsWith("/teacher")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-600 xl:h-4 xl:w-4" />
              <span>Faculty Portal</span>
            </Link>

            <div className="ml-1 shrink-0">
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

              {activeStudent && (
                <button
                  type="button"
                  onClick={handleStudentSignOutFromNavbar}
                  className="mt-1 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-left text-sm font-bold text-rose-700 hover:bg-rose-100"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>
                    Sign Out Student ({activeStudent.referenceId})
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
