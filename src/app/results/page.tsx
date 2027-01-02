import type { Metadata } from "next";
import { Suspense } from "react";
import { createPageMetadata } from "@/lib/seo";
import { getCachedActiveClasses } from "@/lib/public-settings";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudentPortalClient } from "@/components/StudentPortalClient";
import { StudentReportCard } from "@/components/StudentReportCard";

export const metadata: Metadata = createPageMetadata({
  path: "/results",
  title: "Exam Results",
  description:
    "Private student exam result verification portal for EMPHSS Bawli.",
  noindex: true,
});

export default async function StudentResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const [sp, activeClasses] = await Promise.all([
    searchParams,
    getCachedActiveClasses(),
  ]);
  const isLocalManualDemo =
    process.env.NODE_ENV !== "production" && sp?.demo === "manual";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 px-4 py-8 sm:px-6">
        {isLocalManualDemo ? (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-[#0F2942]">
              ★ Localhost Preview — Teacher Marks Card for Manually-Entered Award Roll Student (No Online ID • No Photo • No Mother&apos;s Name • No DOB)
            </div>
            <StudentReportCard referenceId="MANUAL:LOCAL-DEMO" />
          </div>
        ) : (
          <Suspense fallback={null}>
            <StudentPortalClient fixedMode="result" activeClasses={activeClasses} />
          </Suspense>
        )}
      </main>
      <Footer />
    </div>
  );
}
