import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="no-print mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          {/* School Identity */}
          <div className="flex flex-col items-center gap-2.5 text-center lg:flex-row lg:items-start lg:gap-3 lg:text-left">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full drop-shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-crest-v3.png?v=5"
                alt="EMPHSS Bawli Royal Crest"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-heading text-sm font-bold leading-snug text-[#0F2942] sm:text-base">
                English Medium Public Higher Secondary School
              </p>
              <Link
                href="/contact"
                prefetch={true}
                className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-600 transition-colors hover:text-[#0F2942] lg:justify-start"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>Bawli, Thana Mandi • View Location &amp; Contact →</span>
              </Link>
            </div>
          </div>

          {/* Clean Student & Parent Navigation Links (Balanced Grid on Mobile & Tablet, Single Row on Desktop) */}
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700 sm:grid-cols-3 md:grid-cols-4 lg:flex lg:items-center lg:gap-4 lg:text-sm lg:text-slate-600">
            <Link
              href="/"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Home
            </Link>
            <Link
              href="/about"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              About School
            </Link>
            <Link
              href="/principal"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Principal&apos;s Desk
            </Link>
            <Link
              href="/record-office"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Record Office
            </Link>
            <Link
              href="/student"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              My ID Card
            </Link>
            <Link
              href="/results"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Exam Results
            </Link>
            <Link
              href="/hall-of-fame"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Hall of Fame
            </Link>
            <Link
              href="/register"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center whitespace-nowrap transition-colors hover:border-slate-300 hover:text-[#0F2942] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
            >
              Student Form
            </Link>
            <Link
              href="/login"
              prefetch={true}
              className="col-span-2 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3 py-2 text-center font-bold whitespace-nowrap text-[#0F2942] transition-colors hover:border-amber-400 hover:bg-amber-100/70 sm:col-span-3 md:col-span-2 lg:col-span-1 lg:rounded-lg lg:px-3 lg:py-1.5"
            >
              Staff &amp; Admin
            </Link>
          </div>
        </div>

        {/* Prominent Creator Banner */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500 sm:justify-start sm:text-xs">
            <span>
              © {new Date().getFullYear()} EMPHSS Bawli. Official Digital School
              Portal.
            </span>
            <span className="hidden text-slate-300 sm:inline">•</span>
            <Link
              href="/privacy-policy"
              prefetch={true}
              className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
            >
              Privacy Policy
            </Link>
            <span className="hidden text-slate-300 sm:inline">•</span>
            <Link
              href="/contact"
              prefetch={true}
              className="font-semibold text-[#0F2942] underline-offset-2 hover:underline"
            >
              Contact Us
            </Link>
          </div>

          <Link
            href="/developer"
            className="group inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1 shadow-2xs transition-all hover:border-[#0F2942]/30 hover:shadow-sm"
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
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
