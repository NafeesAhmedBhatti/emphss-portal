"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Bus, GraduationCap, Users } from "lucide-react";

interface StatSpec {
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
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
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
      {suffix}
    </span>
  );
}

export function SchoolStatsShowcase() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  const yearsCount = getYearsOfExcellence();

  const stats: StatSpec[] = [
    {
      id: "students",
      target: 700,
      suffix: "+",
      label: "Students",
      sublabel: "Nursery – Class 12th",
      icon: Users,
    },
    {
      id: "routes",
      target: 9,
      suffix: "+",
      label: "Van Routes",
      sublabel: "Safe School Transport",
      icon: Bus,
    },
    {
      id: "faculty",
      target: 25,
      suffix: "+",
      label: "Faculty",
      sublabel: "Qualified Educators",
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
      {/* Unified Executive Pure-White Architectural Stats Strip (Zero Top Stripe, Zero Clutter, Crisp on Mobile & Laptop) */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_10px_30px_-18px_rgba(15,41,66,0.18)]">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {stats.map((item, idx) => {
            const Icon = item.icon;
            // Subtle architectural hairline dividers (2x2 on mobile, 1x4 on desktop)
            const borderClasses = [
              idx % 2 === 1 ? "border-l border-slate-100" : "",
              idx >= 2 ? "border-t border-slate-100 lg:border-t-0" : "",
              idx > 0 ? "lg:border-l lg:border-slate-100" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <div
                key={item.id}
                className={`group flex flex-col items-center justify-center px-3 py-4 text-center transition-colors duration-300 hover:bg-slate-50/70 sm:px-5 sm:py-5 ${borderClasses}`}
              >
                <span className="font-heading text-2xl leading-none font-extrabold tracking-tight text-[#0F2942] sm:text-3xl">
                  <AnimatedCount
                    target={item.target}
                    suffix={item.suffix}
                    active={visible}
                    delayMs={idx * 140}
                  />
                </span>

                <div className="mt-1.5 inline-flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <p className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                    {item.label}
                  </p>
                </div>

                <p className="mt-0.5 text-[10.5px] font-medium text-slate-500 sm:text-xs">
                  {item.sublabel}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
