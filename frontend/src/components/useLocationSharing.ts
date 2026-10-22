"use client";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";

// Streams the device's position to the customer of one order while it is out for delivery
export const useLocationSharing = () => {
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
    if (!navigator.geolocation) return toast.error("Location isn't supported on this device");
    if (!socket) return toast.error("Live connection not available, please refresh");
    stop();
    setSharingOrder(orderId);
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => socket.emit("driverLocationUpdate", { orderId, lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        toast.error("Couldn't get your location");
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  };

  return { sharingOrder, start, stop };
};
