import {defaultFeeSession} from "@/lib/fee-session";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { StudentFeeSetupPanel } from "@/components/StudentFeeSetupPanel";

export const dynamic = "force-dynamic";

export default async function AdminFeeSetupPage() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login?tab=admin");
  }

  return <StudentFeeSetupPanel initialSession={await defaultFeeSession()} />;
}
