import { Suspense } from "react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudentPortalClient } from "@/components/StudentPortalClient";

export const dynamic = "force-dynamic";

export default async function StudentPortalPage() {
  const settings = await withFastFallback(
    prisma.schoolSettings.findUnique({
      where: { id: "main" },
      select: { feeCardOpen: true },
    }),
    2500,
    null
  );

  const feeCardOpen = settings?.feeCardOpen ?? false;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 px-4 py-10 sm:px-6">
        <Suspense fallback={null}>
          <StudentPortalClient feeCardOpen={feeCardOpen} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
