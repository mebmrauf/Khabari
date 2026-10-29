"use client";
import { Store, CalendarDays, ShieldCheck, Wallet, Languages, HeartHandshake, UsersRound } from "lucide-react";
import SectionHeader from "./ui/SectionHeader";
import { useT, type TranslationKey } from "../i18n";

const PILLARS = [
  { icon: Store, n: 1 },
  { icon: CalendarDays, n: 2 },
  { icon: ShieldCheck, n: 3 },
] as const;

const MADE_FOR_BD: { icon: typeof Store; key: TranslationKey }[] = [
  { icon: Wallet, key: "why.bd.cod" },
  { icon: Languages, key: "why.bd.bangla" },
  { icon: HeartHandshake, key: "why.bd.parents" },
  { icon: UsersRound, key: "why.bd.mess" },
];

// What makes Khabari different: the shop you know (not a warehouse), meal planning, and fairness
export default function WhyKhabari() {
  const t = useT();
  return (
    <section>
      <SectionHeader eyebrow={t("why.eyebrow")} title={t("why.title")} />
      <ul className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PILLARS.map(({ icon: Icon, n }) => (
          <li key={n} className="panel p-5 sm:p-6">
            <span className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center"><Icon className="w-6 h-6" aria-hidden /></span>
            <h3 className="font-bold text-lg text-stone-900 mt-4">{t(`why.${n}.title`)}</h3>
            <p className="text-gray-500 mt-1">{t(`why.${n}.text`)}</p>
          </li>
        ))}
      </ul>
      <ul className="mt-4 flex flex-wrap gap-2">
        {MADE_FOR_BD.map(({ icon: Icon, key }) => (
          <li key={key} className="inline-flex items-center gap-2 rounded-full bg-white border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700">
            <Icon className="w-4 h-4 text-orange-600" aria-hidden />{t(key)}
          </li>
        ))}
      </ul>
    </section>
  );
}
