import { prisma } from "@/lib/prisma";

// ClassAttendanceLog is a historical snapshot. Current roster views must use
// the same active student IDs as roll call, even after a deletion or transfer.
export function activeClassMarks(date: string, session: string) {
  return prisma.$queryRaw<Array<{
    className: string;
    presentCount: number;
    absentCount: number;
    leaveCount: number;
    markedByName: string | null;
    updatedAt: Date | null;
  }>>`
    SELECT a."className",
           COUNT(*) FILTER (WHERE a.status = 'P')::int AS "presentCount",
           COUNT(*) FILTER (WHERE a.status = 'A')::int AS "absentCount",
           COUNT(*) FILTER (WHERE a.status = 'L')::int AS "leaveCount",
           l."markedByName", l."updatedAt"
    FROM "StudentAttendance" a
    JOIN "Student" s ON s.id = a."studentId"
      AND s.status = 'Active' AND s."currentClass" = a."className"
    LEFT JOIN "ClassAttendanceLog" l ON l."className" = a."className"
      AND l.date = a.date AND l.session = a.session
    WHERE a.date = ${date} AND a.session = ${session}
    GROUP BY a."className", l."markedByName", l."updatedAt"
  `;
}
