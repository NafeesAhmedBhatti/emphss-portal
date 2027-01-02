import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { NOTICE_CATEGORIES } from "@/lib/constants";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { createNotificationAndDispatchPush } from "@/lib/web-push";
import { parseImageDataUrl, storeImageInR2 } from "@/lib/r2-storage";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  const notices = await prisma.notice.findMany({
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
  });

  return privateJson({ notices });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return privateJson({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const category =
      typeof body.category === "string" &&
      NOTICE_CATEGORIES.includes(
        body.category as (typeof NOTICE_CATEGORIES)[number]
      )
        ? body.category
        : "General";
    const isPinned = Boolean(body.isPinned);
    const rawAttachment =
      typeof body.attachmentData === "string" &&
      body.attachmentData.startsWith("data:image/") &&
      body.attachmentData.length <= 1_200_000
        ? body.attachmentData
        : null;
    if (rawAttachment && !parseImageDataUrl(rawAttachment)) {
      return privateJson(
        { error: "Notice attachment must be a valid JPG, PNG, WebP, or GIF image." },
        { status: 400 }
      );
    }
    // Attachment goes to Cloudflare R2; DB keeps only the reference.
    const attachmentData = rawAttachment
      ? await storeImageInR2(rawAttachment, "notices")
      : null;
    const expireDays =
      typeof body.expireDays === "number" ? body.expireDays : 15;
    const expiresAt =
      expireDays > 0 ? new Date(Date.now() + expireDays * 86400_000) : null;

    if (title.length < 3 || content.length < 5) {
      return privateJson(
        { error: "Please enter both a notice title and description." },
        { status: 400 }
      );
    }

    const notice = await prisma.notice.create({
      data: {
        title,
        content,
        category,
        attachmentData,
        isPinned,
        isActive: true,
        expiresAt,
      },
    });

    // Keep confidential text off lock screens, including on previously registered devices.
    const staffOnly = category === "Staff Only";
    await createNotificationAndDispatchPush({
      title: staffOnly ? "New staff notice" : `📢 ${title}`,
      message: staffOnly ? "Sign in to read the staff notice." : content,
      category: "Notice",
      targetType: staffOnly ? "TEACHERS_ALL" : "ALL",
      targetValue: "",
      senderName: "EMPHSS Notice Board",
      linkUrl: `/notices/${notice.id}`,
    }).catch(() => {});

    revalidatePath("/");
    return privateJson({ notice }, { status: 201 });
  } catch (error) {
    console.error("Create notice error:", error);
    return privateJson(
      { error: "Unable to publish notice." },
      { status: 500 }
    );
  }
}
