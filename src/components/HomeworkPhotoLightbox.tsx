"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface HomeworkLightboxState {
  photos: string[];
  index: number;
  title: string;
  downloadPrefix?: string;
}

interface HomeworkPhotoLightboxProps {
  lightbox: HomeworkLightboxState | null;
  onClose: () => void;
  onIndexChange: (nextIndex: number) => void;
  allowDownload?: boolean;
}

const ZOOM_STEPS = [1, 1.75, 2.5, 3.25, 4] as const;

export function HomeworkPhotoLightbox({
  lightbox,
  onClose,
  onIndexChange,
  allowDownload = true,
}: HomeworkPhotoLightboxProps) {
  const [zoom, setZoom] = useState<number>(1);
  const currentUrl = lightbox ? lightbox.photos[lightbox.index] ?? "" : "";

  useEffect(() => {
    setZoom(1);
  }, [currentUrl]);

  useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (!lightbox || lightbox.photos.length <= 1) return;
      if (e.key === "ArrowLeft") {
        onIndexChange(
          (lightbox.index - 1 + lightbox.photos.length) % lightbox.photos.length
        );
      } else if (e.key === "ArrowRight") {
        onIndexChange((lightbox.index + 1) % lightbox.photos.length);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, onClose, onIndexChange]);

  if (!lightbox || !currentUrl) return null;

  const canStep = lightbox.photos.length > 1;
  const zoomPct = Math.round(zoom * 100);

  function stepZoom(dir: 1 | -1) {
    setZoom((prev) => {
      const idx = ZOOM_STEPS.findIndex((z) => z >= prev - 0.05);
      const currentIdx = idx === -1 ? 0 : idx;
      const nextIdx = Math.max(
        0,
        Math.min(ZOOM_STEPS.length - 1, currentIdx + dir)
      );
      return ZOOM_STEPS[nextIdx];
    });
  }

  function toggleTapZoom() {
    setZoom((prev) => (prev < 1.5 ? 2.25 : 1));
  }

  const downloadName = `${lightbox.downloadPrefix || "EMPHSS-Homework"}-${lightbox.index + 1}.jpg`;
  const isHttpOrMedia =
    currentUrl.startsWith("/") || currentUrl.startsWith("http");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-1.5 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl sm:rounded-3xl bg-white p-2 sm:p-3.5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Title + HD Zoom Controls + Download/Close */}
        <div className="mb-2 flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start justify-between gap-2 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs sm:text-sm font-extrabold text-[#0F2942]">
                {lightbox.title}
              </p>
              <p className="text-[11px] font-semibold text-slate-500">
                {canStep
                  ? `Photo ${lightbox.index + 1} of ${lightbox.photos.length} · `
                  : ""}
                {zoom > 1
                  ? `Zoom ${zoomPct}% — Scroll/drag to read clearly`
                  : "Tap image or use + to zoom HD"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 sm:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 shrink-0">
            {/* Interactive HD Zoom Bar */}
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => stepZoom(-1)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:bg-white disabled:opacity-40"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleTapZoom}
                className="min-w-[44px] px-1 text-center text-[11px] font-extrabold text-[#0F2942]"
                title="Toggle zoom"
              >
                {zoomPct}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                onClick={() => stepZoom(1)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 hover:bg-white disabled:opacity-40"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  aria-label="Reset zoom"
                  onClick={() => setZoom(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-amber-700 hover:bg-white"
                  title="Reset zoom"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {isHttpOrMedia && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F2942] hover:bg-slate-50"
                  title="Open full resolution in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Full HD</span>
                </a>
              )}

              {allowDownload && (
                <a
                  href={currentUrl}
                  download={downloadName}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0F2942] px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save</span>
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close viewer"
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Zoomable Viewport */}
        <div className="relative flex-1 overflow-auto rounded-2xl bg-slate-100/90 border border-slate-200">
          <div
            className="flex min-h-[54vh] items-center justify-center p-2"
            style={
              zoom > 1
                ? {
                    width: `${zoomPct}%`,
                    minWidth: `${zoomPct}%`,
                  }
                : undefined
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={currentUrl}
              alt={`${lightbox.title} (${lightbox.index + 1})`}
              onClick={toggleTapZoom}
              className={`rounded-xl shadow-xs transition-all duration-150 ${
                zoom > 1
                  ? "w-full h-auto cursor-zoom-out"
                  : "max-h-[72vh] w-auto max-w-full object-contain cursor-zoom-in"
              }`}
            />
          </div>

          {canStep && zoom <= 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  onIndexChange(
                    (lightbox.index - 1 + lightbox.photos.length) %
                      lightbox.photos.length
                  )
                }
                className="absolute left-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() =>
                  onIndexChange((lightbox.index + 1) % lightbox.photos.length)
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white shadow hover:bg-slate-900"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Thumbnails & Prev/Next (always reachable even when zoomed!) */}
        {canStep && (
          <div className="mt-2.5 flex items-center justify-center gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() =>
                onIndexChange(
                  (lightbox.index - 1 + lightbox.photos.length) %
                    lightbox.photos.length
                )
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {lightbox.photos.map((thumb, idx) => (
              <button
                key={`hd-lb-${idx}`}
                type="button"
                onClick={() => onIndexChange(idx)}
                className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                  idx === lightbox.index
                    ? "border-[#0F2942] ring-2 ring-amber-400/60"
                    : "border-slate-200 opacity-70 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumb}
                  alt={`Photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
            <button
              type="button"
              aria-label="Next photo"
              onClick={() =>
                onIndexChange((lightbox.index + 1) % lightbox.photos.length)
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
