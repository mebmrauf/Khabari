import type { LatLng } from "../types";

// Fills the city from the map pin without a geocoding service (free, instant, works offline):
// the nearest of Bangladesh's major cities, if the pin is within 30 km of it. Otherwise the
// customer types it. Replace with Barikoi reverse geocoding when address search is added.
const CITIES: [string, number, number][] = [
  ["Dhaka", 23.8103, 90.4125], ["Gazipur", 23.9999, 90.4203], ["Narayanganj", 23.6238, 90.5000],
  ["Chattogram", 22.3569, 91.7832], ["Cox's Bazar", 21.4272, 92.0058], ["Cumilla", 23.4607, 91.1809],
  ["Sylhet", 24.8949, 91.8687], ["Khulna", 22.8456, 89.5403], ["Rajshahi", 24.3745, 88.6042],
  ["Barishal", 22.7010, 90.3535], ["Rangpur", 25.7439, 89.2752], ["Mymensingh", 24.7471, 90.4203],
  ["Bogura", 24.8465, 89.3773], ["Jashore", 23.1664, 89.2081],
];

const km = (a: LatLng, lat: number, lng: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const x = toRad(lng - a.lng) * Math.cos(toRad((a.lat + lat) / 2));
  return Math.hypot(x, toRad(lat - a.lat)) * 6371;
};

export const cityNear = (location?: LatLng | null): string => {
  if (!location) return "";
  let best = "";
  let bestKm = 30;
  for (const [name, lat, lng] of CITIES) {
    const d = km(location, lat, lng);
    if (d < bestKm) { best = name; bestKm = d; }
  }
  return best;
};
