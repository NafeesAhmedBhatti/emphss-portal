import { assignedClasses, getAuthorizedTeacher, hasSchoolWideMonitoringAccess } from "@/lib/teacher-authz";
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
  const [school, authz] = await Promise.all([
    prisma.schoolSettings.findUniqueOrThrow({
      where: { id: "main" },
      select: { currentSession: true, teacherProfileSubjectsOpen: true },
    }),
    getAuthorizedTeacher(session),
  ]);
  const isAdminSession = session.role === "admin";
  const verifiedTeacher = authz?.teacher;
  const canMonitor = authz && hasSchoolWideMonitoringAccess(authz);
  const visibleClasses = verifiedTeacher && !canMonitor ? assignedClasses(verifiedTeacher) : [];
  const formClass = verifiedTeacher?.formTeacherClass;
  const canApprove = isAdminSession || (formClass && formClass !== "None");

  const [teachers, rawActiveStudents, pendingStudents, activeClassRows] = await Promise.all([
    prisma.teacher.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, teacherCode: true, fullName: true, roleSummary: true, isActive: true,
        classesTaught: true, subjects: true, formTeacherClass: true, qualification: true,
        createdAt: true, photoData: true, pinHash: true, enrollmentCodeHash: true,
        enrollmentCodeExpiresAt: true, fatherName: true, motherName: true, address: true, mobileNumber: true,
      },
    }),
    authz
      ? prisma.student.findMany({
          where: {
            status: "Active",
            ...(canMonitor ? {} : { currentClass: { in: visibleClasses } }),
          },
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
            academicYear: true,
            subjects: true,
            address: true,
            transportMode: true,
            vehicleRoute: true,
            photoData: true,
          },
        })
      : Promise.resolve([]),
    canApprove
      ? prisma.student.findMany({
          where: { status: "Pending", ...(isAdminSession ? {} : { currentClass: formClass || "" }) },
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
    prisma.student.findMany({
      where: { status: "Active" },
      distinct: ["currentClass"],
      select: { currentClass: true },
    }),
  ]);
  const schoolActiveClasses = activeClassRows
    .map((r) => r.currentClass)
    .filter(Boolean);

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

  // Personal contact details belong to the profile owner and administrator.
  const serializedTeachers = teachers.map(
    ({ pinHash, enrollmentCodeHash, enrollmentCodeExpiresAt, ...t }) => {
      const hasPin = Boolean(pinHash);
      const hasEnrollmentCode = Boolean(
        enrollmentCodeHash &&
          enrollmentCodeExpiresAt &&
          enrollmentCodeExpiresAt > now
      );
      if (!isAdminSession && t.id !== verifiedTeacher?.id) {
        return {
          ...t,
          fatherName: "",
          motherName: "",
          address: "",
          mobileNumber: "",
          photoData: authz && t.photoData && !t.photoData.startsWith("data:") ? t.photoData : null,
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
      schoolSession={school.currentSession}
      initialTeachers={serializedTeachers}
      students={activeStudents}
      initialPendingStudents={pendingStudents}
      activeClasses={schoolActiveClasses}
      teacherProfileSubjectsOpen={school.teacherProfileSubjectsOpen !== false}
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
