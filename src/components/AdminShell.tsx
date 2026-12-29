"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/IntentLink";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Edit3,
  FileCheck2,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { DeveloperProfileContent } from "@/components/DeveloperProfileContent";
import { NotificationBellButton } from "@/components/NotificationCenter";
import { AdminStudent360Drawer } from "@/components/AdminStudent360Drawer";
import { ActiveClassesProvider } from "@/components/ActiveClassesContext";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", shortLabel: "Students", icon: Users },
  { href: "/admin/strength", label: "Student Strength", shortLabel: "Strength", icon: BarChart3 },
  { href: "/admin/settings?tab=corrections", label: "Corrections", shortLabel: "Fixes", icon: Edit3 },
  { href: "/admin/admissions", label: "Admissions", shortLabel: "Admit", icon: UserPlus },
  { href: "/admin/certificates", label: "Certificates", shortLabel: "Certs", icon: FileCheck2 },
  { href: "/admin/teachers", label: "Teachers", shortLabel: "Teachers", icon: UserCheck },
  { href: "/admin/leaves", label: "Teacher Leaves", shortLabel: "Leaves", icon: CalendarCheck2 },
  { href: "/admin/award-rolls", label: "Award Rolls", shortLabel: "Results", icon: ClipboardList },
  { href: "/admin/homework", label: "Homework", shortLabel: "Homework", icon: BookOpen },
  { href: "/admin/awards", label: "Discipline & Awards", shortLabel: "Awards", icon: Trophy },
  { href: "/admin/promotion", label: "Class Promotion", shortLabel: "Promote", icon: TrendingUp },
  { href: "/admin/finance", label: "Fees & Budget", shortLabel: "Fees", icon: Wallet },
  { href: "/admin/salary", label: "School Payroll", shortLabel: "Payroll", icon: Banknote },
  { href: "/admin/settings?tab=notices", label: "Notices & Alerts", shortLabel: "Notices", icon: Bell },
  { href: "/admin/settings?tab=controls", label: "Portal Controls", shortLabel: "Controls", icon: SlidersHorizontal },
  { href: "/admin/calendar", label: "Academic Calendar", shortLabel: "Calendar", icon: CalendarDays },
  { href: "/admin/attendance", label: "Attendance", shortLabel: "Attend", icon: CalendarCheck2 },
  { href: "/admin/timetable", label:"Smart Timetable", shortLabel:"Timetable", icon:CalendarDays },
  { href: "/admin/operations?tab=health", label: "School Health", shortLabel: "Health", icon: Activity },
  { href: "/admin/operations?tab=activity", label: "Staff Activity", shortLabel: "Activity", icon: History },
];

const NAV_GROUPS = [
  {
    title: "Command Center",
    items: [
      NAV_ITEMS[0],
      NAV_ITEMS[1],
      NAV_ITEMS[2],
      NAV_ITEMS[3],
      NAV_ITEMS[4],
      NAV_ITEMS[5],
    ],
  },
  {
    title: "Faculty & Academics",
    items: [
      NAV_ITEMS[6],
      NAV_ITEMS[7],
      NAV_ITEMS[17],
      NAV_ITEMS[8],
      NAV_ITEMS[16],
      NAV_ITEMS[18],
      NAV_ITEMS[9],
      NAV_ITEMS[10],
      NAV_ITEMS[11],
    ],
  },
  {
    title: "Finance & Controls",
    items: [
      NAV_ITEMS[12],
      NAV_ITEMS[13],
      NAV_ITEMS[14],
      NAV_ITEMS[15],
      NAV_ITEMS[19],
      NAV_ITEMS[20],
    ],
  },
];

// Bottom bar: the 4 most-used pages + a "More" button that opens the full menu
const MOBILE_BOTTOM_TABS = [
  NAV_ITEMS[0], // Overview
  NAV_ITEMS[1], // Students
  NAV_ITEMS[12], // Fees & Budget
  NAV_ITEMS[15], // Portal Controls
];

export function AdminShell({
  children,
  currentSession,
  activeClasses = [],
}: {
  children: React.ReactNode;
  currentSession?: string;
  activeClasses?: string[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentTabParam = searchParams.get("tab") || "";
  const fullCurrentKey = currentTabParam ? `${pathname}?tab=${currentTabParam}` : pathname;

  function isNavActive(href: string): boolean {
    if (showDeveloperProfile) return false;
    if (pendingHref) return pendingHref === href;
    if (href.includes("?tab=")) {
      const [base, q] = href.split("?tab=");
      if (pathname !== base) return false;
      if (q === "notices" && (currentTabParam === "notices" || currentTabParam === "alerts")) {
        return true;
      }
      if (q === "controls" && !currentTabParam) {
        return true;
      }
      if (q === "health" && base === "/admin/operations" && !currentTabParam) {
        return true;
      }
      return currentTabParam === q;
    }
    return pathname === href;
  }
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showDeveloperProfile, setShowDeveloperProfile] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [hoverIndicator, setHoverIndicator] = useState<{
    top: number;
    height: number;
    visible: boolean;
  }>({ top: 0, height: 38, visible: false });
  const sidebarNavRef = useRef<HTMLElement | null>(null);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdLoading, setCmdLoading] = useState(false);
  const [cmdResults, setCmdResults] = useState<{
    students: {
      id: string;
      referenceId: string;
      studentName: string;
      fatherName: string;
      currentClass: string;
      rollNumber: number;
      status: string;
    }[];
    teachers: {
      id: string;
      teacherCode: string;
      fullName: string;
      roleSummary: string;
      formTeacherClass: string | null;
    }[];
  }>({ students: [], teachers: [] });
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!cmdOpen) return;
    const q = cmdQuery.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/quick-search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active) {
          setCmdResults({
            students: Array.isArray(data.students) ? data.students : [],
            teachers: Array.isArray(data.teachers) ? data.teachers : [],
          });
        }
      } catch {
        // ignore transient search errors
      } finally {
        if (active) setCmdLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [cmdOpen, cmdQuery]);

  // Clear pending navigation highlight as soon as the new route or tab renders
  const [previousKey, setPreviousKey] = useState(fullCurrentKey);
  if (previousKey !== fullCurrentKey) {
    setPreviousKey(fullCurrentKey);
    setPendingHref(null);
  }

  // Automatically close mobile burger menu when tapping anywhere outside the header
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleOutsideTap(e: MouseEvent | TouchEvent) {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("[data-more-toggle='true']")) return;
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideTap);
    document.addEventListener("touchstart", handleOutsideTap);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideTap);
      document.removeEventListener("touchstart", handleOutsideTap);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login?tab=admin");
  }

  return (
    <ActiveClassesProvider activeClasses={activeClasses}>
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Outside-tap overlay to close mobile menu when tapping anywhere below */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/20 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Top Admin Header */}
      <header
        ref={headerRef}
        className="no-print sticky top-0 z-40 border-b border-slate-200 bg-[#0F2942] text-white shadow-sm"
      >
        <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-192-v3.png"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="font-heading text-sm font-bold tracking-tight sm:text-base">
                EMPHSS Admin
              </span>
              {currentSession && (
                <p className="text-[11px] text-amber-300">
                  Session {currentSession}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Quick Search"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:px-3"
            >
              <Search className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 md:inline">
                Ctrl+K
              </kbd>
            </button>
            <NotificationBellButton variant="dark" />
            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 sm:inline-flex"
            >
              Public Site
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 md:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
            <button
              type="button"
              aria-label="Toggle Admin Menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="rounded-lg border border-white/20 bg-white/10 p-1.5 text-white md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Clean Grouped Drawer Menu */}
        {mobileMenuOpen && (
          <div className="max-h-[calc(100dvh-62px)] overflow-y-auto border-t border-white/10 bg-[#0B2034] px-4 pt-3 pb-24 shadow-xl md:hidden">
            <div className="space-y-3">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  <p className="px-3 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">
                    {group.title}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => {
                          if (fullCurrentKey !== item.href) setPendingHref(item.href);
                          setShowDeveloperProfile(false);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                          active
                            ? "bg-amber-500 text-[#0F2942]"
                            : "text-slate-200 hover:bg-white/10"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              ))}
              <div className="space-y-2 border-t border-white/15 pt-3">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-white/10 px-3.5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-white/15"
                >
                  <ArrowUpRight className="h-4 w-4 text-amber-300" />
                  <span>Open Public Site</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-400/25"
                >
                  <LogOut className="h-3.5 w-3.5 text-amber-300" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Global Ctrl+K Command Palette (Students, Teachers & Quick Admin Pages) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs sm:pt-20"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => {
                  setCmdQuery(e.target.value);
                  setCmdResults({ students: [], teachers: [] });
                  setCmdLoading(e.target.value.trim().length >= 2);
                }}
                placeholder="Search student name, ID, class, or teacher..."
                className="w-full text-sm font-semibold text-[#0F2942] outline-none placeholder:text-slate-400"
              />
              {cmdLoading && (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0F2942]" />
              )}
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-200"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {cmdQuery.trim().length < 2 ? (
                <div className="space-y-1 p-1">
                  <p className="px-2 py-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                    Quick Jump
                  </p>
                  {NAV_ITEMS.slice(0, 6).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => {
                          setCmdOpen(false);
                          router.push(item.href);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#0F2942] hover:bg-slate-100"
                      >
                        <Icon className="h-3.5 w-3.5 text-amber-600" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : cmdResults.students.length === 0 &&
                cmdResults.teachers.length === 0 &&
                !cmdLoading ? (
                <p className="p-4 text-center text-xs font-semibold text-slate-500">
                  No matching student or teacher found for &ldquo;{cmdQuery}&rdquo;.
                </p>
              ) : (
                <div className="space-y-2 p-1">
                  {cmdResults.teachers.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                        Teachers &amp; Staff
                      </p>
                      {cmdResults.teachers.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setCmdOpen(false);
                            setCmdQuery("");
                            setCmdLoading(false);
                            router.push(`/teacher/dashboard?teacherId=${t.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100"
                        >
                          <div>
                            <p className="font-extrabold text-[#0F2942]">
                              {t.fullName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {t.teacherCode} • {t.roleSummary || "Faculty"}
                            </p>
                          </div>
                          <span className="text-[10.5px] font-bold text-amber-700">
                            Open Portal →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {cmdResults.students.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                        Students
                      </p>
                      {cmdResults.students.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setCmdOpen(false);
                            setCmdQuery("");
                            setCmdLoading(false);
                            setDrawerStudentId(s.id);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100"
                        >
                          <div>
                            <p className="font-extrabold text-[#0F2942]">
                              {s.studentName}{" "}
                              <span className="font-semibold text-slate-500">
                                (S/o {s.fatherName})
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Class {s.currentClass} • Roll #{s.rollNumber} • {s.referenceId}
                            </p>
                          </div>
                          <span className="text-[10.5px] font-bold text-emerald-700">
                            Full 360° View →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <AdminStudent360Drawer
        studentId={drawerStudentId}
        onClose={() => setDrawerStudentId(null)}
        canEditPhoto
      />

      {/* Full-Width Edge-to-Edge Admin Layout (Zero-Scrollbar Full-Height Royal Sidebar + Right Content & Footer Column) */}
      <div className="flex min-h-[calc(100vh-65px)] w-full items-stretch print:block print:min-h-0">
        <div className="no-print hidden w-62 shrink-0 bg-gradient-to-b from-[#0F2942] via-[#0C2238] to-[#081726] md:block">
          <aside className="no-scrollbar sticky top-[65px] flex h-[calc(100vh-65px)] w-full flex-col justify-between overflow-x-hidden overflow-y-auto py-5 pl-3 pr-0 text-white">
          <nav
            ref={sidebarNavRef}
            onMouseLeave={() =>
              setHoverIndicator((prev) => ({ ...prev, visible: false }))
            }
            className="relative space-y-4"
          >
            {/* Reel-Style Glassy Sliding Magnetic Hover Pill */}
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(0, ${hoverIndicator.top}px, 0)`,
                height: `${hoverIndicator.height}px`,
                opacity: hoverIndicator.visible ? 1 : 0,
                transition:
                  "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms ease, opacity 180ms ease",
              }}
              className="pointer-events-none absolute left-0 right-3 top-0 z-0 rounded-xl border-l-[3px] border-amber-400 bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_18px_-6px_rgba(0,0,0,0.35)] backdrop-blur-md"
            />
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="relative z-10 space-y-1">
                <p className="mb-1.5 px-3.5 text-[10px] font-extrabold tracking-widest text-slate-400/90 uppercase">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onMouseEnter={(e) => {
                        if (active) {
                          setHoverIndicator((prev) => ({ ...prev, visible: false }));
                          return;
                        }
                        const navEl = sidebarNavRef.current;
                        if (!navEl) return;
                        const navRect = navEl.getBoundingClientRect();
                        const itemRect = e.currentTarget.getBoundingClientRect();
                        setHoverIndicator({
                          top: itemRect.top - navRect.top,
                          height: itemRect.height,
                          visible: true,
                        });
                      }}
                      onClick={() => {
                        if (fullCurrentKey !== item.href) setPendingHref(item.href);
                        setShowDeveloperProfile(false);
                        setMobileMenuOpen(false);
                      }}
                      className={`group relative flex items-center gap-3 py-2.5 pl-3.5 text-[13.5px] font-bold transition-colors duration-200 ${
                        active
                          ? "admin-nav-cutout z-20 pr-4 font-extrabold text-[#0F2942]"
                          : "mr-3 rounded-xl pr-3 text-slate-200/90 hover:text-white active:scale-[0.98]"
                      }`}
                    >
                      <Icon
                        className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${
                          active
                            ? "text-amber-600"
                            : "text-slate-400 group-hover:scale-110 group-hover:text-amber-300"
                        }`}
                      />
                      <span
                        className={`truncate transition-transform duration-200 ${
                          active ? "" : "group-hover:translate-x-0.5"
                        }`}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="mt-5 mr-3 border-t border-white/10 pt-3">
            <Link
              href="/"
              target="_blank"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-[13px] font-bold text-slate-300 transition-colors hover:bg-white/10 hover:text-amber-300"
            >
              <ArrowUpRight className="h-4 w-4 text-amber-400" />
              <span>Open Public Site</span>
            </Link>
          </div>
          </aside>
        </div>

        <div className="flex min-w-0 flex-1 flex-col print:block">
          <main className="min-w-0 px-3.5 py-5 pb-6 sm:px-6 sm:py-6 md:pb-8 print:p-0">
            {showDeveloperProfile ? (
              <DeveloperProfileContent
                portalMode="admin"
                defaultName="PRINCIPAL / ADMIN"
              />
            ) : (
              children
            )}
          </main>

          <footer className="no-print mt-2 border-t border-slate-200/80 bg-[#F8FAFC] px-4 pt-4 pb-20 text-center text-xs text-slate-500 md:mt-auto md:py-4">
            <button
              type="button"
              onClick={() => {
                setShowDeveloperProfile(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1 shadow-2xs transition-colors hover:border-[#0F2942]/30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/nafees.jpg"
                alt="Nafees Ahmed Bhatti"
                className="h-6 w-6 rounded-full border border-amber-400 object-cover object-top"
              />
              <span>
                Built by{" "}
                <strong className="text-[#0F2942]">Nafees Ahmed Bhatti</strong>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            </button>
          </footer>
        </div>
      </div>

      {/* Mobile Native-Style Bottom Navigation Bar */}
      <nav
        aria-label="Admin Mobile Navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-1.5 pt-1.5 pb-2 shadow-[0_-4px_20px_rgba(15,41,66,0.08)] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {MOBILE_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (fullCurrentKey !== item.href) setPendingHref(item.href);
                  setShowDeveloperProfile(false);
                  setMobileMenuOpen(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95 ${
                  active
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "text-slate-500 active:bg-slate-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-amber-400" : "text-slate-500"}`}
                />
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
          <button
            type="button"
            data-more-toggle="true"
            aria-label="Open full admin menu"
            onClick={() => {
              const willOpen = !mobileMenuOpen;
              setMobileMenuOpen(willOpen);
              if (willOpen) {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-all active:scale-95 ${
              mobileMenuOpen
                ? "bg-amber-500 text-[#0F2942]"
                : "text-slate-500 active:bg-slate-100"
            }`}
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
    </ActiveClassesProvider>
  );
}
