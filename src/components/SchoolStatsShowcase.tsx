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
    const duration = 2200;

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
      <span className="text-amber-500">{suffix}</span>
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
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="EMPHSS School Highlights"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      {/* Clean Pure-White Editorial Stat Cards with Royal Navy & Gold Accents (Balanced on Mobile & Laptop) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        {stats.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white px-3.5 py-3 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F2942]/30 hover:shadow-md sm:px-4.5 sm:py-4"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-[#0F2942] via-amber-400 to-[#0F2942]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 shadow-2xs sm:h-10 sm:w-10">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="font-heading text-2xl leading-none font-extrabold tracking-tight text-[#0F2942] sm:text-3xl">
                  <AnimatedCount
                    target={item.target}
                    suffix={item.suffix}
                    active={visible}
                    delayMs={idx * 130}
                  />
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-1 border-t border-slate-100 pt-2 sm:block sm:border-t-0 sm:pt-0">
                <p className="font-heading truncate text-[12.5px] leading-tight font-extrabold text-[#0F2942] sm:text-sm">
                  {item.label}
                </p>
                <p className="truncate text-[10px] leading-tight font-semibold text-slate-500 sm:mt-0.5 sm:text-xs">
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
