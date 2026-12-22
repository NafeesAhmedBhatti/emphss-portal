"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const WINGS = [
  {
    id: "pre-primary",
    shortTab: "Pre-Primary",
    step: "01",
    tag: "Nursery • LKG • UKG",
    title: "Pre-Primary Foundation Wing",
    desc: "Activity-based early learning, phonics, spoken confidence, and caring mentorship for young beginners.",
    highlights: ["Phonics & Numeracy", "Activity Learning", "Caring Mentors"],
    icon: Sparkles,
  },
  {
    id: "primary-middle",
    shortTab: "1st – 8th",
    step: "02",
    tag: "Class 1st to 8th",
    title: "Primary & Middle Wing",
    desc: "Structured classroom teaching focused on strong fundamentals, conceptual clarity, and daily discipline.",
    highlights: ["JKBOSE Curriculum", "Unit & Term Tests", "Daily Homework"],
    icon: BookOpen,
  },
  {
    id: "higher-secondary",
    shortTab: "9th – 12th",
    step: "03",
    tag: "Class 9th to 12th",
    title: "Higher Secondary Wing",
    desc: "Focused board examination preparation, regular assessments, and career guidance for senior students.",
    highlights: ["Board Exam Prep", "Arts & Medical", "Result Analytics"],
    icon: GraduationCap,
  },
  {
    id: "campus-discipline",
    shortTab: "Campus",
    step: "04",
    tag: "Safe & Disciplined Campus",
    title: "Digital Records & Safe Transport",
    desc: "Verified digital student ID cards, attentive faculty supervision, and organized school vans across routes.",
    highlights: ["Digital ID Cards", "School Vans", "Discipline Awards"],
    icon: ShieldCheck,
  },
];

export function AcademicWingsShowcase() {
  const [index, setIndex] = useState(0);
  const [mousePaused, setMousePaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Auto-advance smoothly — ONLY pauses on desktop mouse hover (never stuck on mobile tap!)
  useEffect(() => {
    if (mousePaused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % WINGS.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [mousePaused]);

  const current = WINGS[index];
  const Icon = current.icon;

  function goTo(nextIdx: number) {
    setIndex((nextIdx + WINGS.length) % WINGS.length);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) < 36) return;
    goTo(diff < 0 ? index + 1 : index - 1);
  }

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setMousePaused(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setMousePaused(false);
        }}
      >
        {/* Clean Header Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-xl">
              Academic Wings at EMPHSS
            </h2>
            <p className="text-[11px] font-medium text-slate-500 sm:text-xs">
              Nursery to Class 12th • JKBOSE Affiliated
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942]">
              {current.step} / 0{WINGS.length}
            </span>
            <button
              type="button"
              aria-label="Previous Wing"
              onClick={() => goTo(index - 1)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2942] transition-colors hover:bg-slate-50 active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next Wing"
              onClick={() => goTo(index + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2942] transition-colors hover:bg-slate-50 active:scale-95"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Single-Row Slim Segmented Tab Bar (Zero Wrapping on Mobile!) */}
        <div className="px-4 pt-3.5 sm:px-6">
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100/90 p-1">
            {WINGS.map((w, idx) => {
              const active = idx === index;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`rounded-xl px-1.5 py-2 text-[11px] font-extrabold whitespace-nowrap transition-colors sm:px-3 sm:text-xs ${
                    active
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  {w.shortTab}
                </button>
              );
            })}
          </div>
        </div>

        {/* Crisp, Airy Stage Content (Swipeable, Lightweight, Zero Clutter) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6"
        >
          <div className="flex items-start gap-3.5 sm:items-center sm:gap-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-2xs sm:h-13 sm:w-13">
              <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>

            <div className="min-w-0 flex-1">
              <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-800">
                {current.tag}
              </span>
              <h3 className="font-heading mt-1 text-base font-extrabold text-[#0F2942] sm:text-lg">
                {current.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {current.desc}
              </p>

              {/* Clean Dot-Separated Highlights (No Heavy Stacked Boxes!) */}
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-bold text-[#0F2942]/85 sm:text-xs">
                {current.highlights.map((hl, i) => (
                  <span key={hl} className="inline-flex items-center gap-2">
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className="h-1 w-1 rounded-full bg-amber-500"
                      />
                    )}
                    <span>{hl}</span>
                  </span>
                ))}
              </p>
            </div>
          </div>

          {/* Slim Indicator Dots */}
          <div className="mt-4 flex items-center justify-center gap-1.5 sm:justify-start">
            {WINGS.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                aria-label={`Show ${w.title}`}
                onClick={() => goTo(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === index
                    ? "w-7 bg-[#0F2942]"
                    : "w-1.5 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
