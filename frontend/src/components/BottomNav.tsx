"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext } from "react";
import { Home, Store, CalendarDays, ShoppingCart, User, Bike } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import { useT, type TranslationKey } from "../i18n";

const TABS: { href: string; key: TranslationKey; icon: typeof Home; match: (path: string) => boolean }[] = [
  { href: "/", key: "nav.home", icon: Home, match: p => p === "/" },
  { href: "/shops", key: "nav.shops", icon: Store, match: p => p === "/shops" || p.startsWith("/shop/") || p.startsWith("/product") || p.startsWith("/collection") },
  { href: "/planner", key: "nav.planner", icon: CalendarDays, match: p => p.startsWith("/planner") || p.startsWith("/grocery-list") || p.startsWith("/recipe") },
  { href: "/cart", key: "nav.cart", icon: ShoppingCart, match: p => p.startsWith("/cart") },
  { href: "/account", key: "nav.account", icon: User, match: p => ["/account", "/profile", "/orders", "/login", "/partner"].some(x => p.startsWith(x)) },
];

// Shopkeepers and riders work from their dashboard: it is their first tab, in Home's place (the
// customer home sends them there); shopping, planner, cart and account stay as for everyone
const tabsFor = (role: string | null | undefined) => {
  const swap = (tab: (typeof TABS)[number]) => TABS.map(t => (t.href === "/" ? tab : t));
  if (role === "shopkeeper") return swap({ href: "/shopkeeper", key: "nav.myShop", icon: Store, match: p => p.startsWith("/shopkeeper") });
  if (role === "delivery") return swap({ href: "/delivery", key: "nav.deliveries", icon: Bike, match: p => p.startsWith("/delivery") });
  return TABS;
};

// App-style tab bar for phones and tablets, within thumb reach
export default function BottomNav() {
  const pathname = usePathname();
  const { getCartCount, role } = useContext(ShopContext)!;
  const t = useT();
  const cartCount = getCartCount();

  return (
    <nav aria-label={t("nav.main")} className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur border-t border-stone-200" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="grid grid-cols-5 max-w-xl mx-auto">
        {tabsFor(role).map(({ href, key, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 h-16 text-xs font-medium ${active ? "text-orange-600" : "text-gray-500"}`}
              >
                <span className="relative">
                  <Icon className="w-6 h-6" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                  {href === "/cart" && cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-5 h-5 px-1 flex items-center justify-center bg-orange-600 text-white text-[11px] font-bold rounded-full">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
