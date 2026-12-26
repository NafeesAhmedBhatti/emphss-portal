"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Bus, GraduationCap, Users } from "lucide-react";

interface StatCardSpec {
  id: string;
  target: number;
  suffix: string;
  label: string;
  sublabel: string;
  icon: typeof Users;
}

function getYearsOfExcellence(): number {
  const currentYear = new Date().getFullYear();
  return Math.max(23, currentYear - 2003);
}

function AnimatedCount({
  target,
  suffix,
  active,
  delayMs = 0,
}: {
  target: number;
  suffix: string;
  active: boolean;
  delayMs?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(target);
      return;
    }

    let raf = 0;
    let timeoutId = 0;
    const duration = 2200; // Smooth 2.2s count so parents clearly notice the live numbers

    timeoutId = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        setDisplay(Math.max(1, Math.round(eased * target)));
        if (t < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          setDisplay(target);
        }
      };
      raf = requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(raf);
    };
  }, [active, target, delayMs]);

  return (
    <span className="tabular-nums">
      {active ? display : target}
      {suffix}
    </span>
  );
}

export function SchoolStatsShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  const yearsCount = getYearsOfExcellence();

  const stats: StatCardSpec[] = [
    {
      id: "students",
      target: 700,
      suffix: "+",
      label: "Students",
      sublabel: "Nursery – 12th",
      icon: Users,
    },
    {
      id: "routes",
      target: 9,
      suffix: "+",
      label: "Van Routes",
      sublabel: "Safe Transport",
      icon: Bus,
    },
    {
      id: "faculty",
      target: 25,
      suffix: "+",
      label: "Faculty",
      sublabel: "Qualified Staff",
      icon: GraduationCap,
    },
    {
      id: "legacy",
      target: yearsCount,
      suffix: "+",
      label: "Years Legacy",
      sublabel: "Est. 2003 • JKBOSE",
      icon: Award,
    },
  ];

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="EMPHSS Bawli School Highlights"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      {/* 4 Sleek Floating Royal Navy & Gold Cards Directly on Clean Canvas (Compact Height, Zero Heavy Outer Box) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        {stats.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-2xl border border-[#1B4268]/50 bg-gradient-to-br from-[#0A1E33] via-[#0F2942] to-[#15395B] px-3.5 py-3 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300/60 hover:shadow-md sm:px-4 sm:py-3.5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-amber-400/90 via-amber-300/70 to-transparent"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/15 text-amber-300 sm:h-9 sm:w-9">
                  <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <span className="font-heading text-xl leading-none font-extrabold tracking-tight text-amber-300 sm:text-2xl">
                  <AnimatedCount
                    target={item.target}
                    suffix={item.suffix}
                    active={visible}
                    delayMs={idx * 120}
                  />
                </span>
              </div>

              <div className="mt-2">
                <p className="font-heading truncate text-[12.5px] leading-tight font-extrabold text-white sm:text-[13.5px]">
                  {item.label}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] leading-tight font-medium text-slate-300 sm:text-[11.5px]">
                  {item.sublabel}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
