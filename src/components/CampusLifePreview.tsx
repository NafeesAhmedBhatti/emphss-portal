import Image from "next/image";
import Link from "@/components/IntentLink";
import { ArrowRight, Camera, Sparkles } from "lucide-react";

const CAMPUS_HIGHLIGHTS = [
  {
    src: "/school-exterior.jpg",
    title: "Main Campus",
    tag: "EMPHSS Bawli",
  },
  {
    src: "/campus-junior-class.jpg",
    title: "Joyful Classrooms",
    tag: "Primary Wing",
  },
  {
    src: "/campus-library.jpg",
    title: "School Library",
    tag: "Reading & Study",
  },
  {
    src: "/campus-new-building.jpg",
    title: "New Academic Block",
    tag: "Expanding Campus",
  },
];

export function CampusLifePreview() {
  return (
    <section
      aria-label="Campus Life and Photo Gallery"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-[#0F2942]">
              <Camera className="h-3.5 w-3.5 text-amber-600" />
              Campus &amp; Classrooms
            </span>
            <h2 className="font-heading mt-2 text-lg font-extrabold text-[#0F2942] sm:text-2xl">
              Explore School Life at EMPHSS Bawli
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              Take a glimpse inside our disciplined classrooms, library, valley
              campus, and upcoming modern academic block.
            </p>
          </div>

          <Link
            href="/school-life"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#0F2942] bg-[#0F2942] px-4.5 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#163B5E] active:scale-[0.98] sm:text-sm"
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Explore Full School Life</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3.5 lg:grid-cols-4">
          {CAMPUS_HIGHLIGHTS.map((photo) => (
            <Link
              key={photo.src}
              href="/school-life"
              className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-2xs"
            >
              <Image
                src={photo.src}
                alt={`${photo.title} — ${photo.tag}`}
                fill
                sizes="(max-width: 640px) 50vw, 25vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08192B]/85 via-[#08192B]/15 to-transparent"
              />
              <div className="absolute right-2.5 bottom-2.5 left-2.5">
                <span className="inline-block rounded-full bg-amber-400/95 px-2 py-0.5 text-[9.5px] font-extrabold text-[#0F2942]">
                  {photo.tag}
                </span>
                <p className="font-heading mt-1 truncate text-xs font-extrabold text-white sm:text-sm">
                  {photo.title}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
