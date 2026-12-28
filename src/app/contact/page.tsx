import type { Metadata } from "next";
import Link from "@/components/IntentLink";
import { createPageMetadata } from "@/lib/seo";
import {
  ArrowRight,
  Clock,
  CreditCard,
  ExternalLink,
  FolderOpen,
  GraduationCap,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCachedPublicSettings } from "@/lib/public-settings";

export const metadata: Metadata = createPageMetadata({
  path: "/contact",
  title: "Contact Us & Location",
  description:
    "Official contact details, school office timings, direct desk numbers, and Google Maps location of English Medium Public Higher Secondary School (EMPHSS), Bawli, Thana Mandi, Rajouri.",
});

export const revalidate = 300;

const OFFICIAL_DESKS = [
  {
    role: "Principal's Office",
    name: "Mr. Kafayat Hussain",
    duty: "Academic guidance, admissions & school administration",
    phone: "+91 91032 14843",
    tel: "+919103214843",
    badge: "Primary",
    primary: true,
  },
  {
    role: "Fee & Transport Section",
    name: "Mr. Aqib Abbas Bhatti",
    duty: "Monthly fee ledger, receipts & school van routes",
    phone: "+91 91496 36385",
    tel: "+919149636385",
    badge: "Accounts",
    primary: false,
  },
  {
    role: "Record Section",
    name: "Mr. Khalid Latief",
    duty: "Student records, ID cards, Bonafide & Transfer Certificates",
    phone: "+91 70062 78350",
    tel: "+917006278350",
    badge: "Records",
    primary: false,
  },
];

export default async function ContactPage() {
  const settings = await getCachedPublicSettings();
  const admissionsOpen = settings.admissionsOpen;

  const embedQuery = encodeURIComponent("Thana Mandi, Rajouri, Jammu and Kashmir");
  const mapsDirectionsQuery = encodeURIComponent(
    "English Medium Public Higher Secondary School Bawli Saaj Thana Mandi Rajouri Jammu and Kashmir"
  );
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsDirectionsQuery}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 px-4 py-5 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-5xl space-y-5">
          {/* 1. Compact Royal Hero with Instant Mobile Actions */}
          <section className="overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-[#0B1E30] via-[#0F2942] to-[#153A5B] p-5 text-white shadow-md sm:p-8">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3 py-1 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
                  <MapPin className="h-3.5 w-3.5" />
                  Official School Contact
                </span>
                <h1 className="font-heading mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Contact EMPHSS Bawli
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  Reach the right school desk directly for admissions, student
                  records, school transport, fee assistance, or campus visits.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
                <a
                  href="tel:+919103214843"
                  className="inline-flex min-h-10.5 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition-colors hover:bg-amber-300 active:scale-[0.98]"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>Call Office</span>
                </a>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10.5 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-white/20 active:scale-[0.98]"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>Directions</span>
                </a>
              </div>
            </div>

            {/* Compact Address & Timings Strip inside Hero */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-white/15 pt-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-2xl bg-white/8 px-3.5 py-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold tracking-wider text-amber-200/90 uppercase">
                    Campus Address
                  </p>
                  <p className="mt-0.5 text-xs leading-snug font-semibold text-white">
                    Bawli, Saaj, Tehsil Thana Mandi, District Rajouri, J&amp;K
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl bg-white/8 px-3.5 py-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold tracking-wider text-amber-200/90 uppercase">
                    School &amp; Office Hours
                  </p>
                  <p className="mt-0.5 text-xs leading-snug font-semibold text-white">
                    Mon – Sat: 09:00 AM – 02:00 PM{" "}
                    <span className="font-normal text-slate-300">
                      (Sun Closed)
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Official School Directory (Direct Tap-to-Call Desks) */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                  Official School Directory
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Tap any desk below to call directly during school working hours.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800">
                <Phone className="h-3 w-3" />
                Direct Tap-to-Call
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {OFFICIAL_DESKS.map((desk) => (
                <a
                  key={desk.tel}
                  href={`tel:${desk.tel}`}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all active:scale-[0.99] ${
                    desk.primary
                      ? "border-[#0F2942]/20 bg-gradient-to-br from-slate-50 to-amber-50/40 hover:border-[#0F2942]/40 hover:shadow-sm"
                      : "border-slate-200 bg-slate-50/60 hover:border-[#0F2942]/30 hover:bg-white hover:shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold tracking-wider text-amber-700 uppercase">
                        {desk.role}
                      </span>
                      <span className="rounded-full bg-[#0F2942]/8 px-2 py-0.5 text-[10px] font-bold text-[#0F2942]">
                        {desk.badge}
                      </span>
                    </div>
                    <h3 className="font-heading mt-1.5 text-base font-extrabold text-[#0F2942]">
                      {desk.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {desk.duty}
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
                    <span className="text-xs font-extrabold tracking-wide text-[#0F2942]">
                      {desk.phone}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-extrabold text-amber-300 transition-colors group-hover:bg-[#163B5E]">
                      <Phone className="h-3 w-3" />
                      Call
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </section>

          {/* 3. Interactive Campus Location Map */}
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6">
              <div className="flex items-start gap-2.5 sm:items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    Campus Location Map
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    EMPHSS Bawli • Saaj, Thana Mandi, District Rajouri (J&amp;K)
                  </p>
                </div>
              </div>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] shadow-2xs transition-colors hover:bg-amber-300"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="h-[260px] w-full bg-slate-100 sm:h-[360px]">
              <iframe
                title="EMPHSS Bawli Location Map"
                src={`https://maps.google.com/maps?q=${embedQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </section>

          {/* 4. Helpful School Portal Links */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {admissionsOpen ? (
              <Link
                href="/admissions"
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#0F2942]">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                      New Admissions
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Submit admission enquiry
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
              </Link>
            ) : (
              <Link
                href="/principal"
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#0F2942]">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                      Principal&apos;s Desk
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Message &amp; school vision
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
              </Link>
            )}

            <Link
              href="/record-office"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942]">
                  <FolderOpen className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Record Office
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Documents, TC &amp; certificates
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
            </Link>

            <Link
              href="/student"
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition-all hover:border-[#0F2942]/35 hover:shadow-xs sm:col-span-2 lg:col-span-1"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <CreditCard className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Student Corner
                  </p>
                  <p className="text-[11px] text-slate-500">
                    ID Card, Results, Fees &amp; Privacy
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-600" />
            </Link>
          </section>

          <div className="flex items-center justify-center pt-1">
            <Link
              href="/privacy-policy"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-[#0F2942]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              <span>View Student Data Privacy Policy</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
