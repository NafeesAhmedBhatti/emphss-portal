"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

export interface PortalNotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  targetType: string;
  targetValue: string;
  senderName: string;
  linkUrl: string;
  createdAt: string;
}

const SEEN_STORAGE_KEY = "emphss_seen_notification_ids_v1";
const POPUP_SHOWN_STORAGE_KEY = "emphss_popup_notification_ids_v1";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getStoredIdSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveStoredIdSet(key: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-120)));
  } catch {
    // ignore storage errors
  }
}

export function GlobalNotificationWatcher() {
  const [activePopup, setActivePopup] =
    useState<PortalNotificationItem | null>(null);
  const [showPushOptInBanner, setShowPushOptInBanner] = useState(false);
  const [subscribingPush, setSubscribingPush] = useState(false);

  const syncBrowserPushSubscription = useCallback(async (vapidKey?: string) => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    if (Notification.permission !== "granted") return;

    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const keyToUse =
        vapidKey ||
        "BA7vQzwSNzdIPXbbYCdIydHpb0p7R8dIynZNiiwGjxzJ4ozY1cfXIlcr0SEnuHK80hgwfb73mSUlfvL2CMYors0";
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyToUse) as BufferSource,
        }));

      const savedToken = window.localStorage.getItem("emphss_student_token");
      const activeTeacherId =
        window.localStorage.getItem("emphss_active_teacher_id") || "";
      await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(savedToken ? { "x-emphss-student-token": savedToken } : {}),
        },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          activeTeacherId,
        }),
      });
    } catch {
      // ignore background subscription errors
    }
  }, []);

  const checkNotifications = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const savedToken = window.localStorage.getItem("emphss_student_token");
      const res = await fetch("/api/notifications", {
        cache: "no-store",
        headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: PortalNotificationItem[] = Array.isArray(data.notifications)
        ? data.notifications
        : [];

      window.dispatchEvent(
        new CustomEvent("emphss-notifications-updated", { detail: data })
      );

      // Check if user is logged in as Student, Teacher, or Admin and hasn't enabled lock-screen push yet
      const isLoggedUser =
        data.identity?.role === "student" ||
        data.identity?.role === "teacher" ||
        data.identity?.role === "admin" ||
        Boolean(window.localStorage.getItem("emphss_has_student")) ||
        Boolean(window.localStorage.getItem("emphss_active_teacher_id"));

      if (
        isLoggedUser &&
        "Notification" in window &&
        "serviceWorker" in navigator
      ) {
        if (Notification.permission === "granted") {
          setShowPushOptInBanner(false);
          syncBrowserPushSubscription(data.vapidPublicKey);
        } else if (
          Notification.permission === "default" &&
          window.sessionStorage.getItem("emphss_push_prompt_dismissed") !== "1"
        ) {
          setShowPushOptInBanner(true);
        }
      }

      if (list.length === 0) return;

      const popupShown = getStoredIdSet(POPUP_SHOWN_STORAGE_KEY);
      const newestUnshown = list.find((item) => !popupShown.has(item.id));
      if (newestUnshown) {
        popupShown.add(newestUnshown.id);
        saveStoredIdSet(POPUP_SHOWN_STORAGE_KEY, popupShown);
        setActivePopup(newestUnshown);
      }
    } catch {
      // ignore transient network errors
    }
  }, [syncBrowserPushSubscription]);

  useEffect(() => {
    // Register Service Worker on load for Web Push
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const initialTimer = window.setTimeout(() => {
      checkNotifications();
    }, 600);

    // Poll every 20 seconds so live notices pop down from the top even while browsing
    const interval = window.setInterval(checkNotifications, 20_000);
    window.addEventListener("emphss-student-auth", checkNotifications);
    window.addEventListener("emphss-trigger-notif-refresh", checkNotifications);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener("emphss-student-auth", checkNotifications);
      window.removeEventListener(
        "emphss-trigger-notif-refresh",
        checkNotifications
      );
    };
  }, [checkNotifications]);

  // Auto-hide top slide-down popup after 8 seconds
  useEffect(() => {
    if (!activePopup) return;
    const t = window.setTimeout(() => {
      setActivePopup(null);
    }, 8500);
    return () => window.clearTimeout(t);
  }, [activePopup]);

  function dismissPopup() {
    if (activePopup) {
      const seen = getStoredIdSet(SEEN_STORAGE_KEY);
      seen.add(activePopup.id);
      saveStoredIdSet(SEEN_STORAGE_KEY, seen);
      window.dispatchEvent(new Event("emphss-notif-seen-change"));
    }
    setActivePopup(null);
  }

  async function handleOneTapActivatePush() {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    setSubscribingPush(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        await syncBrowserPushSubscription();
        setShowPushOptInBanner(false);
        window.dispatchEvent(new Event("emphss-push-granted"));
      } else {
        setShowPushOptInBanner(false);
      }
    } finally {
      setSubscribingPush(false);
    }
  }

  if (!activePopup && !showPushOptInBanner) return null;

  const isPersonal =
    activePopup?.targetType === "STUDENT" ||
    activePopup?.targetType === "TEACHER" ||
    activePopup?.category === "Approval" ||
    activePopup?.category === "Personal";

  return (
    <>
      {/* 1-Tap Auto Prompt for Chrome Lock-Screen Notifications (Appears automatically if permission not granted yet) */}
      {showPushOptInBanner && !activePopup && (
        <div className="no-print pointer-events-none fixed right-0 bottom-4 left-0 z-[95] flex justify-center px-3 sm:bottom-5 sm:px-4">
          <div className="emphss-rise pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white shadow-2xl">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-xs">
                <BellRing className="emphss-wave h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-heading text-xs font-extrabold text-white sm:text-sm">
                  Enable Lock-Screen School Alerts
                </p>
                <p className="text-[11px] text-amber-200/90">
                  Get instant notifications even when your phone screen is off.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={subscribingPush}
                onClick={handleOneTapActivatePush}
                className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs hover:bg-amber-300 disabled:opacity-60"
              >
                {subscribingPush ? "Enabling..." : "Allow"}
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => {
                  window.sessionStorage.setItem(
                    "emphss_push_prompt_dismissed",
                    "1"
                  );
                  setShowPushOptInBanner(false);
                }}
                className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {activePopup && (
        <div className="no-print pointer-events-none fixed top-3 right-0 left-0 z-[100] flex justify-center px-3 sm:top-4 sm:px-4">
      <div className="emphss-notif-slide-down pointer-events-auto relative w-full max-w-md overflow-hidden rounded-3xl p-[2px] shadow-[0_22px_50px_-12px_rgba(15,41,66,0.55)]">
        {/* Continuous Rotating Gold-Emerald-Sky Glowing Ring */}
        <div
          aria-hidden="true"
          className="emphss-ring-spin-slow pointer-events-none absolute -inset-[130%] bg-[conic-gradient(from_0deg,#f59e0b_0deg,#10b981_90deg,#38bdf8_180deg,#fbbf24_270deg,#f59e0b_360deg)] opacity-95"
        />

        <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-3.5 text-white sm:p-4">
          <div className="flex items-start gap-3">
            {/* Official EMPHSS Royal Crest Shield Icon with Animated Badge */}
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-amber-400/80 bg-[#0A1628] shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/emphss-logo.png"
                alt="EMPHSS Bawli Crest"
                className="h-full w-full object-cover"
              />
              <span className=" absolute -right-0.5 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-2xs">
                {activePopup.category === "Approval" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : isPersonal ? (
                  <Sparkles className="h-3 w-3" />
                ) : (
                  <BellRing className="emphss-wave h-3 w-3" />
                )}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-[#0F2942] uppercase">
                    {activePopup.targetType === "STUDENT"
                      ? `Personal Alert • ${activePopup.targetValue}`
                      : activePopup.targetType === "TEACHER"
                      ? `Faculty Alert • ${activePopup.targetValue}`
                      : activePopup.targetType === "CLASS"
                      ? `Class ${activePopup.targetValue}`
                      : activePopup.targetType === "TEACHERS_ALL"
                      ? "All Faculty Alert"
                      : "Official School Alert"}
                  </span>
                  <span className="text-[10px] font-semibold text-amber-200/85">
                    Just Now
                  </span>
                </div>

                <button
                  type="button"
                  onClick={dismissPopup}
                  aria-label="Close Notification"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="font-heading mt-1 text-sm leading-snug font-extrabold text-white">
                {activePopup.title}
              </p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-200">
                {activePopup.message}
              </p>

              <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
                <span className="truncate font-semibold text-amber-300/90">
                  From: {activePopup.senderName}
                </span>
                <div className="flex items-center gap-2">
                  {activePopup.linkUrl && (
                    <Link
                      href={activePopup.linkUrl}
                      onClick={dismissPopup}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] hover:bg-amber-300"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      )}
    </>
  );
}

export function NotificationBellButton({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>(
    []
  );
  const [vapidPublicKey, setVapidPublicKey] = useState<string>("");
  const [seenIds, setSeenIds] = useState<Set<string>>(() =>
    getStoredIdSet(SEEN_STORAGE_KEY)
  );
  const [pushState, setPushState] = useState<
    "unsupported" | "prompt" | "granted" | "denied" | "subscribing"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission === "granted"
      ? "granted"
      : Notification.permission === "denied"
      ? "denied"
      : "prompt";
  });

  const containerRef = useRef<HTMLDivElement | null>(null);

  const loadNotifications = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const savedToken = window.localStorage.getItem("emphss_student_token");
      const res = await fetch("/api/notifications", {
        cache: "no-store",
        headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
      if (data.vapidPublicKey) {
        setVapidPublicKey(data.vapidPublicKey);
      }
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      loadNotifications();
    }, 100);
    function handleDataEvent(e: Event) {
      const custom = e as CustomEvent;
      if (custom.detail?.notifications) {
        setNotifications(custom.detail.notifications);
      }
      if (custom.detail?.vapidPublicKey) {
        setVapidPublicKey(custom.detail.vapidPublicKey);
      }
    }
    function handleSeenSync() {
      setSeenIds(getStoredIdSet(SEEN_STORAGE_KEY));
    }
    window.addEventListener("emphss-notifications-updated", handleDataEvent);
    window.addEventListener("emphss-notif-seen-change", handleSeenSync);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener(
        "emphss-notifications-updated",
        handleDataEvent
      );
      window.removeEventListener("emphss-notif-seen-change", handleSeenSync);
    };
  }, [loadNotifications]);

  // Auto-sync Web Push subscription silently if permission is already granted
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      pushState !== "granted" ||
      !vapidPublicKey ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    navigator.serviceWorker.ready
      .then(async (reg) => {
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(
              vapidPublicKey
            ) as BufferSource,
          }));
        const savedToken = window.localStorage.getItem("emphss_student_token");
        const activeTeacherId =
          window.localStorage.getItem("emphss_active_teacher_id") || "";
        await fetch("/api/notifications/subscribe", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(savedToken ? { "x-emphss-student-token": savedToken } : {}),
          },
          body: JSON.stringify({
            subscription: sub.toJSON(),
            activeTeacherId,
          }),
        });
      })
      .catch(() => {});
  }, [pushState, vapidPublicKey]);

  // Close drawer when tapping anywhere outside
  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  const unreadCount = notifications.filter((n) => !seenIds.has(n.id)).length;

  function markAllAsRead() {
    const next = new Set(seenIds);
    for (const n of notifications) next.add(n.id);
    setSeenIds(next);
    saveStoredIdSet(SEEN_STORAGE_KEY, next);
  }

  async function handleEnablePhonePush() {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    setPushState("subscribing");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushState(perm === "denied" ? "denied" : "prompt");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const keyToUse =
        vapidPublicKey ||
        "BA7vQzwSNzdIPXbbYCdIydHpb0p7R8dIynZNiiwGjxzJ4ozY1cfXIlcr0SEnuHK80hgwfb73mSUlfvL2CMYors0";
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyToUse) as BufferSource,
      });

      const savedToken = window.localStorage.getItem("emphss_student_token");
      await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(savedToken ? { "x-emphss-student-token": savedToken } : {}),
        },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      setPushState("granted");
    } catch {
      setPushState("prompt");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Open Notifications"
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) {
            loadNotifications();
            markAllAsRead();
          }
        }}
        className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-all ${
          variant === "dark"
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
        }`}
      >
        <Bell className={`h-4 w-4 ${unreadCount > 0 ? "emphss-wave text-amber-500" : ""}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9.5px] font-extrabold text-white shadow-2xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed top-15 right-3 left-3 z-50 mx-auto max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-[0_24px_60px_-15px_rgba(15,41,66,0.38)] sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-96">
          {/* Royal Navy & Gold Header */}
          <div className="border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942]">
                  <BellRing className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-heading text-sm font-extrabold text-white">
                    EMPHSS School Alerts
                  </h3>
                  <p className="text-[10.5px] text-amber-200">
                    Official Notice Board &amp; Personal Messages
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-white/10 p-1 text-slate-200 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 1-Tap Phone Lock-Screen Push Activation Banner */}
            {pushState === "prompt" && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-white/10 px-3 py-2 text-xs">
                <span className="text-[11px] font-medium text-amber-100">
                  Get alerts even when phone is locked:
                </span>
                <button
                  type="button"
                  onClick={handleEnablePhonePush}
                  className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] shadow-2xs hover:bg-amber-300"
                >
                  Turn On Alerts
                </button>
              </div>
            )}
            {pushState === "subscribing" && (
              <div className="mt-2.5 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                Activating phone lock-screen alerts...
              </div>
            )}
            {pushState === "granted" && (
              <div className="mt-2.5 flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-300">
                <Check className="h-3.5 w-3.5" />
                <span>Phone Lock-Screen Alerts Active</span>
              </div>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No school alerts or personal messages yet.
              </div>
            ) : (
              notifications.map((item) => {
                const isPersonal =
                  item.targetType === "STUDENT" ||
                  item.targetType === "TEACHER" ||
                  item.category === "Approval";

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 transition-colors hover:bg-slate-50 ${
                      isPersonal ? "bg-amber-50/40" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          item.category === "Approval"
                            ? "bg-emerald-100 text-emerald-700"
                            : isPersonal
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#0F2942]/10 text-[#0F2942]"
                        }`}
                      >
                        {item.category === "Approval" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : item.targetType === "TEACHER" ||
                          item.targetType === "TEACHERS_ALL" ? (
                          <Award className="h-4 w-4" />
                        ) : isPersonal ? (
                          <UserCheck className="h-4 w-4" />
                        ) : (
                          <Bell className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase ${
                              isPersonal
                                ? "bg-amber-200/80 text-amber-950"
                                : "bg-slate-100 text-[#0F2942]"
                            }`}
                          >
                            {item.targetType === "STUDENT"
                              ? `Personal • ${item.targetValue}`
                              : item.targetType === "TEACHER"
                              ? `Faculty • ${item.targetValue}`
                              : item.targetType === "CLASS"
                              ? `Class ${item.targetValue}`
                              : item.targetType === "TEACHERS_ALL"
                              ? "All Teachers"
                              : "School Notice"}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(item.createdAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                              }
                            )}
                          </span>
                        </div>

                        <p className="font-heading mt-1 text-xs font-extrabold text-[#0F2942]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">
                          {item.message}
                        </p>

                        <div className="mt-2 flex items-center justify-between text-[10.5px]">
                          <span className="font-semibold text-slate-400">
                            {item.senderName}
                          </span>
                          {item.linkUrl && (
                            <Link
                              href={item.linkUrl}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-0.5 font-extrabold text-[#0F2942] hover:underline"
                            >
                              <span>View</span>
                              <ArrowUpRight className="h-3 w-3 text-amber-600" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
