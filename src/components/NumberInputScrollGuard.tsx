"use client";

import { useEffect } from "react";

/**
 * Prevents 2-finger trackpad or mouse-wheel scrolling while hovering/focusing
 * any <input type="number"> from accidentally changing fee, salary, budget,
 * or mark numbers. Blurs the active number input on wheel in capture phase
 * so the page scrolls smoothly while the entered amount stays locked.
 */
export function NumberInputScrollGuard() {
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && active.type === "number") {
        active.blur();
      }
      const target = e.target;
      if (
        target instanceof HTMLInputElement &&
        target.type === "number" &&
        target !== active
      ) {
        target.blur();
      }
    };

    document.addEventListener("wheel", handleWheel, {
      passive: true,
      capture: true,
    });
    return () => {
      document.removeEventListener("wheel", handleWheel, true);
    };
  }, []);

  return null;
}
