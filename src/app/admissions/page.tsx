import Link from "next/link";
import { Lock } from "lucide-react";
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
          <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-extrabold text-[#0F2942]">
            {admissionsOpen
              ? `Admissions Open • Session ${admissionSession}`
              : `Admissions • Session ${admissionSession}`}
          </span>
          <h1 className="font-heading mt-2.5 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
            EMPHSS Bawli — New Admission Enquiry
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Apply for Nursery / LKG to Class 12th for the upcoming{" "}
            <strong>{admissionSession}</strong> academic session.
          </p>
        </div>

        {!admissionsOpen ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="font-heading mt-4 text-lg font-extrabold text-[#0F2942]">
              Admissions are Currently Closed
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Online admissions and admission form downloads for Session{" "}
              <strong>{admissionSession}</strong> are currently closed by the
              school administration. Please check back once admissions open.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link
                href="/"
                className="rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                Back to Home
              </Link>
              <Link
                href="/student"
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Open Student Corner
              </Link>
            </div>
          </div>
        ) : (
          <>
            <AdmissionEnquiryForm admissionSession={admissionSession} />
            <div className="mx-auto mt-6 max-w-3xl">
              <PrintableAdmissionFormCard admissionSession={admissionSession} />
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
