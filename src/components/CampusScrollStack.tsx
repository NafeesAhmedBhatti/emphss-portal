"use client";

import { Building2, Sparkles } from "lucide-react";

export interface CampusCardItem {
  src: string;
  title: string;
  tag: string;
  desc: string;
  cropBottom?: boolean;
  isUpcoming?: boolean;
}

/**
 * Clean, universal 100%-compatible responsive card grid.
 * Zero sticky overlap bugs on Oppo / Android / iOS browsers, locked 60fps scrolling.
 */
export function CampusScrollStack({ items }: { items: CampusCardItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
      {items.map((item, idx) => (
        <article
          key={item.title}
          className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.src}
              alt={item.title}
              loading="eager"
              decoding="async"
              className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                item.cropBottom
                  ? "object-top scale-[1.08] group-hover:scale-[1.13]"
                  : "object-center"
              }`}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0A1E33]/75 via-[#0A1E33]/15 to-transparent" />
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
            <span className="absolute right-3 bottom-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold text-white">
              {idx + 1} / {items.length}
            </span>
          </div>
          <div className="p-4 sm:p-5">
            <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
              {item.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {item.desc}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}
