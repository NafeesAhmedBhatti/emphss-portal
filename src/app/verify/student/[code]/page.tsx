import { publicPortrait } from "@/lib/r2-storage";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  Bus,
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
            gender: true,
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
    <main className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-white px-3.5 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md space-y-3.5">
        {/* Compact Official School Header */}
        <div className="flex items-center gap-3 rounded-2xl border border-[#0F2942]/15 bg-[#0F2942] px-3.5 py-2.5 text-white shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/emphss-crest-v3.png"
            alt="EMPHSS Crest"
            className="h-10 w-10 shrink-0 rounded-full border border-amber-400/70 bg-white object-contain p-0.5"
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
              Invalid or Unrecognized Student ID
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              No official student record matched ID{" "}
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
            {/* Mobile-First Verified Student Pass */}
            <div className="overflow-hidden rounded-3xl border-2 border-[#0F2942] bg-white shadow-md">
              {/* Crisp Single-Line Verification Status Strip */}
              {verified.publicCard.isVerifiedActive ? (
                <div className="flex items-center justify-between gap-2 bg-emerald-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap uppercase sm:text-xs">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Verified Active Student</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black whitespace-nowrap">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              ) : verified.publicCard.status === "Passed Out" ? (
                <div className="flex items-center justify-between gap-2 bg-amber-500 px-4 py-2.5 text-[#0F2942]">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap uppercase sm:text-xs">
                    <GraduationCap className="h-4 w-4 shrink-0" />
                    <span>
                      Alumni • Batch{" "}
                      {verified.publicCard.graduatedBatch ||
                        verified.publicCard.academicYear}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-md bg-[#0F2942]/15 px-2 py-0.5 font-mono text-[11px] font-black whitespace-nowrap">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-rose-600 px-4 py-2.5 text-white">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap uppercase sm:text-xs">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {verified.publicCard.status === "Pending"
                        ? "Pending Approval"
                        : "Inactive / Left School"}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 font-mono text-[11px] font-black whitespace-nowrap">
                    {verified.publicCard.referenceId}
                  </span>
                </div>
              )}

              <div className="space-y-4 p-5">
                {/* Centered Student Portrait Hero */}
                <div className="flex flex-col items-center text-center">
                  <div className="h-28 w-24 overflow-hidden rounded-2xl border-2 border-[#0F2942] bg-slate-100 shadow-sm">
                    {verified.publicCard.photoData ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={publicPortrait(verified.publicCard.photoData) ?? undefined}
                        alt={verified.publicCard.studentName}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <User className="h-9 w-9" />
                      </div>
                    )}
                  </div>

                  <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-0.5 text-[10.5px] font-extrabold text-[#0F2942] uppercase">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Session {verified.publicCard.academicYear}</span>
                  </span>

                  <h1 className="font-heading mt-1.5 text-xl leading-tight font-black text-[#0F2942] uppercase">
                    {verified.publicCard.studentName}
                  </h1>
                  <p className="mt-0.5 text-xs font-semibold text-slate-600">
                    {verified.publicCard.relationLabel}{" "}
                    <span className="font-extrabold text-slate-800">
                      {verified.publicCard.fatherName}
                    </span>
                  </p>
                </div>

                {/* Safe Academic Summary Tiles */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center">
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {verified.publicCard.status === "Passed Out"
                        ? "Graduated Stream"
                        : "Current Class"}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-[#0F2942]">
                      {verified.publicCard.currentClass}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-center">
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      {verified.publicCard.rollNumber
                        ? "Roll Number"
                        : "Status"}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-[#0F2942]">
                      {verified.publicCard.rollNumber
                        ? String(verified.publicCard.rollNumber)
                        : verified.publicCard.status}
                    </p>
                  </div>
                </div>

                {/* Clean Official Live Registry Confirmation */}
                <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-center text-[11px] font-bold text-[#0F2942]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    {verified.publicCard.isVerifiedActive
                      ? "Verified Active Student — EMPHSS Bawli Official Register"
                      : verified.publicCard.status === "Passed Out"
                        ? "Verified Alumni Record — EMPHSS Bawli Official Register"
                        : "Live Status from EMPHSS Bawli Official Register"}
                  </span>
                </div>
              </div>
            </div>

            {/* Staff-Only Emergency Unlock Box (ONLY rendered when verified Admin or active Teacher!) */}
            {verified.staffEmergency ? (
              <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/80 via-white to-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2 border-b border-amber-200/80 pb-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-[#0F2942] uppercase">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span>Staff Emergency Info</span>
                    </span>
                    <p className="mt-0.5 text-[10.5px] font-semibold text-slate-500">
                      Visible only because you are signed in as staff (hidden from public scans)
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-bold text-amber-300 whitespace-nowrap">
                    {verified.staffEmergency.viewerLabel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Parent Mobile
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-black text-[#0F2942] sm:text-sm">
                      {verified.staffEmergency.mobileNumber}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Transport
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <Bus className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="truncate">
                        {verified.staffEmergency.transportMode ===
                        "School Transport"
                          ? verified.staffEmergency.vehicleRoute ||
                            "School Van"
                          : "Local"}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Mother&apos;s Name
                    </p>
                    <p className="mt-0.5 truncate text-xs font-extrabold text-[#0F2942]">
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
                  <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-2.5">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Home Address
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-[#0F2942]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{verified.staffEmergency.address}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {verified.staffEmergency.mobileNumber !== "—" && (
                    <a
                      href={`tel:${verified.staffEmergency.mobileNumber}`}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span>Call Parent</span>
                    </a>
                  )}
                  <Link
                    href={
                      verified.staffEmergency.role === "admin"
                        ? "/admin/students"
                        : "/teacher/dashboard"
                    }
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
                  >
                    <span>Open Portal →</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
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
                <p className="text-center text-[11px] text-slate-500">
                  EMPHSS Staff?{" "}
                  <Link
                    href="/login?tab=teacher"
                    className="font-extrabold text-[#0F2942] underline underline-offset-2"
                  >
                    Sign in to unlock parent emergency contact →
                  </Link>
                </p>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
