import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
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

export const metadata: Metadata = createPageMetadata({
  path: "/about",
  title: "About School",
  description:
    "Learn about English Medium Public Higher Secondary School (EMPHSS), Bawli — Est. 2003, JKBOSE Affiliated, Nursery to Class 12th, Academic Wings, School Bus Routes, and Parent FAQs.",
});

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
      "English Medium Public Higher Secondary School (EMPHSS), Bawli (District Rajouri, J&K) has been serving families since 2003, offering classes from Nursery / LKG up to Class 12th, recognised & affiliated with the Jammu & Kashmir Board of School Education (JKBOSE).",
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
      "Open Student Corner on this website and verify using your child's Class & Roll Number (or Student ID), Date of Birth, and Mother's Name. No password or mobile OTP is needed. Inside, you can view the Digital ID Card, Class Homework Diary, Marks Cards, Academic Progress Graph, and Fee Card.",
  },
  {
    question: "How does the Class Homework Diary work for students?",
    answer:
      "Class teachers post subject-wise homework with instructions and optional worksheet photos directly to their class. Only students with an active School ID can view their class homework. Once the student finishes writing the work in their notebook, they can tap 'Mark Done in Notebook' so the teacher sees their completion.",
  },
  {
    question: "How are exams conducted and where can we see subject-wise progress?",
    answer:
      "The school conducts structured continuous assessments (Formative Assessments F1–F6 and Summative / Board Pre-Board evaluations, alongside Unit & Term exams). Once published, parents can view both the printable Marks Card and the Subject-Wise Academic Progress Graph right inside the Results tab of Student Corner.",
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
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:space-y-8 sm:px-6 sm:py-8">
          {/* Sleek, Clean Mobile-First Hero Card */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A1E33] via-[#0F2942] to-[#15395B] px-5 py-6 text-center text-white shadow-md sm:px-8 sm:py-7 sm:text-left">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-white/10 px-3 py-1 text-[10.5px] font-extrabold tracking-wider whitespace-nowrap text-amber-300 uppercase">
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>Est. 2003 • JKBOSE • Nursery – 12th</span>
            </div>
            <h1 className="font-heading mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              About EMPHSS
            </h1>
            <p className="mx-auto mt-2 max-w-2xl text-justify text-xs leading-relaxed text-slate-200 sm:mx-0 sm:text-left sm:text-sm">
              English Medium Public Higher Secondary School, Bawli has been
              nurturing students since 2003 with disciplined JKBOSE academics,
              strong moral values, safe school transport across 9+ routes, and
              a transparent digital parent portal.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
              <a
                href="#transport"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-[#0F2942] shadow-xs transition hover:bg-amber-300 active:scale-[0.98]"
              >
                <Bus className="h-3.5 w-3.5 shrink-0" />
                <span>Bus Routes</span>
              </a>
              <a
                href="#faq"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white transition hover:bg-white/20 active:scale-[0.98]"
              >
                <span>Parent FAQs</span>
              </a>
            </div>
          </section>

          {/* Vision, Mission & Discipline (Compact Horizontal Cards on Mobile, 3-Col on Desktop) */}
          <section className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              {
                icon: Award,
                title: "Our Vision",
                text: "To nurture confident, disciplined, and knowledgeable students who excel in JKBOSE board examinations and carry strong ethical values into society.",
              },
              {
                icon: BookOpen,
                title: "Our Mission",
                text: "Deliver focused, distraction-free classroom teaching with personal attention to every learner, backed by regular U1–T2 testing and direct parent updates.",
              },
              {
                icon: ShieldCheck,
                title: "Discipline & Transparency",
                text: "Mobile-free classrooms, verified Digital Student IDs, online Homework Diary, and clear subject-wise Progress Graphs keep parents connected every day.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:block sm:rounded-3xl sm:p-5"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 sm:h-10 sm:w-10 sm:rounded-2xl">
                    <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:mt-3 sm:text-base">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-justify text-xs leading-relaxed text-slate-600 sm:mt-1.5 sm:text-sm">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Academic Wings */}
          <section>
            <div className="mb-3 flex items-end justify-between gap-2 sm:mb-4">
              <div>
                <span className="text-[10.5px] font-extrabold tracking-wider text-amber-600 uppercase">
                  Academics
                </span>
                <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-2xl">
                  Academic Wings
                </h2>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-bold whitespace-nowrap text-[#0F2942] sm:text-xs">
                Nursery – Class 12th
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
              {ACADEMIC_WINGS.map((wing) => (
                <div
                  key={wing.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                      {wing.title}
                    </h3>
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                      {wing.classes}
                    </span>
                  </div>
                  <p className="mt-1.5 text-justify text-xs leading-relaxed text-slate-600">
                    {wing.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* School Bus Routes & Timing Guide */}
          <section
            id="transport"
            className="scroll-mt-20 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="bg-gradient-to-r from-[#0A1E33] via-[#0F2942] to-[#173B5E] px-4 py-4 text-white sm:px-6">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/20 text-amber-300 sm:h-10 sm:w-10">
                    <Bus className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-heading text-sm font-extrabold leading-tight sm:text-lg">
                      School Bus Routes &amp; Timings
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-300 sm:text-xs">
                      Safe daily pick-up &amp; drop across 9+ village routes
                    </p>
                  </div>
                </div>
                <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[10.5px] font-extrabold whitespace-nowrap text-[#0F2942] sm:text-xs">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>Winter: 08:00 AM – 09:00 AM</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-4 sm:space-y-5 sm:p-6">
              <div>
                <p className="mb-2.5 text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
                  Active School Bus Routes ({TRANSPORT_ROUTES.length} Areas)
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
                  {TRANSPORT_ROUTES.map((route, idx) => (
                    <div
                      key={route}
                      className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-2.5 py-2 shadow-2xs sm:rounded-2xl sm:px-3 sm:py-2.5"
                    >
                      <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md bg-[#0F2942] text-[10px] font-extrabold text-amber-300 sm:h-6 sm:w-6 sm:rounded-lg">
                        {idx + 1}
                      </span>
                      <span className="truncate text-[11px] font-extrabold tracking-wide text-[#0F2942] sm:text-xs">
                        {route}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transport In-Charge Contact */}
              <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 sm:h-10 sm:w-10">
                    <Users className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
                      Transport &amp; Bus Route Helpdesk
                    </p>
                    <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                      Mr. Aaqib Abbas Bhatti
                    </p>
                    <p className="text-[11px] text-slate-600 sm:text-xs">
                      Respected parents may call for exact stop timings &amp; route details
                    </p>
                  </div>
                </div>
                <a
                  href="tel:+919149636385"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] sm:text-sm"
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
                <MapPin className="h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                    Campus Location — EMPHSS Bawli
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
                <span>Open in Maps ↗</span>
              </a>
            </div>
            <div className="h-56 w-full bg-slate-100 sm:h-72">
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
            <div className="mb-3.5 sm:mb-4">
              <span className="text-[10.5px] font-extrabold tracking-wider text-amber-600 uppercase">
                Parents Guide
              </span>
              <h2 className="font-heading text-lg font-extrabold text-[#0F2942] sm:text-2xl">
                Frequently Asked Questions
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Helpful answers for respected parents and families.
              </p>
            </div>
            <AboutFaqAccordion items={PARENT_FAQS} />
          </section>

          {/* Quick Links Strip */}
          <section className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 sm:text-sm">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>Respected parents are warmly welcome to visit our campus.</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Link
                href="/admissions"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
              >
                Admissions &amp; Enquiry
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-9 items-center justify-center rounded-xl bg-[#0F2942] px-3.5 text-xs font-bold text-amber-300 hover:bg-[#163B5E]"
              >
                Contact &amp; Map
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
