"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const WINGS = [
  {
    id: "pre-primary",
    tabLabel: "Pre-Primary",
    step: "01",
    tag: "Nursery • LKG • UKG",
    title: "Pre-Primary Foundation Wing",
    desc: "Activity-based foundational learning, phonics, spoken confidence, and caring mentorship for young beginners.",
    highlights: ["Phonics & Early Numeracy", "Activity Learning", "Caring Mentors"],
    icon: Sparkles,
  },
  {
    id: "primary-middle",
    tabLabel: "1st – 8th",
    step: "02",
    tag: "Class 1st to 8th",
    title: "Primary & Middle Academic Wing",
    desc: "Structured classroom teaching focused on strong fundamentals, conceptual clarity, and daily academic discipline.",
    highlights: ["JKBOSE Curriculum", "Unit & Term Tests", "Daily Homework Desk"],
    icon: BookOpen,
  },
  {
    id: "higher-secondary",
    tabLabel: "9th – 12th",
    step: "03",
    tag: "Class 9th to 12th",
    title: "Higher Secondary & Board Wing",
    desc: "Focused board examination preparation, regular unit & term assessments, and career guidance for senior students.",
    highlights: ["Board Exam Prep", "Science & Arts Streams", "Result Analytics"],
    icon: GraduationCap,
  },
  {
    id: "campus-discipline",
    tabLabel: "Campus & Values",
    step: "04",
    tag: "Safe & Disciplined Environment",
    title: "Modern Digital Records & Safe Transport",
    desc: "Verified digital student ID cards, attentive faculty supervision, and organized school transport for students.",
    highlights: ["Digital Student IDs", "Organized School Vans", "Discipline Awards"],
    icon: ShieldCheck,
  },
];

export function AcademicWingsShowcase() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => {
      setIndex((prev) => (prev + 1) % WINGS.length);
    }, 5200);
    return () => clearTimeout(timer);
  }, [index, paused]);

  const current = WINGS[index];
  const Icon = current.icon;

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) < 40) return;
    if (diff < 0) {
      setIndex((prev) => (prev + 1) % WINGS.length);
    } else {
      setIndex((prev) => (prev - 1 + WINGS.length) % WINGS.length);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div
        className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {/* Top Row: Heading + Clean 2x2 Mobile / Inline Desktop Switcher */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-xl">
              Academic Wings at EMPHSS
            </h2>
            <p className="text-[11px] font-medium text-slate-500">
              Tap or swipe to explore every stage from Nursery to Class 12th
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
            {WINGS.map((w, idx) => {
              const active = idx === index;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  className={`rounded-xl px-3 py-2 text-xs font-bold transition-all sm:py-1.5 ${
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

        {/* Single Unified-Theme Animated Stage Card with Swipe Support */}
        <div
          key={current.id}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="emphss-card-flip relative mt-3.5 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50/90 via-white to-amber-50/30 p-4 shadow-2xs sm:p-5"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-xs">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-full bg-[#0F2942]/10 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
                    {current.tag}
                  </span>
                  <span className="text-[11px] font-bold text-amber-600">
                    {current.step} / 0{WINGS.length}
                  </span>
                </div>
                <h3 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
                  {current.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {current.desc}
                </p>

                {/* Key Wing Highlights */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {current.highlights.map((hl) => (
                    <span
                      key={hl}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F2942]"
                    >
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-amber-600" />
                      <span>{hl}</span>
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
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F2942] shadow-2xs hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next Wing"
                  onClick={() => setIndex((prev) => (prev + 1) % WINGS.length)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F2942] shadow-2xs hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Smooth Animated Golden Progress Bar */}
          {!paused && (
            <div className="absolute right-0 bottom-0 left-0 h-1 bg-slate-100">
              <div className="emphss-progress-bar h-full bg-gradient-to-r from-[#0F2942] via-amber-500 to-amber-400" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
