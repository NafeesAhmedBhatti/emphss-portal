import Link from "next/link";
import {
  ArrowRight,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Contact Us & Location",
  description:
    "Official contact details, school office timings, phone number, and Google Maps location of English Medium Public Higher Secondary School (EMPHSS), Bawli, Thana Mandi, Rajouri.",
};

export const revalidate = 3600;

export default function ContactPage() {
  const embedQuery = encodeURIComponent("Thana Mandi, Rajouri, Jammu and Kashmir");
  const mapsDirectionsQuery = encodeURIComponent(
    "English Medium Public Higher Secondary School Bawli Saaj Thana Mandi Rajouri Jammu and Kashmir"
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Header */}
        <section className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0A1E33] p-6 text-white shadow-sm sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              <MapPin className="h-3.5 w-3.5" />
              Official School Contact
            </span>
            <h1 className="font-heading mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Contact EMPHSS Bawli
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-200 sm:text-sm">
              Reach out to the School Administration Office for admissions,
              student records, transport routes, or academic inquiries.
            </p>
          </div>
        </section>

        {/* Contact Cards Grid */}
        <section className="mx-auto max-w-5xl px-4 py-7 sm:px-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Address */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <MapPin className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3.5 text-base font-extrabold text-[#0F2942]">
                School Campus Address
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                English Medium Public Higher Secondary School (EMPHSS)
                <br />
                Bawli, Saaj, Tehsil Thana Mandi
                <br />
                District Rajouri, Jammu &amp; Kashmir
              </p>
            </div>

            {/* Phone */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <Phone className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3.5 text-base font-extrabold text-[#0F2942]">
                Office Helplines
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Call during school hours for admission, fee, or record assistance.
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <a
                  href="tel:+919103214843"
                  className="inline-flex items-center justify-between gap-2 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    Office Helpline 1
                  </span>
                  <span>+91 91032 14843</span>
                </a>
                <a
                  href="tel:+919149636385"
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] transition-colors hover:bg-slate-100"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-amber-600" />
                    Office Helpline 2
                  </span>
                  <span>+91 91496 36385</span>
                </a>
                <a
                  href="tel:+917006278350"
                  className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] transition-colors hover:bg-slate-100"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-amber-600" />
                    Office Helpline 3
                  </span>
                  <span>+91 70062 78350</span>
                </a>
              </div>
            </div>

            {/* Office Timings */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <Clock className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3.5 text-base font-extrabold text-[#0F2942]">
                School &amp; Office Hours
              </h2>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-600 sm:text-sm">
                <li>
                  <strong className="text-[#0F2942]">Monday – Saturday:</strong>{" "}
                  09:00 AM – 02:00 PM
                </li>
                <li>
                  <strong className="text-[#0F2942]">Sunday &amp; Holidays:</strong>{" "}
                  Closed
                </li>
                <li className="pt-1 text-[11px] text-slate-500">
                  Classes: Nursery / LKG to Class 12th (JKBOSE)
                </li>
              </ul>
            </div>
          </div>

          {/* Google Map Embed */}
          <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-amber-600" />
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Campus Location Map (Bawli, Thana Mandi)
                </h2>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapsDirectionsQuery}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="h-[300px] w-full bg-slate-100 sm:h-[380px]">
              <iframe
                title="EMPHSS Bawli Location Map"
                src={`https://maps.google.com/maps?q=${embedQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                className="h-full w-full border-0"
                loading="eager"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Quick Helpful Portal Links */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              href="/admissions"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-[#0F2942]/40"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-[#0F2942]">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                    New Admissions
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Submit enquiry or check admission status
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-amber-600" />
            </Link>

            <Link
              href="/privacy-policy"
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-[#0F2942]/40"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Privacy Policy
                  </p>
                  <p className="text-[11px] text-slate-500">
                    How we protect student &amp; parent records
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-amber-600" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
