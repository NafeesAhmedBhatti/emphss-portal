"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rotation: number;
  vRot: number;
  wobble: number;
  wobbleSpeed: number;
  color: string;
  kind: "petal" | "ribbon" | "sparkle";
  opacity: number;
  delay: number;
}

const PETAL_COLORS = [
  "#fb7185", // soft rose
  "#fda4af", // blush pink
  "#f59e0b", // marigold gold
  "#fbbf24", // warm golden petal
  "#fde68a", // champagne cream
];

const RIBBON_COLORS = [
  "#fbbf24", // royal gold
  "#f59e0b", // deep gold
  "#fde047", // bright gold
  "#10b981", // emerald
  "#38bdf8", // royal sky
  "#fb7185", // festive rose
  "#0F2942", // EMPHSS navy
];

/**
 * Lightweight, GPU-friendly celebration burst (flower petals + royal gold confetti + sparkles).
 * - Automatically plays once when published results/winners are live (and on replay click).
 * - Respects `prefers-reduced-motion`.
 * - Strictly `pointer-events-none` and auto-stops after ~4.8s with zero idle CPU usage.
 */
export function HallOfFameCelebration({
  triggerKey,
}: {
  triggerKey: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey <= 0 || typeof window === "undefined") return;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const isMobile = width < 640;
    const totalCount = isMobile ? 68 : 112;
    const particles: Particle[] = [];

    for (let i = 0; i < totalCount; i++) {
      // Mix of top-corner celebratory cannons + gentle flower-petal shower across top edge
      const roll = Math.random();
      const kind: Particle["kind"] =
        roll < 0.42 ? "petal" : roll < 0.84 ? "ribbon" : "sparkle";

      const isCornerPop = i < Math.floor(totalCount * 0.45);
      let x: number;
      let y: number;
      let vx: number;
      let vy: number;

      if (isCornerPop) {
        const fromLeft = i % 2 === 0;
        x = fromLeft ? width * (0.04 + Math.random() * 0.12) : width * (0.84 + Math.random() * 0.12);
        y = -12 - Math.random() * 24;
        const speed = (isMobile ? 2.6 : 4.2) + Math.random() * 4.2;
        const spread = (Math.random() - 0.15) * speed;
        vx = fromLeft ? Math.abs(spread) + 0.8 : -(Math.abs(spread) + 0.8);
        vy = 1.6 + Math.random() * 3.8;
      } else {
        x = Math.random() * width;
        y = -20 - Math.random() * 140;
        vx = (Math.random() - 0.5) * 1.4;
        vy = (kind === "petal" ? 1.15 : 1.8) + Math.random() * 1.9;
      }

      particles.push({
        x,
        y,
        vx,
        vy,
        size:
          kind === "petal"
            ? 6 + Math.random() * 5.5
            : kind === "ribbon"
            ? 5.5 + Math.random() * 5
            : 3 + Math.random() * 3.5,
        aspect: kind === "petal" ? 0.58 : 0.48,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.12,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.045 + Math.random() * 0.045,
        color:
          kind === "petal"
            ? PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)]
            : kind === "ribbon"
            ? RIBBON_COLORS[Math.floor(Math.random() * RIBBON_COLORS.length)]
            : "#fde047",
        kind,
        opacity: 0.95,
        delay: isCornerPop ? Math.random() * 260 : 120 + Math.random() * 1150,
      });
    }

    const startTime = performance.now();
    const maxDurationMs = 4900;
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      const globalFade =
        elapsed > maxDurationMs - 1100
          ? Math.max(0, (maxDurationMs - elapsed) / 1100)
          : 1;

      let alive = 0;
      for (const p of particles) {
        if (elapsed < p.delay) {
          alive++;
          continue;
        }
        p.wobble += p.wobbleSpeed;
        p.vx *= 0.992;
        p.vy = Math.min(p.vy + (p.kind === "petal" ? 0.028 : 0.055), p.kind === "petal" ? 3.2 : 5.4);
        p.x += p.vx + Math.sin(p.wobble) * (p.kind === "petal" ? 1.15 : 0.55);
        p.y += p.vy;
        p.rotation += p.vRot;

        if (p.y > height + 36) continue;
        alive++;

        const alpha = p.opacity * globalFade;
        if (alpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.kind === "petal") {
          // Soft curved flower petal silhouette
          const rx = p.size;
          const ry = p.size * p.aspect * (0.65 + 0.35 * Math.abs(Math.cos(p.wobble)));
          ctx.beginPath();
          ctx.moveTo(-rx, 0);
          ctx.bezierCurveTo(-rx * 0.45, -ry * 1.35, rx * 0.65, -ry * 1.15, rx, 0);
          ctx.bezierCurveTo(rx * 0.65, ry * 1.15, -rx * 0.45, ry * 1.35, -rx, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.kind === "ribbon") {
          // Tumbling confetti ribbon
          const h = p.size * p.aspect * (0.35 + 0.65 * Math.abs(Math.sin(p.wobble * 1.4)));
          ctx.fillRect(-p.size / 2, -h / 2, p.size, h);
        } else {
          // 4-point golden sparkle star
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }

      if (elapsed < maxDurationMs && alive > 0) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [triggerKey]);

  if (triggerKey <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50"
    />
  );
}
