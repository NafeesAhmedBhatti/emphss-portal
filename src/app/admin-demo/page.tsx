import { notFound } from "next/navigation";
import AdminDemoClient from "@/components/AdminDemoClient";

export const dynamic = "force-dynamic";

export default function AdminDemoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <AdminDemoClient />;
}
