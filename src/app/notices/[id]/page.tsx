import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Calendar,
  GraduationCap,
  Pin,
  ShieldCheck,
} from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const dynamic = "force-dynamic";

const CATEGORY_STYLES: Record<string, string> = {
  Admission: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Transport: "bg-sky-50 text-sky-800 border-sky-200",
  Timing: "bg-amber-50 text-amber-900 border-amber-200",
  General: "bg-slate-100 text-slate-800 border-slate-200",
};

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const notice = await withFastFallback(
    prisma.notice.findUnique({ where: { id } }),
    2500,
    null
  );

  if (!notice || !notice.isActive) {
    redirect("/#notices");
  }

  const badgeClass =
    CATEGORY_STYLES[notice.category] ?? CATEGORY_STYLES.General;
  const formattedDate = new Date(notice.createdAt)
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
    .replace(/\//g, "-");

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Official Header Banner */}
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#153A5B] to-[#0B1E30] p-5 text-white shadow-lg sm:p-8">
            <div className="flex items-start gap-4 sm:items-center sm:gap-5">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300 shadow-md sm:h-16 sm:w-16">
                <Bell className="h-6 w-6 sm:h-8 sm:w-8" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-semibold text-amber-300">
                    Official Office Notice • EMPHSS Bawli
                  </span>
                  {notice.isPinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                      <Pin className="h-3 w-3" />
                      Pinned Notice
                    </span>
                  )}
                </div>
                <h1 className="font-heading mt-2 text-lg leading-snug font-extrabold text-white sm:text-2xl">
                  {notice.title}
                </h1>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-amber-400" />
                  Issued on: {formattedDate}
                </p>
              </div>
            </div>
          </div>

          {/* Full Notice Document Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${badgeClass}`}
              >
                Category: {notice.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Verified School Announcement
              </span>
            </div>

            <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
              {notice.content}
            </div>

            <div className="mt-8 flex flex-col justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-heading text-sm font-bold text-[#0F2942]">
                    Office of the Principal &amp; Examination Cell
                  </p>
                  <p className="text-xs text-slate-500">
                    English Medium Public Higher Secondary School, Bawli
                  </p>
                </div>
              </div>

              <Link
                href="/#notices"
                className="inline-flex items-center gap-2 self-start rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#163B5E] sm:self-center"
              >
                <ArrowLeft className="h-4 w-4 text-amber-400" />
                Back to Notice Board
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
