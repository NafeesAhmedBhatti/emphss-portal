"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/components/IntentLink";
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Sparkles,
  X,
} from "lucide-react";

const CAMPUS_HIGHLIGHTS = [
  {
    src: "/school-exterior.jpg",
    title: "Main Campus",
    tag: "EMPHSS Bawli",
    desc: "Clean, disciplined campus building and welcoming main gate at Bawli.",
  },
  {
    src: "/campus-junior-class.jpg",
    title: "Joyful Classrooms",
    tag: "Primary Wing",
    desc: "Warm, engaging classrooms where young learners build strong foundations.",
  },
  {
    src: "/campus-library.jpg",
    title: "School Library",
    tag: "Reading & Study",
    desc: "Quiet reading tables and curated academic books supporting daily study.",
  },
  {
    src: "/campus-new-building.jpg",
    title: "New Academic Block",
    tag: "Expanding Campus",
    desc: "Our upcoming spacious modern academic block designed for future-ready learning.",
  },
];

function getHiddenTransform(idx: number): string {
  if (idx === 0) return "-translate-x-12 translate-y-4 scale-[0.92] opacity-0";
  if (idx === 1) return "translate-y-12 scale-[0.92] opacity-0";
  if (idx === 2) return "translate-y-12 scale-[0.92] opacity-0";
  return "translate-x-12 translate-y-4 scale-[0.92] opacity-0";
}

export function CampusLifePreview() {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setRevealed(true));
      return () => cancelAnimationFrame(frame);
    }
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      const frame = requestAnimationFrame(() => setRevealed(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.95) {
          // Reset cleanly when user scrolls back above this section so re-scrolling down replays the entrance smoothly
          setRevealed(false);
        }
      },
      { threshold: 0.22 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      aria-label="Campus Life and Photo Gallery"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-[#0F2942]">
              <Camera className="h-3.5 w-3.5 text-amber-600" />
              Campus &amp; Classrooms
            </span>
            <h2 className="font-heading mt-1.5 text-lg font-extrabold text-[#0F2942] sm:text-2xl">
              Explore School Life at EMPHSS
            </h2>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              Real glimpses of our classrooms, library, valley campus, and
              upcoming modern academic block.
            </p>
          </div>

          <Link
            href="/school-life"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#163B5E] active:scale-[0.98] sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Explore Full School Life</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        {/* Choreographed Directional Sweep-In Photo Grid (Triggers Visibly on Scroll!) */}
        <div
          ref={gridRef}
          className="mt-4 grid grid-cols-2 gap-2.5 overflow-hidden p-0.5 sm:mt-5 sm:gap-3.5 lg:grid-cols-4"
        >
          {CAMPUS_HIGHLIGHTS.map((photo, idx) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              style={{
                transitionDelay: revealed ? `${idx * 130}ms` : "0ms",
                transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
              }}
              className={`group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-left shadow-2xs transition-all duration-[850ms] hover:-translate-y-1 hover:border-amber-400/70 hover:shadow-lg ${
                revealed
                  ? "translate-x-0 translate-y-0 scale-100 opacity-100"
                  : getHiddenTransform(idx)
              }`}
            >
              <Image
                src={photo.src}
                alt={`${photo.title} — ${photo.tag}`}
                fill
                sizes="(max-width: 640px) 50vw, 25vw"
                style={{
                  transitionDelay: revealed ? `${idx * 130}ms` : "0ms",
                  transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                className={`object-cover transition-transform duration-1000 group-hover:scale-110 ${
                  revealed ? "scale-100" : "scale-115"
                }`}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08192B]/88 via-[#08192B]/15 to-transparent transition-opacity duration-300 group-hover:from-[#08192B]/95"
              />
              <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/55 text-white opacity-85 backdrop-blur-xs transition-transform duration-300 group-hover:scale-110 group-hover:bg-amber-400 group-hover:text-[#0F2942]">
                <Maximize2 className="h-3.5 w-3.5" />
              </span>
              <div className="absolute right-2.5 bottom-2.5 left-2.5">
                <span className="inline-block rounded-full bg-amber-400/95 px-2 py-0.5 text-[9.5px] font-extrabold text-[#0F2942] shadow-2xs">
                  {photo.tag}
                </span>
                <p className="font-heading mt-1 truncate text-xs font-extrabold text-white sm:text-sm">
                  {photo.title}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Tap-to-Zoom Photo Lightbox */}
      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                  {CAMPUS_HIGHLIGHTS[lightboxIdx].tag} • {lightboxIdx + 1}/
                  {CAMPUS_HIGHLIGHTS.length}
                </span>
                <p className="font-heading mt-0.5 truncate text-sm font-extrabold text-[#0F2942]">
                  {CAMPUS_HIGHLIGHTS[lightboxIdx].title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close photo preview"
                onClick={() => setLightboxIdx(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={CAMPUS_HIGHLIGHTS[lightboxIdx].src}
                alt={CAMPUS_HIGHLIGHTS[lightboxIdx].title}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                aria-label="Previous campus photo"
                onClick={() =>
                  setLightboxIdx(
                    (lightboxIdx - 1 + CAMPUS_HIGHLIGHTS.length) %
                      CAMPUS_HIGHLIGHTS.length
                  )
                }
                className="absolute top-1/2 left-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next campus photo"
                onClick={() =>
                  setLightboxIdx((lightboxIdx + 1) % CAMPUS_HIGHLIGHTS.length)
                }
                className="absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs text-slate-600">
                {CAMPUS_HIGHLIGHTS[lightboxIdx].desc}
              </p>
              <Link
                href="/school-life"
                onClick={() => setLightboxIdx(null)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                <span>Full Gallery</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
