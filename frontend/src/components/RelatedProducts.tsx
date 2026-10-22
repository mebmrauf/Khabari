"use client";
import { useContext, useMemo } from "react";
import { ShopContext } from "../context/ShopContext";
import ProductItem from "./ProductItem";
import { useT } from "../i18n";

export default function RelatedProducts({ category, excludeId }: { category: string; excludeId?: string }) {
  const { products } = useContext(ShopContext)!;
  const t = useT();
  const related = useMemo(
    () => products.filter(p => p.category === category && p._id !== excludeId).slice(0, 5),
    [products, category, excludeId]
  );

  if (!related.length) return null;

  return (
    <section className="mt-16 py-10 border-t border-gray-100">
      <h2 className="section-title mb-6">{t("product.related")}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {related.map((item, i) => (
          <div key={item._id || i} className="animate-fade-in" style={{ animationDelay: `${i * 0.06}s` }}>
            <ProductItem id={item._id} image={item.image} name={item.name} price={item.price} />
          </div>
        ))}
      </div>
    </section>
  );
}