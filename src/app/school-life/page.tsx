import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bus,
  Camera,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ScrollReveal } from "@/components/ScrollReveal";
import {
  CampusScrollStack,
  type CampusCardItem,
} from "@/components/CampusScrollStack";
import { SchoolLifeVideoShowcase } from "@/components/SchoolLifeVideoShowcase";

export const revalidate = 3600;

const CAMPUS_GALLERY: CampusCardItem[] = [
  {
    src: "/school-exterior.jpg",
    title: "Main Campus Building",
    tag: "Main Campus",
    category: "Campus",
    desc: "Clean, disciplined, and welcoming campus environment at Bawli from Nursery to Class 12th.",
  },
  {
    src: "/campus-new-building.jpg",
    title: "Upcoming New Academic Block",
    tag: "Under Construction",
    category: "Campus",
    desc: "Our brand-new modern academic building currently under construction at Bawli — designed for spacious classrooms and future-ready learning.",
    cropBottom: true,
    isUpcoming: true,
  },
  {
    src: "/campus-junior-class.jpg",
    title: "Joyful Primary Classrooms",
    tag: "Primary Wing",
    category: "Classrooms",
    desc: "Bright, cheerful young learners in their EMPHSS uniforms guided by caring teachers in a warm and encouraging classroom.",
  },
  {
    src: "/campus-senior-class.jpg",
    title: "Active Primary Learners",
    tag: "Primary Wing",
    category: "Classrooms",
    desc: "Confident, enthusiastic primary students building strong foundations with dedicated faculty mentorship.",
  },
  {
    src: "/campus-library.jpg",
    title: "School Library & Reading Space",
    tag: "Library",
    category: "Facilities",
    desc: "Quiet reading tables and academic books supporting daily study and board exam preparation.",
  },
  {
    src: "/campus-view.jpg",
    title: "Peaceful Mountain Surroundings",
    tag: "Bawli Valley",
    category: "Campus",
    desc: "A calm, pollution-free valley setting that inspires focus, curiosity, and joyful learning.",
  },
];

const SCHOOL_PILLARS = [
  {
    icon: GraduationCap,
    title: "Strong Academics (Nursery – 12th)",
    desc: "Structured JKBOSE curriculum with regular Unit Tests, Term Exams, and personal teacher guidance.",
  },
  {
    icon: ShieldCheck,
    title: "Discipline & Morning Assembly",
    desc: "Daily prayers, moral values, neat uniform standards, and respectful student culture.",
  },
  {
    icon: Bus,
    title: "Safe School Transport",
    desc: "Dedicated school vans connecting nearby villages with reliable morning and afternoon pickup.",
  },
  {
    icon: Trophy,
    title: "Co-Curricular & Daily Quiz",
    desc: "Interactive Daily Learning Quiz, sports, debates, and annual academic recognition.",
  },
];

export default function SchoolLifePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1">
        {/* Compact, Focused Public Visitor Hero Banner */}
        <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A1E33] via-[#0F2942] to-[#15395B] px-5 py-5 text-white shadow-sm sm:px-8 sm:py-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase">
                  <Sparkles className="h-3 w-3" />
                  EMPHSS Bawli • Since 2003
                </span>
                <h1 className="font-heading mt-2 text-xl font-extrabold tracking-tight sm:text-3xl">
                  Campus &amp; School Life
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  Disciplined classrooms, school library, valley campus, and
                  bright student life from Nursery to Class 12th.
                </p>
              </div>
              <Link
                href="/admissions"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-amber-300 active:scale-[0.98] sm:text-sm"
              >
                <span>Admissions &amp; Enquiry</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>
        </section>

        {/* Featured Hands-On Lab Practical Video (Zero-Lag On-Demand HD Player) */}
        <SchoolLifeVideoShowcase />

        {/* Interactive Scroll-Animated Campus Photo Gallery */}
        <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <div className="mb-4">
            <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-2xl">
              Glimpses of Our Campus
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Tap any photo to zoom — including classrooms, library &amp; our upcoming academic block.
            </p>
          </div>

          <CampusScrollStack items={CAMPUS_GALLERY} />
        </section>

        {/* 4 Pillars of School Life */}
        <ScrollReveal delayMs={60}>
          <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {SCHOOL_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading mt-3.5 text-sm font-extrabold text-[#0F2942]">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </ScrollReveal>

        {/* Coming Soon Gallery Notice */}
        <ScrollReveal delayMs={80}>
          <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50/70 p-6 sm:flex-row sm:items-center sm:p-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-300">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                    Updating Soon
                  </span>
                  <h2 className="font-heading mt-0.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
                    More School Events, Sports &amp; Annual Day Photos Coming Soon
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    We are curating fresh photos of morning assemblies, sports
                    activities, science exhibitions, and prize distributions to
                    showcase right here.
                  </p>
                </div>
              </div>
              <Link
                href="/hall-of-fame"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>View Hall of Fame</span>
              </Link>
            </div>
          </section>
        </ScrollReveal>
      </main>

      <Footer />
    </div>
  );
}
