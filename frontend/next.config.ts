import type { NextConfig } from "next";
import path from "node:path";

// The Content-Security-Policy is set per request in src/proxy.ts (it needs a fresh nonce each time)
const securityHeaders = [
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
        destination: `${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5005"}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
