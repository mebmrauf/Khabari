"use client";
import { useEffect, useState } from "react";
import axiosInstance from "../../utils/axiosInstance";
import { useCatalogue, useT, useMoney } from "../../i18n";
import { BellRing, ArrowRight } from "lucide-react";
import type { ProductUnit } from "../../types";

type Stats = {
  today: { revenue: number; orders: number };
  week: { revenue: number; orders: number };
  pendingOrders: number;
  topItems: { name: string; nameBn?: string; quantity: number; unit: ProductUnit; revenue: number }[];
};

export default function OverviewTab({ onOpenOrders }: { onOpenOrders: () => void }) {
  const money = useMoney();
  const t = useT();
  const catalogue = useCatalogue();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    axiosInstance.get("/api/shopkeeper/stats").then(res => setStats(res.data.stats)).catch(() => {});
  }, []);

  if (!stats) return <div className="skeleton h-40 rounded-2xl" />;

  const cards = [
    { label: `${t("shop.today")} · ${t("shop.revenue")}`, value: money(stats.today.revenue), sub: t("shop.ordersCount", { count: stats.today.orders }) },
    { label: `${t("shop.week")} · ${t("shop.revenue")}`, value: money(stats.week.revenue), sub: t("shop.ordersCount", { count: stats.week.orders }) },
  ];

  return (
    <div className="space-y-6">
      {stats.pendingOrders > 0 && (
        <button onClick={onOpenOrders} className="w-full flex items-center justify-between gap-3 text-left rounded-2xl bg-orange-600 hover:bg-orange-700 text-white p-5 font-bold text-lg">
          <span className="flex items-center gap-3"><BellRing className="w-6 h-6" aria-hidden />{stats.pendingOrders} {t("shop.pending")}</span>
          <ArrowRight className="w-6 h-6" aria-hidden />
        </button>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {cards.map(card => (
          <div key={card.label} className="panel p-5">
            <p className="text-sm font-semibold text-gray-500">{card.label}</p>
            <p className="text-3xl font-bold text-stone-900 mt-1">{card.value}</p>
            <p className="text-sm text-gray-500">{card.sub}</p>
          </div>
        ))}
      </div>
      <div className="panel p-5">
        <h3 className="font-bold text-stone-900 mb-3">{t("shop.topItems")}</h3>
        {stats.topItems.length === 0 ? <p className="text-sm text-gray-500">—</p> : (
          <ul className="divide-y divide-gray-100">
            {stats.topItems.map(item => (
              <li key={item.name} className="py-2 flex justify-between text-sm">
                <span>{catalogue.name(item)} · {catalogue.qty(item.quantity, item.unit)}</span>
                <span className="font-semibold">{money(item.revenue)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
