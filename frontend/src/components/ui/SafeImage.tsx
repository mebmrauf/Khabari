"use client";
import { useState } from "react";
import { ImageOff, type LucideIcon } from "lucide-react";
import { useDataSaver } from "../../utils/dataSaver";

// Asks Cloudinary for a resized WebP/AVIF instead of the original upload: a 4 MB phone photo shown
// as a card becomes about 40 KB, which matters on 3G and on Cloudinary's monthly bandwidth.
// `width` is in image pixels (about twice the size on screen, for sharp phone displays).
export const sizedImage = (src: string, width: number) =>
  src.includes("res.cloudinary.com/") && src.includes("/upload/") && !src.includes("/upload/f_auto")
    ? src.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : src;

// <img> that shows a neutral placeholder instead of a broken-image icon when the file is missing.
// In data-saver mode only `essential` photos load (a complaint or packing photo is the point of its screen).
// Soft backgrounds for the letter tile; the same name always gets the same colour
const TILES = ["bg-orange-50 text-orange-700", "bg-green-50 text-green-800", "bg-amber-50 text-amber-800", "bg-rose-50 text-rose-700", "bg-sky-50 text-sky-800", "bg-lime-50 text-lime-800"];
const tileFor = (label: string) => TILES[[...label].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TILES.length];

// `label` (a product or shop name) shows its first letter on a soft colour when there is no photo,
// which reads as "no photo yet" rather than the broken-image icon's "something went wrong"
export default function SafeImage({ src, alt = "", className = "", fallbackIcon: Icon = ImageOff, width = 480, essential = false, label }: { src?: string; alt?: string; className?: string; fallbackIcon?: LucideIcon; width?: number; essential?: boolean; label?: string }) {
  const [failed, setFailed] = useState(false);
  const saving = useDataSaver();
  if (!src || failed || (saving && !essential)) {
    if (label?.trim()) {
      return (
        // Sized to the tile: big on a product card, small in a cart line
        <div className={`${className} flex items-center justify-center [container-type:size] ${tileFor(label)}`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
          <span className="text-[40cqmin] font-bold leading-none" aria-hidden>{[...label.trim()][0]}</span>
        </div>
      );
    }
    return (
      <div className={`${className} flex items-center justify-center bg-stone-100 text-stone-500`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
        <Icon className="w-1/4 h-1/4 max-w-10 max-h-10" aria-hidden />
      </div>
    );
  }
  return <img src={sizedImage(src, width)} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}
