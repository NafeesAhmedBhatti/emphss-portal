import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="no-print mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
          {/* School Identity */}
          <div className="flex flex-col items-center gap-2.5 text-center md:flex-row md:items-start md:gap-3 md:text-left">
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
              <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs text-slate-500 md:justify-start">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Bawli • Nursery / LKG to Class 12th
              </p>
            </div>
          </div>

          {/* Clean Student & Parent Navigation Links Only (No Staff/Admin Link) */}
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700 md:flex md:flex-wrap md:items-center md:gap-5 md:text-sm md:text-slate-600">
            <Link
              href="/"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition-colors hover:border-slate-300 hover:text-[#0F2942] md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              Home
            </Link>
            <Link
              href="/principal"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition-colors hover:border-slate-300 hover:text-[#0F2942] md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              Principal&apos;s Desk
            </Link>
            <Link
              href="/student"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition-colors hover:border-slate-300 hover:text-[#0F2942] md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              My ID Card
            </Link>
            <Link
              href="/results"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition-colors hover:border-slate-300 hover:text-[#0F2942] md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              Exam Results
            </Link>
            <Link
              href="/register"
              prefetch={true}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition-colors hover:border-slate-300 hover:text-[#0F2942] md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              Student Form
            </Link>
            <Link
              href="/login"
              prefetch={true}
              className="col-span-2 rounded-xl border border-amber-300/80 bg-amber-50/80 px-3 py-2 text-center font-bold text-[#0F2942] transition-colors hover:border-amber-400 hover:bg-amber-100/70 md:col-span-1 md:rounded-lg md:px-3 md:py-1.5"
            >
              Staff &amp; Admin Portal
            </Link>
          </div>
        </div>

        {/* Prominent Creator Banner */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 sm:flex-row">
          <p className="text-[11px] text-slate-500 sm:text-xs">
            © {new Date().getFullYear()} EMPHSS Bawli. Official Digital School
            Portal.
          </p>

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
