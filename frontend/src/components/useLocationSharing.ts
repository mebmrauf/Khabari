"use client";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";
import { useT } from "../i18n";

// Streams the device's position to the customer of one order while it is out for delivery
export const useLocationSharing = () => {
  const t = useT();
  const { socket } = useContext(ShopContext)!;
  const [sharingOrder, setSharingOrder] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setSharingOrder(null);
  }, []);

  // Stop when leaving the page
  useEffect(() => stop, [stop]);

  const start = (orderId: string) => {
    if (!navigator.geolocation) return toast.error(t("rider.noGeo"));
    if (!socket) return toast.error(t("rider.noLive"));
    stop();
    setSharingOrder(orderId);
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => socket.emit("driverLocationUpdate", { orderId, lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        toast.error(t("rider.geoFailed"));
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  };

  return { sharingOrder, start, stop };
};
