import { Sparkles } from "lucide-react";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { getAdmissionSessionForDate } from "@/lib/constants";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdmissionEnquiryForm } from "@/components/AdmissionEnquiryForm";
import { PrintableAdmissionFormCard } from "@/components/PrintableAdmissionFormCard";

export const revalidate = 60;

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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-[11px] font-extrabold whitespace-nowrap text-[#0F2942] sm:text-xs">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            {admissionsOpen
              ? `Admissions Open • ${admissionSession}`
              : `Enquiries Open • ${admissionSession}`}
          </span>
          <h1 className="font-heading mt-2.5 text-2xl font-extrabold tracking-tight text-[#0F2942] sm:text-3xl">
            Admissions &amp; Campus Enquiry
          </h1>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600 sm:text-sm">
            Respected Parents, kindly share your child&apos;s details for Nursery
            to Class 12th (JKBOSE) — our EMPHSS Bawli office will warmly assist
            you.
          </p>
        </div>

        <AdmissionEnquiryForm
          admissionSession={admissionSession}
          admissionsOpen={admissionsOpen}
        />

        {admissionsOpen && (
          <div className="mx-auto mt-6 max-w-3xl">
            <PrintableAdmissionFormCard admissionSession={admissionSession} />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
