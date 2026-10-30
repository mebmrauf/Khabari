"use client";
import { useT } from "../i18n";

import LanguageButton from "./LanguageButton";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, Plus, X } from "lucide-react";
import Logo from "./Logo";
import { AdminNav, useAdminCounts } from "./Sidebar";

export default function Navbar() {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { data: counts } = useAdminCounts();
  const waiting = Object.values(counts || {}).some(Boolean);

  useEffect(() => {
    queueMicrotask(() => setMenuOpen(false));
  }, [pathname]);

  return (
    <>
      <header className="h-16 bg-white border-b border-stone-200 sticky top-0 z-40 flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <button onClick={() => setMenuOpen(true)} className="relative lg:hidden btn-ghost !p-2 !min-h-0" aria-label={t("Open menu")}>
            <Menu className="w-6 h-6" aria-hidden />
            {waiting && <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-orange-600" aria-hidden />}
          </button>
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="w-9 h-9" />
            <span className="font-bold text-lg text-stone-900"> {t("Khabari")} <span className="text-orange-600 font-medium"> {t("Admin")} </span></span>
          </Link>
        </div>
        <div className="flex items-center gap-2"><LanguageButton />
        <Link href="/products?add=1" className="btn-secondary btn-sm">
          <Plus className="w-4 h-4" aria-hidden /><span className="hidden sm:inline"> {t("Add product")} </span>
        </Link>
        </div>
      </header>

      {/* Slide-out menu for phones and tablets */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-0 h-lvh z-50 bg-stone-900/50" onClick={() => setMenuOpen(false)}>
          <div className="absolute top-0 left-0 h-lvh w-72 max-w-[85vw] bg-white p-4 pb-24 overflow-y-auto shadow-xl" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t("Menu")}>
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-stone-900"> {t("Menu")} </span>
              <button onClick={() => setMenuOpen(false)} className="btn-ghost !p-2 !min-h-0" aria-label={t("Close menu")}><X className="w-5 h-5" aria-hidden /></button>
            </div>
            <AdminNav onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
