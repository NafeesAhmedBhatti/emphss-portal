import { publicPortrait } from "@/lib/r2-storage";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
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
  const classPills = verified
    ? verified.publicCard.classesTaught
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-white px-3.5 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md space-y-3.5">
        {/* Compact Centered Official School Brand Header */}
        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/35 bg-[#061526] px-3.5 py-2.5 text-white shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/emphss-crest-v3.png"
            alt="EMPHSS Crest"
            className="h-10 w-10 shrink-0 rounded-full border border-amber-400 bg-white object-contain p-0.5"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black tracking-wider text-amber-300 uppercase">
              Official ID Verification
            </p>
            <p className="font-heading truncate text-sm leading-tight font-extrabold text-white">
              EMPHSS Bawli
            </p>
            <p className="truncate text-[10.5px] font-medium text-slate-300">
              English Medium Public Hr. Sec. School
            </p>
          </div>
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
              in the EMPHSS Bawli registry.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a
                href="tel:+919103214843"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 py-2.5 text-xs font-extrabold text-amber-300"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>Call Office</span>
              </a>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-[#0F2942]"
              >
                <span>emphss.in</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* VIP Mobile-First Digital Faculty Pass */}
            <div className="overflow-hidden rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#061526] via-[#0B223A] to-[#081A2E] text-white shadow-xl">
              {/* Crisp Single-Line Verified Banner */}
              {verified.publicCard.isActive ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap uppercase sm:text-xs">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {verified.publicCard.isPrincipal
                        ? "Verified Principal"
                        : "Verified Active Faculty"}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black whitespace-nowrap">
                    {verified.publicCard.teacherCode}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-rose-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap uppercase sm:text-xs">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Former / Inactive Staff</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black whitespace-nowrap">
                    {verified.publicCard.teacherCode}
                  </span>
                </div>
              )}

              <div className="space-y-4 p-5">
                {/* Centered Executive Portrait Hero */}
                <div className="flex flex-col items-center text-center">
                  <div className="rounded-2xl border-2 border-amber-400 bg-amber-400/15 p-1 shadow-lg">
                    <div className="h-28 w-24 overflow-hidden rounded-xl border border-white/75 bg-[#133250]">
                      {verified.publicCard.photoData ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={publicPortrait(verified.publicCard.photoData) ?? undefined}
                          alt={verified.publicCard.fullName}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-amber-200/60">
                          <User className="h-9 w-9" />
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="mt-3 inline-flex items-center rounded-full border border-amber-100/70 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 px-3.5 py-1 text-[10.5px] font-black tracking-wide text-[#061526] uppercase shadow-sm">
                    ★ {verified.publicCard.roleTitle}
                  </span>

                  <h1 className="font-heading mt-2 text-xl leading-tight font-black tracking-tight text-white uppercase">
                    {verified.publicCard.fullName}
                  </h1>

                  <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-bold text-amber-200 uppercase">
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>{verified.publicCard.qualification}</span>
                  </p>
                </div>

                {/* Structured Live Allocation Box (Zero Awkward Wrapping!) */}
                <div className="space-y-3 rounded-2xl border border-amber-400/25 bg-[#040E1A]/65 p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <span className="flex items-center gap-1.5 text-[10.5px] font-black tracking-wider text-amber-300 whitespace-nowrap uppercase">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      <span>Live Allocation</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200 whitespace-nowrap">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span>Live</span>
                    </span>
                  </div>

                  {/* Form Teacher / Primary Charge */}
                  <div className="rounded-xl border border-white/10 bg-white/6 px-3 py-2.5">
                    <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                      Form Teacher / Charge
                    </p>
                    <p className="mt-0.5 text-sm font-black text-white">
                      {verified.publicCard.isPrincipal
                        ? "Head of Institution"
                        : verified.publicCard.formTeacherClass
                        ? `Class ${verified.publicCard.formTeacherClass}`
                        : verified.publicCard.roleTitle}
                    </p>
                  </div>

                  {/* Assigned Classes as Clean Pills */}
                  <div className="rounded-xl border border-white/10 bg-white/6 px-3 py-2.5">
                    <p className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                      Current Classes / Wing
                    </p>
                    {classPills.length > 1 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {classPills.map((cls) => (
                          <span
                            key={cls}
                            className="rounded-lg border border-amber-400/35 bg-amber-400/12 px-2.5 py-1 text-[11px] font-extrabold text-amber-100 whitespace-nowrap"
                          >
                            {cls}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-sm font-black text-white">
                        {verified.publicCard.classesTaught}
                      </p>
                    )}
                  </div>
                </div>

                {/* Compact Verification Footer */}
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/6 px-3 py-2 text-center text-[11px] font-semibold text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>Verified live from EMPHSS Bawli Faculty Register</span>
                </div>
              </div>
            </div>

            {/* Staff-Only Internal Contact Unlock */}
            {verified.staffDetails && (
              <div className="rounded-3xl border-2 border-amber-300 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-[#0F2942] uppercase">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span>Internal Staff Info</span>
                    </span>
                    <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
                      Visible only because you are signed in as staff (hidden from public scans)
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-bold text-amber-300 whitespace-nowrap">
                    {verified.staffDetails.viewerLabel}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Official Mobile
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-black text-[#0F2942] sm:text-sm">
                      {verified.staffDetails.mobileNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Address
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="truncate">
                        {verified.staffDetails.address}
                      </span>
                    </p>
                  </div>
                </div>
                {verified.staffDetails.mobileNumber !== "—" && (
                  <a
                    href={`tel:${verified.staffDetails.mobileNumber}`}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call Faculty Member</span>
                  </a>
                )}
              </div>
            )}

            {/* Clean Equal 2-Button School Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="tel:+919103214843"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E]"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">Call School Office</span>
              </a>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-slate-50"
              >
                <span className="whitespace-nowrap">Visit emphss.in</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
