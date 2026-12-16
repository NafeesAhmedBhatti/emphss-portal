import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="no-print border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-7 pb-20 sm:px-6 sm:py-10 lg:pb-10">
        {/* Mobile: Clean Compact Header + 2-Column Pill Grid (Original Beloved Layout) */}
        <div className="lg:hidden">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-2.5">
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white p-0.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Bawli Royal Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="font-heading text-sm font-bold leading-snug text-[#0F2942] text-left">
                English Medium Public Higher Secondary School
              </p>
            </div>
            <Link
              href="/contact"
              prefetch={true}
              className="mt-2 inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-600"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Bawli, Thana Mandi • View Location &amp; Contact →</span>
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700 sm:grid-cols-3">
            <Link href="/" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Home
            </Link>
            <Link href="/about" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              About School
            </Link>
            <Link href="/principal" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Principal&apos;s Desk
            </Link>
            <Link href="/record-office" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Record Office
            </Link>
            <Link href="/student" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              My ID Card
            </Link>
            <Link href="/results" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Exam Results
            </Link>
            <Link href="/hall-of-fame" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Hall of Fame
            </Link>
            <Link href="/register" prefetch={true} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap">
              Student Form
            </Link>
            <Link
              href="/login"
              prefetch={true}
              className="col-span-2 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3 py-2 text-center font-bold whitespace-nowrap text-[#0F2942] sm:col-span-3"
            >
              Staff &amp; Admin
            </Link>
          </div>
        </div>

        {/* Laptop / Desktop: Clean 3-Column Executive Layout */}
        <div className="hidden gap-8 lg:grid lg:grid-cols-12 lg:items-start">
          {/* Column 1: School Identity */}
          <div className="lg:col-span-5">
            <div className="flex items-start gap-3">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white p-0.5 shadow-2xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Bawli Royal Crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-heading text-sm font-extrabold leading-snug text-[#0F2942] sm:text-base">
                  English Medium Public Higher Secondary School
                </p>
                <p className="mt-0.5 text-xs font-semibold text-amber-700">
                  JKBOSE Affiliated • Nursery to Class 12th
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 text-xs text-slate-600">
              <Link
                href="/contact"
                prefetch={true}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-600 transition-colors hover:text-[#0F2942]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Bawli, Saaj, Tehsil Thana Mandi, District Rajouri (J&amp;K)</span>
              </Link>
              <p className="flex items-center gap-1.5 text-slate-500">
                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>Office Hours: Mon – Sat, 09:00 AM – 02:00 PM</span>
              </p>
            </div>
          </div>

          {/* Column 2: School & Info */}
          <div className="lg:col-span-4">
            <p className="mb-3 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
              School &amp; Information
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-semibold text-slate-600 sm:text-sm">
              <Link href="/" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Home
              </Link>
              <Link href="/about" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                About School
              </Link>
              <Link href="/principal" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Principal&apos;s Desk
              </Link>
              <Link href="/record-office" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Record Office
              </Link>
              <Link href="/school-life" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Explore School
              </Link>
              <Link href="/contact" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Contact &amp; Map
              </Link>
            </div>
          </div>

          {/* Column 3: Student & Portal */}
          <div className="lg:col-span-3">
            <p className="mb-3 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
              Student &amp; Staff Portal
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-semibold text-slate-600 sm:text-sm">
              <Link href="/student" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Student Corner
              </Link>
              <Link href="/results" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Exam Results
              </Link>
              <Link href="/hall-of-fame" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Hall of Fame
              </Link>
              <Link href="/register" prefetch={true} className="hover:text-[#0F2942] transition-colors">
                Student Form
              </Link>
            </div>
            <Link
              href="/login"
              prefetch={true}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] transition-colors hover:border-amber-400 hover:bg-amber-100 sm:w-auto"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              <span>Staff &amp; Admin Portal</span>
            </Link>
          </div>
        </div>

        {/* Bottom Copyright & Developer Bar (with right clearance for floating AI button) */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row lg:mt-8 lg:pr-36">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500 sm:justify-start sm:text-xs">
            <span>
              © {new Date().getFullYear()} EMPHSS Bawli. Official Digital School Portal.
            </span>
            <span className="hidden text-slate-300 sm:inline">•</span>
            <Link
              href="/privacy-policy"
              prefetch={true}
              className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
            >
              Privacy Policy
            </Link>
          </div>

          <Link
            href="/developer"
            className="group inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-3 pl-1 shadow-2xs transition-all hover:border-[#0F2942]/30 hover:bg-white hover:shadow-sm"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/nafees.jpg"
              alt="Nafees Ahmed Bhatti"
              className="h-7 w-7 rounded-full border border-amber-400 object-cover object-top"
            />
            <span className="text-xs font-semibold text-slate-600">
              Built by{" "}
              <strong className="text-[#0F2942] group-hover:underline">
                Nafees Ahmed Bhatti
              </strong>
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0F2942]" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
