"use client";

import { useEffect, useRef, useState } from "react";

const BATCH = 24;

// Only limit rendering. Searches, totals and actions still use the full filtered list.
export function useDirectoryBatch<T>(rows: T[], filterKey: string) {
  const [batch, setBatch] = useState({ filterKey, limit: BATCH });
  if (batch.filterKey !== filterKey) {
    setBatch({ filterKey, limit: BATCH });
  }
  const limit = batch.filterKey === filterKey ? batch.limit : BATCH;
  const more = useRef<HTMLButtonElement>(null);
  function showMore() {
    setBatch({ filterKey, limit: limit + BATCH });
  }

  useEffect(() => {
    const button = more.current;
    if (!button || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setBatch((current) =>
          current.filterKey === filterKey && current.limit === limit
            ? { filterKey, limit: limit + BATCH }
            : current
        );
      }
    }, { rootMargin: "450px 0px" });
    observer.observe(button);
    return () => observer.disconnect();
  }, [filterKey, limit, rows.length]);

  return {
    visible: rows.slice(0, limit),
    more: limit < rows.length && (
      <button
        ref={more}
        type="button"
        onClick={showMore}
        className="mx-auto my-3 block rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#0F2942] hover:bg-slate-50"
      >
        Show more ({limit} of {rows.length})
      </button>
    ),
  };
}
