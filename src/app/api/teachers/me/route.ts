import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson } from "@/lib/http";

export async function GET() {
  const session = await getSession();
  if (!session || !session.teacherId) {
    return privateJson({ teacher: null });
  }

  const teacher = await prisma.teacher.findFirst({
    where: {
      id: session.teacherId,
      isActive: true,
    },
    select: {
      id: true,
      teacherCode: true,
      fullName: true,
      qualification: true,
      roleSummary: true,
      formTeacherClass: true,
      classesTaught: true,
      subjects: true,
      photoData: true,
      pinVersion: true,
    },
  });

  if (!teacher) {
    return privateJson({ teacher: null });
  }

  if (
    session.role === "teacher" &&
    typeof session.tv === "number" &&
    teacher.pinVersion !== session.tv
  ) {
    return privateJson({ teacher: null });
  }

  return privateJson({
    teacher: {
      id: teacher.id,
      teacherCode: teacher.teacherCode,
      fullName: teacher.fullName,
      qualification: teacher.qualification,
      roleSummary: teacher.roleSummary || "Teaching Faculty",
      formTeacherClass: teacher.formTeacherClass,
      classesTaught: teacher.classesTaught,
      subjects: teacher.subjects,
      photoData: teacher.photoData,
    },
  });
}
