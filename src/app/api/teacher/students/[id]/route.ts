import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/http";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const session = await getSession();
  if (!session || (session.role !== "teacher" && session.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const student = await prisma.student.findUnique({
    where: { id },
    select: {
      id: true,
      referenceId: true,
      studentName: true,
      fatherName: true,
      motherName: true,
      dateOfBirth: true,
      mobileNumber: true,
      currentClass: true,
      rollNumber: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  let deletedByLabel = "EMPHSS Teacher";
  if (session.role === "teacher" && session.teacherId) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: session.teacherId },
      select: { fullName: true },
    });
    if (teacher) deletedByLabel = `Teacher (${teacher.fullName})`;
  } else if (session.role === "admin") {
    deletedByLabel = "EMPHSS Administration";
  }

  let reason = "Removed by faculty from Student Lookup";
  let exitCategory: "LEFT_SCHOOL" | "FORM_REJECTED" = "FORM_REJECTED";
  try {
    const body = await request.json();
    if (typeof body?.reason === "string" && body.reason.trim().length >= 3) {
      reason = body.reason.trim().slice(0, 300);
    }
    if (
      body?.exitCategory === "LEFT_SCHOOL" ||
      /left school|tc issued|transfer certificate/i.test(reason)
    ) {
      exitCategory = "LEFT_SCHOOL";
    }
  } catch {
    // optional body
  }

  await prisma.$transaction([
    prisma.deletedStudentNotice.create({
      data: {
        studentId: student.id,
        referenceId: student.referenceId,
        studentName: student.studentName,
        fatherName: student.fatherName,
        motherName: student.motherName,
        dateOfBirth: student.dateOfBirth,
        mobileNumber: student.mobileNumber,
        currentClass: student.currentClass,
        rollNumber: student.rollNumber ?? 1,
        reason,
        exitCategory,
        deletedBy: deletedByLabel,
      },
    }),
    prisma.student.delete({ where: { id: student.id } }),
  ]);

  return NextResponse.json({ success: true });
}
