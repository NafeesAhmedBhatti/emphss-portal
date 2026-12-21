"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  CreditCard,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cachedFetchJson } from "@/lib/client-fetch";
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
    // Hydrate cached student badge on client mount without synchronous effect setState
    if (typeof window !== "undefined") {
      queueMicrotask(() => {
        if (!mounted) return;
        try {
          const cachedRaw = window.localStorage.getItem(
            "emphss_student_profile"
          );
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
      });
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

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cachedFetchJson<any>(
        "/api/students/me",
        {
          ttlMs: 15_000,
          headers: savedToken ? { "x-emphss-student-token": savedToken } : undefined,
        }
      )
        .then((data) => {
          if (!mounted || !data) return;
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
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/15 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <header
        ref={headerRef}
        className="no-print relative z-40 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          <Link
            href="/"
            className="group flex min-w-0 shrink-0 items-center gap-2.5"
          >
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="font-heading block text-base font-extrabold tracking-tight whitespace-nowrap text-[#0F2942] sm:text-lg">
                EMPHSS Bawli
              </span>
              <p className="text-[11px] font-medium whitespace-nowrap text-slate-500 sm:text-xs">
                <span className="xl:hidden">Nursery – Class 12th</span>
                <span className="hidden xl:inline">
                  English Medium Public H.S. School
                </span>
              </p>
            </div>
          </Link>

          {/* Clean Serial-Wise Single-Row Desktop Navigation */}
          <nav className="hidden shrink-0 items-center gap-0.5 lg:flex xl:gap-1">
            <Link
              href="/"
              prefetch={true}
              className={`rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                pathname === "/"
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Home
            </Link>

            <Link
              href="/about"
              prefetch={true}
              className={`rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                pathname === "/about" || pathname === "/principal"
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              About School
            </Link>

            <Link
              href="/admissions"
              prefetch={false}
              className={`shrink-0 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                isActive("/admissions") || isActive("/register")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Admissions
            </Link>

            {activeStudent ? (
              <Link
                href="/student"
                prefetch={false}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-2.5 pl-1 text-xs font-bold whitespace-nowrap text-[#0F2942] transition-colors hover:border-[#0F2942]/30 hover:bg-white"
                title="Open Student Corner (ID Card, Homework, Results, Fees & Certificates)"
              >
                {activeStudent.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-6 w-6 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <CreditCard className="ml-1.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                )}
                <span>{activeStudent.referenceId}</span>
              </Link>
            ) : (
              <Link
                href="/student"
                prefetch={false}
                className={`shrink-0 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                  isActive("/student") || isActive("/results")
                    ? "bg-slate-100 text-[#0F2942]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
                }`}
              >
                Student Corner
              </Link>
            )}

            <Link
              href="/#notices"
              className="shrink-0 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#0F2942] xl:px-2.5 xl:text-[13px]"
            >
              Notices
            </Link>

            <Link
              href="/hall-of-fame"
              prefetch={true}
              className={`shrink-0 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                isActive("/hall-of-fame")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Hall of Fame
            </Link>

            <Link
              href="/record-office"
              prefetch={false}
              className={`shrink-0 rounded-xl px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:px-2.5 xl:text-[13px] ${
                isActive("/record-office")
                  ? "bg-slate-100 text-[#0F2942]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
              }`}
            >
              Record Office
            </Link>

            <Link
              href="/login"
              prefetch={false}
              className={`ml-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors xl:text-[13px] ${
                isActive("/login") || pathname.startsWith("/teacher") || pathname.startsWith("/admin")
                  ? "border-[#0F2942] bg-[#0F2942] text-white"
                  : "border-slate-200 bg-slate-50 text-[#0F2942] hover:border-[#0F2942]/30 hover:bg-slate-100"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Faculty Portal</span>
            </Link>

            {activeStudent && (
              <div className="ml-0.5 shrink-0">
                <NotificationBellButton variant="light" />
              </div>
            )}
          </nav>

          {/* Mobile & Tablet Actions */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {activeStudent && <NotificationBellButton variant="light" />}

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              aria-expanded={open}
              className={`flex min-h-10 min-w-10 items-center justify-center gap-1.5 border border-slate-200 transition-colors hover:bg-slate-50 ${
                activeStudent
                  ? "rounded-full bg-slate-50 px-1.5 py-1 text-[#0F2942]"
                  : "rounded-xl p-2 text-[#0F2942]"
              }`}
            >
              {open ? (
                <X className="h-5 w-5" />
              ) : activeStudent?.photoData ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-7 w-7 rounded-full border border-amber-400 object-cover"
                  />
                  <Menu className="mr-0.5 h-4 w-4 text-[#0F2942]" />
                </>
              ) : activeStudent ? (
                <>
                  <CreditCard className="ml-1 h-4 w-4 text-amber-600" />
                  <Menu className="mr-0.5 h-4 w-4 text-[#0F2942]" />
                </>
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Drawer — Serial-Wise Clean Navigation */}
        {open && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 shadow-lg lg:hidden">
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                prefetch={true}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <Home className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Home</span>
              </Link>
              <Link
                href="/about"
                prefetch={true}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/about")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0 text-amber-600" />
                <span>About School &amp; Bus Routes</span>
              </Link>
              <Link
                href="/principal"
                prefetch={true}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/principal")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <UserCheck className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Principal&apos;s Desk</span>
              </Link>
              <Link
                href="/admissions"
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/admissions")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <GraduationCap className="h-4 w-4 shrink-0 text-amber-600" />
                <span>New Admissions</span>
              </Link>
              <Link
                href="/register"
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/register")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <UserPlus className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Student Registration</span>
              </Link>
              <Link
                href="/student"
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/student") || isActive("/results")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <CreditCard className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {activeStudent
                    ? `Student Corner (${activeStudent.referenceId})`
                    : "Student Corner (ID, Results, Fees & Certs)"}
                </span>
              </Link>
              <Link
                href="/#notices"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-[#0F2942] transition-colors hover:bg-slate-50"
              >
                <Bell className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Notices</span>
              </Link>
              <Link
                href="/hall-of-fame"
                prefetch={true}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/hall-of-fame")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <Trophy className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Hall of Fame</span>
              </Link>
              <Link
                href="/record-office"
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/record-office")
                    ? "bg-slate-100 font-bold text-[#0F2942]"
                    : "text-[#0F2942] hover:bg-slate-50"
                }`}
              >
                <FileText className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Record Office &amp; Forms</span>
              </Link>

              <div className="my-1 border-t border-slate-100" />

              <Link
                href="/login"
                prefetch={false}
                onClick={() => setOpen(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${
                  isActive("/login") || pathname.startsWith("/teacher") || pathname.startsWith("/admin")
                    ? "border-[#0F2942] bg-[#0F2942] text-white"
                    : "border-slate-200 bg-slate-50/80 text-[#0F2942] hover:bg-slate-100"
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Faculty &amp; Staff Portal</span>
              </Link>

              {activeStudent && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#0F2942]">
                      {activeStudent.studentName}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      Signed in • {activeStudent.referenceId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStudentSignOutFromNavbar}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-amber-300 transition-colors hover:bg-rose-600 hover:text-white active:scale-95"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
