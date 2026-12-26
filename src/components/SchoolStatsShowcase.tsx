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
    const duration = 2200; // Smooth, unhurried 2.2s count so parents clearly notice the live animation

    timeoutId = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / duration);
        // Smooth ease-out quartic curve: steady rise, gentle landing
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
      label: "Students Enrolled",
      sublabel: "Nursery to Class 12th",
      icon: Users,
    },
    {
      id: "routes",
      target: 9,
      suffix: "+",
      label: "Transport Routes",
      sublabel: "Safe School Vans",
      icon: Bus,
    },
    {
      id: "faculty",
      target: 25,
      suffix: "+",
      label: "Dedicated Faculty",
      sublabel: "Qualified Teachers",
      icon: GraduationCap,
    },
    {
      id: "legacy",
      target: yearsCount,
      suffix: "+",
      label: "Years of Excellence",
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
      aria-label="EMPHSS Bawli School Highlights"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      <div className="relative overflow-hidden rounded-[26px] border border-[#1B4268]/60 bg-gradient-to-br from-[#08192B] via-[#0F2942] to-[#15385A] p-3.5 shadow-[0_14px_34px_-16px_rgba(15,41,66,0.55)] sm:p-5">
        {/* Subtle Royal Gold Hairline & Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/90 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-1/4 h-44 w-72 rounded-full bg-amber-400/10 blur-3xl"
        />

        <div className="relative grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          {stats.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="group relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.06] p-3.5 backdrop-blur-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300/45 hover:bg-white/[0.1] sm:p-4.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/15 text-amber-300 shadow-2xs sm:h-10 sm:w-10">
                    <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </span>
                  <span className="font-heading text-2xl leading-none font-extrabold tracking-tight text-amber-300 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)] sm:text-3xl">
                    <AnimatedCount
                      target={item.target}
                      suffix={item.suffix}
                      active={visible}
                      delayMs={idx * 120}
                    />
                  </span>
                </div>

                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <p className="font-heading text-[13px] leading-snug font-extrabold text-white sm:text-sm">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-tight font-medium text-slate-300/90 sm:text-xs">
                    {item.sublabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
