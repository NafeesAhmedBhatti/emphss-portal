import { SITE_URL } from "@/lib/site-url";
import Link from "@/components/IntentLink";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Bus,
  Clock,
  GraduationCap,
  Phone,
  Pin,
  Quote,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HeroSlider } from "@/components/HeroSlider";
import { ApprovedIdBanner } from "@/components/ApprovedIdBanner";
import { SchoolStatsShowcase } from "@/components/SchoolStatsShowcase";
import { CampusLifePreview } from "@/components/CampusLifePreview";
import { ScrollReveal } from "@/components/ScrollReveal";
import { ScrollProgressBar } from "@/components/ScrollProgressBar";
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

      <main className="flex-1 space-y-6 pb-12 sm:space-y-8">
        {/* 1. School Introduction Hero */}
        <div>
          <HeroSlider currentSession={currentSession} />
          <ApprovedIdBanner />
        </div>

        {/* 2. Royal Navy & Gold Live Animated School Highlights (700+, 9+, 25+, 23+ Years Est. 2003) */}
        <SchoolStatsShowcase />

        {/* 3. Explore School Life & Animated Campus Photo Gallery */}
        <CampusLifePreview />

        {/* 4. From the Principal's Desk (Moved Up — Builds Immediate Parent Trust After Campus Visuals) */}
        <ScrollReveal variant="left">
          <section className="mx-auto max-w-6xl px-4 sm:px-6">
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
                    <p className="mt-1.5 text-justify text-sm leading-relaxed text-slate-700 sm:text-base">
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

        {/* 5. Why Families Choose EMPHSS Bawli & Hall of Fame Spotlight */}
        <ScrollReveal variant="up" delayMs={40}>
          <section className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-[#FFFDF7] via-white to-[#F8FAFC] p-5 shadow-xs sm:p-7">
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-[#0F2942] via-amber-400 to-[#0F2942]"
              />

              <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-end">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1 text-[11px] font-extrabold text-[#0F2942]">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    Trusted Since 2003 • JKBOSE Affiliated
                  </span>
                  <h2 className="font-heading mt-2 text-xl font-extrabold tracking-tight text-[#0F2942] sm:text-2xl">
                    Why Families Choose EMPHSS
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                    A balanced blend of disciplined JKBOSE academics, experienced
                    faculty, safe school transport, and transparent digital
                    parent care.
                  </p>
                </div>
                <Link
                  href="/hall-of-fame"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4.5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition-all hover:-translate-y-0.5 hover:bg-amber-300 active:scale-[0.98] sm:text-sm"
                >
                  <Trophy className="h-4 w-4 shrink-0" />
                  <span>View Hall of Fame</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                {[
                  {
                    step: "01",
                    title: "JKBOSE Academics",
                    desc: "Structured classes from Nursery to Class 12th with Science & Arts streams and consistent board toppers.",
                    icon: GraduationCap,
                    badge: "Nursery – 12th",
                  },
                  {
                    step: "02",
                    title: "Safe Transport",
                    desc: "9+ dedicated school van routes connecting Bawli and nearby villages with reliable doorstep care.",
                    icon: Bus,
                    badge: "9+ Van Routes",
                  },
                  {
                    step: "03",
                    title: "Smart Digital Campus",
                    desc: "Instant digital attendance, homework diary, online marks cards, fee receipts, and parent alerts.",
                    icon: ShieldCheck,
                    badge: "100% Connected",
                  },
                  {
                    step: "04",
                    title: "Discipline & Values",
                    desc: "25+ dedicated teachers focused on character building, library habits, computer skills, and personal care.",
                    icon: BookOpen,
                    badge: "Est. 2003",
                  },
                ].map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.title}
                      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0F2942]/35 hover:shadow-md"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute top-0 right-0 left-0 h-[2.5px] bg-gradient-to-r from-[#0F2942] via-amber-400 to-transparent opacity-75 transition-opacity group-hover:opacity-100"
                      />
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 ring-2 ring-amber-400/25">
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                            {pillar.badge}
                          </span>
                        </div>
                        <div className="mt-3.5 flex items-baseline gap-1.5">
                          <span className="font-heading text-[11px] font-extrabold text-amber-600">
                            {pillar.step}
                          </span>
                          <h3 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-[15px]">
                            {pillar.title}
                          </h3>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {pillar.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </ScrollReveal>

        {/* 6. Academic Wings Showcase */}
        <ScrollReveal variant="scale" delayMs={40}>
          <div id="school-life" className="scroll-mt-20">
            <AcademicWingsShowcase />
          </div>
        </ScrollReveal>

        {/* 7. Official Notice Board & JKBOSE Updates (Single Clean Unified Card) */}
        <section
          id="notices"
          className="mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6"
        >
          {(() => {
            const totalActiveNotices =
              autoHolidays.length + notices.length + jkboseNotices.length;
            return (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                      <Bell className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-2xl">
                        Official Notice Board
                      </h2>
                      <p className="text-xs text-slate-500 sm:text-sm">
                        Latest school circulars, holidays &amp; JKBOSE updates
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {totalActiveNotices > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {totalActiveNotices} Active
                      </span>
                    )}
                    <Link
                      href="/notices"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-[#0F2942] transition-colors hover:border-[#0F2942]/30 hover:bg-[#0F2942] hover:text-amber-300"
                    >
                      <span>All Notices</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {totalActiveNotices === 0 ? (
                  <div className="pt-4">
                    <p className="flex items-center gap-2 text-xs font-semibold text-slate-500 sm:text-[13px]">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      <span>
                        No new school circulars today — classes are running on
                        regular schedule.
                      </span>
                    </p>

                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-[0.14em] text-amber-700 uppercase">
                        <Quote className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>Thought for the Day</span>
                      </p>
                      <div className="mt-2.5 border-l-2 border-amber-400 pl-3.5 sm:pl-4">
                        <p className="font-sans text-justify text-[13.5px] leading-[1.75] font-normal text-slate-700 sm:text-[15px]">
                          &ldquo;{dailyQuote.quote}&rdquo;
                        </p>
                        <p className="mt-2 text-xs font-semibold text-[#0F2942]/80">
                          — {dailyQuote.author}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`mt-4 grid gap-3.5 sm:gap-4 ${
                      totalActiveNotices === 1 ? "grid-cols-1" : "md:grid-cols-2"
                    }`}
                  >
                {autoHolidays.map((h) => {
                  const [y, m, d] = h.date.split("-");
                  const formattedDate = `${d}-${m}-${y}`;
                  return (
                    <article
                      key={`${h.date}-${h.title}`}
                      className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 sm:p-5"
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
                      <p className="mt-1 text-justify text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {h.description}
                      </p>
                    </article>
                  );
                })}
                {notices.map((notice) => {
                  return (
                    <article
                      key={notice.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-slate-50/60 p-4 transition-all hover:bg-white hover:shadow-sm sm:p-5 ${
                        notice.isPinned
                          ? "border-amber-300 ring-1 ring-amber-200/60"
                          : "border-slate-200/90"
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

                      <div className="mt-3.5 border-t border-slate-200/70 pt-3">
                        <Link
                          href={`/notices/${notice.id}`}
                          className="group relative inline-flex items-center gap-1.5 overflow-hidden rounded-xl border-2 border-[#0F2942] bg-white px-4 py-2 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0F2942] hover:text-amber-300 hover:shadow-md active:scale-95"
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
                    className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-sky-50/40 p-4 transition-all hover:shadow-sm sm:p-5"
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
              </div>
            );
          })()}
        </section>

        {/* 8. School Helpdesk & Official Contacts */}
        <ScrollReveal variant="left" delayMs={40}>
          <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
            <div className="mb-4 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#0F2942] sm:text-2xl">
                  School Helpdesk &amp; Official Contacts
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Respected parents &amp; families are warmly welcome to call us
                  directly for admissions, transport, or any school guidance.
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

        {/* 9. Bottom Admissions & Campus Enquiry CTA */}
        <ScrollReveal variant="scale" delayMs={40}>
          <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-br from-[#0B1E30] via-[#0F2942] to-[#163B5E] p-6 text-white shadow-lg sm:p-8">
            <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-0.5 text-[10.5px] font-extrabold tracking-wider text-amber-300 uppercase">
                  <Award className="h-3 w-3" />
                  Admissions &amp; Campus Enquiry
                </span>
                <h2 className="font-heading mt-2 text-xl font-extrabold sm:text-2xl">
                  Give Your Child a Strong Start at EMPHSS Bawli
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  Submit an online admission or campus enquiry for Nursery to
                  Class 12th — our school office will personally guide you
                  through admissions, transport routes, and campus visits.
                </p>
              </div>
              <Link
                href="/admissions"
                className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-[#0F2942] shadow-md transition-all hover:bg-amber-300 active:scale-[0.98] sm:w-auto"
              >
                <span>Admissions &amp; Enquiry</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-4 text-xs text-slate-300">
              <span>Already an EMPHSS Bawli student or parent?</span>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/student"
                  className="font-bold text-amber-300 underline-offset-4 hover:underline"
                >
                  Open Student Corner →
                </Link>
                <span aria-hidden="true" className="text-white/30">
                  •
                </span>
                <Link
                  href="/register"
                  className="font-semibold text-white/90 underline-offset-4 hover:text-amber-200 hover:underline"
                >
                  Register Student ID
                </Link>
              </div>
            </div>
          </div>
          </section>
        </ScrollReveal>
      </main>

      <Footer />
    </div>
  );
}
