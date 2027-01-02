import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo";
import {
  ArrowRight,
  Award,
  Clock,
  FileCheck2,
  FolderKanban,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PrintableAdmissionFormCard } from "@/components/PrintableAdmissionFormCard";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { getAdmissionSessionForDate } from "@/lib/constants";

export const metadata: Metadata = createPageMetadata({
  path: "/record-office",
  title: "Record Section",
  description:
    "Official Record Section of English Medium Public Higher Secondary School (EMPHSS), Bawli — Managed by Mr. Khalid Latief. View Record Section services, certificates, and admission details.",
});

export const revalidate = 60;

export default async function RecordOfficePage() {
  const settings = await getCachedPublicSettings();
  const admissionsOpen = settings.admissionsOpen;
  const admissionSession = getAdmissionSessionForDate(settings.currentSession);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Compact Royal Hero Card with Crisp Straight Portrait */}
          <div className="overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-[#0B1E30] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:p-6">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
              {/* Crisp Straight Portrait Frame */}
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400 bg-slate-900 shadow-lg ring-4 ring-amber-400/15 sm:h-32 sm:w-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/record-khalid.jpg?v=3"
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  alt="Mr. Khalid Latief — Record Section In-Charge, EMPHSS Bawli"
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wider text-amber-300 uppercase">
                  <FolderKanban className="h-3 w-3" />
                  Record Section
                </span>
                <h1 className="font-heading mt-1.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  Mr. Khalid Latief
                </h1>
                <p className="mt-0.5 text-xs font-medium text-slate-200 sm:text-sm">
                  Record Section In-Charge • EMPHSS Bawli (Nursery to Class 12th)
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <a
                    href="tel:+917006278350"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs transition-all hover:bg-amber-300"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    +91 70062 78350
                  </a>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-semibold text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                    Mon–Sat • 09:00 AM – 02:00 PM
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Official Admission Form — Downloadable When Admissions Open, Year-Round Enquiry Always Open */}
          {admissionsOpen ? (
            <PrintableAdmissionFormCard admissionSession={admissionSession} />
          ) : (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-[#FFFDF7] to-white p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Online Admissions Currently Closed
                  </h2>
                  <p className="mt-0.5 text-justify text-xs leading-relaxed text-slate-600">
                    Online admissions for Session {admissionSession} are currently
                    closed. For urgent TC, certificate, or admission schedule
                    enquiries, please contact the Record Section during office
                    hours.
                  </p>
                </div>
              </div>
              <a
                href="tel:+917006278350"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-2xs transition-colors hover:bg-[#163B5E]"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>Call Record Office</span>
              </a>
            </div>
          )}

          {/* About the Record Section — Clean Heading + Justified Editorial Text */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
            <div>
              <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                About the EMPHSS Record Section
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                The backbone of student documentation, admissions &amp; official verification
              </p>
            </div>

            <div className="mt-4 space-y-3 text-justify text-xs leading-relaxed text-slate-600 sm:text-sm">
              <p>
                The <strong className="text-[#0F2942]">Record Section</strong> of{" "}
                <strong className="text-[#0F2942]">
                  English Medium Public Higher Secondary School (EMPHSS), Bawli
                </strong>
                , managed by <strong className="text-[#0F2942]">Mr. Khalid Latief</strong>,
                serves as the central administrative desk for all student and
                academic records from Nursery / LKG to Class 12th.
              </p>
              <p>
                From verifying new admission forms and allotting official
                Admission &amp; Roll Numbers to maintaining Date of Birth
                records, JKBOSE board registrations, Transfer Certificates (TC),
                and Bonafide Certificates — every document is carefully verified
                and preserved both in physical school registers and on our
                secure digital portal.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  icon: FileCheck2,
                  title: "New Admissions & Document Verification",
                  desc: "Collection of filled admission forms, birth certificates, Aadhaar, photos, and previous school Transfer Certificates.",
                },
                {
                  icon: UserCheck,
                  title: "Student Profiles, Roll Nos. & Corrections",
                  desc: "Accurate entry of student names, parent details, DOB, subjects, and official Digital ID Card verification.",
                },
                {
                  icon: ShieldCheck,
                  title: "Transfer (TC) & Bonafide Certificates",
                  desc: "Timely issuance of Transfer Certificates, Character Certificates, and Bonafide Certificates for eligible students.",
                },
                {
                  icon: Award,
                  title: "JKBOSE & Examination Documentation",
                  desc: "Board registration forms (Classes 10th, 11th & 12th), award rolls, and official academic transcripts.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="font-heading text-xs font-extrabold text-[#0F2942] sm:text-sm">
                        {item.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-justify text-xs leading-relaxed text-slate-600">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Office Visit Strip */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-[#0F2942]">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  {admissionsOpen
                    ? "Visit the Record Office or Apply Online"
                    : "Visit the School Record Office"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  EMPHSS Campus, Bawli, Saaj, Thana Mandi, Rajouri • Mon–Sat,
                  09:00 AM – 02:00 PM.
                </p>
              </div>
            </div>
            {admissionsOpen && (
              <Link
                href="/admissions"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-[#163B5E]"
              >
                <span>New Admissions</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
