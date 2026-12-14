"use client";

import { useEffect, useRef, useState } from "react";

type RevealVariant = "up" | "left" | "right" | "scale";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  variant?: RevealVariant;
}

const HIDDEN_CLASSES: Record<RevealVariant, string> = {
  up: "translate-y-8 scale-[0.98] opacity-0",
  left: "-translate-x-6 scale-[0.98] opacity-0",
  right: "translate-x-6 scale-[0.98] opacity-0",
  scale: "translate-y-6 scale-[0.96] opacity-0",
};

export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  variant = "up",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      queueMicrotask(() => setVisible(true));
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      queueMicrotask(() => setVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -55px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full overflow-x-clip">
      <div
        style={{
          transitionDelay: `${delayMs}ms`,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className={`transition-[opacity,transform] duration-700 ${
          visible
            ? "translate-x-0 translate-y-0 scale-100 opacity-100"
            : HIDDEN_CLASSES[variant]
        } ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
