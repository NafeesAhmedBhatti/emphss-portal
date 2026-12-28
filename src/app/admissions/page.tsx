import type { Metadata } from "next";
import { Lock, Sparkles } from "lucide-react";
import { createPageMetadata } from "@/lib/seo";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { getAdmissionSessionForDate } from "@/lib/constants";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdmissionEnquiryForm } from "@/components/AdmissionEnquiryForm";
import { PrintableAdmissionFormCard } from "@/components/PrintableAdmissionFormCard";

export const revalidate = 60;

export const metadata: Metadata = createPageMetadata({
  path: "/admissions",
  title: "Admissions & Campus Enquiry",
  description:
    "Apply for admission or check admission enquiry status at English Medium Public Higher Secondary School (EMPHSS), Bawli, Rajouri — Nursery to Class 12th (JKBOSE).",
});

export default async function AdmissionsPage() {
  const settings = await getCachedPublicSettings();
  const currentSession = settings.currentSession;
  const admissionsOpen = settings.admissionsOpen;
  const admissionSession = getAdmissionSessionForDate(currentSession);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto mb-5 max-w-2xl text-center sm:mb-6">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-extrabold whitespace-nowrap sm:text-xs ${
              admissionsOpen
                ? "border-amber-300 bg-amber-50 text-[#0F2942]"
                : "border-slate-300 bg-white text-[#0F2942]"
            }`}
          >
            {admissionsOpen ? (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : (
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            )}
            {admissionsOpen
              ? `Admissions Open • ${admissionSession}`
              : `Admissions Closed • ${admissionSession}`}
          </span>
          <h1 className="font-heading mt-2.5 text-2xl font-extrabold tracking-tight text-[#0F2942] sm:text-3xl">
            {admissionsOpen
              ? "Admissions & Campus Enquiry"
              : "Admissions & Enquiry Status"}
          </h1>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600 sm:text-sm">
            {admissionsOpen
              ? "Respected Parents, kindly share your child's details for Nursery to Class 12th (JKBOSE) — our EMPHSS Bawli office will warmly assist you."
              : `Respected Parents, online admissions for Session ${admissionSession} are currently closed. Kindly contact the EMPHSS Bawli School Office for upcoming admission dates or assistance.`}
          </p>
        </div>

        <AdmissionEnquiryForm
          admissionSession={admissionSession}
          admissionsOpen={admissionsOpen}
        />

        {admissionsOpen && (
          <div className="mx-auto mt-6 max-w-2xl">
            <PrintableAdmissionFormCard admissionSession={admissionSession} />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
