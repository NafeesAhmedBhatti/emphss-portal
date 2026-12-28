import type { Metadata } from "next";
import Link from "next/link";
import { createPageMetadata } from "@/lib/seo";
import {
  ArrowLeft,
  Database,
  EyeOff,
  FileCheck2,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = createPageMetadata({
  path: "/privacy-policy",
  title: "Privacy Policy",
  description:
    "Official Privacy Policy and Student Data Protection standards for English Medium Public Higher Secondary School (EMPHSS), Bawli.",
});

const POLICY_SECTIONS = [
  {
    icon: Database,
    title: "1. Information We Collect",
    points: [
      "Student identity details submitted via the official Student Registration Form or Admission Enquiry Form: Student Name, Father's & Mother's Name, Date of Birth, Class, Roll Number, Address, and Student Photograph.",
      "Parent contact details (Mobile Number) used strictly for school communication, fee receipts, and admission updates.",
      "Academic and administrative records maintained by authorized EMPHSS Bawli staff, including exam results, digital ID card status, attendance/leave records, and monthly fee & payment history.",
    ],
  },
  {
    icon: EyeOff,
    title: "2. Strict Privacy & No Public Exposure",
    points: [
      "Student personal profiles, mobile numbers, exam marks cards, and fee ledgers are NEVER displayed publicly on the website.",
      "Accessing a student's ID Card, Exam Result, or Digital Fee Card requires 3-Factor Student Privacy Verification (Class & Roll No. or Student ID + Date of Birth + Mother's Name).",
      "School notices and personal notifications are strictly role-scoped so guests never see private student or staff alerts.",
    ],
  },
  {
    icon: Lock,
    title: "3. Data Storage & Security",
    points: [
      "All school records are stored in an encrypted cloud PostgreSQL database and private Cloudflare R2 media storage with secure HTTPS transport and signed HTTP-only session tokens.",
      "Staff and Admin portals use role-based access control (Principal, Admin, Record/Fee Officer, and Class Teachers) so each staff member can only access what is required for their duty.",
      "We never sell, rent, or share student or parent data with any third-party advertisers or external marketing agencies.",
    ],
  },
  {
    icon: UserCheck,
    title: "4. Parent & Student Rights (Corrections & Updates)",
    points: [
      "Parents and students may request corrections to spelling, Date of Birth, subjects, address, or contact details at any time using the 'Correction' button inside Student Corner.",
      "All correction requests are reviewed and verified by the School Admin / Class Form Teacher before updating official records.",
      "For record removal or transfer certificate (TC) inquiries, parents may contact the EMPHSS Bawli School Office directly.",
    ],
  },
  {
    icon: FileCheck2,
    title: "5. Session Cookies & Local Storage",
    points: [
      "This portal uses essential session cookies and browser storage solely to keep verified students and authorized staff securely signed in and to remember active tab preferences.",
      "No third-party tracking cookies or ad-targeting scripts are used on this portal.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Header */}
        <section className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0A1E33] p-6 text-white shadow-sm sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              Official School Policy
            </span>
            <h1 className="font-heading mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Privacy Policy &amp; Student Data Protection
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-200 sm:text-sm">
              English Medium Public Higher Secondary School (EMPHSS), Bawli is
              committed to safeguarding the privacy and personal information of
              all students, parents, and faculty using our official digital
              portal.
            </p>
            <p className="mt-3 text-[11px] font-semibold text-amber-300/90">
              Effective Session: 2026–27 • Last Updated: December 2026
            </p>
          </div>
        </section>

        {/* Policy Sections */}
        <section className="mx-auto max-w-4xl space-y-4 px-4 py-7 sm:px-6">
          {POLICY_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.title}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="font-heading text-base font-extrabold text-[#0F2942] sm:text-lg">
                    {sec.title}
                  </h2>
                </div>
                <ul className="mt-3.5 space-y-2 pl-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {sec.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          {/* School Office Contact Card */}
          <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-300">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                    Questions or Data Requests?
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Contact the School Administration Office at{" "}
                    <strong className="text-[#0F2942]">
                      English Medium Public Higher Secondary School, Bawli
                      (Thana Mandi, Rajouri, J&amp;K)
                    </strong>{" "}
                    during school hours for any privacy or student record
                    assistance.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/contact"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#0F2942]/20 bg-white px-4 py-2.5 text-xs font-extrabold text-[#0F2942] transition-colors hover:bg-slate-50"
                >
                  <span>Contact Office</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 transition-colors hover:bg-[#163B5E]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Home</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
