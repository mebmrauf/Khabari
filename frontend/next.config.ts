import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of the mobile bottom navigation
  devIndicators: false,
  // The repo root has its own package-lock.json (for running all apps together); build this app from its own folder
  turbopack: { root: __dirname },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "via.placeholder.com" },
    ],
  },
  // Disable caching in dev
  experimental: {},
};

export default nextConfig;
