import type { Metadata } from "next";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Bus,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { TRANSPORT_ROUTES } from "@/lib/constants";
import { AboutFaqAccordion, type FaqItem } from "@/components/AboutFaqAccordion";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About School | EMPHSS Bawli",
  description:
    "Learn about English Medium Public Higher Secondary School (EMPHSS), Bawli (Saaj, Thana Mandi, Rajouri, J&K) — JKBOSE Affiliated, Nursery to Class 12th, Academic Wings, School Bus Routes, and Parent FAQs.",
};

const ACADEMIC_WINGS = [
  {
    title: "Pre-Primary Wing",
    classes: "Nursery, LKG & UKG",
    desc: "Foundational literacy, numeracy, English speaking habits, and joyful early-childhood learning in a safe, caring environment.",
  },
  {
    title: "Primary Wing",
    classes: "Class 1st to 5th",
    desc: "Strong fundamentals in English, Mathematics, Science, Urdu, Hindi, Arabic, and Social Studies with daily notebook monitoring.",
  },
  {
    title: "Middle Wing",
    classes: "Class 6th to 8th",
    desc: "Concept-driven subject mastery, structured U1–T2 assessments, science activities, and quiz competitions.",
  },
  {
    title: "High School Wing",
    classes: "Class 9th & 10th (JKBOSE)",
    desc: "Focused JKBOSE board preparation, regular unit tests, subject-wise progress tracking, and disciplined exam readiness.",
  },
  {
    title: "Higher Secondary Wing",
    classes: "Class 11th & 12th (JKBOSE)",
    desc: "Dedicated Science & Arts streams with experienced subject lecturers preparing students for board distinction and higher education.",
  },
];

const PARENT_FAQS: FaqItem[] = [
  {
    question: "Which classes and board is EMPHSS Bawli affiliated with?",
    answer:
      "English Medium Public Higher Secondary School (EMPHSS), Bawli (Saaj, Tehsil Thana Mandi, District Rajouri, J&K) offers classes from Nursery / LKG up to Class 12th and is recognised & affiliated with the Jammu & Kashmir Board of School Education (JKBOSE).",
  },
  {
    question: "How do I apply for New Admission and what documents are required?",
    answer:
      "You can submit an online admission enquiry on our Admissions page or download the Printable A4 Admission Form directly to your phone gallery from the Record Office / Admissions page. Submit the filled form at the School Office with the student's passport photo, Date of Birth / Transfer Certificate (TC), previous class marks card, and Aadhaar copy.",
  },
  {
    question: "What are the School Office hours and Winter Bus timings?",
    answer:
      "The School Office and Record Section operate Monday to Saturday from 09:00 AM to 02:00 PM. During winter, school bus morning pick-up timing is 08:00 AM to 09:00 AM.",
  },
  {
    question: "Which areas do school buses cover, and who handles transport queries?",
    answer:
      "Our school buses cover 9 major routes: SAJ A, SAJ B, BHATIAN, BADAKANNA, MAHARAJPURA, LAH, DODASAN, HASYOTE, and NADYALA. For exact stop timings or seat availability, please contact Mr. Aaqib Abbas Bhatti at +91 91496 36385.",
  },
  {
    question: "How can parents check their child's Digital ID Card, Homework, and Results?",
    answer:
      "Open Student Corner on this website and verify using your child's Class & Roll Number (or Student ID), Date of Birth, and Mother's Name. No password or mobile OTP is needed. Inside, you can view the Digital ID Card, Class Homework Diary, Marks Cards, Academic Progress Graph (U1–T2), and Fee Card.",
  },
  {
    question: "How does the Class Homework Diary work for students?",
    answer:
      "Class teachers post subject-wise homework with instructions and optional worksheet photos directly to their class. Only students with an active School ID can view their class homework. Once the student finishes writing the work in their notebook, they can tap 'Mark Done in Notebook' so the teacher sees their completion.",
  },
  {
    question: "How are exams conducted and where can we see subject-wise progress?",
    answer:
      "The school conducts structured assessments across U1, U2, T1, U3, and T2. Once published, parents can view both the printable Marks Card and the Subject-Wise Academic Progress Graph right inside the Results tab of Student Corner.",
  },
  {
    question: "What if there is a spelling mistake or we want to update our child's photo?",
    answer:
      "Inside Student Corner, tap the 'Correction' button at the top, select the field (Name, Father/Mother Name, DOB, Address, Subjects, or Student Photo), enter the correct detail or upload the new photo, and submit. The School Admin will review and approve the update.",
  },
  {
    question: "Are mobile phones allowed inside classrooms?",
    answer:
      "No. To maintain 100% focus on studies and classroom discipline, mobile phones are strictly not permitted inside classrooms for students, and faculty phones are deposited in the office during teaching hours.",
  },
];

export default function AboutSchoolPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {/* Compact Hero */}
        <section className="bg-gradient-to-br from-[#0F2942] via-[#15385A] to-[#0B1E33] px-4 py-10 text-white sm:px-6 sm:py-14">
          <div className="mx-auto max-w-5xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold text-amber-300 uppercase tracking-wider">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>JKBOSE Affiliated • Nursery to Class 12th</span>
            </div>
            <h1 className="font-heading mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl">
              About EMPHSS Bawli
            </h1>
            <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-blue-100/90 sm:text-base">
              English Medium Public Higher Secondary School — serving families across Bawli, Saaj, Thana Mandi, and surrounding villages in District Rajouri (J&amp;K) with disciplined academics, strong moral values, and a modern digital portal.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href="#transport"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-sm transition hover:bg-amber-300 sm:text-sm"
              >
                <Bus className="h-4 w-4 shrink-0" />
                <span>Bus Routes &amp; Timing</span>
              </a>
              <a
                href="#faq"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 sm:text-sm"
              >
                <span>Parent FAQs</span>
              </a>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
          {/* Vision, Mission & Why EMPHSS */}
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <Award className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3 text-base font-extrabold text-[#0F2942]">
                Our Vision
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                To nurture confident, disciplined, and knowledgeable students who excel in JKBOSE board examinations and carry strong ethical values into society.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <BookOpen className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3 text-base font-extrabold text-[#0F2942]">
                Our Mission
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Deliver focused, distraction-free classroom teaching with personal attention to every learner, backed by regular U1–T2 testing and direct parent updates.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="font-heading mt-3 text-base font-extrabold text-[#0F2942]">
                Discipline &amp; Transparency
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Mobile-free classrooms, verified Digital Student IDs, online Homework Diary, and clear subject-wise Progress Graphs keep parents connected every day.
              </p>
            </div>
          </section>

          {/* Academic Wings */}
          <section>
            <div className="mb-4">
              <span className="text-[11px] font-extrabold tracking-wider text-amber-600 uppercase">
                Academics
              </span>
              <h2 className="font-heading text-xl font-extrabold text-[#0F2942] sm:text-2xl">
                Academic Wings (Nursery to Class 12th)
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ACADEMIC_WINGS.map((wing) => (
                <div
                  key={wing.title}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                      {wing.title}
                    </h3>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                      {wing.classes}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {wing.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* School Bus Routes & Winter Timing Guide */}
          <section
            id="transport"
            className="scroll-mt-20 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="bg-gradient-to-r from-[#0F2942] to-[#173B5E] px-4 py-4 text-white sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 border border-amber-300/30 text-amber-300">
                    <Bus className="h-5 w-5 shrink-0" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading text-base font-extrabold leading-tight sm:text-lg">
                      School Bus Routes &amp; Transport Guide
                    </h2>
                    <p className="mt-0.5 text-[11px] text-blue-100/80 sm:text-xs">
                      Safe daily pick-up &amp; drop across 9 designated village routes
                    </p>
                  </div>
                </div>
                <div className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-[#0F2942] sm:text-xs">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>Winter Timing: 08:00 AM – 09:00 AM</span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              <div>
                <p className="mb-3 text-xs font-extrabold tracking-wide text-slate-500 uppercase">
                  Active School Bus Routes ({TRANSPORT_ROUTES.length} Designated Areas)
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {TRANSPORT_ROUTES.map((route, idx) => (
                    <div
                      key={route}
                      className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/80 px-3 py-2.5 shadow-2xs"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0F2942] text-[10px] font-extrabold text-amber-300">
                        {idx + 1}
                      </span>
                      <span className="text-[11px] sm:text-xs font-extrabold tracking-wide text-[#0F2942] break-words">
                        {route}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transport In-Charge Contact */}
              <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-extrabold tracking-wider text-amber-800 uppercase">
                      Transport &amp; Bus Route Enquiry
                    </p>
                    <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                      Mr. Aaqib Abbas Bhatti
                    </p>
                    <p className="text-xs text-slate-600">
                      Call for stop timing, route confirmation &amp; transport registration
                    </p>
                  </div>
                </div>
                <a
                  href="tel:+919149636385"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] sm:text-sm"
                >
                  <Phone className="h-4 w-4" />
                  <span>+91 91496 36385</span>
                </a>
              </div>
            </div>
          </section>

          {/* Campus Location & Google Map */}
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
                <div>
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    Campus Location (Bawli, Saaj — Thana Mandi)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    District Rajouri, Jammu &amp; Kashmir
                  </p>
                </div>
              </div>
              <a
                href="https://maps.google.com/?q=English+Medium+Public+Higher+Secondary+School+Bawli+Thana+Mandi+Rajouri"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
              >
                <span>Open in Google Maps ↗</span>
              </a>
            </div>
            <div className="h-60 w-full bg-slate-100 sm:h-72">
              <iframe
                title="EMPHSS Bawli Campus Location"
                src="https://www.google.com/maps?q=English+Medium+Public+Higher+Secondary+School+Bawli+Thana+Mandi+Rajouri&output=embed"
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </section>

          {/* Parent FAQs */}
          <section id="faq" className="scroll-mt-20">
            <div className="mb-4">
              <span className="text-[11px] font-extrabold tracking-wider text-amber-600 uppercase">
                Parents Guide
              </span>
              <h2 className="font-heading text-xl font-extrabold text-[#0F2942] sm:text-2xl">
                Frequently Asked Questions (FAQs)
              </h2>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Quick answers to the most common questions from parents and students.
              </p>
            </div>
            <AboutFaqAccordion items={PARENT_FAQS} />
          </section>

          {/* Quick Links Strip */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 sm:text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>Want to visit the campus or talk to our office?</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/principal"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
              >
                Principal&apos;s Message
              </Link>
              <Link
                href="/record-office"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
              >
                Record Office
              </Link>
              <Link
                href="/contact"
                className="rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-[#163B5E]"
              >
                Contact &amp; Location
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
