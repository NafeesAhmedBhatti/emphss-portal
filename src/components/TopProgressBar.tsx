"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setLoading(false));
    return () => cancelAnimationFrame(id);
  }, [pathname, searchParams]);

  // Safety auto-clear so the top progress bar never remains stuck
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 3500);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("tel:") ||
        href.startsWith("mailto:") ||
        href.startsWith("javascript:") ||
        anchor.hasAttribute("download") ||
        anchor.target === "_blank"
      ) {
        return;
      }
      try {
        const dest = new URL(href, window.location.origin);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname.startsWith("/api/")) return;
        const currentSearch = window.location.search || "";
        if (dest.pathname === pathname && dest.search === currentSearch) {
          return;
        }
        setLoading(true);
      } catch {
        // Ignore malformed URLs
      }
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [pathname]);

  if (!loading) return null;

  return (
    <div className="pointer-events-none fixed top-0 right-0 left-0 z-[60] h-[3px] overflow-hidden bg-[#0F2942]/15">
      <div className="h-full w-2/3 animate-[pulse_0.7s_ease-in-out_infinite] rounded-r-full bg-gradient-to-r from-[#0F2942] via-amber-500 to-amber-400 shadow-xs" />
    </div>
  );
}
