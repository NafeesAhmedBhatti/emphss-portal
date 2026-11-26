"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Bus,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Sparkles,
} from "lucide-react";

const WINGS = [
  {
    id: "pre-primary",
    tabLabel: "Pre-Primary",
    tag: "Nursery • LKG • UKG",
    title: "Pre-Primary Foundation Wing",
    desc: "Caring activity-based learning, phonics, spoken English habits, and joyful early childhood mentorship.",
    highlights: ["English", "Math", "Science", "Hindi", "Urdu"],
    accent: "from-amber-500/15 via-amber-50/60 to-white border-amber-300/80",
    badgeBg: "bg-amber-100 text-amber-900",
    iconBg: "bg-amber-500 text-[#0F2942]",
    icon: Sparkles,
  },
  {
    id: "primary-middle",
    tabLabel: "1st – 8th",
    tag: "Class 1st to 8th • Sections A & B",
    title: "Primary & Middle Academic Wing",
    desc: "Strong command over English, Mathematics, Science, SST, Computer fundamentals, Arabic, Hindi, and Urdu.",
    highlights: ["English", "Math", "Science", "Computer", "SST", "Arabic"],
    accent: "from-[#0F2942]/10 via-slate-50 to-white border-[#0F2942]/25",
    badgeBg: "bg-[#0F2942] text-amber-300",
    iconBg: "bg-[#0F2942] text-amber-400",
    icon: BookOpen,
  },
  {
    id: "higher-secondary",
    tabLabel: "9th – 12th",
    tag: "Class 9th to 12th • Medical & Arts",
    title: "Higher Secondary & Board Wing",
    desc: "Dedicated board examination preparation with specialized Medical (Physics, Chemistry, Biology, Math) and Arts streams.",
    highlights: [
      "Medical Stream",
      "Arts Stream",
      "Board Exam Prep",
      "Computer / IP",
    ],
    accent: "from-emerald-500/12 via-emerald-50/50 to-white border-emerald-300/80",
    badgeBg: "bg-emerald-100 text-emerald-900",
    iconBg: "bg-emerald-600 text-white",
    icon: GraduationCap,
  },
  {
    id: "transport",
    tabLabel: "Transport",
    tag: "8 Official School Routes",
    title: "Safe Village-to-Campus Transport",
    desc: "Organized school van & bus service connecting Saj A, Saj B, Bhatian, Badakanna, Maharajpura, Lah, Dodasan, and Hasyot.",
    highlights: ["Saj A & B", "Bhatian", "Badakanna", "Maharajpura", "Lah", "Dodasan", "Hasyot"],
    accent: "from-sky-500/12 via-sky-50/50 to-white border-sky-300/80",
    badgeBg: "bg-sky-100 text-sky-900",
    iconBg: "bg-sky-600 text-white",
    icon: Bus,
  },
];

export function AcademicWingsShowcase() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIndex((prev) => (prev + 1) % WINGS.length);
    }, 4800);
    return () => clearTimeout(timer);
  }, [index]);

  const current = WINGS[index];
  const Icon = current.icon;

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        {/* Top Row: Heading + Compact Interactive Wing Switcher Pills */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-xl">
              Academic Wings &amp; Campus Highlights
            </h2>
            <p className="text-xs text-slate-500">
              Tap any wing below or watch the live overview
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {WINGS.map((w, idx) => {
              const active = idx === index;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#0F2942]"
                  }`}
                >
                  {w.tabLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single Compact Animated Stage Card */}
        <div
          key={current.id}
          className={`emphss-rise mt-3.5 rounded-2xl border bg-gradient-to-br p-4 transition-all sm:p-5 ${current.accent}`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-xs ${current.iconBg}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${current.badgeBg}`}
                >
                  {current.tag}
                </span>
                <h3 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
                  {current.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {current.desc}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {current.highlights.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-[#0F2942] shadow-2xs"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Prev / Next Controls & Slide Dots */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 sm:flex-col sm:justify-center sm:border-t-0 sm:pt-0">
              <div className="flex items-center gap-1.5">
                {WINGS.map((w, idx) => (
                  <button
                    key={w.id}
                    type="button"
                    aria-label={`Show ${w.title}`}
                    onClick={() => setIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === index
                        ? "w-6 bg-[#0F2942]"
                        : "w-1.5 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous Wing"
                  onClick={() =>
                    setIndex((prev) => (prev - 1 + WINGS.length) % WINGS.length)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next Wing"
                  onClick={() => setIndex((prev) => (prev + 1) % WINGS.length)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
