import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma, withFastFallback } from "@/lib/prisma";
import { getCachedPublicSettings } from "@/lib/public-settings";
import {
  getSession,
  TEACHER_DEVICE_COOKIE_NAME,
  verifyTeacherDeviceToken,
  verifyTeacherInviteToken,
} from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StaffLoginForm } from "@/components/StaffLoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; invite?: string }>;
}) {
  const [session, cookieStore, settings, sp] = await Promise.all([
    getSession(),
    cookies(),
    getCachedPublicSettings(),
    searchParams ? searchParams : Promise.resolve({} as { tab?: string; invite?: string }),
  ]);

  const rawInvite = typeof sp?.invite === "string" ? sp.invite.trim() : "";

  if (!rawInvite) {
    if (session?.role === "admin") {
      redirect("/admin");
    }
    if (session?.role === "teacher") {
      if (session.teacherId || session.pendingPinHash) {
        redirect("/teacher/dashboard");
      }
    }
  }

  let validInviteToken: string | null = null;
  let inviteTeacherName: string | null = null;
  let inviteExpired = false;

  if (rawInvite) {
    const [verifiedInvite, dbSettings] = await Promise.all([
      verifyTeacherInviteToken(rawInvite),
      withFastFallback(
        prisma.schoolSettings.findUnique({
          where: { id: "main" },
          select: { sessionVersion: true },
        }),
        1500,
        null
      ),
    ]);
    const currentSv = dbSettings?.sessionVersion ?? 1;
    if (verifiedInvite && verifiedInvite.sv === currentSv) {
      validInviteToken = rawInvite;
      inviteTeacherName = verifiedInvite.teacherName || null;
    } else {
      inviteExpired = true;
    }
  }

  const teacherRegistrationOpen = settings?.teacherRegistrationOpen ?? true;
  const deviceToken = cookieStore.get(TEACHER_DEVICE_COOKIE_NAME)?.value;
  const deviceTeacherId = deviceToken
    ? await verifyTeacherDeviceToken(deviceToken)
    : null;

  let knownTeacher: {
    id: string;
    teacherCode: string;
    fullName: string;
    mobileNumber: string;
  } | null = null;

  if (deviceTeacherId) {
    const dbTeacher = await withFastFallback(
      prisma.teacher.findUnique({
        where: { id: deviceTeacherId },
        select: {
          id: true,
          teacherCode: true,
          fullName: true,
          mobileNumber: true,
          pinHash: true,
          isActive: true,
        },
      }),
      1500,
      null
    );
    if (dbTeacher && dbTeacher.isActive && dbTeacher.pinHash) {
      knownTeacher = {
        id: dbTeacher.id,
        teacherCode: dbTeacher.teacherCode,
        fullName: dbTeacher.fullName,
        mobileNumber: dbTeacher.mobileNumber,
      };
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Suspense fallback={<div className="text-sm text-slate-500">Loading...</div>}>
          <StaffLoginForm
            initialKnownTeacher={validInviteToken ? null : knownTeacher}
            teacherRegistrationOpen={teacherRegistrationOpen}
            validInviteToken={validInviteToken}
            inviteTeacherName={inviteTeacherName}
            inviteExpired={inviteExpired}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
