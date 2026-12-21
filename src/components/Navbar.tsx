"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  CreditCard,
  FolderOpen,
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

const DESKTOP_LINKS = [
  { href: "/", label: "Home", prefetch: true },
  { href: "/about", label: "About", prefetch: true, matchAlso: ["/principal"] },
  { href: "/admissions", label: "Admissions", prefetch: true, matchAlso: ["/register"] },
  { href: "/student", label: "Student Corner", prefetch: true, matchAlso: ["/results"] },
  { href: "/#notices", label: "Notices", prefetch: false },
  { href: "/hall-of-fame", label: "Hall of Fame", prefetch: true },
  { href: "/record-office", label: "Record Office", prefetch: true },
];

const MOBILE_GROUPS = [
  {
    heading: "School",
    items: [
      { href: "/", label: "Home", icon: Home, prefetch: true },
      { href: "/about", label: "About School", icon: Building2, prefetch: true },
      { href: "/principal", label: "Principal's Desk", icon: UserCheck, prefetch: true },
      { href: "/#notices", label: "Notices", icon: Bell, prefetch: false },
      { href: "/hall-of-fame", label: "Hall of Fame", icon: Trophy, prefetch: true },
    ],
  },
  {
    heading: "Students & Admissions",
    items: [
      { href: "/student", label: "Student Corner", icon: CreditCard, prefetch: true },
      { href: "/admissions", label: "Admissions", icon: GraduationCap, prefetch: true },
      { href: "/register", label: "Student Registration", icon: UserPlus, prefetch: true },
    ],
  },
  {
    heading: "Office",
    items: [
      { href: "/record-office", label: "Record Office", icon: FolderOpen, prefetch: true },
    ],
  },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activeStudent, setActiveStudent] = useState<ActiveStudentBadge | null>(
    null
  );
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let mounted = true;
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

      if (!savedToken && !hasStudent) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cachedFetchJson<any>("/api/students/me", {
        ttlMs: 15_000,
        headers: savedToken
          ? { "x-emphss-student-token": savedToken }
          : undefined,
      })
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

  const isActive = (href: string, matchAlso?: string[]) => {
    if (pathname === href) return true;
    if (matchAlso && matchAlso.includes(pathname)) return true;
    return false;
  };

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

  const isPortalActive =
    pathname === "/login" ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/admin");

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <header
        ref={headerRef}
        className="no-print sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-15 sm:px-6">
          {/* Brand Identity */}
          <Link
            href="/"
            className="group flex min-w-0 shrink-0 items-center gap-2.5"
          >
            <div className="relative h-8.5 w-8.5 shrink-0 overflow-hidden rounded-full sm:h-9.5 sm:w-9.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="font-heading block text-[15px] font-extrabold tracking-tight whitespace-nowrap text-[#0F2942] sm:text-base">
                EMPHSS Bawli
              </span>
              <p className="text-[10.5px] font-medium whitespace-nowrap text-slate-500 sm:text-[11px]">
                Nursery – Class 12th
              </p>
            </div>
          </Link>

          {/* Clean, Airy Desktop Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            {DESKTOP_LINKS.map((item) => {
              const active = isActive(item.href, item.matchAlso);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.prefetch}
                  className={`relative rounded-lg px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors xl:px-3 ${
                    active
                      ? "bg-[#0F2942]/[0.06] font-bold text-[#0F2942]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#0F2942]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-2.5 bottom-0 left-2.5 h-[2px] rounded-full bg-amber-500" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster (Desktop) */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {activeStudent && <NotificationBellButton variant="light" />}
            <Link
              href="/login"
              prefetch={false}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[13px] font-bold whitespace-nowrap transition-all active:scale-[0.98] ${
                isPortalActive
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "bg-[#0F2942] text-white shadow-xs hover:bg-[#163B5E]"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>Faculty Portal</span>
            </Link>
          </div>

          {/* Mobile & Tablet Controls */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {activeStudent && <NotificationBellButton variant="light" />}

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              aria-expanded={open}
              className={`flex h-9.5 items-center justify-center gap-1.5 rounded-xl border transition-colors active:scale-95 ${
                open
                  ? "w-9.5 border-[#0F2942] bg-[#0F2942] text-white"
                  : activeStudent?.photoData
                  ? "border-slate-200 bg-slate-50 pr-2.5 pl-1 text-[#0F2942] hover:bg-slate-100"
                  : "w-9.5 border-slate-200 bg-white text-[#0F2942] hover:bg-slate-50"
              }`}
            >
              {open ? (
                <X className="h-4.5 w-4.5" />
              ) : activeStudent?.photoData ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeStudent.photoData}
                    alt={activeStudent.studentName}
                    className="h-7 w-7 rounded-lg border border-amber-400/70 object-cover"
                  />
                  <Menu className="h-4 w-4 text-[#0F2942]" />
                </>
              ) : (
                <Menu className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
        </div>

        {/* Compact, Clean Mobile Drawer with Topic Icons */}
        {open && (
          <div className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-slate-100 bg-white px-3.5 py-2.5 shadow-xl lg:hidden">
            <div className="space-y-2.5">
              {MOBILE_GROUPS.map((group) => (
                <div key={group.heading}>
                  <p className="px-2.5 pb-0.5 text-[9.5px] font-extrabold tracking-widest text-slate-400 uppercase">
                    {group.heading}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={item.prefetch}
                          onClick={() => setOpen(false)}
                          className={`flex min-h-9 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13.5px] transition-colors active:scale-[0.99] ${
                            active
                              ? "bg-[#0F2942]/[0.07] font-bold text-[#0F2942]"
                              : "font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0F2942]"
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              active
                                ? "bg-[#0F2942] text-amber-300"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2 border-t border-slate-100 pt-2.5">
                <Link
                  href="/login"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-[13px] font-bold text-white shadow-xs transition-colors hover:bg-[#163B5E] active:scale-[0.99]"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>Faculty &amp; Staff Portal</span>
                </Link>

                {activeStudent && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#0F2942]">
                        {activeStudent.studentName}
                      </p>
                      <p className="text-[10.5px] font-medium text-slate-500">
                        Signed in • {activeStudent.referenceId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleStudentSignOutFromNavbar}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-95"
                    >
                      <LogOut className="h-3.5 w-3.5 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
