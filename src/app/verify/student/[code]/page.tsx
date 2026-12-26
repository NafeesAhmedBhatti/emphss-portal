import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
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
import { sanitizeStudentForVerify } from "@/lib/id-verify";
import { resolveVerifyStaffViewer } from "@/lib/verify-staff-viewer";
import { formatDobDisplay } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Student Verification | EMPHSS Bawli",
  robots: { index: false, follow: false },
};

export default async function VerifyStudentPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const rawCode = decodeURIComponent(code || "").trim();

  const [viewer, student] = await Promise.all([
    resolveVerifyStaffViewer(),
    rawCode
      ? prisma.student.findFirst({
          where: {
            OR: [
              { referenceId: { equals: rawCode, mode: "insensitive" } },
              { alumniOriginalId: { equals: rawCode, mode: "insensitive" } },
            ],
          },
          select: {
            referenceId: true,
            alumniOriginalId: true,
            studentName: true,
            fatherName: true,
            motherName: true,
            dateOfBirth: true,
            mobileNumber: true,
            currentClass: true,
            rollNumber: true,
            academicYear: true,
            address: true,
            transportMode: true,
            vehicleRoute: true,
            photoData: true,
            status: true,
            graduatedBatch: true,
            graduatedStream: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const verified = student ? sanitizeStudentForVerify(student, viewer) : null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-white px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Official School Header */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#0F2942]/15 bg-[#0F2942] px-4 py-3 text-white shadow-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-v3.png"
              alt="EMPHSS Crest"
              className="h-10 w-10 shrink-0 rounded-full border border-amber-400/70 bg-white object-contain p-0.5"
            />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                EMPHSS Bawli • Official ID Verification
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
              Invalid or Unrecognized Student ID
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              No official student record matched ID{" "}
              <span className="font-mono font-bold text-rose-700">
                {rawCode || "—"}
              </span>{" "}
              in the EMPHSS Bawli registry. Please verify with the School Record
              Office.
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
            {/* Verified Identity Card */}
            <div className="overflow-hidden rounded-3xl border-2 border-[#0F2942] bg-white shadow-md">
              {/* Live Verification Status Strip */}
              {verified.publicCard.isVerifiedActive ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Verified Active Student
                  </span>
                  <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              ) : verified.publicCard.status === "Passed Out" ? (
                <div className="flex items-center justify-between gap-2 bg-amber-500 px-4 py-2.5 text-[#0F2942]">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                    <GraduationCap className="h-4 w-4 shrink-0" />
                    Graduated Alumni • Batch{" "}
                    {verified.publicCard.graduatedBatch ||
                      verified.publicCard.academicYear}
                  </span>
                  <span className="rounded-md bg-[#0F2942]/15 px-2 py-0.5 font-mono text-[11px] font-black">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-rose-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {verified.publicCard.status === "Pending"
                      ? "Registration Pending Approval"
                      : "Inactive / Left School"}
                  </span>
                  <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              )}

              {/* Public Safe Student Profile */}
              <div className="p-5">
                <div className="flex items-center gap-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-slate-100 shadow-xs">
                    {verified.publicCard.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={verified.publicCard.photoData}
                        alt={verified.publicCard.studentName}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <User className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942] uppercase">
                      <ShieldCheck className="h-3 w-3 text-emerald-700" />
                      Session {verified.publicCard.academicYear}
                    </span>
                    <h1 className="font-heading mt-1 text-lg leading-tight font-black text-[#0F2942] uppercase sm:text-xl">
                      {verified.publicCard.studentName}
                    </h1>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600">
                      S/D of{" "}
                      <span className="font-extrabold text-slate-800">
                        {verified.publicCard.fatherName}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Safe Academic Summary Grid */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {verified.publicCard.status === "Passed Out"
                        ? "Graduated Stream"
                        : "Current Class"}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-[#0F2942]">
                      {verified.publicCard.currentClass}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {verified.publicCard.rollNumber ? "Roll Number" : "Status"}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-[#0F2942]">
                      {verified.publicCard.rollNumber
                        ? `Roll #${verified.publicCard.rollNumber}`
                        : verified.publicCard.status}
                    </p>
                  </div>
                </div>

                {/* Child-Safety Privacy Shield Notice */}
                <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11.5px] text-emerald-950">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-extrabold">
                      Child Privacy Protected by EMPHSS
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-emerald-900/85">
                      Parent mobile number, DOB, mother&apos;s name, and home
                      address are strictly hidden from public scans.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Staff-Only Emergency Unlock Box (ONLY rendered when verified Admin or active Teacher!) */}
            {verified.staffEmergency ? (
              <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/80 via-white to-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-[#0F2942] uppercase">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Staff Emergency Info
                  </span>
                  <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                    Unlocked for {verified.staffEmergency.viewerLabel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Parent / Guardian Mobile
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-black text-[#0F2942]">
                      {verified.staffEmergency.mobileNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Transport / Bus Route
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <Bus className="h-3.5 w-3.5 text-amber-600" />
                      <span>
                        {verified.staffEmergency.transportMode ===
                        "School Transport"
                          ? verified.staffEmergency.vehicleRoute ||
                            "School Transport"
                          : "Local"}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Mother&apos;s Name
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#0F2942]">
                      {verified.staffEmergency.motherName}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Date of Birth
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#0F2942]">
                      {formatDobDisplay(verified.staffEmergency.dateOfBirth)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:col-span-2">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Home Address
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{verified.staffEmergency.address}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {verified.staffEmergency.mobileNumber !== "—" && (
                    <a
                      href={`tel:${verified.staffEmergency.mobileNumber}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>Call Parent Now</span>
                    </a>
                  )}
                  <Link
                    href={
                      verified.staffEmergency.role === "admin"
                        ? "/admin/students"
                        : "/teacher/dashboard"
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    <span>Open Portal →</span>
                  </Link>
                </div>
              </div>
            ) : (
              /* Public Emergency Helpline Card */
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs">
                <p className="text-xs font-bold text-[#0F2942]">
                  Found this ID Card or need emergency assistance?
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Contact EMPHSS Bawli School Office (08:30 AM – 02:00 PM)
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <a
                    href="tel:+919103214843"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call School Office (+91 91032 14843)</span>
                  </a>
                </div>
                <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  Are you an EMPHSS Teacher or Admin?{" "}
                  <Link
                    href="/login?tab=teacher"
                    className="font-extrabold text-[#0F2942] underline underline-offset-2"
                  >
                    Sign in to unlock parent emergency contact →
                  </Link>
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
