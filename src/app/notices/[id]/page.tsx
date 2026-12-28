import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { getAuthorizedTeacher } from "@/lib/teacher-authz";
import { createPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Calendar } from "lucide-react";
import { prisma, withFastFallback } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { U3DateSheetNoticeView } from "@/components/U3DateSheetNoticeView";
import { parseDateSheetContent } from "@/lib/datesheet-parser";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const notice = await withFastFallback(
    prisma.notice.findUnique({
      where: { id },
      select: { title: true, content: true, category: true, isActive: true, expiresAt: true },
    }),
    3000,
    null
  );

  if (
    !notice ||
    !notice.isActive ||
    (notice.expiresAt && notice.expiresAt <= new Date()) ||
    notice.category === "Staff Only"
  ) {
    return createPageMetadata({
      path: `/notices/${id}`,
      title: "Official School Notice",
      description:
        "Official school circular and notice board for English Medium Public Higher Secondary School (EMPHSS), Bawli.",
      noindex: true,
    });
  }

  const summary =
    notice.content.replace(/\s+/g, " ").trim().slice(0, 155) ||
    "Official school notice from English Medium Public Higher Secondary School (EMPHSS), Bawli.";

  return createPageMetadata({
    path: `/notices/${id}`,
    title: notice.title,
    description: summary,
  });
}

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const notice = await withFastFallback(
    prisma.notice.findUnique({ where: { id } }),
    8000,
    null
  );

  if (!notice || !notice.isActive || (notice.expiresAt && notice.expiresAt <= new Date())) {
    redirect("/#notices");
  }

  if (notice.category === "Staff Only") {
    const session = await getSession();
    if (!session || !(await getAuthorizedTeacher(session))) redirect("/login?tab=teacher");
  }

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

      <main className="flex-1 px-3.5 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-4xl">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            {/* Compact Full-Width Header (No Empty Side Space) */}
            <div className="border-b-4 border-amber-500 bg-gradient-to-r from-[#0F2942] to-[#173E63] px-5 py-4 text-white sm:px-7 sm:py-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  Official School Notice • EMPHSS Bawli
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                  <Calendar className="h-3.5 w-3.5 text-amber-400" />
                  {formattedDate}
                </span>
              </div>
              <h1 className="font-heading mt-2.5 text-base leading-snug font-extrabold text-white sm:text-xl">
                {notice.title}
              </h1>
            </div>

            {/* Clean Notice Body */}
            <div className="p-4 sm:p-7">
              {(!notice.attachmentData &&
                (parseDateSheetContent(notice.content) !== null ||
                  /u3|date\s*sheet/i.test(notice.title))) ? (
                <U3DateSheetNoticeView
                  title={notice.title}
                  content={notice.content}
                />
              ) : (
                <div className="space-y-5">
                  <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
                    {notice.content}
                  </div>
                  {notice.attachmentData && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={notice.attachmentData}
                        alt={notice.title}
                        className="mx-auto max-h-[780px] w-full rounded-xl object-contain"
                      />
                      <div className="mt-2.5 flex justify-end">
                        <a
                          href={notice.attachmentData}
                          download={`${notice.title.replace(/[^a-z0-9]+/gi, "_")}.jpg`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-[#0F2942] shadow-xs hover:bg-amber-400"
                        >
                          Download Attachment Image
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-7 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full drop-shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/emphss-crest-v3.png?v=5"
                      alt="EMPHSS Bawli Royal Crest"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-heading text-xs font-bold text-[#0F2942] sm:text-sm">
                      Office of the Principal &amp; Administration
                    </p>
                    <p className="text-[11px] text-slate-500">
                      English Medium Public Higher Secondary School, Bawli
                    </p>
                  </div>
                </div>

                <Link
                  href="/#notices"
                  className="inline-flex items-center gap-1.5 self-start rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#163B5E] sm:self-center"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-amber-400" />
                  Back to Notice Board
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
