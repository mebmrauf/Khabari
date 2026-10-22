"use client";
import { useContext } from "react";
import Link from "next/link";
import {
  Package, UserRound, ClipboardList, BookOpen, Store, Bike, Handshake, Trophy, Languages,
  LifeBuoy, Info, FileText, LogOut, ChevronRight, Star, type LucideIcon,
} from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import { useT, type TranslationKey } from "../../i18n";

type Item = { href?: string; onClick?: () => void; icon: LucideIcon; label: string; hint?: string; tone?: "danger" };

const Row = ({ item }: { item: Item }) => {
  const content = (
    <>
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${item.tone === "danger" ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600"}`}>
        <item.icon className="w-5 h-5" aria-hidden />
      </span>
      <span className="flex-1 min-w-0 text-left">
        <span className={`block font-semibold ${item.tone === "danger" ? "text-red-600" : "text-stone-900"}`}>{item.label}</span>
        {item.hint && <span className="block text-sm text-gray-500">{item.hint}</span>}
      </span>
      {item.href && <ChevronRight className="w-5 h-5 text-gray-400" aria-hidden />}
    </>
  );
  const className = "flex items-center gap-4 px-4 py-3.5 hover:bg-stone-50 transition-colors w-full";
  return item.href
    ? <Link href={item.href} className={className}>{content}</Link>
    : <button type="button" onClick={item.onClick} className={className}>{content}</button>;
};

const Group = ({ title, items }: { title?: string; items: Item[] }) => (
  <section>
    {title && <h2 className="px-1 mb-2 text-sm font-semibold text-gray-500">{title}</h2>}
    <div className="panel divide-y divide-stone-100 overflow-hidden">
      {items.map(item => <Row key={item.label} item={item} />)}
    </div>
  </section>
);

// Account hub, mainly for phones and tablets where it replaces the header menu
export default function Account() {
  const { user, token, authLoading, role, logout, lang, setLang } = useContext(ShopContext)!;
  const t = useT();
  const label = (key: TranslationKey) => t(key);

  const languageItem: Item = {
    onClick: () => setLang(lang === "en" ? "bn" : "en"),
    icon: Languages,
    label: lang === "en" ? "ভাষা: বাংলা করুন" : "Language: switch to English",
    hint: lang === "en" ? "Show menus in Bangla" : "মেনু ইংরেজিতে দেখান",
  };

  const helpItems: Item[] = [
    { href: "/contact", icon: LifeBuoy, label: label("nav.contact") },
    { href: "/about", icon: Info, label: label("nav.about") },
    { href: "/terms", icon: FileText, label: "Terms & privacy" },
  ];

  if (authLoading) return <div className="page page-narrow"><div className="skeleton h-64 rounded-2xl" /></div>;

  if (!token || !user) {
    return (
      <div className="page page-narrow space-y-6">
        <div className="panel p-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mb-3">
            <UserRound className="w-7 h-7" aria-hidden />
          </div>
          <h1 className="text-xl font-bold text-stone-900">Welcome to Khabari</h1>
          <p className="text-gray-500 mt-1">Log in to order from shops near you, plan meals and track deliveries.</p>
          <Link href="/login" className="btn-primary btn-block mt-5">Log in or sign up</Link>
        </div>
        <Group items={[languageItem]} />
        <Group title="Help" items={helpItems} />
      </div>
    );
  }

  const roleItems: Item[] = [
    ...(role === "shopkeeper" ? [{ href: "/shopkeeper", icon: Store, label: label("nav.myShop"), hint: "Orders, prices, riders and baki khata" }] : []),
    ...(role === "delivery" ? [{ href: "/delivery", icon: Bike, label: label("nav.deliveries"), hint: "Your assigned deliveries" }] : []),
    ...(role === "user" ? [{ href: "/partner", icon: Handshake, label: label("nav.partner"), hint: "Get orders from families nearby" }] : []),
  ];

  return (
    <div className="page page-narrow space-y-6">
      <Link href="/profile" className="panel p-5 flex items-center gap-4 hover:bg-stone-50">
        <span className="w-14 h-14 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-xl font-bold flex-shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-lg font-bold text-stone-900 truncate">{user.name}</span>
          <span className="block text-sm text-gray-500 truncate">{user.email}</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-orange-700 mt-0.5">
            <Star className="w-4 h-4" aria-hidden /> {user.points} reward points
          </span>
        </span>
        <ChevronRight className="w-5 h-5 text-gray-400" aria-hidden />
      </Link>

      <Group items={[
        { href: "/orders", icon: Package, label: label("nav.orders"), hint: "Track, pay and reorder" },
        { href: "/grocery-list", icon: ClipboardList, label: "My bazar list", hint: "From your meal plan" },
        { href: "/profile", icon: UserRound, label: label("nav.profile"), hint: "Name, phone, address, password" },
      ]} />

      {roleItems.length > 0 && <Group items={roleItems} />}

      <Group title="Explore" items={[
        { href: "/recipes", icon: BookOpen, label: label("nav.recipes") },
        { href: "/bounties", icon: Trophy, label: label("nav.bounties") },
      ]} />

      <Group items={[languageItem]} />
      <Group title="Help" items={helpItems} />
      <Group items={[{ onClick: logout, icon: LogOut, label: label("nav.logout"), tone: "danger" }]} />
    </div>
  );
}
