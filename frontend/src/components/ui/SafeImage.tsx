"use client";
import { useState } from "react";
import { ImageOff, type LucideIcon } from "lucide-react";

// Asks Cloudinary for a resized WebP/AVIF instead of the original upload: a 4 MB phone photo shown
// as a card becomes about 40 KB, which matters on 3G and on Cloudinary's monthly bandwidth.
// `width` is in image pixels (about twice the size on screen, for sharp phone displays).
export const sizedImage = (src: string, width: number) =>
  src.includes("res.cloudinary.com/") && src.includes("/upload/") && !src.includes("/upload/f_auto")
    ? src.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : src;

// <img> that shows a neutral placeholder instead of a broken-image icon when the file is missing
export default function SafeImage({ src, alt = "", className = "", fallbackIcon: Icon = ImageOff, width = 480 }: { src?: string; alt?: string; className?: string; fallbackIcon?: LucideIcon; width?: number }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`${className} flex items-center justify-center bg-stone-100 text-stone-500`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
        <Icon className="w-1/4 h-1/4 max-w-10 max-h-10" aria-hidden />
      </div>
    );
  }
  return <img src={sizedImage(src, width)} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}
