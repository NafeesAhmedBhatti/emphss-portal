import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { VerifyViewer } from "@/lib/id-verify";

/**
 * Resolves whether the current HTTP request belongs to a verified EMPHSS Admin
 * or an active EMPHSS Teacher (validating pinVersion against DB so revoked
 * sessions can never unlock student emergency details).
 * Students and public guests always receive isAuthorizedStaff = false.
 */
export async function resolveVerifyStaffViewer(): Promise<VerifyViewer> {
  try {
    const session = await getSession();
    if (!session) {
      return { isAuthorizedStaff: false, role: "public" };
    }
    if (session.role === "admin") {
      return {
        isAuthorizedStaff: true,
        viewerLabel: "School Admin",
        role: "admin",
      };
    }
    if (session.role === "teacher" && session.teacherId) {
      const teacher = await prisma.teacher.findUnique({
        where: { id: session.teacherId },
        select: { fullName: true, isActive: true, pinVersion: true },
      });
      if (teacher && teacher.isActive && teacher.pinVersion === session.tv) {
        return {
          isAuthorizedStaff: true,
          viewerLabel: teacher.fullName,
          role: "teacher",
        };
      }
    }
  } catch {
    // Fail closed — never expose private data if auth check errors
  }
  return { isAuthorizedStaff: false, role: "public" };
}
