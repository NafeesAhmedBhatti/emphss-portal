"use client";

import { useRef, useState } from "react";
import { FlaskConical, Play, Sparkles, Volume2 } from "lucide-react";

export function SchoolLifeVideoShowcase() {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleStart = () => {
    setPlaying(true);
    // Playback kicks off right after mount via autoPlay + explicit play() fallback
    requestAnimationFrame(() => {
      const v = videoRef.current;
      if (v) {
        const p = v.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            /* User can still tap native controls if browser blocks autoplay */
          });
        }
      }
    });
  };

  return (
    <section
      aria-label="Featured Lab Practical Video"
      className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8"
    >
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-[#0F2942]">
            <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
            Campus in Action • Video
          </span>
          <h2 className="font-heading mt-1.5 text-lg font-extrabold text-[#0F2942] sm:text-2xl">
            Hands-On Science &amp; Lab Practicals
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Real classroom experiments — tap play to watch our students in action.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
        {/* 16:9 Zero-Lag Stage: Poster loads instantly (63 KB), HD video loads ONLY on tap */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#08192B]">
          {!playing ? (
            <button
              type="button"
              onClick={handleStart}
              aria-label="Play Physics Lab Practical Video (35 seconds)"
              className="group relative block h-full w-full text-left focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/videos/physics-lab-action.jpg"
                alt="EMPHSS Physics Lab Practical — Students performing Refraction of Light glass slab experiment"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08192B]/85 via-[#08192B]/25 to-[#08192B]/20 transition-opacity duration-300 group-hover:via-[#08192B]/15"
              />

              {/* Top-Left Badge & Bottom-Right Duration Pill (Zero overlap with video graphic) */}
              <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#0F2942]/90 px-3 py-1 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase shadow-sm backdrop-blur-xs sm:top-4 sm:left-4 sm:text-[11px]">
                <Sparkles className="h-3 w-3 shrink-0" />
                Hands-On Science Lab
              </span>
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10.5px] font-bold text-white backdrop-blur-xs sm:right-4 sm:bottom-4 sm:text-xs">
                <Volume2 className="h-3 w-3 text-amber-300" />
                0:35 • HD
              </span>

              {/* Centered Play CTA */}
              <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-xl ring-4 ring-amber-300/35 transition-transform duration-300 group-hover:scale-110 group-active:scale-95 sm:h-16 sm:w-16">
                  <Play className="ml-0.5 h-6 w-6 fill-current sm:h-7 sm:w-7" />
                </span>
                <span className="mt-2.5 rounded-full bg-[#0F2942]/85 px-3.5 py-1 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-xs sm:text-xs">
                  Tap to Watch Practical Video
                </span>
              </div>

              {/* Bottom Caption Preview */}
              <div className="absolute right-3 bottom-3 left-3 hidden sm:block sm:right-5 sm:bottom-4 sm:left-5">
                <p className="font-heading text-base font-extrabold text-white drop-shadow-xs">
                  Refraction of Light • Real Classroom Learning
                </p>
              </div>
            </button>
          ) : (
            <video
              ref={videoRef}
              src="/videos/physics-lab-practical.mp4"
              poster="/videos/physics-lab-poster.jpg"
              controls
              autoPlay
              playsInline
              preload="auto"
              controlsList="nodownload"
              className="h-full w-full bg-black object-contain"
            />
          )}
        </div>

        {/* Clean Footer Details */}
        <div className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
              Physics Lab Practical — Refraction of Light
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Students performing real glass slab optical ray alignment step by
              step with teacher guidance — learning beyond textbooks.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-bold text-[#0F2942]">
              Hands-On Lab
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-800">
              Teacher Guided
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
