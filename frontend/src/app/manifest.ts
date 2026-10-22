import type { MetadataRoute } from "next";

// Lets customers, shopkeepers and riders install Khabari on their phone's home screen
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Khabari",
    short_name: "Khabari",
    description: "Plan meals, make your bazar list and order from shops near you",
    start_url: "/",
    display: "standalone",
    background_color: "#f9fafb",
    theme_color: "#ea580c",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
