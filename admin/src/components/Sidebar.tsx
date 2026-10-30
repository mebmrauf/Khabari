"use client";
import { useT } from "../i18n";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { LayoutDashboard, ShoppingBasket, Tags, Package, ChefHat, Store, Users, Mail, LogOut, History, MessageSquareWarning, Wallet } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";

export const ADMIN_LINKS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/shopkeepers", label: "Shops & applications", icon: Store },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/complaints", label: "Complaints", icon: MessageSquareWarning },
  { href: "/payouts", label: "Shop payouts", icon: Wallet },
  { href: "/products", label: "Catalogue", icon: ShoppingBasket },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/recipes", label: "Recipes", icon: ChefHat },
  { href: "/users", label: "Users", icon: Users },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/activity", label: "Activity log", icon: History },
];

type Counts = { unreadMessages: number; pendingApplications: number; refundsDue: number; pendingRecipes: number; openComplaints: number };

// What is waiting for the admin, shown beside the menu items
export const useAdminCounts = () => useQuery({
  queryKey: ["adminCounts"],
  queryFn: async () => (await axiosInstance.get("/api/admin/counts")).data.counts as Counts,
  refetchInterval: 60_000,
});

const countFor = (href: string, c?: Counts) => ({
  "/shopkeepers": c?.pendingApplications, "/orders": c?.refundsDue, "/complaints": c?.openComplaints, "/recipes": c?.pendingRecipes, "/messages": c?.unreadMessages,
}[href] || 0);

// Used both as the desktop sidebar and inside the mobile menu
export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const pathname = usePathname();
  const { logout } = useContext(ShopContext)!;
  const { data: counts } = useAdminCounts();

  return (
    <nav aria-label={t("Admin")} className="flex flex-col h-full">
      <ul className="space-y-1">
        {ADMIN_LINKS.map(({ href, label, icon: Icon }) => {
          const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const count = countFor(href, counts);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-colors ${
                  isActive ? "bg-orange-50 text-orange-700" : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? "text-orange-600" : "text-gray-500"}`} aria-hidden />
                {t(label)}
                {count > 0 && <span className="ml-auto min-w-6 h-6 px-1.5 rounded-full bg-orange-600 text-white text-xs font-bold flex items-center justify-center">{count > 99 ? "99+" : count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <button onClick={logout} className="mt-6 flex items-center gap-3 w-full px-3 py-2.5 rounded-xl font-medium text-red-700 hover:bg-red-50">
        <LogOut className="w-5 h-5" aria-hidden />
         {t("Log out")} </button>
    </nav>
  );
}

export default function Sidebar() {
  return (
    // Stays in place under the sticky header while the page scrolls; scrolls itself on short screens
    <aside className="w-64 flex-shrink-0 bg-white border-r border-stone-200 h-[calc(100vh-4rem)] sticky top-16 overflow-y-auto p-4 hidden lg:block">
      <AdminNav />
    </aside>
  );
}
