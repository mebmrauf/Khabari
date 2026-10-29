"use client";
import { CalendarDays, ClipboardList, Store, Bike } from "lucide-react";
import SectionHeader from "./ui/SectionHeader";
import { useT } from "../i18n";

const STEPS = [
  { icon: CalendarDays, n: 1 },
  { icon: ClipboardList, n: 2 },
  { icon: Store, n: 3 },
  { icon: Bike, n: 4 },
] as const;

export default function HowItWorks() {
  const t = useT();
  return (
    <section>
      <SectionHeader eyebrow={t("how.eyebrow")} title={t("how.title")} />
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS.map(({ icon: Icon, n }) => (
          <li key={n} className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                <Icon className="w-6 h-6" aria-hidden />
              </span>
              <span className="text-sm font-bold text-gray-500">{t("how.step", { n })}</span>
            </div>
            <h3 className="font-bold text-stone-900">{t(`how.${n}.title`)}</h3>
            <p className="text-sm text-gray-500 mt-1">{t(`how.${n}.text`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
