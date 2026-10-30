"use client";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import { ArrowRight, CalendarDays, ListChecks, Package, Store, UsersRound } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";
import { shortId } from "../utils/format";
import { useT, useMoney, type TranslationKey } from "../i18n";
import type { Order } from "../types";

const CLOSED = ["Delivered", "Cancelled", "Rejected"];

const ACTIONS: { href: string; key: TranslationKey; icon: typeof Store }[] = [
  { href: "/shops", key: "home.shopsNear", icon: Store },
  { href: "/planner", key: "home.planWeek", icon: CalendarDays },
  { href: "/grocery-list", key: "list.title", icon: ListChecks },
  { href: "/mess", key: "home.messCta", icon: UsersRound },
];

// Top of the home page for a signed-in customer: their open orders and the things they come back for,
// instead of the pitch written for first-time visitors
export default function SignedInHome() {
  const { user } = useContext(ShopContext)!;
  const t = useT();
  const money = useMoney();
  const [open, setOpen] = useState<Order[]>([]);

  useEffect(() => {
    axiosInstance.get("/api/order/my", { params: { page: 1, limit: 5 } })
      .then(res => setOpen((res.data.orders as Order[]).filter(o => !CLOSED.includes(o.status))))
      .catch(() => setOpen([])); // the rest of the page works without it
  }, []);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">{t("home.hello", { name: user?.name?.split(" ")[0] || "" })}</h1>

      {open.length > 0 && (
        <div className="space-y-2">
          {open.map(order => (
            <Link key={order._id} href="/orders" className="panel p-4 flex items-center gap-3 hover:border-orange-300">
              <span className="w-10 h-10 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center flex-shrink-0"><Package className="w-5 h-5" aria-hidden /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-stone-900 truncate">{typeof order.store === "object" ? order.store.storeName : shortId(order._id)}</span>
                <span className="block text-sm text-orange-700 font-semibold">{t(`orders.status.${order.status}` as TranslationKey)}</span>
              </span>
              <span className="font-bold text-stone-900">{money(order.totalAmount)}</span>
              <ArrowRight className="w-4 h-4 text-gray-400" aria-hidden />
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {ACTIONS.map(({ href, key, icon: Icon }) => (
          <Link key={href} href={href} className="panel p-4 flex flex-col gap-3 hover:border-orange-300">
            <span className="w-10 h-10 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center"><Icon className="w-5 h-5" aria-hidden /></span>
            <span className="font-semibold text-stone-900">{t(key)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
