"use client";
import { useState } from "react";
import { ImageOff, type LucideIcon } from "lucide-react";

// <img> that shows a neutral placeholder instead of a broken-image icon when the file is missing
export default function SafeImage({ src, alt = "", className = "", fallbackIcon: Icon = ImageOff }: { src?: string; alt?: string; className?: string; fallbackIcon?: LucideIcon }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`${className} flex items-center justify-center bg-stone-100 text-stone-400`} role={alt ? "img" : undefined} aria-label={alt || undefined}>
        <Icon className="w-1/4 h-1/4 max-w-10 max-h-10" aria-hidden />
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}
