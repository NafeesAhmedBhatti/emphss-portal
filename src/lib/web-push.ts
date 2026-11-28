import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

export const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  "BA7vQzwSNzdIPXbbYCdIydHpb0p7R8dIynZNiiwGjxzJ4ozY1cfXIlcr0SEnuHK80hgwfb73mSUlfvL2CMYors0";

const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY ||
  "xJnH3_P2EDlNf7ghLRcrv3XHcIIjuf9kQMA3mniYklg";

let vapidInitialized = false;

function ensureVapid() {
  if (vapidInitialized) return;
  try {
    webpush.setVapidDetails(
      "mailto:admin@emphss.edu.in",
      VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY
    );
    vapidInitialized = true;
  } catch (err) {
    console.error("VAPID init warning:", err);
  }
}

export interface CreateAndPushAlertInput {
  title: string;
  message: string;
  category?: string;
  targetType:
    | "ALL"
    | "STUDENTS_ALL"
    | "TEACHERS_ALL"
    | "CLASS"
    | "STUDENT"
    | "TEACHER";
  targetValue?: string;
  senderName?: string;
  linkUrl?: string;
}

export async function createNotificationAndDispatchPush(
  input: CreateAndPushAlertInput
) {
  const cleanTargetValue = (input.targetValue || "").trim().toUpperCase();
  const cleanClassTarget = (input.targetValue || "").trim();

  const notification = await prisma.portalNotification.create({
    data: {
      title: input.title.trim(),
      message: input.message.trim(),
      category: input.category || "General",
      targetType: input.targetType,
      targetValue:
        input.targetType === "CLASS" ? cleanClassTarget : cleanTargetValue,
      senderName: input.senderName || "EMPHSS Administration",
      linkUrl: input.linkUrl || "/",
    },
  });

  // MUST await Web Push dispatch on Vercel Serverless before returning HTTP response
  try {
    await dispatchWebPushForNotification({
      id: notification.id,
      title: notification.title,
      message: notification.message,
      targetType: input.targetType,
      targetValue: notification.targetValue,
      linkUrl: notification.linkUrl,
    });
  } catch (err) {
    console.error("Web push dispatch error:", err);
  }

  return notification;
}

async function dispatchWebPushForNotification(item: {
  id: string;
  title: string;
  message: string;
  targetType: string;
  targetValue: string;
  linkUrl: string;
}) {
  ensureVapid();

  let whereClause: Record<string, unknown> = {};
  if (item.targetType === "STUDENTS_ALL") {
    whereClause = { role: "student" };
  } else if (item.targetType === "TEACHERS_ALL") {
    whereClause = { role: { in: ["teacher", "admin"] } };
  } else if (item.targetType === "CLASS") {
    whereClause = {
      role: "student",
      className: { equals: item.targetValue, mode: "insensitive" },
    };
  } else if (item.targetType === "STUDENT") {
    // Strictly send ONLY to that specific student's device (never spam Admin or other students)
    whereClause = {
      role: "student",
      referenceId: { equals: item.targetValue, mode: "insensitive" },
    };
  } else if (item.targetType === "TEACHER") {
    // Strictly send ONLY to that specific teacher's device
    whereClause = {
      role: "teacher",
      referenceId: { equals: item.targetValue, mode: "insensitive" },
    };
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: whereClause,
  });

  if (subscriptions.length === 0) return;

  const payloadStr = JSON.stringify({
    id: item.id,
    title: item.title,
    body: item.message,
    url: item.linkUrl || "/",
    tag: `emphss-${item.id}`,
  });

  const staleIds: string[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payloadStr,
          { TTL: 86400 }
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription
      .deleteMany({
        where: { id: { in: staleIds } },
      })
      .catch(() => {});
  }
}
