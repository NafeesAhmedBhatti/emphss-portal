import { notFound } from "next/navigation";
import ConcessionDemoClient from "@/components/ConcessionDemoClient";

export const dynamic = "force-dynamic";

export default function ConcessionDemoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <ConcessionDemoClient />;
}
