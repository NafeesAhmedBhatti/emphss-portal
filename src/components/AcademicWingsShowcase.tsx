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
    shortTab: "Nur–UKG",
    step: "01",
    tag: "Nursery • LKG • UKG",
    title: "Pre-Primary Wing",
    desc: "Activity-based early learning, phonics, and caring mentorship for young beginners.",
    highlights: ["Phonics", "Activities", "Mentors"],
    icon: Sparkles,
  },
  {
    id: "primary-middle",
    shortTab: "1st–8th",
    step: "02",
    tag: "Class 1st to 8th",
    title: "Primary & Middle Wing",
    desc: "Strong conceptual fundamentals, regular assessments, and daily academic discipline.",
    highlights: ["JKBOSE", "Unit Tests", "Homework"],
    icon: BookOpen,
  },
  {
    id: "higher-secondary",
    shortTab: "9th–12th",
    step: "03",
    tag: "Class 9th to 12th",
    title: "Higher Secondary Wing",
    desc: "Focused JKBOSE board preparation, Science & Arts streams, and career guidance.",
    highlights: ["Board Prep", "Arts & Med", "Analytics"],
    icon: GraduationCap,
  },
  {
    id: "campus-discipline",
    shortTab: "Campus",
    step: "04",
    tag: "Safe & Connected",
    title: "Digital & Safe Campus",
    desc: "Verified QR ID cards, attentive faculty supervision, and 9+ safe school van routes.",
    highlights: ["Digital IDs", "9+ Vans", "Awards"],
    icon: ShieldCheck,
  },
];

export function AcademicWingsShowcase() {
  const [index, setIndex] = useState(0);
  const [mousePaused, setMousePaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (mousePaused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % WINGS.length);
    }, 5200);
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
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <div
        className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setMousePaused(true);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setMousePaused(false);
        }}
      >
        {/* Sleek Compact Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="min-w-0">
            <h2 className="font-heading text-[15px] font-extrabold text-[#0F2942] sm:text-lg">
              Academic Wings at EMPHSS
            </h2>
            <p className="text-[10.5px] font-medium text-slate-500 sm:text-xs">
              Nursery to Class 12th • JKBOSE Affiliated
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Previous Wing"
              onClick={() => goTo(index - 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F2942] transition-colors hover:bg-slate-50 active:scale-95"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next Wing"
              onClick={() => goTo(index + 1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0F2942] transition-colors hover:bg-slate-50 active:scale-95"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Smooth Sliding Indicator Tab Bar (Zero Overflow on 320px–390px Phones!) */}
        <div className="px-3.5 pt-2.5 sm:px-6 sm:pt-3">
          <div className="relative grid grid-cols-4 rounded-xl bg-slate-100 p-1">
            <span
              aria-hidden="true"
              style={{
                transform: `translateX(${index * 100}%)`,
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(25%-2px)] rounded-lg bg-[#0F2942] shadow-xs transition-transform duration-300"
            />
            {WINGS.map((w, idx) => {
              const active = idx === index;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`relative z-10 min-w-0 truncate rounded-lg px-1 py-1.5 text-[11px] font-extrabold transition-colors duration-200 sm:text-xs ${
                    active
                      ? "text-amber-300"
                      : "text-slate-600 hover:text-[#0F2942]"
                  }`}
                >
                  {w.shortTab}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ultra-Compact Single-Card Horizontal Body (No Tall Vertical Stack!) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="px-4 pt-3 pb-3.5 sm:px-6 sm:pt-3.5 sm:pb-4.5"
        >
          <div key={current.id} className="emphss-scene-swap space-y-2.5">
            {/* Compact Top Row: Icon + Title + Tag */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                  <Icon className="h-4 w-4" />
                </span>
                <h3 className="font-heading truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  {current.title}
                </h3>
              </div>
              <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                {current.tag}
              </span>
            </div>

            {/* Crisp Full-Width 1–2 Line Description */}
            <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
              {current.desc}
            </p>

            {/* Always-Horizontal 3-Column Highlight Bar (Never Stacks Vertically!) */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              {current.highlights.map((hl) => (
                <div
                  key={hl}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-1.5 text-center text-[10.5px] font-extrabold text-[#0F2942] sm:text-xs"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                  />
                  <span className="truncate">{hl}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
