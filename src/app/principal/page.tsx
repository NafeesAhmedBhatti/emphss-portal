import type { Metadata } from "next";
import Link from "@/components/IntentLink";
import { createPageMetadata } from "@/lib/seo";
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentPrincipalMessage } from "@/lib/principal-messages";

export const metadata: Metadata = createPageMetadata({
  path: "/principal",
  title: "Principal's Desk — Mr. Kafayat Hussain",
  description:
    "Official message from Mr. Kafayat Hussain, Principal of English Medium Public Higher Secondary School (EMPHSS), Bawli, Thana Mandi, Rajouri.",
});

export const revalidate = 3600;

export default function PrincipalPage() {
  const thought = getCurrentPrincipalMessage();
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Dignified Royal Hero with Crisp Portrait Frame (Matches Record Office Elegance) */}
          <div className="overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-[#0B1E30] via-[#0F2942] to-[#163B5E] p-5 text-white shadow-md sm:p-7">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400 bg-slate-900 shadow-lg ring-4 ring-amber-400/15 sm:h-32 sm:w-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/principal-kafayat.jpg"
                  loading="lazy"
                  alt="Mr. Kafayat Hussain — Principal, EMPHSS Bawli"
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
                  <UserCheck className="h-3 w-3" />
                  From the Principal&apos;s Desk
                </span>
                <h1 className="font-heading mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Mr. Kafayat Hussain
                </h1>
                <p className="mt-0.5 text-xs font-medium text-slate-200 sm:text-sm">
                  Principal • English Medium Public Higher Secondary School,
                  Bawli (Nursery to Class 12th)
                </p>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <a
                    href="tel:+919103214843"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs transition-colors hover:bg-amber-300"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    +91 91032 14843
                  </a>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-semibold text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    Mon–Sat • 09:00 AM – 02:00 PM
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Rotating Thought from the Principal (Clean Single-Row Header + Crisp Upright Typography) */}
          <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[#0F2942] via-amber-400 to-[#0F2942]"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-[#0F2942]">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-600" />
                <span>Message of the Day</span>
              </span>
              <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-amber-300">
                {thought.category}
              </span>
            </div>
            <div className="mt-3.5 border-l-2 border-amber-400 pl-3.5">
              <p className="font-sans text-justify text-[13.5px] leading-[1.75] font-normal text-slate-700 sm:text-[15px]">
                &ldquo;{thought.message}&rdquo;
              </p>
              {thought.reference && (
                <p className="mt-2 text-xs font-semibold text-[#0F2942]/80">
                  — {thought.reference}
                </p>
              )}
            </div>
          </div>

          {/* Official Letter Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Quote className="h-7 w-7 shrink-0 text-amber-500" />
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                  Message to Parents &amp; Students
                </h2>
                <p className="text-[11px] font-medium text-slate-500">
                  Vision, discipline &amp; commitment to every EMPHSS learner
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4 text-justify text-sm leading-relaxed text-slate-700 sm:text-base">
              <p className="text-left">
                <strong className="text-[#0F2942]">
                  Respected Parents, Guardians, and Dear Students,
                </strong>
              </p>
              <p>
                Welcome to{" "}
                <strong className="text-[#0F2942]">
                  English Medium Public Higher Secondary School (EMPHSS), Bawli
                </strong>
                . Our mission has always been to provide quality, disciplined,
                and value-driven English Medium education to every child from
                Nursery through Class 12th.
              </p>
              <p>
                With our official Digital School Portal, we bring complete
                transparency, accurate student record management, online marks
                cards, fee clarity, and seamless communication between parents,
                teachers, and school administration.
              </p>
              <p>
                Together with our dedicated faculty, we remain committed to
                nurturing confident, disciplined, and academically strong young
                citizens who make their families and community proud.
              </p>
            </div>

            <div className="mt-6 flex flex-col justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <div className="border-l-2 border-amber-400 pl-3">
                <p className="font-heading text-base font-extrabold text-[#0F2942]">
                  Mr. Kafayat Hussain
                </p>
                <p className="text-xs font-medium text-slate-500">
                  Principal • English Medium Public Higher Secondary School,
                  Bawli
                </p>
              </div>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-[#0F2942] transition-colors hover:bg-slate-100"
              >
                <span>School Contact &amp; Map</span>
                <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
              </Link>
            </div>
          </div>

          {/* Core Values */}
          <div className="grid gap-3.5 sm:grid-cols-3">
            {[
              {
                icon: BookOpen,
                title: "Academic Excellence",
                desc: "Strong conceptual foundation from Nursery to Class 12th JKBOSE board exams.",
              },
              {
                icon: ShieldCheck,
                title: "Discipline & Safety",
                desc: "Caring campus culture and organized school transport across surrounding routes.",
              },
              {
                icon: Award,
                title: "Digital Transparency",
                desc: "Verified digital IDs, live notices, exam award rolls, and clear student records.",
              },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.title}
                  className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs sm:p-5"
                >
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="font-heading mt-3 text-sm font-extrabold text-[#0F2942]">
                    {v.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {v.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/student"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] sm:text-sm"
            >
              <span>Open Student Corner</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-[#0F2942] shadow-2xs transition-colors hover:bg-slate-50 sm:text-sm"
            >
              <span>Student Registration</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
