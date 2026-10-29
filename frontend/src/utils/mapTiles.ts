// Where the map images come from. The default is OpenStreetMap's own volunteer-run server: free, and
// fine for development and a small pilot, but its policy forbids heavy commercial use. For production
// set NEXT_PUBLIC_MAP_TILE_URL to a commercial OpenStreetMap-based provider (or Barikoi's tiles) and
// the matching credit line; no code changes are needed.
export const MAP_TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

export const MAP_ATTRIBUTION = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION
  || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
