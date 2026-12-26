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
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-extrabold text-[#0F2942]">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            {admissionsOpen
              ? `Admissions Open • Session ${admissionSession}`
              : `Campus & Admission Enquiry Open • Session ${admissionSession}`}
          </span>
          <h1 className="font-heading mt-2.5 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            EMPHSS Bawli — Admissions &amp; Campus Enquiry
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {admissionsOpen ? (
              <>
                Apply for Nursery / LKG to Class 12th for the{" "}
                <strong>{admissionSession}</strong> academic session.
              </>
            ) : (
              <>
                Submit an admission or campus enquiry anytime during the year
                for Nursery to Class 12th (Session{" "}
                <strong>{admissionSession}</strong>). Our school office will
                personally contact you with full details.
              </>
            )}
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
