import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DeveloperProfileContent } from "@/components/DeveloperProfileContent";

export const dynamic = "force-dynamic";

export default async function DeveloperPage() {
  const ratingAgg = await withFastFallback(
    prisma.portalRating.aggregate({
      _avg: { stars: true },
      _count: { stars: true },
    }),
    2000,
    { _avg: { stars: null }, _count: { stars: 0 } }
  );

  const initialAverage = ratingAgg._avg.stars
    ? Number(ratingAgg._avg.stars.toFixed(1))
    : 0;
  const initialTotal = ratingAgg._count.stars ?? 0;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <Navbar />

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <DeveloperProfileContent
          portalMode="student"
          initialAverage={initialAverage}
          initialTotal={initialTotal}
        />
      </main>

      <Footer />
    </div>
  );
}
