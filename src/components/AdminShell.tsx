"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  ClipboardList,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { DeveloperProfileContent } from "@/components/DeveloperProfileContent";
import {
  isEmphssAppInstalled,
  NotificationBellButton,
} from "@/components/NotificationCenter";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/teachers", label: "Teachers", icon: UserCheck },
  { href: "/admin/award-rolls", label: "Award Rolls", icon: ClipboardList },
  { href: "/admin/settings", label: "Notices & Alerts", icon: Bell },
  { href: "/admin/promotion", label: "Class Promotion", icon: TrendingUp },
];

export function AdminShell({
  children,
  currentSession,
}: {
  children: React.ReactNode;
  currentSession?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [appInstalled, setAppInstalled] = useState(false);
  const [showDeveloperProfile, setShowDeveloperProfile] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setAppInstalled(isEmphssAppInstalled());
    function handleAppInstalledSync() {
      setAppInstalled(isEmphssAppInstalled());
    }
    window.addEventListener(
      "emphss-app-installed-change",
      handleAppInstalledSync
    );
    return () => {
      window.removeEventListener(
        "emphss-app-installed-change",
        handleAppInstalledSync
      );
    };
  }, []);

  // Automatically close mobile burger menu when tapping anywhere outside the header
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleOutsideTap(e: MouseEvent | TouchEvent) {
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
        className="sticky top-0 z-40 border-b border-slate-200 bg-[#0F2942] text-white shadow-sm"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-amber-400/80 bg-[#0A1628] shadow-xs sm:h-10 sm:w-10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-cover"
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

        {/* Desktop & Mobile Quick Sub-Navigation */}
        <div className="border-t border-white/10 bg-[#0B2034]">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-3 py-2 sm:px-6">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = !showDeveloperProfile && pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    setShowDeveloperProfile(false);
                    setMobileMenuOpen(false);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3.5 sm:py-2 sm:text-sm ${
                    active
                      ? "bg-amber-500 text-[#0F2942]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Mobile Clean Drawer Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#0B2034] px-4 py-3 shadow-xl md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = !showDeveloperProfile && pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => {
                      setShowDeveloperProfile(false);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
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
              {!appInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.dispatchEvent(new Event("emphss-trigger-app-install"));
                  }}
                  className="mt-1 flex items-center gap-2.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2.5 text-left text-sm font-bold text-amber-300"
                >
                  <Download className="h-4 w-4 text-amber-400" />
                  Install Official EMPHSS App
                </button>
              )}
              <Link
                href="/"
                target="_blank"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-xl border border-white/15 px-3.5 py-2.5 text-sm font-semibold text-slate-200"
              >
                <ArrowUpRight className="h-4 w-4 text-amber-300" />
                Open Public Site
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {showDeveloperProfile ? (
          <DeveloperProfileContent
            portalMode="admin"
            defaultName="PRINCIPAL / ADMIN"
          />
        ) : (
          children
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-500">
        <button
          type="button"
          onClick={() => {
            setShowDeveloperProfile(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 transition-colors hover:border-[#0F2942]/30"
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
  );
}
