import { Suspense } from "react";
import { getCachedPublicSettings } from "@/lib/public-settings";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudentPortalClient } from "@/components/StudentPortalClient";

// Edge-cached ISR shell so tapping "Student Corner" opens immediately from CDN,
// while student identity & private tabs hydrate live on the client.
export const revalidate = 60;

export default async function StudentPortalPage() {
  const settings = await getCachedPublicSettings();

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
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
