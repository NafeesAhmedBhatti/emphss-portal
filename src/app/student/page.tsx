import type { Metadata } from "next";
import { Suspense } from "react";
import { createPageMetadata } from "@/lib/seo";
import {
  getCachedActiveClasses,
  getCachedPublicSettings,
} from "@/lib/public-settings";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudentPortalClient } from "@/components/StudentPortalClient";

// Edge-cached ISR shell so tapping "Student Corner" opens immediately from CDN,
// while student identity & private tabs hydrate live on the client.
export const revalidate = 60;

export const metadata: Metadata = createPageMetadata({
  path: "/student",
  title: "Student Corner",
  description:
    "Private student & parent portal for EMPHSS Bawli — verify student credentials to access Digital ID Card, Exam Results, Homework, Attendance, and Fee Card.",
  noindex: true,
});

export default async function StudentPortalPage() {
  const [settings, activeClasses] = await Promise.all([
    getCachedPublicSettings(),
    getCachedActiveClasses(),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Suspense fallback={null}>
          <StudentPortalClient
            feeCardOpen={settings.feeCardOpen}
            correctionsOpen={settings.correctionsOpen}
            certificatesOpen={settings.certificatesOpen}
            streamUpgradeOpen={settings.streamUpgradeOpen}
            attendanceOpen={settings.attendanceOpen}
            calendarParentDatesOpen={settings.calendarParentDatesOpen}
            activeClasses={activeClasses}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
