"use client";
import { ShieldCheck, Wallet, CreditCard, RotateCcw } from "lucide-react";
import { useT } from "../i18n";

const POLICIES = [
  { icon: ShieldCheck, n: 1 },
  { icon: Wallet, n: 2 },
  { icon: CreditCard, n: 3 },
  { icon: RotateCcw, n: 4 },
] as const;

export default function OurPolicy() {
  const t = useT();
  return (
    <section className="panel p-5 sm:p-8">
      <h2 className="sr-only">{t("policy.title")}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {POLICIES.map(({ icon: Icon, n }) => (
          <li key={n} className="flex gap-4">
            <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
              <Icon className="w-6 h-6" aria-hidden />
            </span>
            <div>
              <h3 className="font-bold text-stone-900">{t(`policy.${n}.title`)}</h3>
              <p className="text-sm text-gray-500 mt-1">{t(`policy.${n}.text`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
