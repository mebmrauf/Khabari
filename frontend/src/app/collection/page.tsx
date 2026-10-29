"use client";
import { Suspense, useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { ShopContext, useProducts } from "../../context/ShopContext";
import ProductItem, { ProductSkeleton } from "../../components/ProductItem";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import { useT, useCatalogue, type TranslationKey } from "../../i18n";

const SORT_OPTIONS: { key: TranslationKey; value: string }[] = [
  { key: "catalogue.sort.newest", value: "newest" },
  { key: "catalogue.sort.priceAsc", value: "price_asc" },
  { key: "catalogue.sort.priceDesc", value: "price_desc" },
  { key: "catalogue.sort.name", value: "name_asc" },
];

const chip = (active: boolean) =>
  `btn-sm whitespace-nowrap rounded-full border px-4 font-semibold ${active ? "bg-orange-600 border-orange-600 text-white" : "bg-white border-stone-300 text-stone-700 hover:border-orange-300"}`;

function Catalogue() {
  const { categories, search, setSearch } = useContext(ShopContext)!;
  const { products, isLoading } = useProducts();
  const searchParams = useSearchParams();
  const [category, setCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const t = useT();
  const catalogue = useCatalogue();

  // Pre-select a category from ?category=...
  useEffect(() => {
    const cat = searchParams.get("category") || "";
    queueMicrotask(() => {
      setCategory(cat);
      setSubCategory("");
    });
  }, [searchParams]);

  const subCategories = categories.find(c => c.value === category)?.subCategories || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(p =>
      (!q || `${p.name} ${p.nameBn || ""} ${(p.aliases || []).join(" ")}`.toLowerCase().includes(q)) &&
      (!category || p.category === category) &&
      (!subCategory || p.subCategory === subCategory)
    );
    if (sortBy === "price_asc") list.sort((a, b) => a.price - b.price);
    else if (sortBy === "price_desc") list.sort((a, b) => b.price - a.price);
    else if (sortBy === "name_asc") list.sort((a, b) => catalogue.name(a).localeCompare(catalogue.name(b)));
    return list;
  }, [products, search, category, subCategory, sortBy, catalogue]);

  const hasFilters = Boolean(search || category || subCategory);

  return (
    <div className="page">
      <PageHeader eyebrow={t("catalogue.eyebrow")} title={t("catalogue.title")} description={t("catalogue.intro")} />

      <div className="space-y-3 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <label className="relative flex-1">
            <span className="sr-only">{t("catalogue.search")}</span>
            <Search className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
            <input
              className="input-field !pl-10 !pr-10"
              placeholder={t("catalogue.searchPlaceholder")}
              value={search}
              onChange={e => setSearch(e.target.value)}
              type="search"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-gray-500 hover:bg-stone-100" aria-label={t("catalogue.clearSearch")}>
                <X className="w-4 h-4" aria-hidden />
              </button>
            )}
          </label>
          <label className="sm:w-56">
            <span className="sr-only">{t("catalogue.sort")}</span>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="input-field">
              {SORT_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{t(opt.key)}</option>)}
            </select>
          </label>
        </div>

        <div className="flex gap-2 overflow-x-auto scroll-chips pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" aria-label={t("store.categories")}>
          <button onClick={() => { setCategory(""); setSubCategory(""); }} className={chip(!category)} aria-pressed={!category}>{t("store.all")}</button>
          {categories.map(c => (
            <button key={c._id} onClick={() => { setCategory(c.value); setSubCategory(""); }} className={chip(category === c.value)} aria-pressed={category === c.value}>{catalogue.name(c)}</button>
          ))}
        </div>

        {subCategories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto scroll-chips pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" aria-label={t("catalogue.types")}>
            {subCategories.map(s => (
              <button key={s.value} onClick={() => setSubCategory(subCategory === s.value ? "" : s.value)} className={`${chip(subCategory === s.value)} !min-h-9`} aria-pressed={subCategory === s.value}>{catalogue.name(s)}</button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>{isLoading ? t("common.loading") : t(filtered.length === 1 ? "catalogue.count.one" : "catalogue.count.other", { count: filtered.length })}</span>
          {hasFilters && (
            <button onClick={() => { setSearch(""); setCategory(""); setSubCategory(""); }} className="font-semibold text-orange-700 hover:underline">{t("catalogue.clearFilters")}</button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">{Array.from({ length: 10 }, (_, i) => <ProductSkeleton key={i} />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title={t("catalogue.noneTitle")} description={t("catalogue.noneText")} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filtered.map(item => <ProductItem key={item._id} id={item._id} image={item.image} name={item.name} price={item.price} />)}
        </div>
      )}
    </div>
  );
}

// useSearchParams needs a Suspense boundary
export default function Collection() {
  return (
    <Suspense fallback={<div className="page"><div className="skeleton h-40 rounded-2xl" /></div>}>
      <Catalogue />
    </Suspense>
  );
}
