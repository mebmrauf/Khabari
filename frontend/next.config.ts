import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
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
