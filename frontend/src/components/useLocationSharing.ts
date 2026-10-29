"use client";
import { useContext, useEffect, useRef, useSyncExternalStore } from "react";
import { toast } from "react-toastify";
import type { Socket } from "socket.io-client";
import { ShopContext } from "../context/ShopContext";
import { useT } from "../i18n";

// Streams the device's position to the customer of one order while it is out for delivery.
// The state lives here, not in a component, so switching dashboard tabs (which unmounts the orders
// list) doesn't silently stop it; it is also restored after a reload. It stops on Stop, when the
// order is no longer out for delivery (see stopUnless), or on logout.

const STORAGE_KEY = "sharingOrder";
let sharing: { orderId: string; watchId: number } | null = null;
let socketNow: Socket | null = null;
let lastSent = { at: 0, lat: 0, lng: 0 };
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(listener => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const remember = (orderId: string | null) => {
  try {
    if (orderId) sessionStorage.setItem(STORAGE_KEY, orderId);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch { /* private mode: sharing just won't resume after a reload */ }
};

const metresBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const x = toRad(b.lng - a.lng) * Math.cos(toRad((a.lat + b.lat) / 2));
  return Math.hypot(x, toRad(b.lat - a.lat)) * 6_371_000;
};

export const stopSharing = () => {
  if (sharing) navigator.geolocation.clearWatch(sharing.watchId);
  sharing = null;
  remember(null);
  changed();
};

// Logging out ends sharing (ShopContext fires this event)
if (typeof window !== "undefined") window.addEventListener("auth:logout", stopSharing);

// Call with the orders a screen just loaded: stops sharing once that order is no longer on its way
export const stopSharingUnless = (orders: { _id: string; status: string }[]) => {
  if (sharing && !orders.some(o => o._id === sharing?.orderId && o.status === "Out for Delivery")) stopSharing();
};

const startSharing = (orderId: string, onError: () => void) => {
  stopSharing();
  lastSent = { at: 0, lat: 0, lng: 0 };
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const now = Date.now();
      // Every 10 s, or sooner after moving 50 m: enough for the customer's map, easy on data and battery
      if (now - lastSent.at < 10_000 && metresBetween(lastSent, point) < 50) return;
      lastSent = { at: now, ...point };
      socketNow?.emit("driverLocationUpdate", { orderId, ...point });
    },
    onError,
    { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
  );
  sharing = { orderId, watchId };
  remember(orderId);
  changed();
};

export const useLocationSharing = () => {
  const t = useT();
  const { socket } = useContext(ShopContext)!;
  const sharingOrder = useSyncExternalStore(subscribe, () => sharing?.orderId ?? null, () => null);
  const onErrorRef = useRef(() => {});
  useEffect(() => {
    socketNow = socket;
    onErrorRef.current = () => {
      toast.error(t("rider.geoFailed"));
      stopSharing();
    };
  }, [socket, t]);

  // After a reload, carry on sharing the order that was out for delivery
  useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(STORAGE_KEY); } catch { /* not available */ }
    if (saved && !sharing && navigator.geolocation) startSharing(saved, () => onErrorRef.current());
  }, []);

  const start = (orderId: string) => {
    if (!navigator.geolocation) return toast.error(t("rider.noGeo"));
    if (!socket) return toast.error(t("rider.noLive"));
    startSharing(orderId, () => onErrorRef.current());
  };

  return { sharingOrder, start, stop: stopSharing };
};
