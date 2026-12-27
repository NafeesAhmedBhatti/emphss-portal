import { publicPortrait } from "@/lib/r2-storage";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { invalidateAdminOverview } from "@/lib/admin-cache";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import {
  computeJkboseDivision,
  computeJkboseGrade,
  getJkbosePassThreshold,
  rankBoardPassedStudents,
} from "@/lib/jkbose-grading";

export const dynamic = "force-dynamic";

const BOARD_CLASSES = ["10th", "11th", "12th"] as const;
type BoardClass = (typeof BOARD_CLASSES)[number];

function isValidBoardClass(v: unknown): v is BoardClass {
  return typeof v === "string" && (BOARD_CLASSES as readonly string[]).includes(v);
}

function extractStreamFromClass(cls?: string | null): string {
  if (!cls) return "";
  const m = cls.match(/\(([^)]+)\)/);
  return m ? m[1].trim() : "";
}

function decorateBatch(
  batch: {
    id: string;
    session: string;
    boardClass: string;
    totalAppeared: number;
    totalPassed: number;
    isPublished: boolean;
    publishedAt: Date | null;
    headlineNote: string;
    updatedAt: Date;
    entries: Array<{
      id: string;
      studentId: string | null;
      referenceId: string;
      studentName: string;
      fatherName: string;
      stream: string;
      photoData: string | null;
      jkboseRollNo: string;
      marksObtained: number;
      maxMarks: number;
      percentage: number;
      resultStatus: string;
      division: string;
      jkboseMeritPosition: string;
    }>;
  },
  livePhotoByStudentId: Map<string, string | null>
) {
  const enrichedAll = batch.entries.map((e) => {
    const division = computeJkboseDivision(
      e.percentage,
      e.resultStatus,
      batch.boardClass
    );
    const grade = computeJkboseGrade(
      e.percentage,
      e.resultStatus,
      batch.boardClass
    );
    return {
      ...e,
      division,
      grade,
      photoData:
        (e.studentId ? livePhotoByStudentId.get(e.studentId) : null) ||
        e.photoData ||
        null,
    };
  });

  // Strict merit ranking by highest percentage -> highest marks -> alphabetical (ties share rank)
  const ranked = rankBoardPassedStudents(enrichedAll);

  const positionCount = ranked.filter((e) => e.division === "Position").length;
  const distinctionCount = ranked.filter(
    (e) => e.division === "Distinction"
  ).length;
  const firstDivCount = ranked.filter(
    (e) => e.division === "1st Division"
  ).length;
  const secondDivCount = ranked.filter(
    (e) => e.division === "2nd Division"
  ).length;
  const effectiveAppeared =
    batch.totalAppeared > 0 ? batch.totalAppeared : batch.entries.length;
  const effectivePassed =
    batch.totalPassed > 0 ? batch.totalPassed : ranked.length;
  const passPercentage =
    effectiveAppeared > 0
      ? Number(((effectivePassed / effectiveAppeared) * 100).toFixed(1))
      : 0;

  return {
    id: batch.id,
    session: batch.session,
    boardClass: batch.boardClass,
    totalAppeared: effectiveAppeared,
    totalPassed: effectivePassed,
    passPercentage,
    positionCount,
    distinctionCount,
    firstDivCount,
    secondDivCount,
    isPublished: batch.isPublished,
    publishedAt: batch.publishedAt ? batch.publishedAt.toISOString() : null,
    headlineNote: batch.headlineNote,
    updatedAt: batch.updatedAt.toISOString(),
    toppers: ranked.filter((r) => r.rank !== null),
    positions: ranked.filter((r) => r.division === "Position"),
    distinctions: ranked.filter((r) => r.division === "Distinction"),
    passedList: ranked,
    entries: enrichedAll,
  };
}

function buildLocalhostDemoBatches(session: string) {
  const mkBatch = (
    boardClass: "12th" | "11th" | "10th",
    headlineNote: string,
    students: Array<{
      name: string;
      father: string;
      stream: string;
      marks: number;
      meritPos?: string;
    }>
  ) => {
    const now = new Date();
    return decorateBatch(
      {
        id: `demo-${boardClass}`,
        session,
        boardClass,
        totalAppeared: students.length,
        totalPassed: students.length,
        isPublished: true,
        publishedAt: now,
        headlineNote,
        updatedAt: now,
        entries: students.map((s, idx) => {
          const pct = Number(((s.marks / 500) * 100).toFixed(2));
          return {
            id: `demo-${boardClass}-${idx + 1}`,
            studentId: null,
            referenceId: `EMPHSS-${boardClass}-${String(idx + 1).padStart(2, "0")}`,
            studentName: s.name,
            fatherName: s.father,
            stream: s.stream,
            photoData: null,
            jkboseRollNo: `${boardClass}${1001 + idx}`,
            marksObtained: s.marks,
            maxMarks: 500,
            percentage: pct,
            resultStatus: "PASS",
            division: computeJkboseDivision(pct, "PASS", boardClass),
            jkboseMeritPosition: s.meritPos || "",
          };
        }),
      },
      new Map()
    );
  };

  return [
    mkBatch("12th", "100% Board Pass Result — Pride of EMPHSS Bawli (Demo Preview)", [
      { name: "ZAINAB KOUSER", father: "MOHD RASHID", stream: "Medical", marks: 492 },
      { name: "AFAQ AHMED", father: "SHABIR HUSSAIN", stream: "Non-Medical", marks: 478 },
      { name: "MEHWISH FATIMA", father: "TARIQ MEHMOOD", stream: "Arts", marks: 450 },
      { name: "SAHIL MANZOOR", father: "MANZOOR AHMED", stream: "Medical", marks: 432 },
      { name: "SANA PARVEEN", father: "JAVED IQBAL", stream: "Arts", marks: 375 },
      { name: "DANISH FAROOQ", father: "FAROOQ AHMED", stream: "Non-Medical", marks: 348 },
      { name: "IQRA SHABNAM", father: "MOHD ARIF", stream: "Arts", marks: 295 },
    ]),
    mkBatch("11th", "Outstanding Class 11th Board Performance (Demo Preview)", [
      { name: "HAYA FATIMA", father: "ZAKIR HUSSAIN", stream: "Medical", marks: 484 },
      { name: "ARSLAN KHAN", father: "PERVAIZ AHMED", stream: "Non-Medical", marks: 462 },
      { name: "MISBAH KOUSER", father: "ABDUL MAJEED", stream: "Arts", marks: 450 },
      { name: "FAIZAN RAZA", father: "MOHD SADIQ", stream: "Medical", marks: 418 },
      { name: "AYESHA NOOR", father: "NOOR HUSSAIN", stream: "Arts", marks: 378 },
      { name: "ZUBAIR AHMED", father: "BASHIR AHMED", stream: "Non-Medical", marks: 326 },
    ]),
    mkBatch("10th", "Brilliant Class 10th JKBOSE Matric Result (Demo Preview)", [
      { name: "SUMAIYA FAROOQ", father: "MOHD FAROOQ", stream: "", marks: 495 },
      { name: "MOHAMMAD AWAIS", father: "SHAHZAD AHMED", stream: "", marks: 472 },
      { name: "ALIA RASHAD", father: "MOHD RASHAD", stream: "", marks: 450 },
      { name: "AREEB AJAZ", father: "AJAZ HUSSAIN", stream: "", marks: 425 },
      { name: "ASMA DAR", father: "MOHD SHAHRUK DAR", stream: "", marks: 382 },
      { name: "ZOYIA KOUSER", father: "ZABIR AHMED", stream: "", marks: 334 },
      { name: "HAMAYA KOUSER", father: "SHAKOOR AHMED", stream: "", marks: 268 },
    ]),
  ];
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "public";
  const requestedSession = (searchParams.get("session") || "").trim();
  const requestedClass = (searchParams.get("boardClass") || "").trim();
  const host = (request.headers.get("host") || "").toLowerCase();
  const isLocalDemo =
    process.env.NODE_ENV !== "production" &&
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")) &&
    searchParams.get("demo") === "1";

  if (mode === "public" && isLocalDemo) {
    const demoSession = requestedSession || "2026-27";
    const classesParam = (searchParams.get("classes") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allDemo = buildLocalhostDemoBatches(demoSession);
    const filteredDemo =
      classesParam.length > 0
        ? allDemo.filter((b) =>
            classesParam.some((c) => b.boardClass.startsWith(c))
          )
        : allDemo;
    return new Response(
      JSON.stringify({
        session: demoSession,
        availableSessions: [demoSession],
        batches: filteredDemo,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }
    );
  }

  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "main" },
    select: { currentSession: true },
  });
  const activeSession = settings?.currentSession ?? "2026-27";

  // ADMIN MODE: full draft + published access + auto-loadable student roster (including Passed Out 12th Alumni!)
  if (mode === "admin") {
    const staffSession = await getSession();
    if (!staffSession || staffSession.role !== "admin") {
      return privateJson({ error: "Admin access required." }, { status: 403 });
    }

    const session = /^\d{4}-\d{2}$/.test(requestedSession)
      ? requestedSession
      : activeSession;
    const boardClass: BoardClass = isValidBoardClass(requestedClass)
      ? requestedClass
      : "12th";

    const [batch, allBatchesMeta, rosterStudents] = await Promise.all([
      prisma.boardResultBatch.findUnique({
        where: { session_boardClass: { session, boardClass } },
        include: { entries: true },
      }),
      prisma.boardResultBatch.findMany({
        orderBy: [{ session: "desc" }, { boardClass: "desc" }],
        select: {
          session: true,
          boardClass: true,
          isPublished: true,
          totalPassed: true,
          totalAppeared: true,
          _count: { select: { entries: true } },
        },
      }),
      boardClass === "12th"
        ? prisma.student.findMany({
            where: {
              OR: [
                { status: "Active", currentClass: { startsWith: "12th" } },
                { status: "Passed Out", graduatedBatch: session },
                {
                  status: "Passed Out",
                  graduatedBatch: null,
                  academicYear: session,
                },
              ],
            },
            orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }, { studentName: "asc" }],
            select: {
              id: true,
              referenceId: true,
              alumniOriginalId: true,
              studentName: true,
              fatherName: true,
              currentClass: true,
              graduatedStream: true,
              photoData: true,
              status: true,
            },
          })
        : boardClass === "11th"
        ? prisma.student.findMany({
            where: {
              status: "Active",
              currentClass: { startsWith: "11th" },
            },
            orderBy: [{ currentClass: "asc" }, { rollNumber: "asc" }, { studentName: "asc" }],
            select: {
              id: true,
              referenceId: true,
              alumniOriginalId: true,
              studentName: true,
              fatherName: true,
              currentClass: true,
              graduatedStream: true,
              photoData: true,
              status: true,
            },
          })
        : prisma.student.findMany({
            where: { status: "Active", currentClass: { startsWith: "10th" } },
            orderBy: [{ rollNumber: "asc" }, { studentName: "asc" }],
            select: {
              id: true,
              referenceId: true,
              alumniOriginalId: true,
              studentName: true,
              fatherName: true,
              currentClass: true,
              graduatedStream: true,
              photoData: true,
              status: true,
            },
          }),
    ]);

    const photoMap = new Map<string, string | null>();
    for (const s of rosterStudents) {
      photoMap.set(s.id, s.photoData);
    }

    return privateJson({
      session,
      boardClass,
      activeSession,
      batch: batch ? decorateBatch(batch, photoMap) : null,
      allBatchesMeta,
      roster: rosterStudents.map((s) => ({
        studentId: s.id,
        referenceId: s.alumniOriginalId || s.referenceId,
        studentName: s.studentName,
        fatherName: s.fatherName,
        stream:
          boardClass === "10th"
            ? ""
            : extractStreamFromClass(s.graduatedStream || s.currentClass),
        photoData: s.photoData,
        status: s.status,
      })),
    });
  }

  // PUBLIC MODE: strictly published Board Results for /hall-of-fame VIP Showcase!
  const publishedBatches = await prisma.boardResultBatch.findMany({
    where: {
      isPublished: true,
      ...(requestedSession && /^\d{4}-\d{2}$/.test(requestedSession)
        ? { session: requestedSession }
        : {}),
    },
    include: { entries: true },
    orderBy: [{ session: "desc" }, { boardClass: "desc" }],
  });

  const allPublishedSessions = Array.from(
    new Set(publishedBatches.map((b) => b.session))
  ).sort((a, b) => b.localeCompare(a));

  const targetSession =
    requestedSession && /^\d{4}-\d{2}$/.test(requestedSession)
      ? requestedSession
      : allPublishedSessions[0] || activeSession;

  const sessionBatches = publishedBatches.filter(
    (b) => b.session === targetSession
  );

  // Pull live R2 photos for linked students (so photos stay fresh & tiny)
  const linkedIds = Array.from(
    new Set(
      sessionBatches.flatMap((b) =>
        b.entries.map((e) => e.studentId).filter((id): id is string => Boolean(id))
      )
    )
  );
  const photoRows =
    linkedIds.length > 0
      ? await prisma.student.findMany({
          where: { id: { in: linkedIds } },
          select: { id: true, photoData: true },
        })
      : [];
  const photoMap = new Map(photoRows.map((p) => [p.id, p.photoData]));

  return new Response(
    JSON.stringify({
      session: targetSession,
      availableSessions:
        allPublishedSessions.length > 0 ? allPublishedSessions : [activeSession],
      batches: sessionBatches.map((b) => decorateBatch(b, photoMap)),
    }, (key, value) => key === "photoData" && typeof value === "string" ? publicPortrait(value) : value),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, s-maxage=45, stale-while-revalidate=180",
      },
    }
  );
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const staffSession = await getSession();
  if (!staffSession || staffSession.role !== "admin") {
    return privateJson({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const action = typeof body?.action === "string" ? body.action : "save_batch";
    const session =
      typeof body?.session === "string" && /^\d{4}-\d{2}$/.test(body.session.trim())
        ? body.session.trim()
        : (await prisma.schoolSettings.findUniqueOrThrow({where:{id:"main"}})).currentSession;
    const boardClass = body?.boardClass;
    if (!isValidBoardClass(boardClass)) {
      return privateJson(
        { error: "Valid board class (10th, 11th, or 12th) is required." },
        { status: 400 }
      );
    }

    if (action === "publish" || action === "unpublish") {
      const nextPub = action === "publish";
      const existing = await prisma.boardResultBatch.findUnique({
        where: { session_boardClass: { session, boardClass } },
        include: { entries: true },
      });
      if (!existing) {
        return privateJson(
          { error: "Please save marks first before publishing." },
          { status: 400 }
        );
      }
      if (nextPub && existing.entries.length === 0) {
        return privateJson(
          { error: "Add at least one student's board marks before publishing." },
          { status: 400 }
        );
      }

      const updated = await prisma.boardResultBatch.update({
        where: { id: existing.id },
        data: {
          isPublished: nextPub,
          publishedAt: nextPub ? new Date() : null,
        },
      });

      if (nextPub && body?.sendAlert !== false) {
        const passPct =
          existing.totalAppeared > 0
            ? Math.round((existing.totalPassed / existing.totalAppeared) * 100)
            : 100;
        createNotificationAndDispatchPush({
          targetType: "ALL",
          targetValue: "ALL",
          title: `JKBOSE Class ${boardClass} Board Result Declared (${session})!`,
          message: `EMPHSS Bawli achieved ${passPct}% Pass Result in Class ${boardClass}! Tap View to see Toppers & Distinction Holders in the Hall of Fame.`,
          category: "Result",
          senderName: "EMPHSS Bawli",
          linkUrl: `/hall-of-fame?view=board&class=${encodeURIComponent(boardClass)}`,
        }).catch(() => {});
      }

      invalidateAdminOverview();
      revalidatePath("/hall-of-fame");
      revalidatePath("/results");
      revalidatePath("/student");
      revalidatePath("/admin/award-rolls");

      return privateJson({
        success: true,
        isPublished: updated.isPublished,
        publishedAt: updated.publishedAt?.toISOString() ?? null,
      });
    }

    // SAVE BATCH (Draft or Update Published)
    const rawEntries = Array.isArray(body?.entries) ? body.entries : [];
    const headlineNote =
      typeof body?.headlineNote === "string"
        ? body.headlineNote.trim().slice(0, 180)
        : "";

    const cleanedEntries: Array<{
      studentId: string | null;
      referenceId: string;
      studentName: string;
      fatherName: string;
      stream: string;
      photoData: string | null;
      jkboseRollNo: string;
      marksObtained: number;
      maxMarks: number;
      percentage: number;
      resultStatus: string;
      division: string;
      jkboseMeritPosition: string;
    }> = [];

    for (const item of rawEntries) {
      const studentName =
        typeof item?.studentName === "string" ? item.studentName.trim() : "";
      if (!studentName) continue;

      const maxMarks = Math.max(
        100,
        Math.min(1000, Number.parseInt(String(item?.maxMarks ?? "500"), 10) || 500)
      );
      const rawMarks = Number.parseInt(String(item?.marksObtained ?? ""), 10);
      const marksObtained = Number.isNaN(rawMarks)
        ? 0
        : Math.max(0, Math.min(maxMarks, rawMarks));
      const rawStatus =
        typeof item?.resultStatus === "string"
          ? item.resultStatus.trim().toUpperCase()
          : "PASS";
      let resultStatus =
        rawStatus === "REAPPEAR" || rawStatus === "ABSENT" ? rawStatus : "PASS";
      const percentage =
        resultStatus !== "ABSENT" && marksObtained > 0
          ? Number(((marksObtained / maxMarks) * 100).toFixed(2))
          : 0;
      const passMin = getJkbosePassThreshold(boardClass);
      if (resultStatus === "PASS" && marksObtained > 0 && percentage < passMin) {
        resultStatus = "REAPPEAR";
      }
      const division = computeJkboseDivision(
        percentage,
        resultStatus,
        boardClass
      );

      cleanedEntries.push({
        studentId:
          typeof item?.studentId === "string" && item.studentId.trim()
            ? item.studentId.trim()
            : null,
        referenceId:
          typeof item?.referenceId === "string" ? item.referenceId.trim() : "",
        studentName: studentName.toUpperCase(),
        fatherName:
          typeof item?.fatherName === "string"
            ? item.fatherName.trim().toUpperCase()
            : "",
        stream:
          boardClass === "10th"
            ? ""
            : typeof item?.stream === "string"
            ? item.stream.trim()
            : "",
        photoData:
          typeof item?.photoData === "string" && item.photoData.trim()
            ? item.photoData.trim()
            : null,
        jkboseRollNo:
          typeof item?.jkboseRollNo === "string"
            ? item.jkboseRollNo.trim().slice(0, 30)
            : "",
        marksObtained,
        maxMarks,
        percentage,
        resultStatus,
        division,
        jkboseMeritPosition:
          typeof item?.jkboseMeritPosition === "string"
            ? item.jkboseMeritPosition.trim().slice(0, 60)
            : "",
      });
    }

    const totalAppeared =
      Number.parseInt(String(body?.totalAppeared ?? ""), 10) ||
      cleanedEntries.length;
    const totalPassed = cleanedEntries.filter(
      (e) => e.resultStatus === "PASS" && e.marksObtained > 0
    ).length;

    const batch = await prisma.boardResultBatch.upsert({
      where: { session_boardClass: { session, boardClass } },
      update: {
        totalAppeared: Math.max(totalAppeared, cleanedEntries.length),
        totalPassed,
        headlineNote,
      },
      create: {
        session,
        boardClass,
        totalAppeared: Math.max(totalAppeared, cleanedEntries.length),
        totalPassed,
        headlineNote,
        isPublished: false,
      },
    });

    // Replace entries cleanly in transaction
    await prisma.$transaction([
      prisma.boardResultEntry.deleteMany({ where: { batchId: batch.id } }),
      ...(cleanedEntries.length > 0
        ? [
            prisma.boardResultEntry.createMany({
              data: cleanedEntries.map((e) => ({ ...e, batchId: batch.id })),
            }),
          ]
        : []),
    ]);

    invalidateAdminOverview();
    revalidatePath("/hall-of-fame");
    revalidatePath("/results");
    revalidatePath("/student");
    revalidatePath("/admin/award-rolls");

    return privateJson({
      success: true,
      batchId: batch.id,
      savedCount: cleanedEntries.length,
      totalPassed,
      totalAppeared: Math.max(totalAppeared, cleanedEntries.length),
    });
  } catch (err) {
    console.error("POST /api/board-results error:", err);
    return privateJson(
      { error: "Unable to save JKBOSE board results." },
      { status: 500 }
    );
  }
}
