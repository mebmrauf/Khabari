"use client";
import { useCallback, useContext, useEffect, useState } from "react";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";

// Web Push: order updates arrive as phone/desktop notifications while Khabari is closed.
// iPhones support it only once the app is added to the Home Screen; elsewhere PushManager is missing and nothing is offered.
const SENT_KEY = "push.sent";

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = (base64Url: string) => Uint8Array.from(atob(base64Url.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

// Saves this device for the signed-in user; skipped when the same device, user and language were already sent
const save = async (subscription: PushSubscription, userId: string, lang: string) => {
  const sent = `${subscription.endpoint}|${userId}|${lang}`;
  if (localStorage.getItem(SENT_KEY) === sent) return;
  await axiosInstance.post("/api/user/push/subscribe", { ...subscription.toJSON(), lang });
  localStorage.setItem(SENT_KEY, sent);
};

// Called on logout: a shared phone must stop showing the previous user's order updates
export const stopPushOnThisDevice = async () => {
  if (!supported()) return;
  localStorage.removeItem(SENT_KEY);
  const subscription = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!subscription) return;
  await axiosInstance.post("/api/user/push/unsubscribe", { endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe().catch(() => {});
};

export default function usePushNotifications() {
  const { token, user, lang } = useContext(ShopContext)!;
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    if (!token || !supported()) return;
    queueMicrotask(() => setPermission(Notification.permission));
    axiosInstance.get("/api/user/push/key").then(res => setPublicKey(res.data.key)).catch(() => {});
  }, [token]);

  // Already allowed on this device: keep the server's copy pointed at the current user and language
  useEffect(() => {
    if (!publicKey || !user || permission !== "granted") return;
    navigator.serviceWorker.ready
      .then(async reg => (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }))
      .then(subscription => save(subscription, user._id, lang))
      .catch(() => {});
  }, [publicKey, user, permission, lang]);

  const enable = useCallback(async () => {
    setPermission(await Notification.requestPermission());
  }, []);

  return { canEnable: Boolean(publicKey) && permission === "default", enable };
}
