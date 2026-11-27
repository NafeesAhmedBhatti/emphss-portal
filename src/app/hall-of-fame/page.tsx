import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HallOfFameClient } from "@/components/HallOfFameClient";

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
