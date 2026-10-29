import { cookies } from "next/headers";
import { siteCopy } from "../../../shared/site.mjs";
import type { MetadataRoute } from "next";

// Lets customers, shopkeepers and riders install Khabari on their phone's home screen
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const lang = (await cookies()).get("khabari_lang")?.value === "bn" ? "bn" : "en";
  const copy = siteCopy[lang];
  return {
    name: copy.name,
    short_name: copy.name,
    description: copy.description,
    lang,
    start_url: "/",
    display: "standalone",
    background_color: "#f9fafb",
    theme_color: "#ea580c",
    // PNG sizes are what Android needs to offer "Install app"; the maskable one fills launcher shapes
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
