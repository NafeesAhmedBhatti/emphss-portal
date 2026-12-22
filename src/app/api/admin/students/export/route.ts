import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { PRIVATE_CACHE_HEADERS } from "@/lib/http";
import { CLASS_ORDER } from "@/lib/constants";

function csvCell(val: string | null | undefined): string {
  let str = String(val ?? "").replace(/\r?\n/g, " ").trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Human-readable text date (e.g., "14 May 2012") so Excel NEVER converts narrow columns into "######"!
function formatExcelSafeDate(raw: string | Date | null | undefined): string {
  if (!raw) return "-";
  const iso =
    raw instanceof Date
      ? raw.toISOString().slice(0, 10)
      : String(raw).trim().slice(0, 10);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(raw).trim() || "-";
  const monthIdx = Number(m[2]) - 1;
  return `${m[3]} ${MONTHS_SHORT[monthIdx] || m[2]} ${m[1]}`;
}

// Formatted 10-digit Indian phone text (e.g., "91032-14843") so Excel NEVER shows "9.10E+09" or "######"!
function formatExcelSafeMobile(raw: string | null | undefined): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return digits || "-";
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
    "Admission Type",
    "Academic Year",
    "Status",
    "Submitted Date",
  ];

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

    lines.push(
      csvCell(`CLASS: ${cls} (Total Students: ${classStudents.length})`)
    );
    lines.push(headers.map((h) => csvCell(h)).join(","));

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
          csvCell(formatExcelSafeDate(s.dateOfBirth)),
          csvCell(formatExcelSafeMobile(s.mobileNumber)),
          csvCell(s.address),
          csvCell(s.transportMode),
          csvCell(s.vehicleRoute || "-"),
          csvCell(s.subjects || "-"),
          csvCell(s.isNewAdmission ? "New Admission" : "Existing"),
          csvCell(s.academicYear),
          csvCell(s.status),
          csvCell(formatExcelSafeDate(s.createdAt)),
        ].join(",")
      );
    }

    lines.push("");
  }

  // UTF-8 BOM ensures Microsoft Excel renders cleanly without encoding glitches or #### errors
  const csvContent = `\uFEFF${lines.join("\r\n")}`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      ...PRIVATE_CACHE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="EMPHSS-Students-Export.csv"`,
    },
  });
}
