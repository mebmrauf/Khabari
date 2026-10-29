import type { NextConfig } from "next";
import path from "node:path";

// The login token is kept in localStorage, so a script injected through user content could read it.
// These headers limit what such a script can do: where it can send data (connect-src, img-src),
// framing (clickjacking) and plugins. Live updates connect straight to the API, so it's allowed here.
// shortcut: scripts allow 'unsafe-inline' because Next.js inlines its startup scripts; per-request nonces (proxy.ts) would make this strict
const backend = process.env.NEXT_PUBLIC_BACKEND_URL || "";
// Map images come from NEXT_PUBLIC_MAP_TILE_URL (see utils/mapTiles.ts); allow its host. {s} is a subdomain letter.
const mapTileHost = (process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/")
  .match(/^https:\/\/[^/?]+/)?.[0].replace("{s}", "*") ?? "";
const isDev = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com ${mapTileHost} https://cdnjs.cloudflare.com`,
  "font-src 'self'",
  `connect-src 'self' ${backend} ${backend.replace(/^http/, "ws")}`.trim(),
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Riders and shopkeepers share their location from this site; nothing needs the camera or microphone
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // The floating dev badge sits on top of the mobile bottom navigation
  devIndicators: false,
  // The repo root contains shared localization files
  turbopack: { root: path.resolve(__dirname, "..") },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "via.placeholder.com" },
    ],
  },
  // Disable caching in dev
  experimental: {},
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.BACKEND_URL || "http://localhost:5005"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
