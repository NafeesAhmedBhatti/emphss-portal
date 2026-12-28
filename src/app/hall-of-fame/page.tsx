import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HallOfFameClient } from "@/components/HallOfFameClient";

export const metadata: Metadata = createPageMetadata({
  path: "/hall-of-fame",
  title: "Hall of Fame",
  description:
    "EMPHSS Bawli student toppers and academic achievements showcase.",
  noindex: true,
});

export default function HallOfFamePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <HallOfFameClient />
      </main>
      <Footer />
    </div>
  );
}
