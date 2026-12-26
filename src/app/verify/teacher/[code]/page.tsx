import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  XCircle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sanitizeTeacherForVerify } from "@/lib/id-verify";
import { resolveVerifyStaffViewer } from "@/lib/verify-staff-viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Faculty Verification | EMPHSS Bawli",
  robots: { index: false, follow: false },
};

export default async function VerifyTeacherPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const rawCode = decodeURIComponent(code || "").trim();

  const [viewer, teacher] = await Promise.all([
    resolveVerifyStaffViewer(),
    rawCode
      ? prisma.teacher.findFirst({
          where: {
            teacherCode: { equals: rawCode, mode: "insensitive" },
          },
          select: {
            teacherCode: true,
            fullName: true,
            qualification: true,
            classesTaught: true,
            formTeacherClass: true,
            subjects: true,
            roleSummary: true,
            photoData: true,
            isActive: true,
            mobileNumber: true,
            address: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const verified = teacher ? sanitizeTeacherForVerify(teacher, viewer) : null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-white px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Official School Header */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-[#061526] px-4 py-3 text-white shadow-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-v3.png"
              alt="EMPHSS Crest"
              className="h-10 w-10 shrink-0 rounded-full border border-amber-400 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                EMPHSS Bawli • Official Faculty Verification
              </p>
              <p className="font-heading truncate text-sm font-black text-white">
                English Medium Public Higher Secondary School
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-white/20"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>emphss.in</span>
          </Link>
        </div>

        {!verified ? (
          <div className="rounded-3xl border-2 border-rose-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <XCircle className="h-8 w-8" />
            </div>
            <h1 className="font-heading mt-3 text-lg font-black text-[#0F2942]">
              Invalid or Unrecognized Faculty ID
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              No official staff record matched ID{" "}
              <span className="font-mono font-bold text-rose-700">
                {rawCode || "—"}
              </span>{" "}
              in the EMPHSS Bawli directory.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href="tel:+919103214843"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>Call School Office</span>
              </a>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
              >
                <span>Go to emphss.in</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* VIP Obsidian Royal Navy & Gold Verified Faculty Card */}
            <div className="overflow-hidden rounded-3xl border-2 border-amber-400 bg-gradient-to-br from-[#061526] via-[#0B223A] to-[#0F2D4C] text-white shadow-xl">
              {/* Live Active / Inactive Strip */}
              {verified.publicCard.isActive ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {verified.publicCard.isPrincipal
                      ? "Verified Head of Institution"
                      : "Verified Active Faculty"}
                  </span>
                  <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black">
                    {verified.publicCard.teacherCode}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-rose-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Former / Inactive Staff
                  </span>
                  <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black">
                    {verified.publicCard.teacherCode}
                  </span>
                </div>
              )}

              <div className="p-5">
                <div className="flex items-center gap-4">
                  <div className="shrink-0 rounded-2xl border-2 border-amber-400 bg-amber-400/15 p-1">
                    <div className="h-24 w-20 overflow-hidden rounded-xl border border-white/70 bg-[#133250]">
                      {verified.publicCard.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={verified.publicCard.photoData}
                          alt={verified.publicCard.fullName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-amber-200/60">
                          <User className="h-8 w-8" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-[#061526] uppercase">
                      ★ {verified.publicCard.roleTitle}
                    </span>
                    <h1 className="font-heading mt-1.5 text-lg leading-tight font-black text-white uppercase sm:text-xl">
                      {verified.publicCard.fullName}
                    </h1>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-amber-200 uppercase">
                      <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                      <span>{verified.publicCard.qualification}</span>
                    </p>
                  </div>
                </div>

                {/* Live Academic Allocation (Updates Automatically Mid-Year!) */}
                <div className="mt-4 space-y-2.5 rounded-2xl border border-amber-400/25 bg-white/8 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                      <BookOpen className="h-3.5 w-3.5" />
                      Live Academic Allocation
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9.5px] font-bold text-emerald-200">
                      Synced Live
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-bold text-slate-300 uppercase">
                        Form Teacher / Charge
                      </p>
                      <p className="mt-0.5 text-xs font-black text-white">
                        {verified.publicCard.isPrincipal
                          ? "Head of Institution"
                          : verified.publicCard.formTeacherClass
                          ? `Class ${verified.publicCard.formTeacherClass}`
                          : verified.publicCard.roleTitle}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-300 uppercase">
                        Current Classes / Wing
                      </p>
                      <p className="mt-0.5 text-xs font-black text-white">
                        {verified.publicCard.classesTaught}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Privacy Notice */}
                <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-[11px] text-slate-200">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>
                    Personal phone number and home address are hidden from
                    public scans for staff privacy.
                  </span>
                </div>
              </div>
            </div>

            {/* Staff-Only Official Contact Unlock */}
            {verified.staffDetails ? (
              <div className="rounded-3xl border-2 border-amber-300 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-[#0F2942] uppercase">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Internal Staff Directory Info
                  </span>
                  <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                    {verified.staffDetails.viewerLabel}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Official Mobile
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-black text-[#0F2942]">
                      {verified.staffDetails.mobileNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Address
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{verified.staffDetails.address}</span>
                    </p>
                  </div>
                </div>
                {verified.staffDetails.mobileNumber !== "—" && (
                  <div className="mt-3">
                    <a
                      href={`tel:${verified.staffDetails.mobileNumber}`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Call Faculty Member</span>
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs">
                <p className="text-xs font-bold text-[#0F2942]">
                  Official Verification • EMPHSS Bawli
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <a
                    href="tel:+919103214843"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>School Office (+91 91032 14843)</span>
                  </a>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
