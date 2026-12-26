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
  accentBg: string;
  accentText: string;
}

function getYearsOfExcellence(): number {
  const currentYear = new Date().getFullYear();
  return Math.max(23, currentYear - 2003);
}

function AnimatedCount({
  target,
  suffix,
  active,
}: {
  target: number;
  suffix: string;
  active: boolean;
}) {
  const [display, setDisplay] = useState(target);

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
    const duration = 1150;
    const start = performance.now();
    setDisplay(0);

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Smooth ease-out cubic curve
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.max(1, Math.round(eased * target)));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target]);

  return (
    <span className="tabular-nums">
      {display}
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
      accentBg: "bg-[#0F2942]",
      accentText: "text-amber-400",
    },
    {
      id: "routes",
      target: 9,
      suffix: "+",
      label: "Transport Routes",
      sublabel: "Safe School Vans",
      icon: Bus,
      accentBg: "bg-amber-500/15",
      accentText: "text-amber-700",
    },
    {
      id: "faculty",
      target: 25,
      suffix: "+",
      label: "Dedicated Faculty",
      sublabel: "Qualified Teachers",
      icon: GraduationCap,
      accentBg: "bg-sky-500/15",
      accentText: "text-sky-700",
    },
    {
      id: "legacy",
      target: yearsCount,
      suffix: "+",
      label: "Years of Excellence",
      sublabel: "Est. 2003 • JKBOSE",
      icon: Award,
      accentBg: "bg-emerald-500/15",
      accentText: "text-emerald-700",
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
      className="mx-auto max-w-6xl px-4 pt-3 pb-4 sm:px-6"
    >
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F2942]/30 hover:shadow-md sm:p-4.5"
            >
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 left-0 h-[2.5px] bg-gradient-to-r from-[#0F2942] via-amber-400 to-transparent opacity-80"
              />
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${item.accentBg} ${item.accentText}`}
                >
                  <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <span className="font-heading text-2xl leading-none font-extrabold tracking-tight text-[#0F2942] sm:text-3xl">
                  <AnimatedCount
                    target={item.target}
                    suffix={item.suffix}
                    active={visible}
                  />
                </span>
              </div>
              <div className="mt-2.5 sm:mt-3">
                <p className="font-heading text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-tight font-medium text-slate-500 sm:text-xs">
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
