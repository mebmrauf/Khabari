import { NextRequest, NextResponse } from "next/server";

// Content-Security-Policy with a fresh nonce per request: Next.js tags its own scripts with it, so a
// script injected through user content (a recipe, a shop name) has no nonce and doesn't run. That
// matters because the login token is in browser storage. The rest limits where data can be sent
// (connect-src, img-src), framing and plugins. Styles stay 'unsafe-inline': Leaflet and React set
// inline styles, and adding a nonce to style-src would make browsers ignore 'unsafe-inline'.
const backend = (process.env.NEXT_PUBLIC_BACKEND_URL || "").replace(/\/+$/, "");
// Map images come from NEXT_PUBLIC_MAP_TILE_URL (see utils/mapTiles.ts); {s} is a subdomain letter
const mapTileHost = (process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/")
  .match(/^https:\/\/[^/?]+/)?.[0].replace("{s}", "*") ?? "";
const isDev = process.env.NODE_ENV === "development";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = [
    "default-src 'self'",
    // 'strict-dynamic' lets the nonced Next.js scripts load their own chunks; React needs eval only in development
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com ${mapTileHost} https://cdnjs.cloudflare.com`,
    "font-src 'self'",
    `connect-src 'self' ${backend} ${backend.replace(/^http/, "ws")}`.trim(),
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: [{
    source: "/((?!api|_next/static|_next/image|favicon.ico|icon|sw.js).*)",
    missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
  }],
};
