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
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
