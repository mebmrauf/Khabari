"use client";
import { useContext } from "react";
import Link from "next/link";
import {
  Apple, Carrot, Beef, Fish, Milk, Egg, CakeSlice, Flame, Wheat, Popcorn, Croissant, Package, Droplet, Bean, Drumstick, ShoppingBasket,
  type LucideIcon,
} from "lucide-react";
import { ShopContext } from "../context/ShopContext";
import SectionHeader from "./ui/SectionHeader";
import { useT, useCatalogue } from "../i18n";

// Picks an icon from words in the category value, e.g. "fresh_produce" or "meat_fish"
const CATEGORY_ICONS: [string, LucideIcon][] = [
  ["fruit", Apple], ["produce", Carrot], ["vegetable", Carrot], ["meat", Beef], ["fish", Fish], ["seafood", Fish],
  ["chicken", Drumstick], ["dairy", Milk], ["milk", Milk], ["egg", Egg], ["sweet", CakeSlice], ["spice", Flame],
  ["rice", Wheat], ["pantry", Package], ["staple", Package], ["oil", Droplet], ["lentil", Bean], ["snack", Popcorn], ["bakery", Croissant],
];

const iconFor = (value: string) => CATEGORY_ICONS.find(([word]) => value.toLowerCase().includes(word))?.[1] || ShoppingBasket;

export default function Categories() {
  const { categories } = useContext(ShopContext)!;
  const t = useT();
  const { name } = useCatalogue();
  if (!categories || categories.length === 0) return null;

  return (
    <section>
      <SectionHeader eyebrow={t("home.categoriesEyebrow")} title={t("home.categoriesTitle")} href="/collection" linkLabel={t("common.seeAll")} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {categories.map((cat) => {
          const Icon = iconFor(cat.value);
          return (
            <Link
              key={cat._id}
              href={`/collection?category=${cat.value}`}
              className="group panel flex items-center sm:flex-col sm:justify-center gap-3 p-4 hover:border-orange-300 hover:bg-orange-50/50 transition-colors"
            >
              <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 group-hover:bg-orange-100 flex items-center justify-center flex-shrink-0">
                <Icon className="w-6 h-6" aria-hidden />
              </span>
              <span className="text-sm font-semibold text-stone-800 sm:text-center leading-snug">{name(cat)}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
