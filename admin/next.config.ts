import type { NextConfig } from "next";
import path from "node:path";

// The admin token (it can send refunds) is kept in localStorage; these headers limit what an injected
// script could do with it: where data can go, framing (clickjacking) and plugins.
// shortcut: scripts allow 'unsafe-inline' because Next.js inlines its startup scripts; per-request nonces would make this strict
const backend = process.env.NEXT_PUBLIC_BACKEND_URL || "";
const isDev = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com",
  "font-src 'self'",
  `connect-src 'self' ${backend}`.trim(),
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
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
};

export default nextConfig;
