"use client";
import { useT } from "../../i18n";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Heading for home page sections, with an optional "see all" link
export default function SectionHeader({ eyebrow, title, href, linkLabel }: { eyebrow?: string; title: string; href?: string; linkLabel?: string }) {
  const t = useT();
  return (
    <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
      <div>
        {eyebrow && <p className="section-subtitle">{eyebrow}</p>}
        <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-orange-700 hover:text-orange-800 whitespace-nowrap py-2">
          {linkLabel ?? t("common.seeAll")} <ArrowRight className="w-4 h-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
