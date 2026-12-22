"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "@/components/IntentLink";
import { ArrowRight, Sparkles } from "lucide-react";

interface HeroSliderProps {
  currentSession: string;
}

interface LoggedStudentWelcome {
  referenceId: string;
  studentName: string;
  currentClass: string;
  photoData: string | null;
}

const CAMPUS_SLIDES = [
  {
    src: "/school-exterior.jpg",
    alt: "English Medium Public Higher Secondary School, Bawli main building and entrance gate",
    label: "01 • Campus Exterior",
    kbClass: "emphss-kb-0",
  },
  {
    src: "/campus-library.jpg",
    alt: "EMPHSS Bawli School Library with books and study area",
    label: "02 • School Library",
    kbClass: "emphss-kb-1",
  },
  {
    src: "/campus-view.jpg",
    alt: "Scenic mountain view from EMPHSS Bawli campus",
    label: "03 • Scenic Bawli Campus",
    kbClass: "emphss-kb-3",
  },
];

function getIstGreeting(): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hour12: false,
    }).format(new Date());
    const h = Number(hourStr);
    if (h >= 5 && h < 12) return "Good Morning";
    if (h >= 12 && h < 17) return "Good Afternoon";
    return "Good Evening";
  } catch {
    return "Welcome back";
  }
}

function getFirstName(fullName: string): string {
  const clean = fullName.trim().replace(/\s+/g, " ");
  if (!clean) return "Student";
  const parts = clean.split(" ");
  // If first word is "Mohd" / "Mohammad" / "Syed" and there is a second word, include both for natural greeting
  if (
    parts.length >= 2 &&
    /^(mohd|mohammad|muhammad|md|syed|mir)$/i.test(parts[0])
  ) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

export function HeroSlider({ currentSession }: HeroSliderProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [student, setStudent] = useState<LoggedStudentWelcome | null>(null);
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % CAMPUS_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    function syncStudent() {
      if (!mounted || typeof window === "undefined") return;
      setGreeting(getIstGreeting());
      try {
        const raw = window.localStorage.getItem("emphss_student_profile");
        if (!raw) {
          setStudent(null);
          return;
        }
        const parsed = JSON.parse(raw) as LoggedStudentWelcome;
        if (parsed && parsed.referenceId && parsed.studentName) {
          setStudent({
            referenceId: parsed.referenceId,
            studentName: parsed.studentName,
            currentClass: parsed.currentClass || "",
            photoData: parsed.photoData || null,
          });
        } else {
          setStudent(null);
        }
      } catch {
        setStudent(null);
      }
    }
    queueMicrotask(syncStudent);
    window.addEventListener("emphss-student-auth", syncStudent);
    return () => {
      mounted = false;
      window.removeEventListener("emphss-student-auth", syncStudent);
    };
  }, []);

  const currentSlide = CAMPUS_SLIDES[activeIdx];

  return (
    <section className="mx-auto max-w-6xl px-4 pt-4 pb-2 sm:px-6 sm:pt-6">
      <div className="relative min-h-[450px] w-full overflow-hidden rounded-[28px] border border-white/15 bg-[#0A1E33] shadow-[0_20px_50px_-20px_rgba(15,41,66,0.45)] sm:min-h-[500px] lg:min-h-[560px]">
        {/* Full-bleed velvety cinema lens dissolve + smooth Ken Burns motion */}
        {CAMPUS_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIdx;
          return (
            <div
              key={slide.src}
              style={{
                transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className={`absolute inset-0 transition-[opacity,filter,transform] duration-[1200ms] ${
                isActive
                  ? "z-0 scale-100 opacity-100 blur-0"
                  : "pointer-events-none z-0 scale-[1.03] opacity-0 blur-[3px]"
              }`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={idx === 0}
                sizes="100vw"
                className={`block h-full w-full object-cover object-center ${
                  isActive ? slide.kbClass : ""
                }`}
              />
            </div>
          );
        })}

        {/* Multi-layer editorial cinema vignette for 100% text readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#08192B]/92 via-[#0F2942]/45 to-[#08192B]/35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#08192B]/60 via-transparent to-transparent lg:from-[#08192B]/70"
        />

        {/* Top Floating Glass Bar: Session Badge + Live Slide Chapter */}
        <div className="emphss-mask-reveal relative z-20 flex items-center justify-between gap-2 px-4 pt-4 sm:px-7 sm:pt-6 lg:px-10 lg:pt-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0A1E33]/55 px-3 py-1 text-[10.5px] font-bold tracking-wide text-amber-200 backdrop-blur-md sm:text-xs">
            <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
            <span>Session {currentSession}</span>
            <span aria-hidden="true" className="text-white/40">
              •
            </span>
            <span className="text-white">Nursery – Class 12th</span>
          </div>

          <span
            key={currentSlide.label}
            className="emphss-scene-swap hidden rounded-full border border-white/25 bg-[#0A1E33]/55 px-3 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-md sm:inline-flex"
          >
            {currentSlide.label}
          </span>
        </div>

        {/* Bottom Editorial Content + Frosted Glass Campus Dock */}
        <div className="relative z-10 flex min-h-[390px] flex-col justify-end p-5 sm:min-h-[430px] sm:p-7 lg:min-h-[480px] lg:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            {/* Left: Crisp Pure-White School Title, Gold Accent & Primary Actions */}
            <div className="max-w-2xl text-center lg:text-left">
              {/* Personalized EMPHSS Welcome Pill for Signed-In Students */}
              {student && (
                <div className="mb-3 flex justify-center lg:justify-start">
                  <Link
                    href="/student"
                    className="group inline-flex max-w-full items-center gap-2.5 rounded-full border border-amber-300/40 bg-[#08192B]/75 py-1 pr-3 pl-1.5 text-left shadow-md backdrop-blur-md transition-all hover:border-amber-300/75 hover:bg-[#0B2239]/85"
                  >
                    {student.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={student.photoData}
                        alt={student.studentName}
                        className="h-7 w-7 shrink-0 rounded-full border border-amber-400/80 object-cover object-top"
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#0F2942]">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[11.5px] font-extrabold text-white sm:text-xs">
                        {greeting},{" "}
                        <span className="text-amber-300">
                          {getFirstName(student.studentName)}
                        </span>
                        !
                      </p>
                      <p className="truncate text-[10px] font-medium text-slate-200/90">
                        EMPHSS welcomes you
                        {student.currentClass
                          ? ` • Class ${student.currentClass}`
                          : ""}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-amber-300 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              )}

              <div className="overflow-hidden">
                <h1 className="emphss-mask-reveal-d1 font-heading text-[24px] leading-[1.15] font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] sm:text-4xl lg:text-[44px] lg:leading-[1.12]">
                  English Medium Public Higher Secondary School, Bawli
                </h1>
              </div>

              <div className="mt-3 flex justify-center lg:justify-start">
                <span
                  aria-hidden="true"
                  className="block h-[2.5px] w-28 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-transparent"
                />
              </div>

              <p className="emphss-mask-reveal-d2 mt-3 text-sm leading-relaxed text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] sm:text-base">
                Empowering students with strong academics, discipline, and
                modern values from Nursery to Class 12th.
              </p>

              <div className="emphss-mask-reveal-d3 mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-3 lg:justify-start">
                <Link
                  href="/student"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-[#0F2942] px-6 py-2.5 text-sm font-extrabold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#163B5E] hover:shadow-lg active:scale-[0.98]"
                >
                  <span>
                    {student ? "My Student Corner" : "Open Student Corner"}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-amber-400" />
                </Link>

                <Link
                  href="/school-life"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-[#0F2942] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-lg active:scale-[0.98]"
                >
                  <span>Explore School Life</span>
                </Link>
              </div>

              {/* Clean Slide Indicator Dots */}
              <div className="mt-5 flex items-center justify-center gap-2 lg:justify-start">
                {CAMPUS_SLIDES.map((s, idx) => (
                  <button
                    key={s.src}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Show ${s.label}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      idx === activeIdx
                        ? "w-7 bg-amber-400"
                        : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right: Minimal Frosted Glass Highlights Dock (Desktop) */}
            <div className="emphss-mask-reveal-d3 hidden shrink-0 grid-cols-1 gap-2 rounded-2xl border border-white/20 bg-[#0A1E33]/55 p-3.5 text-left backdrop-blur-md lg:grid">
              <div className="border-b border-white/15 pb-2">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Academics
                </p>
                <p className="text-xs font-semibold text-white">
                  Nursery to Class 12th (JKBOSE)
                </p>
              </div>
              <div className="border-b border-white/15 pb-2">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Campus &amp; Care
                </p>
                <p className="text-xs font-semibold text-white">
                  Library • Scenic Campus • Vans
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Digital Portal
                </p>
                <p className="text-xs font-semibold text-white">
                  ID Card • Results • Fee Card
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
