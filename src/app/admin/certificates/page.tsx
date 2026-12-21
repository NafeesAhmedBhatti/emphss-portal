import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import RecordCertificateQueuePanel from "@/components/RecordCertificateQueuePanel";

export const dynamic = "force-dynamic";

export default async function AdminCertificatesPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <RecordCertificateQueuePanel />;
}
