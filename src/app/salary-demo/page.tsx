import { notFound } from "next/navigation";
import SalaryDemoClient from "@/components/SalaryDemoClient";

export const dynamic = "force-dynamic";

export default function SalaryDemoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <SalaryDemoClient />;
}
