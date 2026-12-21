"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const DailyLearningCorner = dynamic(() =>
  import("./DailyLearningCorner").then((m) => m.DailyLearningCorner)
);

// Keep the deep link present even before loading the quiz and its APIs.
export function DailyLearningSection() {
  const section = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (!section.current || !("IntersectionObserver" in window)) {
      queueMicrotask(() => setNearby(true));
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setNearby(true);
      }
    }, { rootMargin: "550px 0px" });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div id="daily-learning" ref={section} className="scroll-mt-24 empty:min-h-96">
      {nearby && <DailyLearningCorner />}
    </div>
  );
}
