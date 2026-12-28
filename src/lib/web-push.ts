import { after } from "next/server";
import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

export const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";

let vapidInitialized = false;

function ensureVapid(): boolean {
  if (vapidInitialized) return true;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return false;
  }
  try {
    webpush.setVapidDetails(
      "mailto:admin@emphss.edu.in",
      VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY
    );
    vapidInitialized = true;
    return true;
  } catch (err) {
    console.error("VAPID init warning:", err);
    return false;
  }
}

export interface CreateAndPushAlertInput {
  title: string;
  message: string;
  category?: string;
  targetType:
    | "ALL"
    | "ADMIN"
    | "STUDENTS_ALL"
    | "TEACHERS_ALL"
    | "CLASS"
    | "STUDENT"
    | "TEACHER";
  targetValue?: string;
  senderName?: string;
  linkUrl?: string;
}

export function portalNotificationData(input: CreateAndPushAlertInput) {
  const cleanTargetValue = (input.targetValue || "").trim().toUpperCase();
  const cleanClassTarget = (input.targetValue || "").trim();

  return {
    title: input.title.trim(),
    message: input.message.trim(),
    category: input.category || "General",
    targetType: input.targetType,
    targetValue:
      input.targetType === "CLASS" ? cleanClassTarget : cleanTargetValue,
    senderName: input.senderName || "EMPHSS Administration",
    linkUrl: input.linkUrl || "/",
  };
}

export async function pushStoredNotification(notification: {
  id: string; title: string; message: string; targetType: string; targetValue: string; linkUrl: string;
}) {
  // MUST await Web Push dispatch on Vercel Serverless before lambda exits
  try {
    await dispatchWebPushForNotification(notification);
  } catch (err) {
    console.error("Web push dispatch error:", err);
  }
}

async function runCreateNotificationAndDispatchPush(input: CreateAndPushAlertInput) {
  const notification = await prisma.portalNotification.create({ data: portalNotificationData(input) });
  await pushStoredNotification(notification);
  return notification;
}

/**
 * Creates a DB portal notification and dispatches Web Push.
 * Automatically registers the promise with Next.js `after()` so even
 * fire-and-forget callers across all API routes finish reliably on Vercel Serverless!
 */
export function createNotificationAndDispatchPush(
  input: CreateAndPushAlertInput
) {
  const task = runCreateNotificationAndDispatchPush(input);
  try {
    after(async () => {
      try {
        await task;
      } catch (err) {
        console.error("Background notification dispatch error:", err);
      }
    });
  } catch {
    // Safe fallback outside Next.js request context (e.g. CLI scripts / unit tests)
  }
  return task;
}

async function dispatchWebPushForNotification(item: {
  id: string;
  title: string;
  message: string;
  targetType: string;
  targetValue: string;
  linkUrl: string;
}) {
  if (!ensureVapid()) return;

  let whereClause: Record<string, unknown> = {};
  if (item.targetType === "ADMIN") {
    whereClause = { role: "admin" };
  } else if (item.targetType === "STUDENTS_ALL") {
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
          { TTL: 86400, timeout: 8000 }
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
