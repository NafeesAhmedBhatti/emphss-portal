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
  Play,
  Sparkles,
  X,
} from "lucide-react";

interface CampusHighlightItem {
  kind: "image" | "video";
  src: string;
  previewVideoSrc?: string;
  fullVideoSrc?: string;
  posterSrc?: string;
  durationLabel?: string;
  title: string;
  tag: string;
  desc: string;
}

const CAMPUS_HIGHLIGHTS: CampusHighlightItem[] = [
  {
    kind: "image",
    src: "/school-exterior.jpg",
    title: "Main Campus",
    tag: "EMPHSS Bawli",
    desc: "Clean, disciplined campus building and welcoming main gate at Bawli.",
  },
  {
    kind: "video",
    src: "/videos/physics-lab-action.jpg",
    previewVideoSrc: "/videos/physics-lab-preview.mp4",
    fullVideoSrc: "/videos/physics-lab-practical.mp4",
    posterSrc: "/videos/physics-lab-poster.jpg",
    durationLabel: "0:35",
    title: "Physics Lab Practical",
    tag: "Lab Video",
    desc: "Hands-on Refraction of Light practical — students performing glass slab optical ray alignment with teacher guidance.",
  },
  {
    kind: "image",
    src: "/campus-junior-class.jpg",
    title: "Joyful Classrooms",
    tag: "Primary Wing",
    desc: "Warm, engaging classrooms where young learners build strong foundations.",
  },
  {
    kind: "image",
    src: "/campus-library.jpg",
    title: "School Library",
    tag: "Reading & Study",
    desc: "Quiet reading tables and curated academic books supporting daily study.",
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
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [canAutoplayPreview, setCanAutoplayPreview] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { connection?: { saveData?: boolean } })
            .connection
        : undefined;
    const saveData = Boolean(conn?.saveData);
    if (!prefersReduced && !saveData) {
      const frame = requestAnimationFrame(() => setCanAutoplayPreview(true));
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => {
        setRevealed(true);
        setInViewport(true);
      });
      return () => cancelAnimationFrame(frame);
    }
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      const frame = requestAnimationFrame(() => {
        setRevealed(true);
        setInViewport(true);
      });
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInViewport(entry.isIntersecting);
        if (entry.isIntersecting) {
          setRevealed(true);
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.95) {
          // Reset cleanly when user scrolls back above this section so re-scrolling down replays the entrance smoothly
          setRevealed(false);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Auto-play ultra-light 256 KB muted preview ONLY while visible & modal closed; pause immediately off-screen
  useEffect(() => {
    const v = previewVideoRef.current;
    if (!v) return;
    if (inViewport && lightboxIdx === null && canAutoplayPreview) {
      const p = v.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          /* Poster stays crisp if browser blocks muted autoplay */
        });
      }
    } else if (!v.paused) {
      v.pause();
    }
  }, [inViewport, lightboxIdx, canAutoplayPreview]);

  // Close lightbox cleanly on Escape key
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx]);

  const activeItem =
    lightboxIdx !== null ? CAMPUS_HIGHLIGHTS[lightboxIdx] : null;

  return (
    <section
      aria-label="Campus Life, Lab Video and Photo Gallery"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-[#0F2942]">
              <Camera className="h-3.5 w-3.5 text-amber-600" />
              Campus, Classrooms &amp; Lab Video
            </span>
            <h2 className="font-heading mt-1.5 text-lg font-extrabold text-[#0F2942] sm:text-2xl">
              Explore School Life at EMPHSS
            </h2>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              Real glimpses of our campus, hands-on Physics lab practicals,
              classrooms, and school library.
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

        {/* Choreographed Directional Sweep-In Grid (3 Photos + 1 Zero-Lag Practical Video Card) */}
        <div
          ref={gridRef}
          className="mt-4 grid grid-cols-2 gap-2.5 overflow-hidden p-0.5 sm:mt-5 sm:gap-3.5 lg:grid-cols-4"
        >
          {CAMPUS_HIGHLIGHTS.map((item, idx) => {
            const isVideo = item.kind === "video";
            return (
              <button
                key={item.src}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                style={{
                  transitionDelay: revealed ? `${idx * 130}ms` : "0ms",
                  transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                className={`group relative aspect-[4/3] overflow-hidden rounded-2xl border bg-slate-100 text-left shadow-2xs transition-all duration-[850ms] hover:-translate-y-1 hover:border-amber-400/70 hover:shadow-lg ${
                  isVideo
                    ? "border-amber-300/80 bg-[#08192B]"
                    : "border-slate-200"
                } ${
                  revealed
                    ? "translate-x-0 translate-y-0 scale-100 opacity-100"
                    : getHiddenTransform(idx)
                }`}
              >
                {isVideo ? (
                  <>
                    <Image
                      src={item.src}
                      alt={`${item.title} — ${item.tag}`}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-cover"
                    />
                    {canAutoplayPreview && revealed && item.previewVideoSrc && (
                      <video
                        ref={previewVideoRef}
                        src={item.previewVideoSrc}
                        poster={item.src}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                      />
                    )}
                  </>
                ) : (
                  <Image
                    src={item.src}
                    alt={`${item.title} — ${item.tag}`}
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
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08192B]/90 via-[#08192B]/20 to-transparent transition-opacity duration-300 group-hover:from-[#08192B]/95"
                />

                {isVideo ? (
                  <>
                    <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-300 backdrop-blur-xs">
                      <Play className="h-2.5 w-2.5 fill-current" />
                      {item.durationLabel}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-amber-400/95 text-[#0F2942] shadow-lg ring-4 ring-amber-300/30 transition-transform duration-300 group-hover:scale-110 sm:h-11 sm:w-11"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current sm:h-5 sm:w-5" />
                    </span>
                  </>
                ) : (
                  <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/55 text-white opacity-85 backdrop-blur-xs transition-transform duration-300 group-hover:scale-110 group-hover:bg-amber-400 group-hover:text-[#0F2942]">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                )}

                <div className="absolute right-2.5 bottom-2.5 left-2.5">
                  <span className="inline-block rounded-full bg-amber-400/95 px-2 py-0.5 text-[9.5px] font-extrabold text-[#0F2942] shadow-2xs">
                    {item.tag}
                  </span>
                  <p className="font-heading mt-1 truncate text-xs font-extrabold text-white sm:text-sm">
                    {item.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tap-to-Zoom Photo & HD Practical Video Lightbox */}
      {lightboxIdx !== null && activeItem && (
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
                  {activeItem.tag}
                  {activeItem.durationLabel
                    ? ` • ${activeItem.durationLabel}`
                    : ""}{" "}
                  • {lightboxIdx + 1}/{CAMPUS_HIGHLIGHTS.length}
                </span>
                <p className="font-heading mt-0.5 truncate text-sm font-extrabold text-[#0F2942]">
                  {activeItem.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close media preview"
                onClick={() => setLightboxIdx(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeItem.kind === "video" && activeItem.fullVideoSrc ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
                <video
                  key={activeItem.fullVideoSrc}
                  src={activeItem.fullVideoSrc}
                  poster={activeItem.posterSrc || activeItem.src}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  controlsList="nodownload"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeItem.src}
                  alt={activeItem.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Previous campus highlight"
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
                  aria-label="Next campus highlight"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % CAMPUS_HIGHLIGHTS.length)
                  }
                  className="absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="min-w-0 flex-1 text-xs text-slate-600">
                {activeItem.desc}
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeItem.kind === "video" && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous campus highlight"
                      onClick={() =>
                        setLightboxIdx(
                          (lightboxIdx - 1 + CAMPUS_HIGHLIGHTS.length) %
                            CAMPUS_HIGHLIGHTS.length
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next campus highlight"
                      onClick={() =>
                        setLightboxIdx(
                          (lightboxIdx + 1) % CAMPUS_HIGHLIGHTS.length
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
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
        </div>
      )}
    </section>
  );
}
