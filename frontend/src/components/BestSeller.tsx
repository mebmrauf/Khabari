"use client";
import { useContext, useMemo } from "react";
import { ShopContext } from "../context/ShopContext";
import ProductItem, { ProductSkeleton } from "./ProductItem";
import SectionHeader from "./ui/SectionHeader";
import { useT } from "../i18n";

// Popular products first, then the newest, so the section is never empty
export default function BestSeller() {
  const { products, isLoading } = useContext(ShopContext)!;
  const t = useT();
  const featured = useMemo(() => [...products].sort((a, b) => Number(Boolean(b.bestseller)) - Number(Boolean(a.bestseller))).slice(0, 10), [products]);

  if (!isLoading && featured.length === 0) return null;

  return (
    <section>
      <SectionHeader eyebrow={t("home.popularEyebrow")} title={t("home.popularTitle")} href="/collection" linkLabel={t("common.seeAll")} />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        {isLoading
          ? Array.from({ length: 5 }, (_, i) => <ProductSkeleton key={i} />)
          : featured.map(item => <ProductItem key={item._id} id={item._id} image={item.image} name={item.name} price={item.price} />)}
      </div>
    </section>
  );
}
