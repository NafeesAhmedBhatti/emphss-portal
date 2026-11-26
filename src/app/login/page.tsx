import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma, withFastFallback } from "@/lib/prisma";
import {
  getSession,
  TEACHER_DEVICE_COOKIE_NAME,
  verifyTeacherDeviceToken,
} from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StaffLoginForm } from "@/components/StaffLoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session?.role === "admin") {
    redirect("/admin");
  }
  if (session?.role === "teacher") {
    if (session.teacherId) {
      const active = await withFastFallback(
        prisma.teacher.findUnique({
          where: { id: session.teacherId },
          select: { id: true, isActive: true, pinVersion: true },
        }),
        2000,
        null
      );
      if (active && active.isActive && active.pinVersion === session.tv) {
        redirect("/teacher/dashboard");
      }
    } else if (session.pendingPinHash) {
      redirect("/teacher/dashboard");
    }
  }

  // Check if this teacher already has a registered Teacher ID in the database (after Sign Out)
  const [settings, cookieStore] = await Promise.all([
    withFastFallback(
      prisma.schoolSettings.findUnique({
        where: { id: "main" },
        select: { teacherRegistrationOpen: true },
      }),
      2000,
      null
    ),
    cookies(),
  ]);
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
      2000,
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
            initialKnownTeacher={knownTeacher}
            teacherRegistrationOpen={teacherRegistrationOpen}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
