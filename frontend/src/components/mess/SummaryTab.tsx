"use client";
import { AlertTriangle, CalendarDays } from "lucide-react";
import { money } from "../../utils/format";
import { useT } from "../../i18n";
import EmptyState from "../ui/EmptyState";
import { formatMeals, type MonthData } from "./types";

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="panel p-4">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-xl sm:text-2xl font-bold text-stone-900 mt-0.5">{value}</p>
    {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
  </div>
);

export default function SummaryTab({ data, onOpenMeals }: { data: MonthData; onOpenMeals: () => void }) {
  const t = useT();
  const { summary, mess } = data;
  const me = summary.members.find(m => m.memberId === mess.me.memberId);
  // Former members only appear when they have something this month
  const rows = summary.members.filter(m => m.active || m.meals > 0 || m.paid > 0);

  if (summary.totalMeals === 0 && data.entries.length === 0) {
    return <EmptyState icon={CalendarDays} title={t("mess.noActivity")} description={t("mess.noActivityHint")}
      action={<button onClick={onOpenMeals} className="btn-primary">{t("mess.tab.meals")}</button>} />;
  }

  const balanceText = (balance: number) => balance > 0.005 ? t("mess.getsBack") : balance < -0.005 ? t("mess.owes") : t("mess.settled");
  const balanceColor = (balance: number) => balance > 0.005 ? "text-green-700" : balance < -0.005 ? "text-red-700" : "text-gray-500";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label={t("mess.mealRate")} value={money(summary.mealRate)} />
        <Stat label={t("mess.totalMeals")} value={formatMeals(summary.totalMeals)} />
        <Stat label={t("mess.totalBazar")} value={money(summary.totalBazar)} />
        <Stat label={t("mess.fundCash")} value={money(summary.fundCash)} hint={t("mess.fundHint")} />
      </div>

      {summary.unsplitBazar > 0 && (
        <p className="panel p-4 flex gap-3 text-amber-900 bg-amber-50 border-amber-200">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden />
          {t("mess.unsplit", { amount: money(summary.unsplitBazar) })}
        </p>
      )}

      {me && (
        <section className="panel p-5">
          <h2 className="text-lg font-bold text-stone-900">{t("mess.myMonth")}</h2>
          <p className={`text-2xl font-bold mt-1 ${balanceColor(me.balance)}`}>
            {me.balance > 0.005 ? t("mess.youGetBack", { amount: money(me.balance) })
              : me.balance < -0.005 ? t("mess.youOwe", { amount: money(-me.balance) })
              : t("mess.youAreSettled")}
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-3 mt-4 text-sm">
            <div><dt className="text-gray-500">{t("mess.meals")}</dt><dd className="font-semibold text-stone-900">{formatMeals(me.meals)}</dd></div>
            <div><dt className="text-gray-500">{t("mess.mealCost")}</dt><dd className="font-semibold text-stone-900">{money(me.mealCost)}</dd></div>
            <div><dt className="text-gray-500">{t("mess.sharedCost")}</dt><dd className="font-semibold text-stone-900">{money(me.sharedCost)}</dd></div>
            <div><dt className="text-gray-500">{t("mess.totalCost")}</dt><dd className="font-semibold text-stone-900">{money(me.cost)}</dd></div>
            <div><dt className="text-gray-500">{t("mess.paid")}</dt><dd className="font-semibold text-stone-900">{money(me.paid)}</dd></div>
          </dl>
        </section>
      )}

      <section>
        <h2 className="text-lg font-bold text-stone-900 mb-3">{t("mess.everyone")}</h2>

        {/* Phones: one card per member */}
        <ul className="sm:hidden space-y-2">
          {rows.map(m => (
            <li key={m.memberId} className="panel p-4">
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900 truncate">{m.name}{!m.active && <span className="text-gray-500 font-normal"> · {t("mess.left")}</span>}</p>
                  <p className="text-sm text-gray-500">{t("mess.meals")} {formatMeals(m.meals)} · {t("mess.totalCost")} {money(m.cost)} · {t("mess.paid")} {money(m.paid)}</p>
                </div>
                <p className={`text-right flex-shrink-0 ${balanceColor(m.balance)}`}>
                  <span className="block text-xs">{balanceText(m.balance)}</span>
                  <span className="font-bold">{money(Math.abs(m.balance))}</span>
                </p>
              </div>
            </li>
          ))}
        </ul>

        {/* Tablets and desktop: table */}
        <div className="hidden sm:block panel overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-sm text-gray-500 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 font-semibold">{t("mess.member")}</th>
                <th className="px-4 py-3 font-semibold text-right">{t("mess.meals")}</th>
                <th className="px-4 py-3 font-semibold text-right">{t("mess.mealCost")}</th>
                <th className="px-4 py-3 font-semibold text-right">{t("mess.sharedCost")}</th>
                <th className="px-4 py-3 font-semibold text-right">{t("mess.paid")}</th>
                <th className="px-4 py-3 font-semibold text-right">{t("mess.getsBack")} / {t("mess.owes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map(m => (
                <tr key={m.memberId} className={m.memberId === mess.me.memberId ? "bg-orange-50/50" : ""}>
                  <td className="px-4 py-3 font-semibold text-stone-900">{m.name}{!m.active && <span className="text-gray-500 font-normal"> · {t("mess.left")}</span>}</td>
                  <td className="px-4 py-3 text-right">{formatMeals(m.meals)}</td>
                  <td className="px-4 py-3 text-right">{money(m.mealCost)}</td>
                  <td className="px-4 py-3 text-right">{money(m.sharedCost)}</td>
                  <td className="px-4 py-3 text-right">{money(m.paid)}</td>
                  <td className={`px-4 py-3 text-right font-bold ${balanceColor(m.balance)}`}>
                    {Math.abs(m.balance) < 0.005 ? t("mess.settled") : `${m.balance > 0 ? "+" : "−"}${money(Math.abs(m.balance))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
