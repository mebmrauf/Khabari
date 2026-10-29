"use client";
import Link from "next/link";
import { ArrowRight, BookOpen, Bike, Wallet } from "lucide-react";
import { useT } from "../i18n";

const POINTS = [
  { icon: BookOpen, key: "partnerBand.point1" },
  { icon: Bike, key: "partnerBand.point2" },
  { icon: Wallet, key: "partnerBand.point3" },
] as const;

// The supply side: shops join first, so they get a full section, not a footnote
export default function PartnerBand() {
  const t = useT();
  return (
    <section className="rounded-3xl bg-stone-900 text-white p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-center">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-orange-300">{t("partnerBand.eyebrow")}</p>
        <h2 className="text-2xl sm:text-3xl font-bold mt-2">{t("partnerBand.title")}</h2>
        <p className="text-stone-300 mt-3 max-w-2xl">{t("partnerBand.text")}</p>
        <Link href="/partner" className="btn-primary btn-lg mt-6 inline-flex">{t("partnerBand.cta")} <ArrowRight className="w-5 h-5" aria-hidden /></Link>
      </div>
      <ul className="grid gap-3">
        {POINTS.map(({ icon: Icon, key }) => (
          <li key={key} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 font-semibold">
            <Icon className="w-5 h-5 text-orange-300" aria-hidden />{t(key)}
          </li>
        ))}
      </ul>
    </section>
  );
}
