"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cachedFetchJson } from "@/lib/client-fetch";
import { resolveNotificationScope } from "@/lib/notification-scope";
import {
  ArrowUpRight,
  Award,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Download,
  Smartphone,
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

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const SEEN_STORAGE_KEY = "emphss_seen_notification_ids_v1";
const POPUP_SHOWN_STORAGE_KEY = "emphss_popup_notification_ids_v1";
const OS_NOTIF_SHOWN_STORAGE_KEY = "emphss_os_notification_ids_v1";
export const APP_INSTALLED_STORAGE_KEY = "emphss_pwa_installed_v1";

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

function isAppInstallPromoNotification(
  item: Pick<PortalNotificationItem, "title" | "linkUrl"> | null | undefined
): boolean {
  if (!item) return false;
  return (
    Boolean(item.linkUrl?.includes("install=app")) ||
    /download|install.*app|emphss app/i.test(item.title || "")
  );
}

export function isEmphssAppInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    nav.standalone === true ||
    window.location.search.includes("source=pwa")
  );
}

export function GlobalNotificationWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const notifScope = resolveNotificationScope(pathname);
  const [activePopup, setActivePopup] =
    useState<PortalNotificationItem | null>(null);
  const [readerItem, setReaderItem] = useState<PortalNotificationItem | null>(
    null
  );
  const [showPushOptInBanner, setShowPushOptInBanner] = useState(false);
  const [subscribingPush, setSubscribingPush] = useState(false);

  // PWA Install State
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(false);
  const [showInstallBar, setShowInstallBar] = useState<boolean>(false);
  const [showInstallGuideModal, setShowInstallGuideModal] =
    useState<boolean>(false);
  const [installingApp, setInstallingApp] = useState<boolean>(false);

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const syncBrowserPushSubscription = useCallback(async (vapidKey?: string) => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }
    if (Notification.permission !== "granted") return;
    // Sync at most once per browser session so returning to tabs never triggers redundant Neon DB writes!
    try {
      if (window.sessionStorage.getItem("emphss_push_synced_v1") === "1") {
        return;
      }
      window.sessionStorage.setItem("emphss_push_synced_v1", "1");
    } catch {
      // ignore storage errors
    }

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

  // Trigger a native Chrome / Android system status-bar notification through the Service Worker
  const dispatchChromeSystemNotification = useCallback(
    async (item: PortalNotificationItem) => {
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      ) {
        return;
      }
      const osShown = getStoredIdSet(OS_NOTIF_SHOWN_STORAGE_KEY);
      if (osShown.has(item.id)) return;
      osShown.add(item.id);
      saveStoredIdSet(OS_NOTIF_SHOWN_STORAGE_KEY, osShown);

      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification(item.title, {
            body: item.message,
            icon: "/emphss-logo-192.png",
            badge: "/icon.svg",
            tag: `emphss-${item.id}`,
            data: { url: item.linkUrl || "/" },
          });
          return;
        }
      } catch {
        // Fallback to standard Notification constructor
      }

      try {
        new Notification(item.title, {
          body: item.message,
          icon: "/emphss-logo-192.png",
          tag: `emphss-${item.id}`,
        });
      } catch {
        // ignore if disallowed on mobile constructor
      }
    },
    []
  );

  // Capture Android/Chrome beforeinstallprompt & global install triggers
  useEffect(() => {
    if (typeof window === "undefined") return;

    function markInstalledEverywhere() {
      (
        window as Window & {
          __emphssRelatedAppConfirmed?: boolean;
        }
      ).__emphssRelatedAppConfirmed = true;
      setIsAppInstalled(true);
      setShowInstallBar(false);
      setShowInstallGuideModal(false);
      setDeferredInstallPrompt(null);
      window.dispatchEvent(new Event("emphss-app-installed-change"));
    }

    function markUninstalledEverywhere() {
      (
        window as Window & {
          __emphssRelatedAppConfirmed?: boolean;
        }
      ).__emphssRelatedAppConfirmed = false;
      try {
        window.localStorage.removeItem(APP_INSTALLED_STORAGE_KEY);
        window.sessionStorage.removeItem("emphss_app_bar_dismissed");
      } catch {
        // ignore
      }
      setIsAppInstalled(false);
      setShowInstallBar(true);
      window.dispatchEvent(new Event("emphss-app-installed-change"));
    }

    const nav = window.navigator as Navigator & {
      standalone?: boolean;
      getInstalledRelatedApps?: () => Promise<unknown[]>;
    };
    const isCurrentlyInStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches ||
      nav.standalone === true ||
      window.location.search.includes("source=pwa");

    queueMicrotask(() => {
      if (isCurrentlyInStandalone) {
        markInstalledEverywhere();
      } else {
        setIsAppInstalled(false);
        if (window.sessionStorage.getItem("emphss_app_bar_dismissed") !== "1") {
          setShowInstallBar(true);
        }
      }
    });

    if (
      !isCurrentlyInStandalone &&
      typeof nav.getInstalledRelatedApps === "function"
    ) {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsAppInstalled(true);
            setShowInstallBar(false);
          } else {
            markUninstalledEverywhere();
          }
        })
        .catch(() => {});
    }

    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      deferredPromptRef.current = promptEvent;
      setDeferredInstallPrompt(promptEvent);
      (
        window as Window & {
          __emphssInstallPrompt?: BeforeInstallPromptEvent;
        }
      ).__emphssInstallPrompt = promptEvent;
      // Since Chrome fired beforeinstallprompt, the app is NOT installed (or was just uninstalled)!
      markUninstalledEverywhere();
    }

    function handleAppInstalled() {
      markInstalledEverywhere();
    }

    function handleTriggerInstallEvent() {
      const globalPrompt =
        deferredPromptRef.current ||
        (
          window as Window & {
            __emphssInstallPrompt?: BeforeInstallPromptEvent;
          }
        ).__emphssInstallPrompt;
      if (globalPrompt) {
        globalPrompt
          .prompt()
          .then(() => globalPrompt.userChoice)
          .then((choice) => {
            if (choice.outcome === "accepted") {
              markInstalledEverywhere();
            }
          })
          .catch(() => {});
      } else {
        setShowInstallGuideModal(true);
      }
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener(
      "emphss-trigger-app-install",
      handleTriggerInstallEvent
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener(
        "emphss-trigger-app-install",
        handleTriggerInstallEvent
      );
    };
  }, []);

  // First-gesture auto-request for Chrome Notifications so existing logged-in teachers/students get Chrome status-bar alerts without hunting for a button
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;

    function handleFirstUserTap() {
      if (Notification.permission !== "default") return;
      const isLogged =
        Boolean(window.localStorage.getItem("emphss_has_student")) ||
        Boolean(window.localStorage.getItem("emphss_active_teacher_id")) ||
        window.location.pathname.startsWith("/teacher") ||
        window.location.pathname.startsWith("/admin") ||
        window.location.pathname.startsWith("/student");

      if (!isLogged) return;
      Notification.requestPermission()
        .then((perm) => {
          if (perm === "granted") {
            setShowPushOptInBanner(false);
            syncBrowserPushSubscription();
            window.dispatchEvent(new Event("emphss-push-granted"));
          }
        })
        .catch(() => {});
    }

    window.addEventListener("click", handleFirstUserTap, { once: true });
    window.addEventListener("touchend", handleFirstUserTap, { once: true });
    return () => {
      window.removeEventListener("click", handleFirstUserTap);
      window.removeEventListener("touchend", handleFirstUserTap);
    };
  }, [syncBrowserPushSubscription]);

  const checkNotifications = useCallback(async () => {
    if (typeof window === "undefined") return;
    try {
      const savedToken = window.localStorage.getItem("emphss_student_token");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await cachedFetchJson<any>(
        `/api/notifications?scope=${notifScope}`,
        {
          ttlMs: 12_000,
          headers: savedToken
            ? { "x-emphss-student-token": savedToken }
            : undefined,
        }
      );
      if (!data) return;
      const role = data.identity?.role || "guest";
      const myStudentRef = (data.identity?.studentReferenceId || "")
        .trim()
        .toUpperCase();
      const myStudentClass = (data.identity?.studentClass || "")
        .trim()
        .toLowerCase();
      const myTeacherCode = (data.identity?.teacherCode || "")
        .trim()
        .toUpperCase();
      const allowAdmissionAlerts = Boolean(
        data.identity?.canReceiveAdmissionAlerts
      );

      // Strictly filter out any alert not meant for this exact current portal role & class
      const list: PortalNotificationItem[] = (
        Array.isArray(data.notifications) ? data.notifications : []
      ).filter((item: PortalNotificationItem) => {
        if (item.targetType === "ADMIN") {
          return (
            role === "admin" ||
            (role === "teacher" &&
              allowAdmissionAlerts &&
              item.category === "ADMISSION")
          );
        }
        if (item.targetType === "TEACHER" || item.targetType === "TEACHERS_ALL") {
          if (item.targetType === "TEACHER") {
            return (
              role === "teacher" &&
              Boolean(myTeacherCode) &&
              item.targetValue.trim().toUpperCase() === myTeacherCode
            );
          }
          return role === "teacher" || role === "admin";
        }
        if (item.targetType === "CLASS" && role === "student") {
          return (
            Boolean(myStudentClass) &&
            item.targetValue.trim().toLowerCase() === myStudentClass
          );
        }
        if (item.targetType === "STUDENT") {
          return (
            role === "student" &&
            Boolean(myStudentRef) &&
            item.targetValue.trim().toUpperCase() === myStudentRef
          );
        }
        return true;
      });

      window.dispatchEvent(
        new CustomEvent("emphss-notifications-updated", {
          detail: { ...data, notifications: list },
        })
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

      // Show slide-down & OS alerts only for actual school notices and personal alerts (never automatic app-install promos)
      const newestUnshown = list.find(
        (item) =>
          !isAppInstallPromoNotification(item) && !popupShown.has(item.id)
      );
      if (newestUnshown) {
        popupShown.add(newestUnshown.id);
        saveStoredIdSet(POPUP_SHOWN_STORAGE_KEY, popupShown);
        setActivePopup(newestUnshown);
        // Also fire a real Chrome OS system notification so it appears in the phone's top status bar
        void dispatchChromeSystemNotification(newestUnshown);
      }
    } catch {
      // ignore transient network errors
    }
  }, [notifScope, syncBrowserPushSubscription, dispatchChromeSystemNotification]);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      // Registration checks for updates. The worker claims clients itself and
      // only caches static assets. Reloading here repeats every initial request
      // and can interrupt a form or a navigation already in progress.
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});

      const handleSwMessage = (event: MessageEvent) => {
        if (
          event.data &&
          event.data.type === "EMPHSS_OPEN_URL" &&
          typeof event.data.url === "string"
        ) {
          const target = event.data.url;
          try {
            const parsed = new URL(target, window.location.origin);
            const pathWithSearch = `${parsed.pathname}${parsed.search}${parsed.hash}`;
            const tabParam = parsed.searchParams.get("tab");
            if (parsed.pathname === "/student" && tabParam) {
              window.dispatchEvent(
                new CustomEvent("emphss-student-tab-change", {
                  detail: { tab: tabParam },
                })
              );
            }
            router.push(pathWithSearch);
          } catch {
            router.push(target);
          }
        }
      };
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      };
    }
  }, [router]);

  useEffect(() => {
    // Check url query for ?install=app
    if (
      typeof window !== "undefined" &&
      window.location.search.includes("install=app")
    ) {
      window.setTimeout(() => {
        window.dispatchEvent(new Event("emphss-trigger-app-install"));
      }, 700);
    }

    const initialTimer = window.setTimeout(() => {
      checkNotifications();
    }, 1500);

    // Poll every 5 minutes ONLY while tab is visible (keeps main thread & network completely free for clicks!)
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        checkNotifications();
      }
    }, 300_000);

    let lastWakeCheck = Date.now();
    function handleWakeUp() {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        if (now - lastWakeCheck > 60_000) {
          lastWakeCheck = now;
          checkNotifications();
        }
      }
    }
    document.addEventListener("visibilitychange", handleWakeUp);
    window.addEventListener("emphss-student-auth", checkNotifications);
    window.addEventListener("emphss-trigger-notif-refresh", checkNotifications);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleWakeUp);
      window.removeEventListener("emphss-student-auth", checkNotifications);
      window.removeEventListener(
        "emphss-trigger-notif-refresh",
        checkNotifications
      );
    };
  }, [checkNotifications, notifScope]);

  // Auto-hide top slide-down popup after 9 seconds
  useEffect(() => {
    if (!activePopup) return;
    const t = window.setTimeout(() => {
      setActivePopup(null);
    }, 9000);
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

  function openNotificationLink(item: PortalNotificationItem) {
    dismissPopup();
    const raw = (item.linkUrl || "").trim();
    if (!raw || raw === "/" || raw === "#") {
      setReaderItem(item);
      return;
    }
    try {
      const parsed = new URL(raw, window.location.origin);
      const pathWithSearch = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      const tabParam = parsed.searchParams.get("tab");
      if (parsed.pathname === "/student" && tabParam) {
        window.dispatchEvent(
          new CustomEvent("emphss-student-tab-change", {
            detail: { tab: tabParam },
          })
        );
      }
      router.push(pathWithSearch);
    } catch {
      router.push(raw);
    }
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

  async function handleInstallAppClick() {
    setInstallingApp(true);
    try {
      // Also enable Chrome notifications if still default
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "default"
      ) {
        Notification.requestPermission()
          .then((perm) => {
            if (perm === "granted") {
              setShowPushOptInBanner(false);
              syncBrowserPushSubscription();
              window.dispatchEvent(new Event("emphss-push-granted"));
            }
          })
          .catch(() => {});
      }

      const promptToUse =
        deferredInstallPrompt ||
        (
          window as Window & {
            __emphssInstallPrompt?: BeforeInstallPromptEvent;
          }
        ).__emphssInstallPrompt;

      if (promptToUse) {
        await promptToUse.prompt();
        const choice = await promptToUse.userChoice;
        if (choice.outcome === "accepted") {
          (
            window as Window & {
              __emphssRelatedAppConfirmed?: boolean;
            }
          ).__emphssRelatedAppConfirmed = true;
          setIsAppInstalled(true);
          setShowInstallBar(false);
          window.dispatchEvent(new Event("emphss-app-installed-change"));
        }
        setDeferredInstallPrompt(null);
      } else {
        setShowInstallGuideModal(true);
      }
    } catch {
      setShowInstallGuideModal(true);
    } finally {
      setInstallingApp(false);
    }
  }

  const isPersonal =
    activePopup?.targetType === "STUDENT" ||
    activePopup?.targetType === "TEACHER" ||
    activePopup?.category === "Approval" ||
    activePopup?.category === "Personal";

  const isAppDownloadPopup =
    activePopup?.linkUrl?.includes("install=app") ||
    /download|install.*app|emphss app/i.test(activePopup?.title || "");

  return (
    <>
      {/* 1. Floating Bottom Bar disabled on public pages to prevent overlapping in-page App Banner & Footer */}
      {false && !isAppInstalled && (showInstallBar || showPushOptInBanner) && !activePopup && (
        <div className="no-print pointer-events-none fixed right-0 bottom-3.5 left-0 z-[95] flex justify-center px-3 sm:bottom-5 sm:px-4">
          <div className="emphss-rise pointer-events-auto flex w-full max-w-md items-center justify-between gap-2.5 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-[#061526] via-[#0F2942] to-[#163B5E] px-3.5 py-2.5 text-white shadow-[0_20px_50px_-10px_rgba(10,22,40,0.75)] sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full drop-shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS App Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-[#0F2942] uppercase">
                    Official App
                  </span>
                  <p className="font-heading text-xs font-extrabold text-white sm:text-sm">
                    EMPHSS
                  </p>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-200/95">
                  Install official EMPHSS app on your phone
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {showPushOptInBanner && !showInstallBar ? (
                <button
                  type="button"
                  disabled={subscribingPush}
                  onClick={handleOneTapActivatePush}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-xs hover:bg-amber-300 disabled:opacity-60"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>{subscribingPush ? "Enabling..." : "Allow Alerts"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={installingApp}
                  onClick={handleInstallAppClick}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-sm transition-transform hover:from-amber-300 hover:to-amber-400 active:scale-95 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{installingApp ? "Opening..." : "Install App"}</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => {
                  window.sessionStorage.setItem(
                    "emphss_app_bar_dismissed",
                    "1"
                  );
                  window.sessionStorage.setItem(
                    "emphss_push_prompt_dismissed",
                    "1"
                  );
                  setShowInstallBar(false);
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

      {/* 2. Quick 1-Step App Install Modal (When Browser Needs Manual 'Install App / Add to Home Screen' Tap) */}
      {showInstallGuideModal && (
        <div className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="emphss-rise relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#071829] via-[#0F2942] to-[#0B2035] p-5 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setShowInstallGuideModal(false)}
              className="absolute top-3.5 right-3.5 rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="h-20 w-20 overflow-hidden rounded-full drop-shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-v3.png?v=5"
                  alt="EMPHSS Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="mt-3 rounded-full bg-amber-400/20 px-3 py-0.5 text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                Official Mobile App
              </span>
              <h3 className="font-heading mt-1 text-lg font-extrabold text-white">
                Install &ldquo;EMPHSS&rdquo; App
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Add the official EMPHSS Bawli app to your phone home screen for
                1-tap access &amp; instant notifications:
              </p>
            </div>

            <div className="mt-4 space-y-2.5 rounded-2xl border border-white/12 bg-white/6 p-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-extrabold text-[#0F2942]">
                  1
                </span>
                <p className="leading-snug text-slate-100">
                  Tap the <strong>3 dots (⋮)</strong> at the top-right corner of
                  your Chrome browser (or <strong>Share</strong> on iPhone).
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-extrabold text-[#0F2942]">
                  2
                </span>
                <p className="leading-snug text-slate-100">
                  Tap{" "}
                  <strong className="text-amber-300">
                    &ldquo;Install app&rdquo;
                  </strong>{" "}
                  or{" "}
                  <strong className="text-amber-300">
                    &ldquo;Add to Home screen&rdquo;
                  </strong>
                  .
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-extrabold text-[#0F2942]">
                  3
                </span>
                <p className="leading-snug text-slate-100">
                  The official <strong>EMPHSS</strong> Royal Shield icon will
                  appear directly on your phone!
                </p>
              </div>
            </div>

            {typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission !== "granted" && (
                <button
                  type="button"
                  onClick={handleOneTapActivatePush}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 py-2.5 text-xs font-extrabold text-amber-300 hover:bg-amber-400/25"
                >
                  <BellRing className="h-4 w-4" />
                  <span>Also Turn On Lock-Screen Alerts</span>
                </button>
              )}

            <button
              type="button"
              onClick={() => setShowInstallGuideModal(false)}
              className="mt-3 w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-[#0F2942] shadow-md hover:bg-amber-300"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* 3. Top Slide-Down Animated Notification Popup */}
      {activePopup && (
        <div className="no-print pointer-events-none fixed top-[calc(4.25rem+env(safe-area-inset-top))] right-0 left-0 z-[100] flex justify-center px-3 md:top-4 sm:px-4">
          <div className="emphss-notif-slide-down pointer-events-auto relative w-full max-w-md overflow-hidden rounded-3xl p-[2px] shadow-[0_22px_50px_-12px_rgba(15,41,66,0.55)]">
            {/* Continuous Rotating Gold-Emerald-Sky Glowing Ring */}
            <div
              aria-hidden="true"
              className="emphss-ring-spin-slow pointer-events-none absolute -inset-[130%] bg-[conic-gradient(from_0deg,#f59e0b_0deg,#10b981_90deg,#38bdf8_180deg,#fbbf24_270deg,#f59e0b_360deg)] opacity-95"
            />

            <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#071829] via-[#0F2942] to-[#163B5E] p-3.5 text-white sm:p-4">
              <div className="flex items-start gap-3">
                {/* Official EMPHSS Royal Crest Shield Icon with Animated Badge */}
                <div className="relative h-11 w-11 shrink-0 rounded-full drop-shadow-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/emphss-crest-v3.png?v=5"
                    alt="EMPHSS Bawli Crest"
                    className="h-full w-full rounded-full object-contain"
                  />
                  <span className="absolute -right-0.5 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-2xs">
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
                          ? `EMPHSS • ${activePopup.targetValue}`
                          : activePopup.targetType === "TEACHER"
                          ? `EMPHSS • ${activePopup.targetValue}`
                          : activePopup.targetType === "CLASS"
                          ? `EMPHSS • Class ${activePopup.targetValue}`
                          : "EMPHSS"}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-200/85">
                        Just Now
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={dismissPopup}
                      aria-label="Close Notification"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="font-heading mt-1 line-clamp-2 text-sm leading-snug font-extrabold text-white">
                    {activePopup.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-100">
                    {activePopup.message}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
                    <span className="font-bold text-amber-300">
                      EMPHSS
                    </span>
                    <div className="flex items-center gap-2">
                      {isAppDownloadPopup ? (
                        <button
                          type="button"
                          onClick={() => {
                            dismissPopup();
                            void handleInstallAppClick();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-extrabold text-[#0F2942] shadow-xs hover:bg-amber-300"
                        >
                          <Download className="h-3 w-3" />
                          <span>Install App</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openNotificationLink(activePopup)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] hover:bg-amber-300"
                        >
                          <span>View</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Notification Reader Modal (for alerts without a dedicated subpage) */}
      {readerItem && (
        <div
          className="no-print fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setReaderItem(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate font-heading text-xs font-extrabold uppercase tracking-wide text-amber-200">
                  EMPHSS Notification
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReaderItem(null)}
                className="rounded-lg bg-white/10 p-1 text-slate-200 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
                {readerItem.title}
              </h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {readerItem.message}
              </p>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="font-bold text-[#0F2942]">
                  From: {readerItem.senderName || "EMPHSS Bawli"}
                </span>
                <span>
                  {new Date(readerItem.createdAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReaderItem(null)}
                className="h-9 w-full rounded-xl bg-[#0F2942] text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function NoticeBoardAppInstallCard() {
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setInstalled(isEmphssAppInstalled());
    });
    const nav = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<unknown[]>;
    };
    if (!isEmphssAppInstalled() && typeof nav.getInstalledRelatedApps === "function") {
      nav
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setInstalled(true);
          }
        })
        .catch(() => {});
    }
    function handleSync() {
      setInstalled(isEmphssAppInstalled());
    }
    window.addEventListener("emphss-app-installed-change", handleSync);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => {
      window.removeEventListener("emphss-app-installed-change", handleSync);
    };
  }, []);

  if (installed) return null;

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border-2 border-amber-400/90 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:p-5">
      <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="h-13 w-13 shrink-0 overflow-hidden rounded-full drop-shadow-sm sm:h-14 sm:w-14">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-v3.png?v=5"
              alt="EMPHSS Official App"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-[#0F2942] uppercase">
                <Smartphone className="h-3 w-3" />
                Official School App
              </span>
              <span className="rounded-full border border-amber-300/40 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Free Download
              </span>
            </div>
            <h3 className="font-heading mt-1 text-sm font-extrabold text-white sm:text-base">
              Download Official &ldquo;EMPHSS&rdquo; Mobile App
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
              Install the official EMPHSS Bawli app on your phone for 1-tap
              Student &amp; Teacher ID Card access and instant lock-screen
              notices.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new Event("emphss-trigger-app-install"));
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-extrabold whitespace-nowrap text-[#0F2942] shadow-md transition-transform hover:from-amber-300 hover:to-amber-400 active:scale-95 sm:px-5 sm:py-3 sm:text-sm"
        >
          <Download className="h-4 w-4" />
          <span>Download App Now</span>
        </button>
      </div>
    </div>
  );
}

export function NotificationBellButton({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [detailModalItem, setDetailModalItem] =
    useState<PortalNotificationItem | null>(null);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>(
    []
  );
  const [vapidPublicKey, setVapidPublicKey] = useState<string>("");
  const [seenIds, setSeenIds] = useState<Set<string>>(() =>
    getStoredIdSet(SEEN_STORAGE_KEY)
  );
  const [isStandaloneApp, setIsStandaloneApp] = useState(false);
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
  const pathname = usePathname();
  const notifScope = resolveNotificationScope(pathname);

  const loadNotifications = useCallback(async (signal?: AbortSignal) => {
    if (typeof window === "undefined") return;
    try {
      const savedToken = window.localStorage.getItem("emphss_student_token");
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await cachedFetchJson<any>(
        `/api/notifications?scope=${notifScope}`,
        {
          ttlMs: 12_000,
          headers: savedToken
            ? { "x-emphss-student-token": savedToken }
            : undefined,
        }
      );
      if (!data || signal?.aborted) return;
      if (Array.isArray(data.notifications)) {
        const role = data.identity?.role || "guest";
        const myStudentRef = (data.identity?.studentReferenceId || "")
          .trim()
          .toUpperCase();
        const myStudentClass = (data.identity?.studentClass || "")
          .trim()
          .toLowerCase();
        const myTeacherCode = (data.identity?.teacherCode || "")
          .trim()
          .toUpperCase();
        const allowAdmissionAlerts = Boolean(
          data.identity?.canReceiveAdmissionAlerts
        );

        const filtered = data.notifications.filter(
          (item: PortalNotificationItem) => {
            if (item.targetType === "ADMIN") {
              return (
                role === "admin" ||
                (role === "teacher" &&
                  allowAdmissionAlerts &&
                  item.category === "ADMISSION")
              );
            }
            if (
              item.targetType === "TEACHER" ||
              item.targetType === "TEACHERS_ALL"
            ) {
              if (item.targetType === "TEACHER") {
                return (
                  role === "teacher" &&
                  Boolean(myTeacherCode) &&
                  item.targetValue.trim().toUpperCase() === myTeacherCode
                );
              }
              return role === "teacher" || role === "admin";
            }
            if (item.targetType === "CLASS" && role === "student") {
              return (
                Boolean(myStudentClass) &&
                item.targetValue.trim().toLowerCase() === myStudentClass
              );
            }
            if (item.targetType === "STUDENT") {
              return (
                role === "student" &&
                Boolean(myStudentRef) &&
                item.targetValue.trim().toUpperCase() === myStudentRef
              );
            }
            return true;
          }
        );
        setNotifications(filtered);
      }
      if (data.vapidPublicKey) {
        setVapidPublicKey(data.vapidPublicKey);
      }
    } catch {
      // ignore network error
    }
  }, [notifScope]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      setNotifications([]);
      void loadNotifications(controller.signal);
    });
    return () => controller.abort();
  }, [notifScope, loadNotifications]);

  useEffect(() => {
    queueMicrotask(() => {
      setIsStandaloneApp(isEmphssAppInstalled());
    });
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
    function handlePushGranted() {
      setPushState("granted");
    }
    function handleAppInstalledSync() {
      setIsStandaloneApp(isEmphssAppInstalled());
    }
    window.addEventListener("emphss-notifications-updated", handleDataEvent);
    window.addEventListener("emphss-notif-seen-change", handleSeenSync);
    window.addEventListener("emphss-push-granted", handlePushGranted);
    window.addEventListener(
      "emphss-app-installed-change",
      handleAppInstalledSync
    );
    return () => {
      window.removeEventListener(
        "emphss-notifications-updated",
        handleDataEvent
      );
      window.removeEventListener("emphss-notif-seen-change", handleSeenSync);
      window.removeEventListener("emphss-push-granted", handlePushGranted);
      window.removeEventListener(
        "emphss-app-installed-change",
        handleAppInstalledSync
      );
    };
  }, []);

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
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all ${
          variant === "dark"
            ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
            : "border-slate-200 bg-slate-50 text-[#0F2942] hover:bg-slate-100"
        }`}
      >
        <Bell
          className={`h-4 w-4 ${
            unreadCount > 0 ? "emphss-wave text-amber-500" : ""
          }`}
        />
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
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full drop-shadow-2xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/emphss-crest-v3.png?v=5"
                    alt="EMPHSS"
                    className="h-full w-full object-contain"
                  />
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

            {/* 1-Tap Official EMPHSS App Install Row inside Bell Menu */}
            {!isStandaloneApp && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="text-[11px] font-bold text-white">
                    Install Official EMPHSS App
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.dispatchEvent(new Event("emphss-trigger-app-install"));
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-[#0F2942] shadow-2xs hover:bg-amber-300"
                >
                  <Download className="h-3 w-3" />
                  <span>Install</span>
                </button>
              </div>
            )}

            {/* 1-Tap Phone Lock-Screen Push Activation Banner */}
            {pushState === "prompt" && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs">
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

                const isAppItem =
                  item.linkUrl?.includes("install=app") ||
                  /download|install.*app|emphss app/i.test(item.title || "");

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

                        <p className="font-heading mt-1 line-clamp-2 text-xs font-extrabold text-[#0F2942]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-slate-600">
                          {item.message}
                        </p>

                        <div className="mt-2 flex items-center justify-between text-[10.5px]">
                          <span className="font-bold text-slate-500">
                            EMPHSS
                          </span>
                          {isAppItem ? (
                            !isStandaloneApp && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpen(false);
                                  window.dispatchEvent(
                                    new Event("emphss-trigger-app-install")
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 shadow-2xs hover:bg-[#163B5E]"
                              >
                                <Download className="h-3 w-3" />
                                <span>Install App</span>
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const raw = (item.linkUrl || "").trim();
                                setOpen(false);
                                if (!raw || raw === "/" || raw === "#") {
                                  setDetailModalItem(item);
                                  return;
                                }
                                try {
                                  const parsed = new URL(
                                    raw,
                                    window.location.origin
                                  );
                                  const pathWithSearch = `${parsed.pathname}${parsed.search}${parsed.hash}`;
                                  const tabParam =
                                    parsed.searchParams.get("tab");
                                  if (
                                    parsed.pathname === "/student" &&
                                    tabParam
                                  ) {
                                    window.dispatchEvent(
                                      new CustomEvent(
                                        "emphss-student-tab-change",
                                        { detail: { tab: tabParam } }
                                      )
                                    );
                                  }
                                  router.push(pathWithSearch);
                                } catch {
                                  router.push(raw);
                                }
                              }}
                              className="inline-flex items-center gap-0.5 rounded-lg bg-[#0F2942]/6 px-2.5 py-1 font-extrabold text-[#0F2942] hover:bg-[#0F2942]/12"
                            >
                              <span>View</span>
                              <ArrowUpRight className="h-3 w-3 text-amber-600" />
                            </button>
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

      {detailModalItem && (
        <div
          className="no-print fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setDetailModalItem(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="truncate font-heading text-xs font-extrabold uppercase tracking-wide text-amber-200">
                  EMPHSS School Alert
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalItem(null)}
                className="rounded-lg bg-white/10 p-1 text-slate-200 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 sm:p-5">
              <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
                {detailModalItem.title}
              </h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {detailModalItem.message}
              </p>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="font-bold text-[#0F2942]">
                  From: {detailModalItem.senderName || "EMPHSS Bawli"}
                </span>
                <span>
                  {new Date(detailModalItem.createdAt).toLocaleDateString(
                    "en-IN",
                    {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalItem(null)}
                className="h-9 w-full rounded-xl bg-[#0F2942] text-xs font-extrabold text-amber-300 hover:bg-[#163B5E]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
