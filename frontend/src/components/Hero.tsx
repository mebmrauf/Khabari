"use client";
import Link from "next/link";
import { CalendarDays, Store, KeyRound, Scale, RotateCcw, BadgeCheck, Bike } from "lucide-react";
import { useT, useMoney, useLang, type TranslationKey } from "../i18n";
import { banglaDigits } from "../utils/format";

const TRUST: { icon: typeof Store; key: TranslationKey }[] = [
  { icon: KeyRound, key: "home.trust.code" },
  { icon: Scale, key: "home.trust.weight" },
  { icon: RotateCcw, key: "home.trust.refund" },
];

const PREVIEW_ITEMS: { key: TranslationKey; price: number }[] = [
  { key: "home.preview.item1", price: 504 },
  { key: "home.preview.item2", price: 90 },
  { key: "home.preview.item3", price: 150 },
];

// What an order actually looks like in the app (shop, real weights, delivery code), instead of a stock photo
function OrderPreview() {
  const t = useT();
  const money = useMoney();
  const lang = useLang();
  return (
    <div className="panel p-5 sm:p-6 shadow-xl max-w-md ml-auto" aria-label={t("home.preview.label")} role="img">
      <div className="flex items-start gap-3">
        <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center flex-shrink-0"><Store className="w-6 h-6" aria-hidden /></span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-stone-900 flex items-center gap-1.5">{t("home.preview.shop")} <BadgeCheck className="w-4 h-4 text-blue-600" aria-hidden /></p>
          <p className="text-sm text-gray-500">{t("home.preview.meta")}</p>
        </div>
        <span className="badge badge-orange"><Bike className="w-3.5 h-3.5" aria-hidden />{t("home.preview.status")}</span>
      </div>
      <ul className="mt-4 divide-y divide-stone-100 text-sm">
        {PREVIEW_ITEMS.map(({ key, price }) => (
          <li key={key} className="py-2 flex justify-between gap-3"><span className="text-stone-700">{t(key)}</span><span className="font-semibold text-stone-900">{money(price)}</span></li>
        ))}
      </ul>
      <div className="mt-3 h-1.5 rounded-full bg-stone-100 overflow-hidden"><div className="h-full w-3/4 bg-orange-600 rounded-full" /></div>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-orange-50 border border-orange-200 px-3 py-2">
        <span className="text-sm text-stone-700">{t("home.preview.code")}</span>
        <span className="text-xl font-bold tracking-[0.3em] text-orange-700">{lang === "bn" ? banglaDigits("4821") : "4821"}</span>
      </div>
    </div>
  );
}

export default function Hero() {
  const t = useT();
  return (
    <section className="bg-gradient-to-b from-orange-50 to-[var(--canvas)] border-b border-stone-200/60 flex items-center min-h-[calc(100svh-8rem)] lg:min-h-[calc(100svh-4rem)]">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        <div className="animate-fade-in">
          <h1 className="text-[2.1rem] leading-[1.15] sm:text-5xl lg:text-[3.6rem] font-extrabold text-stone-900 tracking-tight">
            {t("home.motto")} <span className="text-orange-600 block">{t("home.mottoEnd")}</span>
          </h1>
          <p className="text-gray-500 text-base sm:text-lg mt-5 max-w-xl">{t("home.mottoIntro")}</p>
          <div className="flex flex-col sm:flex-row gap-3 mt-7">
            <Link href="/shops" className="btn-primary btn-lg">
              <Store className="w-5 h-5" aria-hidden /> {t("home.shopsNear")}
            </Link>
            <Link href="/planner" className="btn-secondary btn-lg">
              <CalendarDays className="w-5 h-5" aria-hidden /> {t("home.planWeek")}
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {TRUST.map(({ icon: Icon, key }) => (
              <li key={key} className="flex items-center gap-2 text-sm font-medium text-stone-700">
                <Icon className="w-5 h-5 text-orange-600 flex-shrink-0" aria-hidden /> {t(key)}
              </li>
            ))}
          </ul>
        </div>
        <div className="animate-fade-in hidden sm:block" style={{ animationDelay: "0.1s" }}>
          <OrderPreview />
        </div>
      </div>
    </section>
  );
}
