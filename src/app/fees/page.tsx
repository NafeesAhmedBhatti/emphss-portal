import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FeeManagementWorkspace } from "@/components/FeeManagementWorkspace";
import { isLocalFeeSandboxEnabled } from "@/lib/local-fee-sandbox";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function FeesWorkspacePage() {
  // Admins manage fees inside the Admin portal (clean mobile layout)
  const session = await getSession();
  if (session?.role === "admin") {
    redirect("/admin/finance");
  }
  const showDemoSwitcher = isLocalFeeSandboxEnabled();
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1">
        <FeeManagementWorkspace showDemoSwitcher={showDemoSwitcher} />
      </main>
      <Footer />
    </div>
  );
}
