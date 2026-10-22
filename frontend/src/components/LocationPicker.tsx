"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "react-toastify";
import { LocateFixed, MapPin } from "lucide-react";
import type { LatLng } from "../types";

// Leaflet needs the browser, so the map is loaded on the client only
const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="skeleton w-full h-64 rounded-2xl" />,
});

type Props = { value: LatLng | null; onChange: (value: LatLng) => void; radiusKm?: number; height?: number };

export default function LocationPicker({ value, onChange, radiusKm, height }: Props) {
  const [locating, setLocating] = useState(false);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return toast.error("Your browser can't share your location. Tap the map instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        toast.error("Couldn't get your location. Tap the map to set it.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  return (
    <div className="space-y-2">
      <button type="button" onClick={useCurrentLocation} disabled={locating} className="btn-secondary btn-sm">
        <LocateFixed className="w-4 h-4" aria-hidden /> {locating ? "Finding you..." : "Use my current location"}
      </button>
      <LocationPickerMap value={value} onChange={onChange} radiusKm={radiusKm} height={height} />
      <p className={`flex items-center gap-1.5 text-sm ${value ? "text-green-700" : "text-gray-500"}`}>
        <MapPin className="w-4 h-4" aria-hidden />
        {value ? "Location pinned. Tap the map to move the pin." : "Or tap the map to drop a pin on the exact spot."}
      </p>
    </div>
  );
}
