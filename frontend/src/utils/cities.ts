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

// Neighbourhoods people type into the area box; picking one moves the pin there, so typing
// "Merul Badda" finds the shops in Merul Badda. Centres are approximate: tap the map to be exact.
// shortcut: a fixed list of busy areas, replace with Barikoi address search when it's added
export const AREAS: { en: string; bn: string; lat: number; lng: number }[] = [
  { en: "Badda", bn: "বাড্ডা", lat: 23.7806, lng: 90.4262 },
  { en: "Merul Badda", bn: "মেরুল বাড্ডা", lat: 23.7727, lng: 90.4247 },
  { en: "Rampura", bn: "রামপুরা", lat: 23.7612, lng: 90.4214 },
  { en: "Gulshan", bn: "গুলশান", lat: 23.7925, lng: 90.4078 },
  { en: "Banani", bn: "বনানী", lat: 23.7940, lng: 90.4043 },
  { en: "Mohakhali", bn: "মহাখালী", lat: 23.7783, lng: 90.4055 },
  { en: "Bashundhara", bn: "বসুন্ধরা", lat: 23.8193, lng: 90.4526 },
  { en: "Uttara", bn: "উত্তরা", lat: 23.8759, lng: 90.3795 },
  { en: "Mirpur", bn: "মিরপুর", lat: 23.8223, lng: 90.3654 },
  { en: "Mohammadpur", bn: "মোহাম্মদপুর", lat: 23.7662, lng: 90.3589 },
  { en: "Dhanmondi", bn: "ধানমন্ডি", lat: 23.7465, lng: 90.3760 },
  { en: "Farmgate", bn: "ফার্মগেট", lat: 23.7568, lng: 90.3891 },
  { en: "Motijheel", bn: "মতিঝিল", lat: 23.7330, lng: 90.4172 },
  { en: "Agrabad", bn: "আগ্রাবাদ", lat: 22.3264, lng: 91.8124 },
];

export const areaLocation = (name: string): LatLng | null => {
  const key = name.trim().toLowerCase();
  const area = AREAS.find(a => a.en.toLowerCase() === key || a.bn === name.trim());
  return area ? { lat: area.lat, lng: area.lng } : null;
};
