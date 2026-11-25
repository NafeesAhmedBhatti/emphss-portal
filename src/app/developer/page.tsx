import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PortalRatingCard } from "@/components/PortalRatingCard";

export const dynamic = "force-dynamic";

export default async function DeveloperPage() {
  const [session, ratingAgg] = await Promise.all([
    getSession(),
    withFastFallback(
      prisma.portalRating.aggregate({
        _avg: { stars: true },
        _count: { stars: true },
      }),
      2000,
      { _avg: { stars: null }, _count: { stars: 0 } }
    ),
  ]);

  const initialAverage = ratingAgg._avg.stars
    ? Number(ratingAgg._avg.stars.toFixed(1))
    : 0;
  const initialTotal = ratingAgg._count.stars ?? 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Executive Hero Card with Real Portrait */}
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#153A5B] to-[#0B1E30] p-6 text-white shadow-xl sm:p-10">
            <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-left">
              <div className="h-32 w-32 shrink-0 overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-white shadow-xl sm:h-36 sm:w-36">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/nafees.jpg"
                  alt="Nafees Ahmed Bhatti"
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="flex-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Portal Architect &amp; CS Faculty
                </div>
                <h1 className="font-heading mt-2.5 text-2xl font-bold sm:text-3xl">
                  Nafees Ahmed Bhatti
                </h1>
                <p className="mt-1 text-sm font-medium text-amber-200 sm:text-base">
                  AI Engineer &amp; Full-Stack Developer • CS Faculty, EMPHSS
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                  <a
                    href="https://nafeesbhatti.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#0F2942] shadow-md transition-all hover:bg-amber-400"
                  >
                    Visit Full Portfolio
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  {session?.role === "teacher" && (
                    <Link
                      href="/teacher/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-white/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-white/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to Teacher Portal
                    </Link>
                  )}
                  {session?.role === "admin" && (
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-white/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-white/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back to Admin Portal
                    </Link>
                  )}
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to EMPHSS Home
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Concise School-Focused Introduction */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <h2 className="font-heading text-lg font-bold text-[#0F2942]">
              About the Creator
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              I&apos;m an{" "}
              <strong className="text-[#0F2942]">
                AI Engineer and Full-Stack Developer
              </strong>{" "}
              building LLM-powered systems and modern web applications in
              TypeScript, Next.js, Python, and PostgreSQL—alongside teaching
              Computer Science at{" "}
              <strong className="text-[#0F2942]">EMPHSS Bawli</strong>. I
              designed and engineered this portal end-to-end so students,
              parents, and staff can manage Digital IDs, notices, and academic
              records from any device.
            </p>
            <p className="mt-3 text-xs text-slate-500 sm:text-sm">
              Want to see my engineering work, AI projects, and full technical
              background? Visit my{" "}
              <a
                href="https://nafeesbhatti.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0F2942] underline decoration-amber-400 underline-offset-4 hover:text-amber-700"
              >
                Personal Portfolio
              </a>
              .
            </p>
          </div>

          {/* 5-Star Portal Rating & Feedback Section */}
          <PortalRatingCard
            initialAverage={initialAverage}
            initialTotal={initialTotal}
          />
        </div>
      </main>

      <Footer />
    </div>
  );
}
