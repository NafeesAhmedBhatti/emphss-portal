"use client";

import Link from "@/components/IntentLink";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  CreditCard,
  FolderOpen,
  GraduationCap,
  Home,
  LogOut,
  MapPin,
  Menu,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  clearDeviceStudent,
  resolveStudentToken,
  saveDeviceStudent,
  savedStudentToken,
} from "@/lib/student-device";
import { cachedFetchJson } from "@/lib/client-fetch";
import { NotificationBellButton } from "@/components/NotificationCenter";

interface ActiveStudentBadge {
  referenceId: string;
  studentName: string;
  photoData: string | null;
}

const DESKTOP_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About", matchAlso: ["/principal"] },
  { href: "/school-life", label: "School Life" },
  { href: "/student", label: "Student Corner", matchAlso: ["/results"] },
  { href: "/#notices", label: "Notices" },
  { href: "/hall-of-fame", label: "Hall of Fame" },
  { href: "/record-office", label: "Record Office" },
];

const MOBILE_GROUPS = [
  {
    heading: "School",
    items: [
      { href: "/", label: "Home", icon: Home },
      { href: "/about", label: "About School", icon: Building2 },
      { href: "/principal", label: "Principal's Desk", icon: UserCheck },
      { href: "/#notices", label: "Notices", icon: Bell },
      { href: "/hall-of-fame", label: "Hall of Fame", icon: Trophy },
    ],
  },
  {
    heading: "Students & Admissions",
    items: [
      { href: "/student", label: "Student Corner", icon: CreditCard },
      { href: "/admissions", label: "Admissions", icon: GraduationCap },
      { href: "/register", label: "Student Registration", icon: UserPlus },
    ],
  },
  {
    heading: "Office & Contact",
    items: [
      { href: "/record-office", label: "Record Office", icon: FolderOpen },
      { href: "/contact", label: "Contact & Location", icon: MapPin },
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
      // Immediately reflect switched sibling profile from localStorage for instant 0ms UI feedback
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
          } else if (!window.localStorage.getItem("emphss_student_token")) {
            setActiveStudent(null);
          }
        } catch {
          // Ignore parse errors
        }
      }

      void (async () => {
        const savedToken = await resolveStudentToken();
        // A persistent cookie may exist even when the browser has cleared local storage.
        if (!savedToken && location.pathname !== "/" && location.pathname !== "/student") return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = await cachedFetchJson<any>("/api/students/me", {
          ttlMs: 0,
          force: true,
          headers: savedToken
            ? { "x-emphss-student-token": savedToken }
            : undefined,
        }).catch(() => null);
        if (!mounted || !data) return;
        if (savedToken !== savedStudentToken()) return;
        if (data.student) {
          saveDeviceStudent(data.student, data.studentToken);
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
      })();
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
    const response = await fetch("/api/students/lookup", {
      method: "DELETE",
      credentials: "include",
    }).catch(() => null);
    if (!response?.ok) { window.alert("Could not sign out. Please reconnect and retry."); return; }
    clearDeviceStudent();
    setActiveStudent(null);
    setOpen(false);
  }

  const isAdmissionsActive =
    pathname === "/admissions" || pathname === "/register";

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
        className="no-print sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white md:bg-white/95 md:backdrop-blur-xs"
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
                src="/emphss-crest-192-v3.png"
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

          {/* Clean, Minimal Editorial Desktop Navigation (Zero Boxes, Zero Orange Line) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 lg:flex xl:gap-2"
          >
            {DESKTOP_LINKS.map((item) => {
              const active = isActive(item.href, item.matchAlso);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2.5 py-1.5 text-[13.5px] whitespace-nowrap transition-colors duration-200 xl:px-3 ${
                    active
                      ? "font-extrabold text-[#0F2942]"
                      : "font-medium text-slate-500 hover:text-[#0F2942]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster (Desktop — Student Avatar + Bell + Admissions CTA) */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {activeStudent && <NotificationBellButton variant="light" />}
            {activeStudent && (
              <Link
                href="/student"
                title={`${activeStudent.studentName} (${activeStudent.referenceId}) — Open My Student ID`}
                aria-label={`Open Student ID for ${activeStudent.studentName}`}
                className={`group inline-flex h-9.5 items-center gap-2 rounded-xl border pr-3 pl-1 transition-all active:scale-[0.98] ${
                  pathname === "/student"
                    ? "border-amber-400 bg-amber-50/80 text-[#0F2942] shadow-2xs"
                    : "border-slate-200 bg-slate-50/90 text-[#0F2942] hover:border-amber-400/80 hover:bg-amber-50/40"
                }`}
              >
                <span className="relative flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-lg border border-amber-400/80 bg-[#0F2942] text-amber-300">
                  <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[7px]">
                    {activeStudent.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeStudent.photoData}
                        alt={activeStudent.studentName}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-[10px] font-extrabold">
                        {activeStudent.studentName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </span>
                <span className="max-w-[84px] truncate text-xs font-extrabold text-[#0F2942]">
                  {activeStudent.studentName.split(" ")[0]}
                </span>
              </Link>
            )}
            <Link
              href="/admissions"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-extrabold whitespace-nowrap transition-all active:scale-[0.98] ${
                isAdmissionsActive
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "bg-[#0F2942] text-amber-300 shadow-xs hover:bg-[#163B5E]"
              }`}
            >
              <GraduationCap className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Admissions</span>
            </Link>
          </div>

          {/* Mobile & Tablet Controls (Photo taps directly to Student ID; Burger opens Menu) */}
          <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
            {activeStudent && <NotificationBellButton variant="light" />}

            {activeStudent && (
              <Link
                href="/student"
                onClick={() => setOpen(false)}
                title={`${activeStudent.studentName} (${activeStudent.referenceId}) — Open My Student ID`}
                aria-label={`Open Student ID for ${activeStudent.studentName}`}
                className={`relative flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                  pathname === "/student"
                    ? "border-amber-400 bg-amber-50 shadow-2xs"
                    : "border-amber-400/80 bg-[#0F2942] text-amber-300"
                }`}
              >
                <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[10px]">
                  {activeStudent.photoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeStudent.photoData}
                      alt={activeStudent.studentName}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <span className="text-[11px] font-extrabold">
                      {activeStudent.studentName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              aria-expanded={open}
              className={`flex h-9.5 w-9.5 items-center justify-center rounded-xl border transition-colors active:scale-95 ${
                open
                  ? "border-[#0F2942] bg-[#0F2942] text-white"
                  : "border-slate-200 bg-white text-[#0F2942] hover:bg-slate-50"
              }`}
            >
              {open ? (
                <X className="h-4.5 w-4.5" />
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
                  href="/admissions"
                  onClick={() => setOpen(false)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-[13px] font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] active:scale-[0.99]"
                >
                  <GraduationCap className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>Admissions &amp; Enquiry</span>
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
