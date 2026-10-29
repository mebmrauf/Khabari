"use client";
import Link from "next/link";
import { Phone, Mail } from "lucide-react";
import { supportPhone } from "../../../shared/site.mjs";
import { useT, type TranslationKey } from "../i18n";

// Set NEXT_PUBLIC_FACEBOOK_URL / NEXT_PUBLIC_INSTAGRAM_URL / NEXT_PUBLIC_TWITTER_URL to show social links
const SOCIAL_LINKS = [
  { name: "Facebook", url: process.env.NEXT_PUBLIC_FACEBOOK_URL },
  { name: "Instagram", url: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
  { name: "Twitter", url: process.env.NEXT_PUBLIC_TWITTER_URL },
].filter((s): s is { name: string; url: string } => Boolean(s.url));

const LINKS: { key: TranslationKey; href: string }[] = [
  { key: "footer.about", href: "/about" },
  { key: "footer.contact", href: "/contact" },
  { key: "footer.partner", href: "/partner" },
  { key: "footer.terms", href: "/terms" },
  { key: "footer.privacy", href: "/privacy" },
];

// Compact footer for desktop only. On phones and tablets the bottom tab bar replaces it,
// and the same links live on the Account tab.
export default function Footer() {
  const t = useT();
  return (
    <footer className="hidden lg:block mt-auto border-t border-stone-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2" aria-label={t("common.homeLink")}>
            <span className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center text-white text-sm font-black">K</span>
            <span className="font-bold text-stone-900">{t("brand.name")}</span>
          </Link>
          <span className="text-sm text-gray-500 whitespace-nowrap">© {new Date().getFullYear()}</span>
        </div>

        <nav aria-label={t("footer.label")} className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {LINKS.map(link => (
            <Link key={link.href} href={link.href} className="text-gray-500 hover:text-orange-700">{t(link.key)}</Link>
          ))}
          {SOCIAL_LINKS.map(social => (
            <a key={social.name} href={social.url} target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-orange-700">{social.name}</a>
          ))}
        </nav>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-500">
          <a href={`tel:${supportPhone.tel}`} className="inline-flex items-center gap-1.5 hover:text-orange-700"><Phone className="w-4 h-4" aria-hidden />{supportPhone.display}</a>
          <a href="mailto:bmrauf.me@gmail.com" className="inline-flex items-center gap-1.5 hover:text-orange-700"><Mail className="w-4 h-4" aria-hidden />bmrauf.me@gmail.com</a>
        </div>
      </div>
    </footer>
  );
}
