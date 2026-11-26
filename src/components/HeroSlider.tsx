"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Bus,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

interface HeroSliderProps {
  currentSession: string;
}

interface LoggedInStudentHero {
  referenceId: string;
  studentName: string;
  currentClass: string;
  rollNumber?: number;
  photoData: string | null;
  status: string;
}

interface LoggedInTeacherHero {
  teacherCode: string;
  fullName: string;
  roleSummary: string;
  qualification: string;
  formTeacherClass: string | null;
  photoData: string | null;
}

const DEFAULT_SLIDES = [
  {
    badge: "Nursery / LKG to Class 12th",
    title: "English Medium Public Higher Secondary School, Bawli",
    subtitle:
      "Empowering students with strong academics, discipline, and modern values. Complete your digital student profile in 2 minutes from any mobile phone.",
    accent: "from-[#0F2942] via-[#153A5B] to-[#0B1E30]",
    highlightLabel: "Digital Admission & Record Portal",
    icon: GraduationCap,
    isPersonalized: false,
  },
  {
    badge: "Safe & Organized Transport",
    title: "Local & School Transport Covering Bawli & Surrounding Areas",
    subtitle:
      "Whether your child commutes locally or by school van/bus, keep your transport route and parent contact details up to date in our official school register.",
    accent: "from-[#122D48] via-[#1C476D] to-[#0F2942]",
    highlightLabel: "Village & Route Tracking Ready",
    icon: Bus,
    isPersonalized: false,
  },
  {
    badge: "Instant Digital Profile Card",
    title: "One-Time Student Form with Automatic Class Progression",
    subtitle:
      "Upload a student photo, verify all details in the preview pop-up, and receive your official EMPHSS Student ID Card immediately.",
    accent: "from-[#0D2338] via-[#183E61] to-[#112A42]",
    highlightLabel: "Smart Session Promotion System",
    icon: ShieldCheck,
    isPersonalized: false,
  },
];

export function HeroSlider({ currentSession }: HeroSliderProps) {
  const [active, setActive] = useState(0);
  const [student, setStudent] = useState<LoggedInStudentHero | null>(null);
  const [teacher, setTeacher] = useState<LoggedInTeacherHero | null>(null);

  useEffect(() => {
    let mounted = true;
    function loadLoggedIdentity() {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      fetch("/api/students/me", {
        cache: "no-store",
        headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
      })
        .then((res) => res.json())
        .then((data) => {
          if (!mounted) return;
          if (data.student) {
            if (typeof window !== "undefined") {
              window.localStorage.setItem("emphss_has_student", "1");
              if (data.studentToken) {
                window.localStorage.setItem(
                  "emphss_student_token",
                  data.studentToken
                );
              }
            }
            setStudent({
              referenceId: data.student.referenceId,
              studentName: data.student.studentName,
              currentClass: data.student.currentClass,
              rollNumber: data.student.rollNumber,
              photoData: data.student.photoData,
              status: data.student.status,
            });
            setActive(0);
          } else {
            setStudent(null);
          }
        })
        .catch(() => {});

      fetch("/api/teachers/me", { cache: "no-store" })
        .then((res) => res.json())
        .then((data) => {
          if (!mounted) return;
          if (data.teacher) {
            setTeacher(data.teacher);
            setActive(0);
          } else {
            setTeacher(null);
          }
        })
        .catch(() => {});
    }

    loadLoggedIdentity();
    window.addEventListener("emphss-student-auth", loadLoggedIdentity);
    return () => {
      mounted = false;
      window.removeEventListener("emphss-student-auth", loadLoggedIdentity);
    };
  }, []);

  const slides = useMemo(() => {
    const customSlides = [];
    if (teacher) {
      const isPrin =
        /\bprincipal\b/i.test(teacher.roleSummary || "") &&
        !/\bvice\s*principal\b/i.test(teacher.roleSummary || "");
      customSlides.push({
        badge: `${
          isPrin ? "Head of Institution" : teacher.roleSummary || "Faculty"
        }${
          teacher.formTeacherClass
            ? ` • Form Teacher: Class ${teacher.formTeacherClass}`
            : ""
        } • ${teacher.teacherCode}`,
        title: teacher.fullName,
        subtitle: isPrin
          ? "Welcome to your Official EMPHSS Bawli Principal & Executive Portal! Monitor school records, faculty logins, and digital IDs anytime."
          : "Welcome back to your Official EMPHSS Bawli Faculty Workspace! Your digital Faculty ID Card, class approvals, and award rolls are ready.",
        accent: isPrin
          ? "from-[#061423] via-[#0F2942] to-[#3B2806]"
          : "from-[#071829] via-[#0F2942] to-[#163B5E]",
        highlightLabel: `${
          isPrin ? "Principal" : "Verified Faculty"
        } • ${teacher.teacherCode}`,
        icon: isPrin ? Award : UserCheck,
        isPersonalized: true,
        personKind: isPrin ? ("principal" as const) : ("teacher" as const),
      });
    }
    if (student) {
      customSlides.push({
        badge: `Class ${student.currentClass}${
          student.rollNumber ? ` • Roll No. ${student.rollNumber}` : ""
        } • ${student.referenceId}`,
        title: student.studentName,
        subtitle:
          "Welcome back to your official EMPHSS Bawli Digital Portal! Your student profile and official Digital ID Card are ready anytime.",
        accent: "from-[#0B1E30] via-[#0F2942] to-[#183E61]",
        highlightLabel: `Verified Student • ${student.referenceId}`,
        icon: UserCheck,
        isPersonalized: true,
        personKind: "student" as const,
      });
    }
    return [...customSlides, ...DEFAULT_SLIDES];
  }, [student, teacher]);

  const safeIndex = active % slides.length;
  const slide = slides[safeIndex];
  const SlideIcon = slide.icon;

  useEffect(() => {
    // Give the first card (especially the personalized student welcome card) 1.5s extra display time
    const delayMs = safeIndex === 0 ? 7200 : 5500;
    const timer = setTimeout(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [safeIndex, slides.length]);

  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto max-w-6xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
        {/* Outer Animated Colorful Conic-Gradient Glowing Ring around the Hero Card */}
        <div className="relative overflow-hidden rounded-[28px] p-[3px] shadow-2xl">
          {/* Continuous 360-degree colorful rotating border aura */}
          <div
            aria-hidden="true"
            className="emphss-ring-spin-slow pointer-events-none absolute -inset-[120%] bg-[conic-gradient(from_0deg,#f59e0b_0deg,#10b981_75deg,#38bdf8_155deg,#a855f7_235deg,#ec4899_295deg,#fbbf24_360deg)] opacity-90"
          />

          <div
            className={`relative overflow-hidden rounded-[25px] bg-gradient-to-br ${slide.accent} p-6 text-white transition-colors duration-500 sm:p-10 lg:p-12`}
          >
            {/* Floating animated colorful ambient orbs inside hero */}
            <div className="emphss-float pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl" />
            <div className="emphss-float-delayed pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="emphss-twinkle pointer-events-none absolute top-8 right-1/3 h-2.5 w-2.5 rounded-full bg-amber-300/70 shadow-[0_0_12px_#fbbf24]" />
            <div className="emphss-twinkle pointer-events-none absolute bottom-12 left-1/3 h-2 w-2 rounded-full bg-emerald-300/70 shadow-[0_0_12px_#34d399]" />

            <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
              <div
                key={safeIndex}
                className="emphss-rise flex flex-col items-center text-center lg:col-span-8 lg:items-start lg:text-left"
              >
                <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-amber-300 backdrop-blur-sm sm:gap-2 sm:px-3.5 sm:text-xs">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="whitespace-nowrap">
                    Session {currentSession}
                  </span>
                  <span className="text-white/40">•</span>
                  <span className="text-white">{slide.badge}</span>
                </div>

                {slide.isPersonalized &&
                "personKind" in slide &&
                (slide.personKind === "principal" ||
                  slide.personKind === "teacher") &&
                teacher ? (
                  <h1 className="font-heading mt-3.5 text-2xl leading-snug font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                    <span className="emphss-wave mr-2">👋</span>
                    {slide.personKind === "principal"
                      ? "Welcome, Principal "
                      : "Welcome to EMPHSS Faculty, "}
                    <span className="emphss-shimmer-text block sm:inline">
                      {teacher.fullName}!
                    </span>
                  </h1>
                ) : slide.isPersonalized && student ? (
                  <h1 className="font-heading mt-3.5 text-2xl leading-snug font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                    <span className="emphss-wave mr-2">👋</span>
                    Welcome to EMPHSS,{" "}
                    <span className="emphss-shimmer-text block sm:inline">
                      {student.studentName}!
                    </span>
                  </h1>
                ) : (
                  <h1 className="font-heading mt-3.5 text-xl leading-snug font-bold tracking-tight text-white sm:text-3xl lg:text-[34px]">
                    {slide.title}
                  </h1>
                )}

                <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-slate-200 sm:text-base">
                  {slide.subtitle}
                </p>

                <div className="mt-5 flex w-full flex-col gap-2.5 sm:mt-6 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                  {slide.isPersonalized &&
                  "personKind" in slide &&
                  (slide.personKind === "principal" ||
                    slide.personKind === "teacher") ? (
                    <>
                      <Link
                        href="/teacher/dashboard"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0F2942] shadow-lg shadow-amber-500/25 transition-all hover:bg-amber-400 active:scale-[0.98]"
                      >
                        <CreditCard className="h-4 w-4" />
                        {slide.personKind === "principal"
                          ? "Open Principal Portal & ID"
                          : "Open My Faculty Portal & ID"}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/#notices"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                      >
                        View Notice Board
                      </Link>
                    </>
                  ) : slide.isPersonalized ? (
                    <>
                      <Link
                        href="/student"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0F2942] shadow-lg shadow-amber-500/25 transition-all hover:bg-amber-400 active:scale-[0.98]"
                      >
                        <CreditCard className="h-4 w-4" />
                        Open My Digital ID Card
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/#notices"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                      >
                        View Notice Board
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/register"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-[#0F2942] shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-[0.98]"
                      >
                        Fill Student Profile Form
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/student"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                      >
                        <CreditCard className="h-4 w-4 text-amber-300" />
                        Download My ID Card
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {/* Right visual card */}
              <div className="hidden lg:col-span-4 lg:flex lg:justify-end">
                <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
                  <div className="flex items-center gap-3.5">
                    {slide.isPersonalized &&
                    "personKind" in slide &&
                    (slide.personKind === "principal" ||
                      slide.personKind === "teacher") &&
                    teacher?.photoData ? (
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400 shadow-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={teacher.photoData}
                          alt={teacher.fullName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : slide.isPersonalized && student?.photoData ? (
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400 shadow-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={student.photoData}
                          alt={student.studentName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-md">
                        <SlideIcon className="h-8 w-8" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
                        EMPHSS Bawli
                      </p>
                      <p className="font-heading mt-0.5 truncate text-base font-bold text-white">
                        {slide.highlightLabel}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-white/15 pt-4 text-xs text-slate-200">
                    {slide.isPersonalized &&
                    "personKind" in slide &&
                    (slide.personKind === "principal" ||
                      slide.personKind === "teacher") &&
                    teacher ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span>Faculty Name</span>
                          <span className="max-w-[140px] truncate font-bold text-amber-300">
                            {teacher.fullName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Designation</span>
                          <span className="max-w-[140px] truncate font-semibold text-white">
                            {teacher.roleSummary || "Teaching Faculty"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Qualification</span>
                          <span className="font-semibold text-emerald-300">
                            {teacher.qualification}
                          </span>
                        </div>
                      </>
                    ) : slide.isPersonalized && student ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span>Student Name</span>
                          <span className="max-w-[140px] truncate font-bold text-amber-300">
                            {student.studentName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Class &amp; Roll</span>
                          <span className="font-semibold text-white">
                            {student.currentClass}
                            {student.rollNumber
                              ? ` (Roll #${student.rollNumber})`
                              : ""}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Status</span>
                          <span className="font-semibold text-emerald-300">
                            {student.status}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span>Classes</span>
                          <span className="font-semibold text-white">
                            Nursery – 12th
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Medium</span>
                          <span className="font-semibold text-white">
                            English Medium
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Location</span>
                          <span className="font-semibold text-white">
                            Bawli
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Slider Controls */}
            <div className="relative z-10 mt-7 flex items-center justify-between border-t border-white/10 pt-4">
              <div className="flex items-center gap-2">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setActive(idx)}
                    className={`h-2 rounded-full transition-all ${
                      safeIndex === idx
                        ? "w-8 bg-amber-400"
                        : "w-2 bg-white/35 hover:bg-white/60"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() =>
                    setActive(
                      (prev) => (prev - 1 + slides.length) % slides.length
                    )
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() =>
                    setActive((prev) => (prev + 1) % slides.length)
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
