import { SITE_URL } from "@/lib/site-url";
import Link from "@/components/IntentLink";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Award,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Phone,
  Pin,
  Quote,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HeroSlider } from "@/components/HeroSlider";
import { ApprovedIdBanner } from "@/components/ApprovedIdBanner";
import { ScrollReveal } from "@/components/ScrollReveal";
import { ScrollProgressBar } from "@/components/ScrollProgressBar";
import { DailyLearningSection } from "@/components/DailyLearningSection";
const AcademicWingsShowcase = dynamic(
  () =>
    import("@/components/AcademicWingsShowcase").then(
      (m) => m.AcademicWingsShowcase
    )
);
import {
  getDailyMotivationalQuote,
  getUpcomingAutoHolidays,
} from "@/lib/holidays";
import { getCurrentPrincipalMessage } from "@/lib/principal-messages";
import { parseDateSheetContent } from "@/lib/datesheet-parser";
import { getJkboseJammuNotices } from "@/lib/jkbose";

// 5-minute ISR: notice edits call revalidatePath("/") so changes still
// appear immediately, while repeat visits stop re-rendering on the server
// (saves Vercel Fluid CPU on the free plan).
export const revalidate = 300;

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "EMPHSS School — EMPHSS Bawli",
  alternateName: [
    "EMPHSS",
    "EMPHSS School",
    "EMPHSS Bawli",
    "EMPHSS Bawli School",
    "EMP HSS",
    "English Medium Public Higher Secondary School",
    "English Medium Public Higher Secondary School, Bawli",
  ],
  url: SITE_URL + "/",
};

export default async function HomePage() {
  const now = new Date();
  const [settings, notices, jkboseNotices, autoHolidays] = await Promise.all([
    withFastFallback(
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { currentSession: true },
      }),
      3000,
      null
    ),
    withFastFallback(
      prisma.notice.findMany({
        where: {
          isActive: true,
          category: { not: "Staff Only" },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 6,
        // Never pull attachmentData (large base64) into the homepage render.
        select: {
          id: true,
          title: true,
          content: true,
          isPinned: true,
          createdAt: true,
        },
      }),
      3000,
      []
    ),
    withFastFallback(getJkboseJammuNotices(), 3500, []),
    withFastFallback(getUpcomingAutoHolidays(), 2500, []),
  ]);

  const dailyQuote = getDailyMotivationalQuote();
  const principalMessage = getCurrentPrincipalMessage();
  const currentSession = settings?.currentSession ?? "2026-27";

  return (
    <div className="flex min-h-screen flex-col">
      <ScrollProgressBar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <Navbar />

      <main className="flex-1">
        {/* 1. Static School Introduction Hero */}
        <HeroSlider currentSession={currentSession} />
        <ApprovedIdBanner />

        {/* 1B. Four Quick Actions (2x2 on Mobile, 1x4 Row on Desktop) */}
        <section
          aria-label="Quick Actions"
          className="mx-auto max-w-6xl px-4 pt-3 pb-4 sm:px-6"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            <Link
              href="/results"
              className="group flex min-h-[88px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs active:scale-[0.99] sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <Award className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
              </div>
              <div className="mt-2.5">
                <span className="font-heading block text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                  Exam Results
                </span>
                <span className="mt-0.5 block text-[11px] leading-tight font-medium text-slate-500 sm:text-xs">
                  Marks cards &amp; lookup
                </span>
              </div>
            </Link>

            <Link
              href="/student"
              className="group flex min-h-[88px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs active:scale-[0.99] sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <CreditCard className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
              </div>
              <div className="mt-2.5">
                <span className="font-heading block text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                  My ID Card
                </span>
                <span className="mt-0.5 block text-[11px] leading-tight font-medium text-slate-500 sm:text-xs">
                  Digital student card
                </span>
              </div>
            </Link>

            <Link
              href="/register"
              className="group flex min-h-[88px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs active:scale-[0.99] sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <UserPlus className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
              </div>
              <div className="mt-2.5">
                <span className="font-heading block text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                  Student Registration
                </span>
                <span className="mt-0.5 block text-[11px] leading-tight font-semibold text-amber-800 sm:text-xs">
                  For current students
                </span>
              </div>
            </Link>

            <Link
              href="/#notices"
              className="group flex min-h-[88px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs active:scale-[0.99] sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <Bell className="h-4 w-4" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F2942]" />
              </div>
              <div className="mt-2.5">
                <span className="font-heading block text-[13px] leading-snug font-extrabold text-[#0F2942] sm:text-sm">
                  Notices
                </span>
                <span className="mt-0.5 block text-[11px] leading-tight font-medium text-slate-500 sm:text-xs">
                  Official announcements
                </span>
              </div>
            </Link>
          </div>
        </section>

        {/* 2. Digital Notice Board (Actual Notices Only) */}
        <section
          id="notices"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-2 pb-4 sm:px-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-xl font-extrabold text-[#0F2942] sm:text-2xl">
                  Digital Notice Board
                </h2>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Latest announcements &amp; updates from EMPHSS Bawli
                </p>
              </div>
            </div>
          </div>

          {autoHolidays.length === 0 &&
          notices.length === 0 &&
          jkboseNotices.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/80 to-white p-5 shadow-xs sm:p-7">
              <div className="flex items-start gap-3">
                <Quote className="mt-1 h-7 w-7 shrink-0 text-amber-500" />
                <div>
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-bold text-amber-800">
                    Thought for the Day • EMPHSS Students
                  </span>
                  <p className="font-heading mt-2 text-base leading-relaxed font-bold text-[#0F2942] sm:text-lg">
                    &ldquo;{dailyQuote.quote}&rdquo;
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-slate-500">
                    — {dailyQuote.author}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`mt-4 grid gap-4 ${
                autoHolidays.length + notices.length + jkboseNotices.length === 1
                  ? "grid-cols-1"
                  : "md:grid-cols-2"
              }`}
            >
              {autoHolidays.map((h) => {
                const [y, m, d] = h.date.split("-");
                const formattedDate = `${d}-${m}-${y}`;
                return (
                  <article
                    key={`${h.date}-${h.title}`}
                    className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                        Holiday
                      </span>
                      <span className="text-xs font-semibold text-rose-700">
                        {h.label} ({formattedDate})
                      </span>
                    </div>
                    <h3 className="font-heading mt-2.5 text-sm font-bold text-[#0F2942] sm:text-base">
                      {h.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      {h.description}
                    </p>
                  </article>
                );
              })}
              {notices.map((notice) => {
                return (
                  <article
                    key={notice.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition-all hover:shadow-md sm:p-5 ${
                      notice.isPinned
                        ? "border-amber-300 ring-1 ring-amber-200/60"
                        : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          {notice.isPinned && <Pin className="h-3 w-3" />}
                          Official Notice
                        </span>
                        <span className="text-xs font-medium text-slate-400">
                          {new Date(notice.createdAt)
                            .toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })
                            .replace(/\//g, "-")}
                        </span>
                      </div>
                      <h3 className="font-heading mt-2.5 text-sm font-bold text-[#0F2942] sm:text-base">
                        {notice.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {(() => {
                          const ds = parseDateSheetContent(notice.content);
                          if (ds) {
                            const firstCls = ds.classes[0]?.className;
                            const lastCls = ds.classes[ds.classes.length - 1]?.className;
                            return `Official Date Sheet (Classes ${firstCls} to ${lastCls}) • Timing: ${ds.timing} • Tap "Read Full Notice" to view the complete schedule.`;
                          }
                          return notice.content;
                        })()}
                      </p>
                    </div>

                    <div className="mt-3.5 border-t border-slate-100 pt-3">
                      <Link
                        href={`/notices/${notice.id}`}
                        className="group relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-white px-4 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F2942] hover:text-amber-300 hover:shadow-md active:scale-95"
                      >
                        <span>Read Full Notice</span>
                        <ArrowRight className="h-3.5 w-3.5 text-amber-600 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-amber-300" />
                      </Link>
                    </div>
                  </article>
                );
              })}

              {/* Automatic Official JKBOSE Jammu Division Board Updates */}
              {jkboseNotices.map((jb) => (
                <article
                  key={jb.id}
                  className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-sky-50/40 p-4 shadow-xs transition-all hover:shadow-md sm:p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-900">
                        {jb.tag}
                      </span>
                      <span className="text-[11px] font-bold text-sky-700">
                        Official JKBOSE Update
                      </span>
                    </div>
                    <h3 className="font-heading mt-2.5 text-sm font-bold text-[#0F2942] sm:text-base">
                      {jb.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      Official circular issued by the Jammu &amp; Kashmir Board
                      of School Education (JKBOSE • Jammu Division).
                    </p>
                  </div>

                  <div className="mt-3.5 border-t border-sky-200/60 pt-3">
                    <a
                      href={jb.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3.5 py-2 text-xs font-bold text-[#0F2942] transition-colors hover:bg-sky-100/70"
                    >
                      Open Official JKBOSE Notice
                      <ArrowRight className="h-3.5 w-3.5 text-sky-600" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 3. From the Principal's Desk (Auto-Rotates Every 2 Days) */}
        <ScrollReveal variant="left">
          <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
            <div
              aria-hidden="true"
              className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-[#0F2942] via-amber-400 to-[#0F2942]"
            />
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
              <div className="max-w-3xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                  Principal&apos;s Message • EMPHSS Bawli
                </span>
                <h2 className="font-heading mt-1.5 text-xl font-extrabold text-[#0F2942] sm:text-2xl">
                  From the Principal&apos;s Desk
                </h2>
                <div className="mt-3 flex items-start gap-2.5 sm:gap-3">
                  <Quote className="mt-1 h-5 w-5 shrink-0 text-amber-500 sm:h-6 sm:w-6" />
                  <div>
                    <span className="inline-flex items-center rounded-full bg-[#0F2942]/8 px-2.5 py-0.5 text-[10.5px] font-bold text-[#0F2942]">
                      {principalMessage.category}
                    </span>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 sm:text-base">
                      &ldquo;{principalMessage.message}&rdquo;
                    </p>
                    {principalMessage.reference && (
                      <p className="mt-1 text-[11px] font-semibold text-amber-700">
                        — {principalMessage.reference}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-5 flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 sm:inline-flex sm:p-3.5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-slate-100 shadow-2xs sm:h-20 sm:w-20">
                    <Image
                      src="/principal-kafayat.jpg"
                      alt="Mr. Kafayat Hussain, Principal, EMPHSS Bawli"
                      width={80}
                      height={80}
                      sizes="80px"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 border-l-2 border-amber-400 pl-3">
                    <p className="font-heading text-sm font-bold text-[#0F2942] sm:text-base">
                      Mr. Kafayat Hussain
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 sm:text-xs">
                      Principal •{" "}
                      <span className="font-semibold text-[#0F2942]">
                        English Medium Public Higher Secondary School, Bawli
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <Link
                href="/principal"
                className="group relative inline-flex w-full shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-white px-5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F2942] hover:text-amber-300 hover:shadow-md active:scale-95 sm:w-auto md:self-center"
              >
                <span className="relative z-10">Read Full Message</span>
                <ArrowRight className="relative z-10 h-4 w-4 text-amber-600 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-amber-300" />
              </Link>
            </div>
          </div>
        </section>

        </ScrollReveal>

        {/* 4. Student Daily Learning Corner & Live Quiz Champions (High-Engagement Daily Position Below Principal's Desk) */}
        <ScrollReveal variant="right" delayMs={50}>
          <DailyLearningSection />
        </ScrollReveal>

        {/* 5. Single-Card Animated Academic Wings & Campus Showcase (Space-Saving on Mobile) */}
        <ScrollReveal variant="scale" delayMs={50}>
          <div id="school-life" className="scroll-mt-20">
            <AcademicWingsShowcase />
          </div>
        </ScrollReveal>

        {/* 5. Simple 3-Step Guide for Parents & Students */}
        <ScrollReveal variant="up" delayMs={50}>
          <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-7">
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  <Sparkles className="h-3 w-3" />
                  Easy for Students &amp; Parents
                </span>
                <h2 className="font-heading mt-1.5 text-lg font-bold text-[#0F2942] sm:text-2xl">
                  3 Simple Steps to Register
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                  You&apos;ll receive your Student ID as soon as you submit the
                  form. Your ID card will be available after your class teacher
                  approves your registration.
                </p>
              </div>
              <Link
                href="/register"
                className="hidden shrink-0 items-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] sm:inline-flex sm:text-sm"
              >
                Start Registration
                <ArrowRight className="h-4 w-4 text-amber-400" />
              </Link>
            </div>

            <div className="mt-4 grid gap-2.5 sm:mt-5 sm:gap-4 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Submit Form & Get Student ID",
                  desc: "Fill student & parent details, upload a clear photo, and receive your Student ID immediately upon submitting.",
                  icon: Camera,
                },
                {
                  step: "02",
                  title: "Class Teacher Approval",
                  desc: "Your class teacher reviews and approves your submitted registration details.",
                  icon: ShieldCheck,
                },
                {
                  step: "03",
                  title: "Download Your ID Card",
                  desc: "Your digital ID card becomes available to view and download after class teacher approval.",
                  icon: CheckCircle2,
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 md:block md:p-5"
                  >
                    <div className="flex shrink-0 items-center gap-2 md:justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2942] font-heading text-xs font-bold text-amber-400 md:h-auto md:w-auto md:bg-transparent md:text-xl md:text-amber-500">
                        {s.step}
                      </span>
                      <div className="hidden h-8 w-8 items-center justify-center rounded-lg bg-white text-[#0F2942] shadow-xs md:flex">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-sm font-bold text-[#0F2942] md:mt-2.5 md:text-base">
                        {s.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600 md:mt-1 md:text-sm">
                        {s.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <Link
              href="/register"
              className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#163B5E] sm:hidden"
            >
              Start Registration
              <ArrowRight className="h-4 w-4 text-amber-400" />
            </Link>
          </div>
          </section>
        </ScrollReveal>

        {/* 6. School Helpdesk & Official Contacts */}
        <ScrollReveal variant="left" delayMs={50}>
          <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
            <div className="mb-4 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#0F2942] sm:text-2xl">
                  School Helpdesk &amp; Official Contacts
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Parents &amp; students can directly tap to call for admissions,
                  fees, or record corrections.
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                Mon–Sat • 9:00 AM – 2:00 PM
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  role: "Principal",
                  name: "Mr. Kafayat Hussain",
                  phone: "+91 91032 14843",
                  tel: "+919103214843",
                },
                {
                  role: "Accountant (Fee Section)",
                  name: "Mr. Aqib Abbas Bhatti",
                  phone: "+91 91496 36385",
                  tel: "+919149636385",
                },
                {
                  role: "Record Section",
                  name: "Mr. Khalid Latief",
                  phone: "+91 70062 78350",
                  tel: "+917006278350",
                },
              ].map((c) => (
                <a
                  key={c.role}
                  href={`tel:${c.tel}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition-all hover:border-[#0F2942]/30 hover:bg-white hover:shadow-sm active:scale-[0.99] sm:p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400 transition-transform group-hover:scale-105">
                      <Phone className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold tracking-wider text-amber-700 uppercase">
                        {c.role}
                      </p>
                      <p className="truncate text-sm font-bold text-[#0F2942]">
                        {c.name}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {c.phone}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#0F2942]/8 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942] transition-colors group-hover:bg-[#0F2942] group-hover:text-amber-300">
                    Call
                  </span>
                </a>
              ))}
            </div>

            <div className="mt-4 flex flex-col items-stretch justify-between gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
              <p className="text-xs font-medium text-slate-500">
                Need directions to EMPHSS Bawli or full office details?
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-2xs transition-colors hover:bg-[#163B5E] active:scale-[0.98]"
              >
                <span>View Campus Map &amp; Contact</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          </section>
        </ScrollReveal>

        {/* 7. Bottom CTA */}
        <ScrollReveal variant="scale" delayMs={50}>
          <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-[#0F2942] p-6 text-white shadow-lg sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="font-heading text-xl font-extrabold sm:text-2xl">
                Haven&apos;t Submitted Your Student Profile Yet?
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                All students from Nursery to Class 12th can submit their profile
                and photo online in minutes.
              </p>
            </div>
            <Link
              href="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-[#0F2942] shadow-md hover:bg-amber-400"
            >
              Fill Student Form Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          </section>
        </ScrollReveal>
      </main>

      <Footer />
    </div>
  );
}
