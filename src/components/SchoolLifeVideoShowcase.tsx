"use client";

import { useEffect, useRef, useState } from "react";
import { Film, Volume2, VolumeX } from "lucide-react";

/**
 * Pure, distraction-free Cinema Video Showcase for /school-life:
 * - Clean section title ("Science Lab Practical") above the video, ZERO redundant caption box below.
 * - Zero play button overlay, zero progress/seek bar, zero duration badge.
 * - Auto-plays smoothly from 0:00 as soon as visible on screen and loops seamlessly.
 * - Pauses & resets to 0:00 immediately when scrolled out of view or when switching tabs,
 *   and starts fresh from 0:00 automatically when scrolled back.
 */
export function SchoolLifeVideoShowcase({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const wasVisibleRef = useRef(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;

    const startFromBeginning = () => {
      try {
        video.currentTime = 0;
      } catch {
        /* Metadata may still be initializing on first frame */
      }
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          /* Silently ignore if OS battery saver blocks autoplay */
        });
      }
    };

    const stopAndReset = () => {
      if (!video.paused) {
        video.pause();
      }
      try {
        video.currentTime = 0;
      } catch {
        /* Ignore before metadata loads */
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              const nowVisible = entry.isIntersecting && !document.hidden;
              if (nowVisible && !wasVisibleRef.current) {
                wasVisibleRef.current = true;
                startFromBeginning();
              } else if (!nowVisible && wasVisibleRef.current) {
                wasVisibleRef.current = false;
                stopAndReset();
              }
            },
            { threshold: 0.35 }
          )
        : null;

    if (observer) {
      observer.observe(container);
    } else {
      wasVisibleRef.current = true;
      startFromBeginning();
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (wasVisibleRef.current) {
          wasVisibleRef.current = false;
          stopAndReset();
        }
      } else {
        const rect = container.getBoundingClientRect();
        const inView =
          rect.bottom > window.innerHeight * 0.15 &&
          rect.top < window.innerHeight * 0.85;
        if (inView && !wasVisibleRef.current) {
          wasVisibleRef.current = true;
          startFromBeginning();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (observer) observer.disconnect();
      stopAndReset();
    };
  }, []);

  const toggleMute = () => {
    const video = videoRef.current;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (video) {
      video.muted = nextMuted;
      if (video.paused) {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    }
  };

  const inner = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0F2942]">
            <Film className="h-3 w-3 text-amber-600" />
            Video Reel
          </span>
          <h2 className="font-heading mt-1 text-lg font-extrabold text-[#0F2942] sm:text-2xl">
            Science Lab Practical
          </h2>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative aspect-video w-full overflow-hidden rounded-3xl border border-slate-200/90 bg-[#08192B] shadow-sm"
      >
        <video
          ref={videoRef}
          src="/videos/physics-lab-practical.mp4"
          poster="/videos/physics-lab-poster.jpg"
          muted={muted}
          autoPlay
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          controlsList="nodownload noplaybackrate"
          className="h-full w-full object-cover"
        />

        {/* Subtle bottom-right sound toggle only */}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "Unmute video" : "Mute video"}
          className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition-all hover:bg-black/75 active:scale-95 sm:right-4 sm:bottom-4 sm:h-9 sm:w-9"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4 text-amber-300" />
          )}
        </button>
      </div>
    </div>
  );

  if (embedded) return inner;

  return (
    <section
      aria-label="Science Lab Practical Video"
      className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-7"
    >
      {inner}
    </section>
  );
}
