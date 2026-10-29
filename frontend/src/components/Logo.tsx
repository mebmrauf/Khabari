import { BRAND_ORANGE, LEAF_GREEN, logoShapes as s } from "../../../shared/brand.mjs";

// The Khabari mark (shared/brand.mjs); decorative next to the name, so hidden from screen readers
export default function Logo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg viewBox={s.viewBox} className={className} aria-hidden focusable="false">
      <rect width="112" height="112" rx="26" fill={BRAND_ORANGE} />
      <path d={s.handle} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d={s.bag} fill="#fff" />
      <path d={s.smile} fill="none" stroke={BRAND_ORANGE} strokeWidth="5" strokeLinecap="round" />
      <path d={s.leaf} fill={LEAF_GREEN} />
    </svg>
  );
}
