"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../utils/axiosInstance";
import { useContext } from "react";
import { ShopContext } from "../context/ShopContext";
import { shortId } from "../utils/errors";
import { money, type Order } from "../types";
import { Wallet, Landmark, Package, Store, Users, ArrowRight } from "lucide-react";

type Stats = {
  users: number; orders: number; activeOrders: number; recipes: number; pendingRecipes: number; activeStores: number;
  pendingApplications: number; products: number; categories: number; subCategories: number; revenue: number;
  serviceFees: number; refundsDue: number; unreadMessages: number;
};

export default function Dashboard() {
  const { currency } = useContext(ShopContext)!;

  const { data: stats, isLoading, isError, error } = useQuery({
    queryKey: ["dashboardStats"],
    queryFn: async () => (await axiosInstance.get("/api/admin/dashboard")).data.stats as Stats,
  });

  const { data: recentOrders = [] } = useQuery({
    queryKey: ["recentOrders"],
    queryFn: async () => (await axiosInstance.get("/api/admin/orders", { params: { limit: 6 } })).data.orders as Order[],
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 mt-8">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="panel p-6 h-32 animate-pulse bg-stone-100" />
        ))}
      </div>
    );
  }

  if (isError || !stats) {
    return <p className="p-8 text-red-500 font-medium">Error: {(error as Error)?.message || "Failed to load stats"}</p>;
  }

  const statCards = [
    { title: "Delivered value", value: `${currency}${stats.revenue}`, icon: Wallet },
    { title: "Service fees earned", value: `${currency}${stats.serviceFees}`, icon: Landmark },
    { title: "Orders (active)", value: `${stats.orders} (${stats.activeOrders})`, icon: Package },
    { title: "Live shops", value: stats.activeStores, icon: Store },
    { title: "Users", value: stats.users, icon: Users },
  ];

  const attention = [
    { label: "shop applications to review", count: stats.pendingApplications, href: "/shopkeepers" },
    { label: "refunds to send", count: stats.refundsDue, href: "/orders" },
    { label: "recipes waiting for review", count: stats.pendingRecipes, href: "/recipes" },
    { label: "unread contact messages", count: stats.unreadMessages, href: "/messages" },
  ];

  return (
    <div className="animate-fade-in w-full">
      <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-8">
        {statCards.map(({ title, value, icon: Icon }) => (
          <div key={title} className="panel p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-semibold text-gray-500">{title}</h3>
              <span className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center"><Icon className="w-5 h-5" aria-hidden /></span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-stone-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="panel p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4 border-b pb-3">
            <h2 className="text-lg font-bold text-stone-900">Recent orders</h2>
            <Link href="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-orange-700 hover:underline">View all <ArrowRight className="w-4 h-4" aria-hidden /></Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="py-10 text-center text-gray-400">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentOrders.map(order => (
                <li key={order._id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-mono font-semibold text-gray-800">{shortId(order._id)}</p>
                    <p className="text-gray-500">{order.store?.storeName || "Shop"} · {order.user?.name || "Deleted user"} · {new Date(order.createdAt).toLocaleDateString("en-GB")}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-800">{money(order.totalAmount)}</p>
                    <p className="text-xs text-gray-500">{order.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-5 sm:p-6">
          <h2 className="text-lg font-bold text-stone-900 mb-4 border-b border-stone-100 pb-3">Needs attention</h2>
          <div className="space-y-3">
            {attention.map(item => (
              <Link key={item.href} href={item.href} className="flex gap-4 items-center p-3 rounded-xl hover:bg-gray-50">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold ${item.count ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-400"}`}>{item.count}</span>
                <p className="text-sm text-gray-600">{item.label}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
