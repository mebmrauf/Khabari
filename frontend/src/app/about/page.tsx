"use client";
import Link from "next/link";
import { Store, CalendarDays, Wallet, Handshake } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import { useT } from "../../i18n";

const VALUES = [
  { icon: Store, n: 1 },
  { icon: CalendarDays, n: 2 },
  { icon: Wallet, n: 3 },
  { icon: Handshake, n: 4 },
] as const;

export default function About() {
  const t = useT();
  return (
    <div className="page page-medium">
      <PageHeader eyebrow={t("about.eyebrow")} title={t("about.title")} description={t("about.intro")} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 items-center mb-10">
        <div className="rounded-2xl overflow-hidden aspect-[4/3] bg-stone-100">
          <img src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=900&q=80" alt={t("about.imageAlt")} className="w-full h-full object-cover" />
        </div>
        <div className="space-y-4 text-stone-700">
          <h2 className="text-xl font-bold text-stone-900">{t("about.whyTitle")}</h2>
          <p>{t("about.why1")}</p>
          <p>{t("about.why2")}</p>
          <p>{t("about.why3")}</p>
          <Link href="/partner" className="btn-secondary">{t("about.partner")}</Link>
        </div>
      </div>

      <h2 className="text-xl font-bold text-stone-900 mb-4">{t("about.valuesTitle")}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {VALUES.map(({ icon: Icon, n }) => (
          <li key={n} className="panel p-5 flex gap-4">
            <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-6 h-6" aria-hidden /></span>
            <div>
              <h3 className="font-bold text-stone-900">{t(`about.${n}.title`)}</h3>
              <p className="text-gray-500 mt-1">{t(`about.${n}.text`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
