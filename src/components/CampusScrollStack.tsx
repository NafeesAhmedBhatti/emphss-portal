"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Film,
  Maximize2,
  Sparkles,
  X,
} from "lucide-react";
import { SchoolLifeVideoShowcase } from "@/components/SchoolLifeVideoShowcase";

export interface CampusCardItem {
  src: string;
  title: string;
  tag: string;
  category?: "Campus" | "Classrooms" | "Facilities";
  desc: string;
  cropBottom?: boolean;
  isUpcoming?: boolean;
}

type GalleryFilter =
  | "All"
  | "Video Reel"
  | "Campus"
  | "Classrooms"
  | "Facilities";

function AnimatedGalleryCard({
  item,
  idx,
  total,
  onOpen,
}: {
  item: CampusCardItem;
  idx: number;
  total: number;
  onOpen: () => void;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }

    let timerId = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timerId = window.setTimeout(() => setShown(true), 60);
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.98) {
          window.clearTimeout(timerId);
          setShown(false);
        }
      },
      { threshold: 0.18 }
    );
    observer.observe(el);
    return () => {
      window.clearTimeout(timerId);
      observer.disconnect();
    };
  }, []);

  const fromLeft = idx % 2 === 0;

  return (
    <article
      ref={cardRef}
      style={{
        transitionDelay: shown ? `${(idx % 2) * 110}ms` : "0ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`group overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs will-change-transform transition-all duration-[950ms] hover:-translate-y-1 hover:border-amber-400/60 hover:shadow-xl ${
        shown
          ? "translate-x-0 translate-y-0 scale-100 opacity-100"
          : fromLeft
            ? "-translate-x-5 translate-y-6 scale-[0.96] opacity-0"
            : "translate-x-5 translate-y-6 scale-[0.96] opacity-0"
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100 text-left"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.src}
          alt={item.title}
          loading={idx < 2 ? "eager" : "lazy"}
          decoding="async"
          style={{
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={`h-full w-full object-cover will-change-transform transition-transform duration-[1100ms] group-hover:scale-105 ${
            item.cropBottom
              ? shown
                ? "object-top scale-[1.05]"
                : "object-top scale-[1.12]"
              : shown
                ? "object-center scale-100"
                : "object-center scale-[1.07]"
          }`}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#08192B]/80 via-[#08192B]/20 to-transparent" />
        <div className="absolute top-3 left-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wider uppercase shadow-sm sm:px-3 sm:text-[10.5px] ${
              item.isUpcoming
                ? "bg-amber-400 text-[#0F2942]"
                : "bg-[#0F2942]/90 text-amber-300"
            }`}
          >
            {item.isUpcoming ? (
              <Sparkles className="h-3 w-3" />
            ) : (
              <Building2 className="h-3 w-3" />
            )}
            {item.tag}
          </span>
        </div>
        <span className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/55 text-white backdrop-blur-xs transition-all duration-300 group-hover:scale-110 group-hover:bg-amber-400 group-hover:text-[#0F2942]">
          <Maximize2 className="h-3.5 w-3.5" />
        </span>
        <span className="absolute right-3 bottom-2.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
          {idx + 1} / {total}
        </span>
      </button>

      <div className="p-4 sm:p-5">
        <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
          {item.title}
        </h3>
        <p className="mt-1 text-justify text-xs leading-relaxed text-slate-600 sm:text-sm">
          {item.desc}
        </p>
      </div>
    </article>
  );
}

/**
 * Unified, mobile-first School Life gallery combining Video Reel + Campus Photos
 * under one clean sticky filter bar (`All`, `Video Reel`, `Campus`, `Classrooms`, `Facilities`).
 */
export function CampusScrollStack({ items }: { items: CampusCardItem[] }) {
  const [filter, setFilter] = useState<GalleryFilter>("All");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const visibleItems = useMemo(() => {
    if (filter === "Video Reel") return [];
    if (filter === "All") return items;
    return items.filter((i) => i.category === filter);
  }, [items, filter]);

  const showVideo = filter === "All" || filter === "Video Reel";
  const showPhotos = filter !== "Video Reel";

  const tabs: GalleryFilter[] = [
    "All",
    "Video Reel",
    "Campus",
    "Classrooms",
    "Facilities",
  ];

  return (
    <div className="space-y-5 overflow-x-clip">
      {/* Unified Sticky Filter Bar — Neat & Clean on Mobile */}
      <div className="sticky top-14 z-20 -mx-4 border-b border-slate-200/70 bg-[#F8FAFC]/95 px-4 py-2.5 backdrop-blur-md sm:top-15 sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFilter(tab);
                  setLightboxIdx(null);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-extrabold whitespace-nowrap transition-all active:scale-95 sm:px-3.5 sm:text-xs ${
                  active
                    ? "bg-[#0F2942] text-amber-300 shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-[#0F2942]/30 hover:text-[#0F2942]"
                }`}
              >
                {tab === "Video Reel" && (
                  <Film className="h-3 w-3 shrink-0" />
                )}
                <span>
                  {tab === "All" ? `All (${items.length + 1})` : tab}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Video Reel Section (Visible on All & Video Reel tabs) */}
      {showVideo && <SchoolLifeVideoShowcase embedded />}

      {/* Campus Photo Gallery Section (Visible on All, Campus, Classrooms, Facilities) */}
      {showPhotos && (
        <div className="space-y-4">
          <div className="pt-1">
            <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-2xl">
              Glimpses of Our Campus
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Tap any photo to zoom — including classrooms, library &amp; our
              upcoming academic block.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 p-0.5 sm:gap-5 md:grid-cols-2">
            {visibleItems.map((item, idx) => (
              <AnimatedGalleryCard
                key={`${filter}-${item.title}`}
                item={item}
                idx={idx}
                total={visibleItems.length}
                onOpen={() => setLightboxIdx(idx)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Full-Screen Zoom Lightbox */}
      {lightboxIdx !== null && visibleItems[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                  {visibleItems[lightboxIdx].tag} • {lightboxIdx + 1}/
                  {visibleItems.length}
                </span>
                <p className="font-heading mt-0.5 truncate text-sm font-extrabold text-[#0F2942] sm:text-base">
                  {visibleItems[lightboxIdx].title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close photo lightbox"
                onClick={() => setLightboxIdx(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={visibleItems[lightboxIdx].src}
                alt={visibleItems[lightboxIdx].title}
                className="max-h-[70vh] w-full object-contain"
              />
              {visibleItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + visibleItems.length) %
                          visibleItems.length
                      )
                    }
                    className="absolute left-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx + 1) % visibleItems.length)
                    }
                    className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <p className="mt-2.5 px-1 text-justify text-xs leading-relaxed text-slate-600 sm:text-sm">
              {visibleItems[lightboxIdx].desc}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
