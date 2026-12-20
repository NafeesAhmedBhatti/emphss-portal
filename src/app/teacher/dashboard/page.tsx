import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { TeacherPortalClient } from "@/components/TeacherPortalClient";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ teacherId?: string; tab?: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login?tab=teacher");
  }

  const resolvedSearchParams = searchParams ? await searchParams : {};
  const now = new Date();
  const isAdminSession = session.role === "admin";
  const isTeacherSession = session.role === "teacher" && Boolean(session.teacherId);

  const [teachers, prefetchedActiveStudents, prefetchedAdminPending] = await Promise.all([
    prisma.teacher.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    }),
    isAdminSession || isTeacherSession
      ? prisma.student.findMany({
          where: { status: "Active" },
          orderBy: [
            { currentClass: "asc" },
            { rollNumber: "asc" },
            { studentName: "asc" },
          ],
          select: {
            id: true,
            referenceId: true,
            rollNumber: true,
            studentName: true,
            fatherName: true,
            motherName: true,
            currentClass: true,
            gender: true,
            dateOfBirth: true,
            mobileNumber: true,
            subjects: true,
            address: true,
            transportMode: true,
            vehicleRoute: true,
            photoData: true,
          },
        })
      : Promise.resolve([]),
    isAdminSession
      ? prisma.student.findMany({
          where: { status: "Pending" },
          orderBy: [{ rollNumber: "asc" }, { createdAt: "desc" }],
          select: {
            id: true,
            referenceId: true,
            rollNumber: true,
            studentName: true,
            fatherName: true,
            motherName: true,
            gender: true,
            dateOfBirth: true,
            mobileNumber: true,
            currentClass: true,
            subjects: true,
            address: true,
            transportMode: true,
            vehicleRoute: true,
            photoData: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const verifiedTeacher =
    isTeacherSession && session.teacherId
      ? teachers.find(
          (t) => t.id === session.teacherId && t.pinVersion === session.tv
        ) ?? null
      : null;

  const isPrincipalOrOfficeTeacher = Boolean(
    verifiedTeacher &&
      /principal|office|admin/i.test(verifiedTeacher.roleSummary || "")
  );

  const isAuthorizedForData =
    isAdminSession || Boolean(verifiedTeacher);

  const rawActiveStudents = isAuthorizedForData ? prefetchedActiveStudents : [];

  const pendingWhere =
    isPrincipalOrOfficeTeacher
      ? { status: "Pending" }
      : verifiedTeacher?.formTeacherClass
      ? { status: "Pending", currentClass: verifiedTeacher.formTeacherClass }
      : null;

  const pendingStudents = isAdminSession
    ? prefetchedAdminPending
    : isAuthorizedForData && pendingWhere
    ? await prisma.student.findMany({
        where: pendingWhere,
        orderBy: [{ rollNumber: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          referenceId: true,
          rollNumber: true,
          studentName: true,
          fatherName: true,
          motherName: true,
          gender: true,
          dateOfBirth: true,
          mobileNumber: true,
          currentClass: true,
          subjects: true,
          address: true,
          transportMode: true,
          vehicleRoute: true,
          photoData: true,
        },
      })
    : [];

  // Photos now live in Cloudflare R2: keep the small media URL so search and
  // directory cards can show the student's photo. Legacy base64 values are
  // still dropped here to keep the initial payload fast.
  const activeStudents = rawActiveStudents.map((s) => ({
    ...s,
    photoData:
      s.photoData && !s.photoData.startsWith("data:") ? s.photoData : null,
  }));

  const adminRequestedTeacherId =
    session.role === "admin" && resolvedSearchParams.teacherId
      ? teachers.find((t) => t.id === resolvedSearchParams.teacherId)?.id ?? ""
      : "";

  const primaryTeacherId =
    adminRequestedTeacherId || verifiedTeacher?.id || teachers[0]?.id || "";

  // Never expose teacher PII (mobile/address/parents/photo) to an unbound shared-passcode session,
  // and only serialize base64 photoData for the active teacher to keep initial payload fast.
  const serializedTeachers = teachers.map(
    ({ pinHash, enrollmentCodeHash, enrollmentCodeExpiresAt, ...t }) => {
      const hasPin = Boolean(pinHash);
      const hasEnrollmentCode = Boolean(
        enrollmentCodeHash &&
          enrollmentCodeExpiresAt &&
          enrollmentCodeExpiresAt > now
      );
      if (!isAuthorizedForData) {
        return {
          ...t,
          fatherName: "",
          motherName: "",
          address: "",
          mobileNumber: "",
          photoData: null,
          hasPin,
          hasEnrollmentCode,
          createdAt: t.createdAt.toISOString(),
        };
      }
      return {
        ...t,
        photoData: t.id === primaryTeacherId || (t.photoData && !t.photoData.startsWith("data:")) ? t.photoData : null,
        hasPin,
        hasEnrollmentCode,
        createdAt: t.createdAt.toISOString(),
      };
    }
  );

  return (
    <TeacherPortalClient
      initialTeachers={serializedTeachers}
      students={activeStudents}
      initialPendingStudents={pendingStudents}
      role={session.role}
      initialVerifiedTeacherId={
        adminRequestedTeacherId || verifiedTeacher?.id || ""
      }
      initialTab={resolvedSearchParams.tab || ""}
      pendingMobile={session.pendingMobile ?? ""}
      hasPendingPin={Boolean(session.pendingPinHash)}
    />
  );
}
