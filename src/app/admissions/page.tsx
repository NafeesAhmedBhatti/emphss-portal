import Link from "next/link";
import { Lock } from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { sessionForStartYear } from "@/lib/promotion";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AdmissionEnquiryForm } from "@/components/AdmissionEnquiryForm";
import { PrintableAdmissionFormCard } from "@/components/PrintableAdmissionFormCard";

export const dynamic = "force-dynamic";

function getNextAdmissionSession(currentSession: string): string {
  const match = currentSession.match(/^(\d{4})-(\d{2})$/);
  if (!match) return "2027-28";
  const startYear = Number.parseInt(match[1], 10);
  return sessionForStartYear(startYear + 1);
}

export default async function AdmissionsPage() {
  const settings = await withFastFallback(
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { currentSession: true, admissionsOpen: true },
    }),
    2500,
    null
  );

  const currentSession = settings?.currentSession ?? "2026-27";
  const admissionsOpen = settings?.admissionsOpen ?? false;
  const admissionSession = getNextAdmissionSession(currentSession);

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
              Online admissions for Session <strong>{admissionSession}</strong>{" "}
              are currently closed by the school administration. Please check
              back soon or contact the EMPHSS Bawli school office for updates.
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
          <AdmissionEnquiryForm admissionSession={admissionSession} />
        )}

        <div className="mx-auto mt-6 max-w-3xl">
          <PrintableAdmissionFormCard />
        </div>
      </main>

      <Footer />
    </div>
  );
}
