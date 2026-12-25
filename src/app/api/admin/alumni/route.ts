import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Admin access required." }, { status: 403 });
  }

  const passedOut = await prisma.student.findMany({
    where: { status: "Passed Out" },
    orderBy: [{ graduatedBatch: "desc" }, { academicYear: "desc" }, { studentName: "asc" }],
    select: {
      id: true,
      referenceId: true,
      alumniOriginalId: true,
      rollNumber: true,
      studentName: true,
      fatherName: true,
      motherName: true,
      gender: true,
      dateOfBirth: true,
      mobileNumber: true,
      currentClass: true,
      academicYear: true,
      graduatedBatch: true,
      graduatedStream: true,
      subjects: true,
      address: true,
      photoData: true,
      portalAccessRevoked: true,
      createdAt: true,
    },
  });

  const batchesMap = new Map<
    string,
    {
      batch: string;
      totalCount: number;
      revokedCount: number;
      freedIdsCount: number;
      students: Array<
        Omit<(typeof passedOut)[number], "createdAt"> & { createdAt: string }
      >;
    }
  >();

  for (const s of passedOut) {
    const batchKey = (s.graduatedBatch || s.academicYear || "2026-27").trim();
    const existing = batchesMap.get(batchKey) ?? {
      batch: batchKey,
      totalCount: 0,
      revokedCount: 0,
      freedIdsCount: 0,
      students: [],
    };
    existing.totalCount += 1;
    if (s.portalAccessRevoked) existing.revokedCount += 1;
    if (!s.referenceId.startsWith("EMPHSS-")) existing.freedIdsCount += 1;
    existing.students.push({
      ...s,
      createdAt: s.createdAt.toISOString(),
    });
    batchesMap.set(batchKey, existing);
  }

  const batches = Array.from(batchesMap.values()).sort((a, b) =>
    b.batch.localeCompare(a.batch)
  );

  return privateJson({ batches });
}

// POST: Admin permanently logs out & frees EMPHSS-XXX IDs for a Passed Out 12th Batch
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const action = typeof body?.action === "string" ? body.action : "";
    const batch = typeof body?.batch === "string" ? body.batch.trim() : "";

    if (!batch) {
      return privateJson({ error: "Batch session is required (e.g. 2026-27)." }, { status: 400 });
    }

    const targets = await prisma.student.findMany({
      where: {
        status: "Passed Out",
        OR: [
          { graduatedBatch: batch },
          { graduatedBatch: null, academicYear: batch },
        ],
      },
      select: {
        id: true,
        referenceId: true,
        alumniOriginalId: true,
        portalAccessRevoked: true,
      },
    });

    if (targets.length === 0) {
      return privateJson(
        { error: `No Passed Out students found in Batch ${batch}.` },
        { status: 404 }
      );
    }

    if (action === "revoke_and_free_batch") {
      // Check existing archived reference IDs to guarantee 100% uniqueness
      const existingAlum = await prisma.student.findMany({
        where: { referenceId: { startsWith: `ALUM-${batch}-` } },
        select: { referenceId: true },
      });
      const usedAlum = new Set(existingAlum.map((r) => r.referenceId));

      const updates: Array<{
        id: string;
        referenceId?: string;
        alumniOriginalId?: string;
      }> = [];
      let freedIds = 0;

      for (const stu of targets) {
        if (stu.referenceId.startsWith("EMPHSS-")) {
          const suffix = stu.referenceId.replace(/^EMPHSS-/, "");
          let nextAlumId = `ALUM-${batch}-${suffix}`;
          let counter = 1;
          while (usedAlum.has(nextAlumId)) {
            nextAlumId = `ALUM-${batch}-${suffix}-${counter}`;
            counter += 1;
          }
          usedAlum.add(nextAlumId);
          freedIds += 1;
          updates.push({
            id: stu.id,
            referenceId: nextAlumId,
            alumniOriginalId: stu.alumniOriginalId || stu.referenceId,
          });
        } else {
          updates.push({ id: stu.id });
        }
      }

      // Batched updates in chunks of 20 (PgBouncer-safe)
      for (let i = 0; i < updates.length; i += 20) {
        const chunk = updates.slice(i, i + 20);
        await prisma.$transaction(
          chunk.map((u) =>
            prisma.student.update({
              where: { id: u.id },
              data: {
                portalAccessRevoked: true,
                graduatedBatch: batch,
                ...(u.referenceId ? { referenceId: u.referenceId } : {}),
                ...(u.alumniOriginalId
                  ? { alumniOriginalId: u.alumniOriginalId }
                  : {}),
              },
            })
          )
        );
      }

      // Also remove web push subscriptions for these graduated students so they stop receiving school alerts
      const targetRefs = Array.from(
        new Set(
          targets.flatMap((t) =>
            [t.referenceId, t.alumniOriginalId].filter(
              (r): r is string => Boolean(r)
            )
          )
        )
      );
      if (targetRefs.length > 0) {
        await prisma.pushSubscription
          .deleteMany({
            where: {
              role: "student",
              referenceId: { in: targetRefs },
            },
          })
          .catch(() => {});
      }

      invalidateAdminOverview();
      revalidatePath("/admin");
      revalidatePath("/admin/students");
      revalidatePath("/admin/promotion");
      revalidatePath("/student");

      return privateJson({
        success: true,
        batch,
        revokedCount: targets.length,
        freedIdsCount: freedIds,
      });
    }

    return privateJson({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/alumni error:", err);
    return privateJson(
      { error: "Unable to process Alumni Batch action right now." },
      { status: 500 }
    );
  }
}
