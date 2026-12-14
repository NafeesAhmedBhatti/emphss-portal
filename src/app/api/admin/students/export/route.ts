import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { PRIVATE_CACHE_HEADERS } from "@/lib/http";
import { CLASS_ORDER, formatDobDisplay } from "@/lib/constants";

function csvCell(val: string | null | undefined): string {
  let str = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const classFilter = searchParams.get("class") || "";
  const transportFilter = searchParams.get("transport") || "";
  const routeFilter = searchParams.get("route") || "";
  const statusFilter = searchParams.get("status") || "";

  const where: Record<string, unknown> = {};
  if (classFilter && classFilter !== "All") {
    where.currentClass = classFilter;
  }
  if (transportFilter && transportFilter !== "All") {
    where.transportMode = transportFilter;
  }
  if (routeFilter && routeFilter !== "All") {
    where.vehicleRoute = { equals: routeFilter, mode: "insensitive" };
  }
  if (statusFilter && statusFilter !== "All") {
    where.status = statusFilter;
  }

  const students = await prisma.student.findMany({
    where,
    orderBy: [
      { currentClass: "asc" },
      { rollNumber: "asc" },
      { studentName: "asc" },
    ],
  });

  const headers = [
    "Roll Number",
    "Student Name",
    "Father Name",
    "Mother Name",
    "Reference ID",
    "Class",
    "Gender",
    "Date of Birth",
    "Mobile Number",
    "Address",
    "Transport Mode",
    "Vehicle / Route",
    "Subjects",
    "Academic Year",
    "Status",
    "Submitted At",
  ];

  // Group students by class (ordered from Class 12th down to Nursery)
  const byClass = new Map<string, typeof students>();
  for (const s of students) {
    const cls = s.currentClass || "Other";
    const list = byClass.get(cls) || [];
    list.push(s);
    byClass.set(cls, list);
  }

  const seniorFirstOrder = [...CLASS_ORDER].reverse();
  const orderedClasses: string[] = [];
  for (const cls of seniorFirstOrder) {
    if (byClass.has(cls)) orderedClasses.push(cls);
  }
  for (const cls of byClass.keys()) {
    if (!orderedClasses.includes(cls)) orderedClasses.push(cls);
  }

  const lines: string[] = [];
  for (const cls of orderedClasses) {
    const classStudents = (byClass.get(cls) || []).sort((a, b) => {
      const rA = a.rollNumber ?? 9999;
      const rB = b.rollNumber ?? 9999;
      if (rA !== rB) return rA - rB;
      return a.studentName.localeCompare(b.studentName);
    });

    // Clear Class Header Row
    lines.push(
      csvCell(`CLASS: ${cls} (Total Students: ${classStudents.length})`)
    );
    lines.push(headers.join(","));

    for (const s of classStudents) {
      lines.push(
        [
          csvCell(String(s.rollNumber ?? 1)),
          csvCell(s.studentName),
          csvCell(s.fatherName),
          csvCell(s.motherName),
          csvCell(s.referenceId),
          csvCell(s.currentClass),
          csvCell(s.gender),
          csvCell(formatDobDisplay(s.dateOfBirth)),
          csvCell(s.mobileNumber),
          csvCell(s.address),
          csvCell(s.transportMode),
          csvCell(s.vehicleRoute || "-"),
          csvCell(s.subjects || "-"),
          csvCell(s.academicYear),
          csvCell(s.status),
          csvCell(s.createdAt.toISOString().split("T")[0]),
        ].join(",")
      );
    }

    // Blank separator row between classes for clean Excel readability
    lines.push("");
  }

  const csvContent = lines.join("\r\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      ...PRIVATE_CACHE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="EMPHSS-Students-Export.csv"`,
    },
  });
}
