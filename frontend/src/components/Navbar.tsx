"use client";
import { useContext, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { translateText } from "../../../shared/messages.mjs";
import { usePathname } from "next/navigation";
import { Bell, BellRing, ChevronDown, MapPin, Search, ShoppingCart, UserRound, LogOut, Package, Store, Bike, Handshake, UsersRound } from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";
import { useT, useDates, type TranslationKey } from "../i18n";
import { returnHref, homeFor } from "../utils/next";
import LocationModal from "./LocationModal";
import usePushNotifications from "./usePushNotifications";
import Logo from "./Logo";
import type { Notification } from "../types";

const NAV_LINKS: { href: string; key: TranslationKey }[] = [
  { href: "/shops", key: "nav.shops" },
  { href: "/collection", key: "nav.catalogue" },
  { href: "/planner", key: "nav.planner" },
  { href: "/recipes", key: "nav.recipes" },
  { href: "/bounties", key: "nav.bounties" },
];

const iconButton = "relative items-center justify-center w-11 h-11 rounded-xl text-stone-600 hover:text-orange-600 hover:bg-orange-50 transition-colors";

// Closes a dropdown when clicking outside it or pressing Escape
const useDismiss = (open: boolean, close: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
};

export default function Navbar() {
  const { getCartCount, navigate, token, logout, socket, role, user, lang, setLang, locationLabel, deliveryLocation, liveVersion } = useContext(ShopContext)!;
  const t = useT();
  const dates = useDates();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const profileRef = useDismiss(profileOpen, () => setProfileOpen(false));
  const notifRef = useDismiss(notifOpen, () => setNotifOpen(false));

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const push = usePushNotifications();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus when navigating
  useEffect(() => {
    queueMicrotask(() => {
      setProfileOpen(false);
      setNotifOpen(false);
    });
  }, [pathname]);

  useEffect(() => {
    if (!token) {
      queueMicrotask(() => setNotifications([]));
      return;
    }
    axiosInstance.get("/api/user/notifications")
      .then(res => setNotifications(res.data.notifications))
      .catch(console.error);
  }, [token, liveVersion]);

  useEffect(() => {
    if (!socket) return;
    const handleNewNotification = (notif: Notification) => setNotifications(prev => [notif, ...prev]);
    socket.on("newNotification", handleNewNotification);
    return () => {
      socket.off("newNotification", handleNewNotification);
    };
  }, [socket]);

  const toggleNotif = async () => {
    const opening = !notifOpen;
    setNotifOpen(opening);
    setProfileOpen(false);
    if (opening && unreadCount > 0) {
      try {
        await axiosInstance.put("/api/user/notifications/read");
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      } catch (err) {
        console.error(err);
      }
    }
  };

  const roleLinks = [
    ...(role === "user" ? [{ href: "/partner", key: "nav.partner" as const, icon: Handshake }] : []),
    ...(role === "shopkeeper" ? [{ href: "/shopkeeper", key: "nav.myShop" as const, icon: Store }] : []),
    ...(role === "delivery" ? [{ href: "/delivery", key: "nav.deliveries" as const, icon: Bike }] : []),
  ];

  const cartCount = getCartCount();

  return (
    <>
      <header className={`sticky top-0 z-50 bg-white/95 backdrop-blur transition-shadow ${scrolled ? "shadow-sm" : ""} border-b border-stone-200`}>
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center h-16 gap-2 sm:gap-4">
            {/* Logo */}
            <Link href={homeFor(role)} className="flex items-center gap-2 flex-shrink-0" aria-label={t("common.homeLink")}>
              <Logo className="w-9 h-9" />
              <span className="font-bold text-xl text-stone-900 tracking-tight hidden sm:inline">
                {lang === "bn" ? <>খা<span className="text-orange-600">বারি</span></> : <>Kha<span className="text-orange-600">bari</span></>}
              </span>
            </Link>

            {/* Delivery location */}
            <button
              onClick={() => setLocationOpen(true)}
              className="flex items-center gap-2 min-w-0 flex-1 lg:flex-none lg:max-w-[220px] px-2.5 py-1.5 rounded-xl border border-stone-200 hover:border-orange-300 hover:bg-orange-50 transition-colors text-left"
            >
              <MapPin className="w-5 h-5 text-orange-600 flex-shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-xs text-gray-500 leading-tight">{t("nav.deliverTo")}</span>
                <span className="flex items-center gap-1 text-sm font-semibold text-stone-900 leading-tight">
                  <span className="truncate">{deliveryLocation ? locationLabel : t("nav.setLocation")}</span>
                  <ChevronDown className="w-4 h-4 flex-shrink-0 text-gray-500" aria-hidden />
                </span>
              </span>
            </button>

            {/* Desktop navigation */}
            <nav aria-label={t("nav.main")} className="hidden lg:flex items-center gap-6 ml-2">
              {[...(role === "shopkeeper" ? [{ href: "/shopkeeper", key: "nav.myShop" as const }] : role === "delivery" ? [{ href: "/delivery", key: "nav.deliveries" as const }] : []), ...NAV_LINKS].map(link => {
                const active = pathname.startsWith(link.href);
                return (
                  <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={`nav-link ${active ? "active" : ""}`}>
                    {t(link.key)}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-1 ml-auto">
              <button
                onClick={() => navigate.push("/collection")}
                className={`${iconButton} hidden lg:inline-flex`}
                aria-label={t("nav.search")}
              >
                <Search className="w-5 h-5" aria-hidden />
              </button>

              <button
                onClick={() => setLang(lang === "en" ? "bn" : "en")}
                className="h-9 px-2.5 rounded-lg text-sm font-semibold text-stone-700 border border-stone-200 hover:border-orange-300 hover:text-orange-700"
                aria-label={lang === "en" ? t("nav.switchToBn") : t("nav.switchToEn")}
              >
                {lang === "en" ? "বাংলা" : "EN"}
              </button>

              {token && (
                <div className="relative" ref={notifRef}>
                  <button onClick={toggleNotif} className={`${iconButton} inline-flex`} aria-label={`${t("nav.notifications")}${unreadCount ? ` (${t("nav.newCount", { count: unreadCount })})` : ""}`} aria-expanded={notifOpen}>
                    <Bell className="w-5 h-5" aria-hidden />
                    {unreadCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 top-13 w-[min(22rem,calc(100vw-1.5rem))] bg-white rounded-2xl shadow-xl border border-stone-200 animate-slide-down overflow-hidden">
                      <div className="px-4 py-3 border-b border-stone-100">
                        <h3 className="font-bold text-stone-900">{t("nav.notifications")}</h3>
                      </div>
                      {push.canEnable && (
                        <button onClick={push.enable} className="w-full flex items-start gap-3 px-4 py-3 text-left bg-orange-50 border-b border-orange-100 hover:bg-orange-100">
                          <BellRing className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" aria-hidden />
                          <span>
                            <span className="block text-sm font-semibold text-stone-900">{t("nav.pushEnable")}</span>
                            <span className="block text-xs text-gray-600 mt-0.5">{t("nav.pushHint")}</span>
                          </span>
                        </button>
                      )}
                      <div className="max-h-[60vh] overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="px-4 py-8 text-sm text-gray-500 text-center">{t("nav.noNotifications")}</p>
                        ) : (
                          notifications.map((notif) => (
                            <div key={notif._id} className={`px-4 py-3 border-b border-stone-100 last:border-0 ${!notif.isRead ? "bg-orange-50/60" : ""}`}>
                              <p className="text-sm text-stone-800">{translateText(notif.message, lang)}</p>
                              <span className="text-xs text-gray-500 mt-1 block">{dates.dateTime(notif.createdAt)}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Cart and account live in the bottom bar on phones and tablets */}
              <Link href="/cart" className={`${iconButton} hidden lg:inline-flex`} aria-label={`${t("nav.cart")}${cartCount ? `, ${cartCount} items` : ""}`}>
                <ShoppingCart className="w-5 h-5" aria-hidden />
                {cartCount > 0 && (
                  <span className="absolute top-1 right-0.5 min-w-5 h-5 px-1 flex items-center justify-center bg-orange-600 text-white text-[11px] font-bold rounded-full">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </Link>

              <div className="relative hidden lg:block" ref={profileRef}>
                {token ? (
                  <button onClick={() => { setProfileOpen(!profileOpen); setNotifOpen(false); }} className="flex items-center gap-2 h-11 pl-1.5 pr-2.5 rounded-xl hover:bg-stone-100" aria-expanded={profileOpen} aria-label={t("nav.accountMenu")}>
                    <span className="w-8 h-8 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center">{user?.name?.charAt(0).toUpperCase() || "?"}</span>
                    <ChevronDown className="w-4 h-4 text-gray-500" aria-hidden />
                  </button>
                ) : (
                  <Link href={returnHref("/login", pathname)} className="btn-primary btn-sm ml-1">{t("nav.login")}</Link>
                )}
                {profileOpen && token && (
                  <div className="absolute right-0 top-13 w-64 bg-white rounded-2xl shadow-xl border border-stone-200 py-2 animate-slide-down">
                    {user && (
                      <div className="px-4 pt-1 pb-3 border-b border-stone-100 mb-1">
                        <p className="font-semibold text-stone-900 truncate">{user.name}</p>
                        <p className="text-sm text-gray-500 truncate">{user.email}</p>
                        <p className="text-sm text-orange-700 font-semibold mt-0.5">{t("nav.points", { points: user.points })}</p>
                      </div>
                    )}
                    {[
                      { href: "/orders", key: "nav.orders" as const, icon: Package },
                      { href: "/mess", key: "mess.nav" as const, icon: UsersRound },
                      { href: "/profile", key: "nav.profile" as const, icon: UserRound },
                      ...roleLinks,
                    ].map(({ href, key, icon: Icon }) => (
                      <Link key={href} href={href} className="flex items-center gap-3 px-4 py-2.5 text-stone-700 hover:bg-stone-50 hover:text-orange-700">
                        <Icon className="w-5 h-5 text-gray-500" aria-hidden /> {t(key)}
                      </Link>
                    ))}
                    <hr className="my-1 border-stone-100" />
                    <button onClick={logout} className="flex items-center gap-3 w-full px-4 py-2.5 text-red-600 hover:bg-red-50">
                      <LogOut className="w-5 h-5" aria-hidden /> {t("nav.logout")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </>
  );
}
